import type { Robot, RobotSensor, EmergencyStop, MapData, Mission, ScheduledRoute, ScheduleExecution, SafetyZone, Conversation } from '../types';

const PREFIX = 'robot_store_';

const getItems = <T>(key: string): T[] => {
    const data = localStorage.getItem(PREFIX + key);
    return data ? JSON.parse(data) : [];
};

const setItems = <T>(key: string, items: T[]) => {
    localStorage.setItem(PREFIX + key, JSON.stringify(items));
};

export const localDb = {
    // Auth
    getUser: async () => {
        return { id: 'local-user', email: 'admin@robot.local' };
    },

    // Robots
    getRobot: async (): Promise<Robot | null> => {
        const robots = getItems<Robot>('robots');
        if (robots.length === 0) {
            const defaultRobot: Robot = {
                id: 'robot-1',
                user_id: 'local-user',
                name: 'AMR-X200',
                model: 'V2',
                serial_number: 'SN-001',
                firmware_version: '1.0.0',
                ip_address: '192.168.1.100',
                status: 'operational',
                battery_level: 78,
                uptime_hours: 120,
                last_mission: '',
                max_speed: 1.5,
                obstacle_distance: 0.5,
                navigation_mode: 'autonomous',
                localization_method: 'amcl',
                path_planner: 'dwa',
                recovery_behavior: 'spin',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            };
            setItems('robots', [defaultRobot]);
            return defaultRobot;
        }
        return robots[0];
    },
    updateRobot: async (id: string, updates: Partial<Robot>): Promise<Robot> => {
        const robots = getItems<Robot>('robots');
        const index = robots.findIndex(r => r.id === id);
        if (index !== -1) {
            robots[index] = { ...robots[index], ...updates };
            setItems('robots', robots);
            return robots[index];
        }
        throw new Error('Robot not found');
    },

    // Sensors
    getSensors: async (robotId: string): Promise<RobotSensor[]> => {
        let sensors = getItems<RobotSensor>('sensors');
        if (sensors.length === 0) {
            const now = new Date().toISOString();
            const dummySensors: RobotSensor[] = [
                { id: 's1', robot_id: robotId, name: 'LiDAR VLP-16', model: 'Velodyne', status: 'active', frequency: '20Hz', temperature: 34, created_at: now },
                { id: 's2', robot_id: robotId, name: 'IMU BNO085', model: 'Bosch', status: 'active', frequency: '100Hz', temperature: 28, created_at: now },
                { id: 's3', robot_id: robotId, name: 'Camera Front RealSense D435i', model: 'Intel', status: 'active', frequency: '30fps', temperature: 42, created_at: now },
                { id: 's4', robot_id: robotId, name: 'Camera Rear D435i', model: 'Intel', status: 'standby', frequency: '-', temperature: 26, created_at: now },
                { id: 's5', robot_id: robotId, name: 'Ultrasonic HC-SR04', model: 'Generic', status: 'active', frequency: '40Hz', temperature: 25, created_at: now },
                { id: 's6', robot_id: robotId, name: 'Wheel Encoder AMT102-V', model: 'CUI Devices', status: 'active', frequency: '500Hz', temperature: 30, created_at: now }
            ] as RobotSensor[];
            setItems('sensors', dummySensors);
            return dummySensors;
        }
        return sensors.filter(s => s.robot_id === robotId);
    },

    // Emergency Stops
    getEmergencyStops: async (limit: number = 10): Promise<EmergencyStop[]> => {
        const stops = getItems<EmergencyStop>('emergency_stops');
        return stops.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, limit);
    },
    triggerEmergencyStop: async (robotId: string, isActive: boolean, reason: string): Promise<EmergencyStop> => {
        const stops = getItems<EmergencyStop>('emergency_stops');
        const newStop: EmergencyStop = {
            id: 'estop-' + Date.now().toString(),
            robot_id: robotId,
            user_id: 'local-user',
            is_active: isActive,
            triggered_at: isActive ? new Date().toISOString() : null,
            released_at: isActive ? null : new Date().toISOString(),
            triggered_by: 'manual',
            reason: reason,
            created_at: new Date().toISOString()
        } as EmergencyStop;
        stops.unshift(newStop);
        setItems('emergency_stops', stops);
        // Dispatch an event so listeners can update in real-time
        window.dispatchEvent(new CustomEvent('localdb-estop-updated', { detail: newStop }));
        return newStop;
    },

    // Maps
    getMaps: async (): Promise<MapData[]> => {
        return getItems<MapData>('maps');
    },
    saveMap: async (mapData: Partial<MapData>): Promise<MapData> => {
        const maps = getItems<MapData>('maps');
        const newMap = {
            ...mapData,
            id: mapData.id || 'map-' + Date.now().toString(),
            created_at: mapData.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString()
        } as MapData;

        const existingIndex = maps.findIndex(m => m.id === newMap.id);
        if (existingIndex !== -1) {
            maps[existingIndex] = newMap;
        } else {
            maps.push(newMap);
        }
        setItems('maps', maps);
        return newMap;
    },

    // Safety Zones
    getSafetyZones: async (mapId: string): Promise<SafetyZone[]> => {
        const zones = getItems<SafetyZone>('safety_zones');
        return zones.filter(z => z.map_id === mapId);
    },
    saveSafetyZone: async (zoneData: Partial<SafetyZone>): Promise<SafetyZone> => {
        const zones = getItems<SafetyZone>('safety_zones');
        const newZone = {
            ...zoneData,
            id: zoneData.id || 'zone-' + Date.now().toString(),
            created_at: zoneData.created_at || new Date().toISOString()
        } as SafetyZone;

        const existingIndex = zones.findIndex(z => z.id === newZone.id);
        if (existingIndex !== -1) {
            zones[existingIndex] = newZone;
        } else {
            zones.push(newZone);
        }
        setItems('safety_zones', zones);
        return newZone;
    },
    deleteSafetyZone: async (id: string): Promise<void> => {
        let zones = getItems<SafetyZone>('safety_zones');
        zones = zones.filter(z => z.id !== id);
        setItems('safety_zones', zones);
    },

    // Missions
    getMissions: async (): Promise<Mission[]> => {
        const missions = getItems<Mission>('missions');
        return missions.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    },
    saveMission: async (missionData: Partial<Mission>): Promise<Mission> => {
        const missions = getItems<Mission>('missions');
        const newMission = {
            ...missionData,
            id: missionData.id || 'mission-' + Date.now().toString(),
            created_at: missionData.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString()
        } as Mission;

        const existingIndex = missions.findIndex(m => m.id === newMission.id);
        if (existingIndex !== -1) {
            missions[existingIndex] = { ...missions[existingIndex], ...missionData, updated_at: new Date().toISOString() };
            setItems('missions', missions);
            return missions[existingIndex];
        } else {
            missions.push(newMission);
        }
        setItems('missions', missions);
        return newMission;
    },
    updateMissionStatus: async (id: string, status: string): Promise<Mission> => {
        const missions = getItems<Mission>('missions');
        const mission = missions.find(m => m.id === id);
        if (mission) {
            mission.status = status;
            setItems('missions', missions);
            return mission;
        }
        throw new Error('Mission not found');
    },

    // Schedules
    getSchedules: async (): Promise<ScheduledRoute[]> => {
        const schedules = getItems<ScheduledRoute>('schedules');
        return schedules.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    },
    saveSchedule: async (scheduleData: Partial<ScheduledRoute>): Promise<ScheduledRoute> => {
        const schedules = getItems<ScheduledRoute>('schedules');
        const newSchedule = {
            ...scheduleData,
            id: scheduleData.id || 'schedule-' + Date.now().toString(),
            created_at: scheduleData.created_at || new Date().toISOString()
        } as ScheduledRoute;

        const existingIndex = schedules.findIndex(s => s.id === newSchedule.id);
        if (existingIndex !== -1) {
            schedules[existingIndex] = newSchedule;
        } else {
            schedules.push(newSchedule);
        }
        setItems('schedules', schedules);
        return newSchedule;
    },
    deleteSchedule: async (id: string): Promise<void> => {
        let schedules = getItems<ScheduledRoute>('schedules');
        schedules = schedules.filter(s => s.id !== id);
        setItems('schedules', schedules);
    },

    // Executions
    getExecutions: async (): Promise<ScheduleExecution[]> => {
        const executions = getItems<ScheduleExecution>('executions');
        return executions.sort((a, b) => new Date(a.scheduled_for).getTime() - new Date(b.scheduled_for).getTime());
    },
    saveExecution: async (executionData: Partial<ScheduleExecution>): Promise<ScheduleExecution> => {
        const executions = getItems<ScheduleExecution>('executions');
        const newExecution = {
            ...executionData,
            id: executionData.id || 'exec-' + Date.now().toString(),
            created_at: executionData.created_at || new Date().toISOString()
        } as ScheduleExecution;

        const existingIndex = executions.findIndex(e => e.id === newExecution.id);
        if (existingIndex !== -1) {
            executions[existingIndex] = newExecution;
        } else {
            executions.push(newExecution);
        }
        setItems('executions', executions);
        return newExecution;
    },

    // Conversations
    getConversation: async (userId: string): Promise<Conversation | null> => {
        const conversations = getItems<Conversation>('conversations');
        const userConversations = conversations.filter(c => c.user_id === userId);
        if (userConversations.length === 0) return null;
        return userConversations.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())[0];
    },
    saveConversation: async (convData: Partial<Conversation>): Promise<Conversation> => {
        const conversations = getItems<Conversation>('conversations');
        const newConv = {
            ...convData,
            id: convData.id || 'conv-' + Date.now().toString(),
            updated_at: new Date().toISOString(),
            messages: convData.messages || []
        } as Conversation;

        const existingIndex = conversations.findIndex(c => c.id === newConv.id);
        if (existingIndex !== -1) {
            conversations[existingIndex] = { ...conversations[existingIndex], ...convData, updated_at: new Date().toISOString() };
            setItems('conversations', conversations);
            return conversations[existingIndex];
        } else {
            conversations.push(newConv);
        }
        setItems('conversations', conversations);
        return newConv;
    }
};
