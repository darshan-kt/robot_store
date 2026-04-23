import asyncio
import os
import threading
from contextlib import asynccontextmanager
from typing import List, Optional
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn

# Configuration
ROS_DOMAIN_ID = os.getenv("ROS_DOMAIN_ID", "0")

# Gracefully import the ROS 2 Bridge — server works without ROS2 installed
ROS2_AVAILABLE = False
HiveBridgeNode = None
rclpy = None

try:
    from ros2_bridge import HiveBridgeNode, rclpy
    ROS2_AVAILABLE = True
    print("ROS 2 bridge loaded successfully.")
except (ImportError, ModuleNotFoundError) as e:
    print(f"[WARNING] ROS 2 not available: {e}. Running in standalone/simulation mode.")


# Pydantic Models for Input Validation
class Waypoint(BaseModel):
    x: float
    y: float
    theta: Optional[float] = 0.0
    label: Optional[str] = "WP"
    order: Optional[int] = 0

class MissionPayload(BaseModel):
    mission_id: str
    map_id: str
    waypoints: List[Waypoint]


# Global Connection Manager for WebSockets
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        print(f"Client connected. Active: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        print(f"Client disconnected. Active: {len(self.active_connections)}")

    async def broadcast(self, message: dict):
        disconnected = []
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except Exception as e:
                print(f"Broadcast error: {e}")
                disconnected.append(connection)
        for conn in disconnected:
            self.active_connections.remove(conn)


manager = ConnectionManager()
ros_node = None
ros_thread = None


def broadcast_telemetry(payload: dict):
    """Callback passed to the ROS node to push telemetry to all connected WS clients."""
    loop = asyncio.get_event_loop()
    if loop.is_running():
        loop.create_task(manager.broadcast(payload))


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manages startup and shutdown of the ROS 2 Node."""
    global ros_node, ros_thread

    if ROS2_AVAILABLE and rclpy is not None and HiveBridgeNode is not None:
        print(f"Starting ROS 2 context (ROS_DOMAIN_ID={ROS_DOMAIN_ID})...")
        try:
            rclpy.init(args=None)
            ros_node = HiveBridgeNode(manager_callback=broadcast_telemetry)

            def run_ros_spin():
                print("ROS 2 Executor spinning...")
                rclpy.spin(ros_node)

            ros_thread = threading.Thread(target=run_ros_spin, daemon=True)
            ros_thread.start()
            print("ROS 2 node started successfully.")
        except Exception as e:
            print(f"[ERROR] Failed to start ROS 2 node: {e}. Continuing in standalone mode.")
            ros_node = None
    else:
        print("Standalone mode: ROS 2 node not started. Mission endpoints will return simulation responses.")

    yield  # App is running here

    # Shutdown
    if ros_node is not None:
        print("Shutting down ROS 2 node...")
        try:
            ros_node.destroy_node()
        except Exception:
            pass
    if ROS2_AVAILABLE and rclpy is not None:
        try:
            rclpy.shutdown()
        except Exception:
            pass


app = FastAPI(title="RoboStore ROS 2 API Bridge", lifespan=lifespan)

# CORS config to allow local React app to connect
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, restrict this to your frontend domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --- API Routes ---

@app.get("/api/status")
async def get_status():
    """Returns the current bridge status."""
    return {
        "status": "online",
        "ros2_available": ROS2_AVAILABLE,
        "ros2_node_active": ros_node is not None,
        "mode": "live" if ros_node is not None else "standalone"
    }


@app.post("/api/mission")
async def dispatch_mission(payload: MissionPayload):
    """
    Receives JSON payload of waypoints from React and bridges it to the ROS 2 action server.
    Returns a simulation response in standalone mode.
    """
    if not payload.waypoints:
        return {"status": "error", "message": "No waypoints provided"}

    print(f"Received mission {payload.mission_id} with {len(payload.waypoints)} waypoints.")

    # Parse waypoints into standard python dicts for the ros2 bridge
    wp_list = []
    for wp in payload.waypoints:
        wp_list.append({
            "x": wp.x,
            "y": wp.y,
            "theta": wp.theta or 0.0
        })

    if ros_node is None:
        # Standalone/simulation mode — acknowledge receipt without sending to ROS2
        print(f"[SIMULATION] Mission {payload.mission_id} acknowledged (no ROS2 node active).")
        return {
            "status": "simulation",
            "message": f"Mission received ({len(wp_list)} waypoints). ROS2 node offline — running in simulation mode.",
            "waypoints_received": len(wp_list)
        }

    # Dispatch action goal to real ROS2 Nav2
    success = ros_node.send_nav_goal(wp_list)

    if success:
        return {"status": "success", "message": "Goal dispatched to Nav2.", "waypoints_sent": len(wp_list)}
    else:
        return {"status": "error", "message": "Failed to dispatch Nav2 goal. Is the action server running?"}


@app.websocket("/api/telemetry")
async def telemetry_endpoint(websocket: WebSocket):
    """
    WebSocket endpoint that streams live robot position and status.
    """
    await manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        manager.disconnect(websocket)


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False)
