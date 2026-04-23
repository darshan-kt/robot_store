import React, { useState, useEffect, useRef } from 'react';
import { localDb } from '../lib/localDb';
import {
    CalendarClock, Plus, Calendar, Clock, Map as MapIcon,
    Trash2, ChevronLeft, ChevronRight, Route,
    CheckCircle2, List, Search, Sliders, Copy,
    History
} from 'lucide-react';
import { Header } from '../components/layout/Header';
import { Card, Badge, Button, Skeleton } from '../components/ui/Layout';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../hooks/useAuth';
import type { Waypoint, ScheduledRoute, ScheduleExecution, MapData, Mission } from '../types';

type Mode = 'calendar' | 'create' | 'detail';
type ViewType = 'month' | 'week' | 'day';

export function SchedulerPage() {
    const { showToast } = useToast();
    const { user } = useAuth();

    // UI State
    const [mode, setMode] = useState<Mode>('calendar');
    const [view, setView] = useState<ViewType>('month');
    const [currentDate, setCurrentDate] = useState(new Date());
    const [selectedScheduleId, setSelectedScheduleId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    // Data State
    const [schedules, setSchedules] = useState<ScheduledRoute[]>([]);
    const [executions, setExecutions] = useState<ScheduleExecution[]>([]);
    const [maps, setMaps] = useState<MapData[]>([]);
    const [missions, setMissions] = useState<Mission[]>([]);
    const [showMissionPicker, setShowMissionPicker] = useState(false);

    // Create Wizard State
    const [step, setStep] = useState(1);
    const [newSchedule, setNewSchedule] = useState({
        id: undefined as string | undefined,
        name: '',
        map_id: '',
        schedule_type: 'daily' as 'once' | 'daily' | 'weekly' | 'custom',
        schedule_time: '08:00',
        schedule_date: '',
        priority: 1,
        color: '#14b8a6',
        description: ''
    });
    const [tempWaypoints, setTempWaypoints] = useState<Waypoint[]>([]);
    const [pendingWP, setPendingWP] = useState<{ x: number, y: number } | null>(null);
    const [mousePos, setMousePos] = useState<{ x: number, y: number } | null>(null);
    const [mapImage, setMapImage] = useState<HTMLImageElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        fetchData();
        fetchMaps();
        fetchMissions();
    }, []);

    const fetchMissions = async () => {
        const data = await localDb.getMissions();
        setMissions(data);
    };

    const fetchData = async () => {
        setLoading(true);
        try {
            const [schedulesData, executionsData] = await Promise.all([
                localDb.getSchedules(),
                localDb.getExecutions()
            ]);
            setSchedules(schedulesData);
            setExecutions(executionsData);
        } catch (_err) {
            showToast('Sync failure', 'error');
        } finally {
            setLoading(false);
        }
    };

    const fetchMaps = async () => {
        const mapsData = await localDb.getMaps();
        setMaps(mapsData.filter(m => ['published', 'complete'].includes(m.status)));
    };

    // --- Wizard Helpers ---

    const loadMapAsset = async (map: MapData) => {
        if (!map.source) return;
        const img = new Image();
        try {
            img.src = map.source;
            img.onload = () => setMapImage(img);
        } catch (_err) {
            showToast('Map rendering error', 'error');
        }
    };

    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (step !== 2 || !canvasRef.current) return;
        const rect = canvasRef.current.getBoundingClientRect();
        const scaleX = canvasRef.current.width / rect.width;
        const scaleY = canvasRef.current.height / rect.height;
        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;

        if (!pendingWP) {
            setPendingWP({ x, y });
        } else {
            const theta = Math.atan2(y - pendingWP.y, x - pendingWP.x);
            const newWP: Waypoint = {
                x: pendingWP.x,
                y: pendingWP.y,
                theta,
                order: tempWaypoints.length + 1,
                label: `WP-${tempWaypoints.length + 1}`
            };
            setTempWaypoints([...tempWaypoints, newWP]);
            setPendingWP(null);
        }
    };

    const saveSchedule = async () => {
        if (!user) return;
        try {
            const payload = {
                user_id: user.id,
                name: newSchedule.name,
                map_id: newSchedule.map_id,
                schedule_type: newSchedule.schedule_type,
                schedule_time: newSchedule.schedule_time + (newSchedule.schedule_time.length === 5 ? ':00' : ''),
                schedule_date: newSchedule.schedule_date || null,
                waypoints: tempWaypoints as any,
                priority: newSchedule.priority,
                color: newSchedule.color,
                description: newSchedule.description,
                is_active: true
            };

            let data;

            if (newSchedule.id) {
                // Update — pass id in payload so saveSchedule updates rather than inserts
                data = await localDb.saveSchedule({ ...payload, id: newSchedule.id });
            } else {
                // Insert
                data = await localDb.saveSchedule(payload);
            }

            // Update upcoming execution if new
            if (!newSchedule.id && data) {
                const runAt = new Date();
                const [h, m] = newSchedule.schedule_time.split(':');
                runAt.setHours(parseInt(h), parseInt(m), 0, 0);
                if (runAt < new Date()) runAt.setDate(runAt.getDate() + 1);

                await localDb.saveExecution({
                    scheduled_route_id: data.id,
                    user_id: user.id,
                    scheduled_for: runAt.toISOString(),
                    status: 'pending'
                });
            }

            showToast(newSchedule.id ? 'Schedule updated' : 'Schedule created', 'success');
            setMode('calendar');
            fetchData();
        } catch (err: any) {
            showToast(err.message, 'error');
        }
    };

    const handleEdit = (s: ScheduledRoute) => {
        setNewSchedule({
            id: s.id,
            name: s.name,
            map_id: s.map_id,
            schedule_type: s.schedule_type,
            schedule_time: s.schedule_time.slice(0, 5),
            schedule_date: s.schedule_date || '',
            priority: s.priority,
            color: s.color,
            description: s.description || ''
        });
        setTempWaypoints(s.waypoints);
        setMode('create');
        setStep(3);
        const map = maps.find(m => m.id === s.map_id);
        if (map) loadMapAsset(map);
    };

    const handleDuplicate = (s: ScheduledRoute) => {
        setNewSchedule({
            id: undefined,
            name: `${s.name} (Copy)`,
            map_id: s.map_id,
            schedule_type: s.schedule_type,
            schedule_time: s.schedule_time.slice(0, 5),
            schedule_date: s.schedule_date || '',
            priority: s.priority,
            color: s.color,
            description: s.description || ''
        });
        setTempWaypoints(s.waypoints);
        setMode('create');
        setStep(3);
        const map = maps.find(m => m.id === s.map_id);
        if (map) loadMapAsset(map);
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm('Are you sure you want to delete this schedule?')) return;
        try {
            await localDb.deleteSchedule(id);
            showToast('Schedule deleted', 'success');
            if (selectedScheduleId === id) setSelectedScheduleId(null);
            fetchData();
        } catch (err: any) {
            showToast(err.message, 'error');
        }
    };

    const toggleActive = async (s: ScheduledRoute) => {
        try {
            await localDb.saveSchedule({ ...s, is_active: !s.is_active });
            fetchData();
        } catch (err: any) {
            showToast(err.message, 'error');
        }
    };

    const importMission = (m: Mission) => {
        setTempWaypoints(m.waypoints);
        setShowMissionPicker(false);
        showToast(`Imported ${m.waypoints.length} waypoints`, 'success');
    };

    // --- Canvas Drawing ---
    useEffect(() => {
        if (step !== 2 || !canvasRef.current) return;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let req: number;
        const loop = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            if (mapImage) {
                const scale = Math.min(canvas.width / mapImage.width, canvas.height / mapImage.height);
                const x = (canvas.width / 2) - (mapImage.width / 2) * scale;
                const y = (canvas.height / 2) - (mapImage.height / 2) * scale;
                ctx.drawImage(mapImage, x, y, mapImage.width * scale, mapImage.height * scale);
            }

            // Path
            if (tempWaypoints.length > 1) {
                ctx.beginPath();
                ctx.moveTo(tempWaypoints[0].x, tempWaypoints[0].y);
                tempWaypoints.slice(1).forEach(wp => ctx.lineTo(wp.x, wp.y));
                ctx.strokeStyle = '#14b8a6';
                ctx.lineWidth = 2;
                ctx.setLineDash([5, 5]);
                ctx.stroke();
                ctx.setLineDash([]);
            }

            // Waypoints
            [...tempWaypoints, pendingWP].forEach((wp, i) => {
                if (!wp) return;
                const isPending = i === tempWaypoints.length;
                const theta = isPending && mousePos ? Math.atan2(mousePos.y - wp.y, mousePos.x - wp.x) : (wp as Waypoint).theta;

                ctx.beginPath();
                ctx.arc(wp.x, wp.y, 14, 0, Math.PI * 2);
                ctx.fillStyle = isPending ? 'rgba(20, 184, 166, 0.2)' : 'rgba(20, 184, 166, 0.4)';
                ctx.fill();

                if (theta !== undefined) {
                    const ax = wp.x + Math.cos(theta) * 24;
                    const ay = wp.y + Math.sin(theta) * 24;
                    ctx.beginPath();
                    ctx.moveTo(wp.x, wp.y); ctx.lineTo(ax, ay);
                    ctx.strokeStyle = '#14b8a6'; ctx.lineWidth = 3; ctx.stroke();
                }

                ctx.beginPath();
                ctx.arc(wp.x, wp.y, 7, 0, Math.PI * 2);
                ctx.fillStyle = '#14b8a6';
                ctx.fill();
            });

            req = requestAnimationFrame(loop);
        };
        loop();
        return () => cancelAnimationFrame(req);
    }, [step, mapImage, tempWaypoints, pendingWP, mousePos]);

    // --- Calendar Utils ---
    const getDaysInMonth = (date: Date) => {
        const year = date.getFullYear();
        const month = date.getMonth();
        const first = new Date(year, month, 1).getDay();
        const last = new Date(year, month + 1, 0).getDate();
        const days = [];
        for (let i = 0; i < first; i++) days.push(null);
        for (let i = 1; i <= last; i++) days.push(i);
        return days;
    };

    return (
        <div className="min-h-screen bg-background flex flex-col">
            <Header showBack backTo="/" title="Scheduler" icon={CalendarClock} iconColor="text-teal-400" />

            <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-6 flex flex-col md:flex-row gap-6 relative overflow-hidden">

                {/* Left Sidebar */}
                <aside className="w-full md:w-72 flex flex-col gap-4">
                    <Button
                        variant="primary"
                        icon={Plus}
                        className="bg-teal-500 hover:bg-teal-600 border-teal-500"
                        onClick={() => {
                            setMode('create');
                            setStep(1);
                            setTempWaypoints([]);
                            setNewSchedule({
                                id: undefined,
                                name: '',
                                map_id: '',
                                schedule_type: 'daily',
                                schedule_time: '08:00',
                                schedule_date: '',
                                priority: 1,
                                color: '#14b8a6',
                                description: ''
                            });
                        }}
                    >
                        New Schedule
                    </Button>

                    <Card hover={false} className="flex-1 min-h-[500px] flex flex-col overflow-hidden">
                        <div className="p-4 border-b border-white/5 bg-black/20 flex justify-between items-center">
                            <h3 className="text-sm font-mono font-bold tracking-tight flex items-center gap-2">
                                <List className="w-4 h-4 text-teal-400" />
                                SCHEDULES
                            </h3>
                            <Badge type="teal">{schedules.length}</Badge>
                        </div>

                        <div className="p-3 border-b border-white/5">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-textMuted" />
                                <input className="w-full bg-black/40 border border-white/10 rounded-lg pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-teal-400/30" placeholder="Filter missions..." />
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                            {loading ? [1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full" />) : schedules.map(s => (
                                <div
                                    key={s.id}
                                    onClick={() => setSelectedScheduleId(s.id)}
                                    className={`group cursor-pointer p-3 rounded-xl border transition-all ${selectedScheduleId === s.id ? 'bg-teal-400/10 border-teal-400/30 ring-1 ring-teal-400/20' : 'bg-black/20 border-white/5 hover:border-teal-400/10'}`}
                                >
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="flex items-center gap-2 overflow-hidden">
                                            <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />
                                            <h4 className="font-bold text-sm truncate uppercase tracking-tighter">{s.name}</h4>
                                        </div>
                                        <div
                                            onClick={(e) => { e.stopPropagation(); toggleActive(s); }}
                                            className={`w-8 h-4 rounded-full relative transition-colors cursor-pointer ${s.is_active ? 'bg-teal-500' : 'bg-white/10'}`}
                                        >
                                            <div className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-all ${s.is_active ? 'right-0.5' : 'left-0.5'}`} />
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between text-[10px] font-mono text-textMuted group-hover:text-textMuted/60 transition-colors">
                                        <div className="flex items-center gap-3">
                                            <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {s.schedule_time.slice(0, 5)}</span>
                                            <span className="uppercase">{s.schedule_type}</span>
                                        </div>

                                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleDuplicate(s); }}
                                                className="p-1 hover:text-blue-400 transition-colors"
                                                title="Duplicate Schedule"
                                            >
                                                <Copy className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleEdit(s); }}
                                                className="p-1 hover:text-teal-400 transition-colors"
                                                title="Edit Schedule"
                                            >
                                                <Sliders className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleDelete(s.id); }}
                                                className="p-1 hover:text-rose-500 transition-colors"
                                                title="Delete Schedule"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="p-4 bg-black/40 border-t border-white/5 space-y-3">
                            <div className="flex justify-between text-[10px] font-mono text-textMuted">
                                <span>TODAY SUCCESS RATE</span>
                                <span className="text-teal-400">98%</span>
                            </div>
                            <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                                <div className="h-full bg-teal-400 w-[98%]" />
                            </div>
                        </div>
                    </Card>
                </aside>

                {/* Main Content Area */}
                <div className="flex-1 relative">
                    {mode === 'calendar' && (
                        <Card hover={false} className="h-full flex flex-col overflow-hidden animate-fade-in">
                            {/* Calendar Header */}
                            <div className="p-6 border-b border-white/5 bg-black/20 flex flex-col md:flex-row justify-between items-center gap-4">
                                <div className="flex items-center gap-4">
                                    <h2 className="text-xl font-mono font-bold tracking-widest uppercase">
                                        {currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
                                    </h2>
                                    <div className="flex bg-black/40 border border-white/5 rounded-lg p-1">
                                        <button className="p-1 hover:text-teal-400 transition-colors" onClick={() => setCurrentDate(new Date(currentDate.setMonth(currentDate.getMonth() - 1)))}><ChevronLeft className="w-5 h-5" /></button>
                                        <button className="px-3 text-xs font-mono uppercase hover:text-teal-400 transition-colors" onClick={() => setCurrentDate(new Date())}>Today</button>
                                        <button className="p-1 hover:text-teal-400 transition-colors" onClick={() => setCurrentDate(new Date(currentDate.setMonth(currentDate.getMonth() + 1)))}><ChevronRight className="w-5 h-5" /></button>
                                    </div>
                                </div>
                                <div className="flex bg-black/40 border border-white/5 rounded-lg p-1">
                                    {['Month', 'Week', 'Day'].map(v => (
                                        <button
                                            key={v}
                                            className={`px-4 py-1 text-xs font-mono uppercase rounded-md transition-all ${view === v.toLowerCase() ? 'bg-teal-500 text-white' : 'text-textMuted hover:text-text'}`}
                                            onClick={() => setView(v.toLowerCase() as ViewType)}
                                        >
                                            {v}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Calendar Body (Month View Baseline) */}
                            <div className="flex-1 overflow-auto bg-black/10">
                                <div className="grid grid-cols-7 h-full min-w-[800px]">
                                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                                        <div key={d} className="p-4 border-b border-r border-white/5 text-center text-[10px] font-mono font-bold text-textMuted uppercase bg-black/20">
                                            {d}
                                        </div>
                                    ))}
                                    {getDaysInMonth(currentDate).map((day, i) => {
                                        const isToday = day === new Date().getDate() && currentDate.getMonth() === new Date().getMonth();
                                        return (
                                            <div key={i} className={`min-h-[120px] p-2 border-b border-r border-white/5 relative group hover:bg-white/[0.02] transition-colors`}>
                                                {day && (
                                                    <>
                                                        <span className={`inline-flex items-center justify-center w-7 h-7 text-xs font-mono rounded-lg transition-all ${isToday ? 'bg-teal-500 text-white' : 'text-textMuted group-hover:text-text'}`}>
                                                            {day}
                                                        </span>
                                                        <div className="mt-2 space-y-1">
                                                            {executions.filter(e => {
                                                                const d = new Date(e.scheduled_for);
                                                                return d.getDate() === day && d.getMonth() === currentDate.getMonth();
                                                            }).slice(0, 3).map(exec => (
                                                                <div key={exec.id} className="text-[9px] px-2 py-1 rounded bg-teal-400/10 border border-teal-400/20 text-teal-400 truncate flex items-center gap-1">
                                                                    <div className="w-1 h-1 rounded-full bg-teal-400" />
                                                                    {schedules.find(s => s.id === exec.scheduled_route_id)?.name || 'Task'}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        </Card>
                    )}

                    {mode === 'create' && (
                        <div className="h-full flex flex-col gap-6 animate-fade-in overflow-y-auto pb-20 scroll-smooth">
                            {/* Wizard Progress */}
                            <div className="max-w-3xl mx-auto w-full flex justify-between items-center px-8 relative">
                                <div className="absolute top-1/2 left-8 right-8 h-px bg-white/10 -translate-y-1/2 z-0" />
                                {[1, 2, 3, 4].map(s => (
                                    <div key={s} className={`relative z-10 w-10 h-10 rounded-full border-2 flex items-center justify-center font-bold font-mono text-sm transition-all ${step >= s ? 'bg-teal-500 border-teal-500 text-white shadow-lg shadow-teal-500/20' : 'bg-surface border-white/10 text-textMuted'}`}>
                                        {step > s ? <CheckCircle2 className="w-5 h-5" /> : s}
                                    </div>
                                ))}
                            </div>

                            {/* Step Content */}
                            <div className="flex-1 flex flex-col items-center">
                                {step === 1 && (
                                    <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        <div className="col-span-full border-b border-white/5 pb-4 mb-4">
                                            <h2 className="text-2xl font-bold flex items-center gap-3"><MapIcon className="text-teal-400" /> Pick Your Map</h2>
                                            <p className="text-textMuted text-sm">Select the operational environment for this schedule.</p>
                                        </div>
                                        {maps.map(m => (
                                            <Card
                                                key={m.id}
                                                theme="teal"
                                                onClick={() => { setNewSchedule({ ...newSchedule, map_id: m.id }); setStep(2); loadMapAsset(m); }}
                                                className={`p-6 ${newSchedule.map_id === m.id ? 'ring-2 ring-teal-500' : ''}`}
                                            >
                                                <div className="w-12 h-12 rounded-xl bg-teal-400/10 flex items-center justify-center mb-4"><MapIcon className="w-6 h-6 text-teal-400" /></div>
                                                <h3 className="font-bold mb-1 truncate">{m.name}</h3>
                                                <Badge type="teal">{m.source?.endsWith('.pgm') ? 'Laser Map' : 'Global'}</Badge>
                                            </Card>
                                        ))}
                                    </div>
                                )}

                                {step === 2 && (
                                    <div className="w-full flex flex-col lg:flex-row gap-8">
                                        <Card hover={false} className="flex-1 aspect-video relative overflow-hidden flex items-center justify-center bg-black/40">
                                            <canvas
                                                ref={canvasRef}
                                                width={1200} height={800}
                                                className="max-w-full max-h-full object-contain cursor-crosshair"
                                                onClick={handleCanvasClick}
                                                onMouseMove={(e) => {
                                                    const rect = canvasRef.current!.getBoundingClientRect();
                                                    setMousePos({
                                                        x: (e.clientX - rect.left) * (canvasRef.current!.width / rect.width),
                                                        y: (e.clientY - rect.top) * (canvasRef.current!.height / rect.height)
                                                    });
                                                }}
                                            />
                                            <div className="absolute top-6 left-6 flex items-center gap-3">
                                                <Badge type="teal" className="bg-teal-500/20 py-1.5 px-3 backdrop-blur-md border-teal-500/30">
                                                    {pendingWP ? 'Finalize direction' : 'Click to place waypoint'}
                                                </Badge>
                                            </div>
                                        </Card>
                                        <div className="w-full lg:w-80 flex flex-col gap-4">
                                            <div className="p-4 bg-teal-400/5 rounded-2xl border border-teal-400/10">
                                                <div className="flex justify-between items-center mb-4">
                                                    <h4 className="text-sm font-bold uppercase tracking-widest text-teal-400 flex items-center gap-2">
                                                        <Route className="w-4 h-4" /> Path Detail
                                                    </h4>
                                                    <button
                                                        onClick={() => setShowMissionPicker(!showMissionPicker)}
                                                        className="text-[10px] font-mono text-teal-400 hover:text-teal-300 flex items-center gap-1 border border-teal-400/20 px-2 py-1 rounded bg-teal-400/5 transition-all"
                                                    >
                                                        <History className="w-3 h-3" /> Import Saved
                                                    </button>
                                                </div>

                                                {showMissionPicker ? (
                                                    <div className="space-y-2 max-h-[300px] overflow-y-auto animate-fade-in custom-scrollbar">
                                                        <p className="text-[10px] text-textMuted uppercase font-bold mb-2">Saved Missions for this Map</p>
                                                        {missions.filter(m => m.map_id === newSchedule.map_id).length > 0 ? (
                                                            missions.filter(m => m.map_id === newSchedule.map_id).map(m => (
                                                                <div
                                                                    key={m.id}
                                                                    onClick={() => importMission(m)}
                                                                    className="p-3 bg-black/40 border border-white/5 rounded-xl cursor-pointer hover:border-teal-400/30 transition-all flex justify-between items-center group"
                                                                >
                                                                    <div>
                                                                        <div className="text-xs font-bold truncate max-w-[120px]">{m.name}</div>
                                                                        <div className="text-[9px] text-textMuted">{m.waypoints.length} points</div>
                                                                    </div>
                                                                    <Plus className="w-4 h-4 text-teal-400 opacity-0 group-hover:opacity-100 transition-all" />
                                                                </div>
                                                            ))
                                                        ) : (
                                                            <div className="text-center py-8 text-xs text-textMuted italic bg-black/20 rounded-xl border border-dashed border-white/10">
                                                                No saved missions found for this map.
                                                            </div>
                                                        )}
                                                        <button onClick={() => setShowMissionPicker(false)} className="w-full text-[10px] text-center text-textMuted uppercase py-2 hover:text-text">Cancel</button>
                                                    </div>
                                                ) : (
                                                    <div className="space-y-2 max-h-[300px] overflow-y-auto custom-scrollbar">
                                                        {tempWaypoints.map((wp, idx) => (
                                                            <div key={idx} className="flex items-center justify-between p-3 bg-black/20 rounded-xl border border-white/5 group">
                                                                <div className="flex items-center gap-3">
                                                                    <span className="w-6 h-6 rounded-lg bg-teal-500 flex items-center justify-center text-[10px] font-bold">{idx + 1}</span>
                                                                    <div>
                                                                        <div className="text-[11px] font-bold text-text">WP-{idx + 1}</div>
                                                                        <div className="text-[9px] font-mono text-textMuted">θ: {wp.theta ? (wp.theta * 180 / Math.PI).toFixed(1) : 0}°</div>
                                                                    </div>
                                                                </div>
                                                                <button onClick={() => setTempWaypoints(tempWaypoints.filter((_, i) => i !== idx))} className="opacity-0 group-hover:opacity-100 p-1 text-rose-500 hover:bg-rose-500/10 rounded transition-all"><Trash2 className="w-4 h-4" /></button>
                                                            </div>
                                                        ))}
                                                        {tempWaypoints.length === 0 && <p className="text-xs text-textMuted italic text-center py-8">No points defined yet</p>}
                                                    </div>
                                                )}
                                            </div>
                                            <div className="mt-auto space-y-4 pt-6 text-center">
                                                <Button variant="primary" disabled={tempWaypoints.length < 1} className="w-full bg-teal-500 border-teal-500" onClick={() => setStep(3)}>Define Timing</Button>
                                                <button onClick={() => setStep(1)} className="text-xs text-textMuted uppercase hover:text-text">Change Map</button>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {step === 3 && (
                                    <div className="w-full max-w-xl mx-auto space-y-8 animate-fade-in">
                                        <Card hover={false} className="p-8">
                                            <div className="space-y-6">
                                                <div>
                                                    <label className="block text-xs font-mono font-bold text-teal-400 uppercase tracking-widest mb-3">Mission Name</label>
                                                    <input
                                                        type="text"
                                                        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-teal-400/50"
                                                        value={newSchedule.name}
                                                        onChange={e => setNewSchedule({ ...newSchedule, name: e.target.value })}
                                                        placeholder="e.g. Perimeter Sweep Alpha"
                                                    />
                                                </div>
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div>
                                                        <label className="block text-xs font-mono font-bold text-teal-400 uppercase tracking-widest mb-3">Execute</label>
                                                        <select className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm focus:outline-none appearance-none" value={newSchedule.schedule_type} onChange={e => setNewSchedule({ ...newSchedule, schedule_type: e.target.value as any })}>
                                                            <option value="daily">Daily</option>
                                                            <option value="weekly">Weekly</option>
                                                            <option value="once">Once</option>
                                                        </select>
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs font-mono font-bold text-teal-400 uppercase tracking-widest mb-3">Time (24h)</label>
                                                        <input type="time" className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm focus:outline-none" value={newSchedule.schedule_time} onChange={e => setNewSchedule({ ...newSchedule, schedule_time: e.target.value })} />
                                                    </div>
                                                </div>
                                                <div className="pt-6 border-t border-white/5 flex gap-4">
                                                    <Button variant="outline" className="flex-1" onClick={() => setStep(2)}>Back</Button>
                                                    <Button variant="primary" className="flex-1 bg-teal-500 border-teal-500" onClick={() => setStep(4)}>Review Final</Button>
                                                </div>
                                            </div>
                                        </Card>
                                    </div>
                                )}

                                {step === 4 && (
                                    <div className="w-full max-w-2xl mx-auto text-center space-y-8 animate-fade-in mt-10">
                                        <div className="w-20 h-20 rounded-full bg-teal-400/10 flex items-center justify-center mx-auto mb-4 border border-teal-400/20">
                                            <CheckCircle2 className="w-10 h-10 text-teal-400" />
                                        </div>
                                        <h2 className="text-3xl font-bold tracking-tight">Ready to Automate?</h2>
                                        <Card hover={false} theme="teal" className="p-8 text-left max-w-md mx-auto">
                                            <div className="space-y-4">
                                                <div className="flex justify-between items-center"><span className="text-textMuted text-sm">Mission:</span><span className="font-bold">{newSchedule.name}</span></div>
                                                <div className="flex justify-between items-center"><span className="text-textMuted text-sm">Frequency:</span><Badge type="teal">{newSchedule.schedule_type}</Badge></div>
                                                <div className="flex justify-between items-center"><span className="text-textMuted text-sm">Execution:</span><span className="text-teal-400 font-mono">{newSchedule.schedule_time}</span></div>
                                                <div className="flex justify-between items-center"><span className="text-textMuted text-sm">Path:</span><span>{tempWaypoints.length} waypoints</span></div>
                                            </div>
                                        </Card>
                                        <div className="flex justify-center gap-4 pt-6">
                                            <Button variant="outline" onClick={() => setStep(3)}>Back</Button>
                                            <Button variant="primary" className="px-10 bg-teal-500 border-teal-500 shadow-xl shadow-teal-500/20" onClick={saveSchedule}>Commit Schedule</Button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {mode !== 'calendar' && (
                        <button
                            onClick={() => setMode('calendar')}
                            className="fixed bottom-8 right-8 bg-surface border border-white/10 p-4 rounded-full shadow-2xl hover:-translate-y-1 transition-all z-50 text-teal-400"
                        >
                            <Calendar className="w-6 h-6" />
                        </button>
                    )}
                </div>
            </main>
        </div>
    );
}
