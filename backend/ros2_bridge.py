import math
import rclpy
from rclpy.node import Node
from rclpy.action import ActionClient

# Note: You will need the Nav2 action messages installed in your ROS 2 environment
# sudo apt install ros-<distro>-nav2-msgs
from nav2_msgs.action import NavigateThroughPoses
from geometry_msgs.msg import PoseStamped
from nav_msgs.msg import Odometry

class HiveBridgeNode(Node):
    """
    A ROS 2 Node acting as the 'Hive' Bridge.
    Listens for odometry/pose and connects to the Nav2 action server.
    """
    def __init__(self, manager_callback=None):
        super().__init__('robostore_hive_bridge')
        self.manager_callback = manager_callback
        
        # Action Client for Nav2's multiple waypoint navigation
        self._action_client = ActionClient(self, NavigateThroughPoses, 'navigate_through_poses')
        
        # Subscriber to robot telemetry (Odom or AMCL Pose)
        # Using odom as a generic example, you could change this to /amcl_pose 
        self._telemetry_sub = self.create_subscription(
            Odometry,
            '/odom',
            self.telemetry_callback,
            10
        )
        
        self.get_logger().info('RoboStore Hive Bridge Node started.')

    def euler_from_quaternion(self, x, y, z, w):
        """Converts quaternion to Euler yaw."""
        t3 = +2.0 * (w * z + x * y)
        t4 = +1.0 - 2.0 * (y * y + z * z)
        yaw = math.atan2(t3, t4)
        return yaw
        
    def quaternion_from_euler(self, roll, pitch, yaw):
        """Converts Euler yaw to quaternion."""
        cy = math.cos(yaw * 0.5)
        sy = math.sin(yaw * 0.5)
        cp = math.cos(pitch * 0.5)
        sp = math.sin(pitch * 0.5)
        cr = math.cos(roll * 0.5)
        sr = math.sin(roll * 0.5)

        q = [0.0]*4
        q[0] = sr * cp * cy - cr * sp * sy # w
        q[1] = cr * sp * cy + sr * cp * sy # x
        q[2] = cr * cp * sy - sr * sp * cy # y
        q[3] = cr * cp * cy + sr * sp * sy # z
        return q

    def telemetry_callback(self, msg: Odometry):
        """Fires whenever a new position update comes from ROS 2."""
        position = msg.pose.pose.position
        orientation = msg.pose.pose.orientation
        
        yaw = self.euler_from_quaternion(
            orientation.x,
            orientation.y,
            orientation.z,
            orientation.w
        )
        
        payload = {
            "type": "telemetry",
            "x": position.x,
            "y": position.y,
            "theta": yaw,
            "status": "active"
        }
        
        # Trigger the callback to push this via WebSocket
        if self.manager_callback:
            self.manager_callback(payload)

    def send_nav_goal(self, waypoints: list) -> bool:
        """
        Takes a list of simple `{x, y, theta}` dicts, converts them into
        geometry_msgs/PoseStamped, and sends a Nav2 Action goal.
        """
        self.get_logger().info('Connecting to NavigateThroughPoses Action Server...')
        
        # Wait up to 3 seconds for the action server to be available
        if not self._action_client.wait_for_server(timeout_sec=3.0):
            self.get_logger().error('Nav2 action server not available!')
            return False
            
        goal_msg = NavigateThroughPoses.Goal()
        goal_msg.poses = []
        
        for wp in waypoints:
            pose = PoseStamped()
            pose.header.frame_id = 'map'
            pose.header.stamp = self.get_clock().now().to_msg()
            
            pose.pose.position.x = float(wp['x'])
            pose.pose.position.y = float(wp['y'])
            pose.pose.position.z = 0.0
            
            # Convert simple theta to quaternion
            q = self.quaternion_from_euler(0.0, 0.0, float(wp['theta']))
            pose.pose.orientation.w = q[0]
            pose.pose.orientation.x = q[1]
            pose.pose.orientation.y = q[2]
            pose.pose.orientation.z = q[3]
            
            goal_msg.poses.append(pose)
            
        self.get_logger().info(f'Sending goal with {len(goal_msg.poses)} poses...')
        
        # Send goal asynchronously
        self._send_goal_future = self._action_client.send_goal_async(
            goal_msg,
            feedback_callback=self.feedback_callback
        )
        
        self._send_goal_future.add_done_callback(self.goal_response_callback)
        return True

    def goal_response_callback(self, future):
        """Callback for when the action server accepts or rejects the goal."""
        goal_handle = future.result()
        if not goal_handle.accepted:
            self.get_logger().warn('Nav2 rejected the goal.')
            if self.manager_callback:
                self.manager_callback({"type": "status", "message": "Goal rejected by Nav2"})
            return

        self.get_logger().info('Nav2 accepted the goal, executing...')
        if self.manager_callback:
            self.manager_callback({"type": "status", "message": "Navigating..."})
            
        self._get_result_future = goal_handle.get_result_async()
        self._get_result_future.add_done_callback(self.get_result_callback)

    def get_result_callback(self, future):
        """Callback for when Nav2 finishes the entire path."""
        result = future.result().result
        status = future.result().status
        self.get_logger().info(f'Navigation finished with status code: {status}')
        if self.manager_callback:
            self.manager_callback({"type": "status", "message": "Navigation Mission Complete", "code": status})

    def feedback_callback(self, feedback_msg):
        """Callback for periodic progress feedback from Nav2."""
        feedback = feedback_msg.feedback
        # Contains things like distance_remaining, estimated_time_remaining, etc.
        # You can optionally push this via websocket too
        if self.manager_callback:
            self.manager_callback({
                "type": "feedback", 
                "distance_remaining": feedback.distance_remaining
            })
