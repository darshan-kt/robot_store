import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Route, Map as MapIcon, Calendar, Clock, Target, List as ListIcon, ShieldAlert } from 'lucide-react';
import { localDb } from '../lib/localDb';
import { Header } from '../components/layout/Header';
import { Card, Badge, Skeleton, EmptyState } from '../components/ui/Layout';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../hooks/useAuth';
import type { Mission, MapData } from '../types';

interface MissionWithMap extends Mission {
    map?: MapData;
    mapImageUrl?: string;
}

function MissionMapPreview({ mission }: { mission: MissionWithMap }) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [mapImage, setMapImage] = useState<HTMLImageElement | null>(null);

    // Load Map Image
    useEffect(() => {
        if (!mission.mapImageUrl) return;
        const img = new Image();
        img.onload = () => setMapImage(img);
        img.src = mission.mapImageUrl;
    }, [mission.mapImageUrl]);

    // Draw on Canvas
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const draw = () => {
            // Clear prior frames
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            // Draw Map Image
            if (mapImage) {
                const scale = Math.min(canvas.width / mapImage.width, canvas.height / mapImage.height);
                const x = (canvas.width / 2) - (mapImage.width / 2) * scale;
                const y = (canvas.height / 2) - (mapImage.height / 2) * scale;
                ctx.drawImage(mapImage, x, y, mapImage.width * scale, mapImage.height * scale);
            }

            // Grid System overlay
            ctx.strokeStyle = 'rgba(244, 114, 182, 0.05)'; // pink-400 slightly visible grid
            ctx.lineWidth = 1;
            for (let i = 0; i < canvas.width; i += 40) {
                ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(canvas.width, i); ctx.stroke();
            }

            // Extract Waypoints (handles JSON type safely by mapping over ANY array-like structure into Waypoints)
            const waypointsList: any[] = Array.isArray(mission.waypoints) ? mission.waypoints : [];

            // Connecting Path
            if (waypointsList.length > 1) {
                ctx.beginPath();
                ctx.moveTo(waypointsList[0].x, waypointsList[0].y);
                for (let i = 1; i < waypointsList.length; i++) {
                    ctx.lineTo(waypointsList[i].x, waypointsList[i].y);
                }
                ctx.strokeStyle = '#f472b6'; // pink-400
                ctx.lineWidth = 2;
                ctx.setLineDash([8, 6]);
                ctx.stroke();
                ctx.setLineDash([]);
            }

            // Waypoint Nodes
            waypointsList.forEach((wp: any) => {
                // Outer Halo
                ctx.beginPath();
                ctx.arc(wp.x, wp.y, 16, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(244, 114, 182, 0.2)';
                ctx.fill();
                ctx.strokeStyle = 'rgba(244, 114, 182, 0.4)';
                ctx.lineWidth = 1;
                ctx.stroke();

                // Orientation Arrow
                if (wp.theta !== undefined) {
                    const arrowLen = 28;
                    const arrowX = wp.x + Math.cos(wp.theta) * arrowLen;
                    const arrowY = wp.y + Math.sin(wp.theta) * arrowLen;

                    ctx.beginPath();
                    ctx.moveTo(wp.x, wp.y);
                    ctx.lineTo(arrowX, arrowY);
                    ctx.strokeStyle = '#f472b6'; // pink-400
                    ctx.lineWidth = 3;
                    ctx.stroke();

                    // Arrowhead
                    ctx.beginPath();
                    ctx.moveTo(arrowX + 6 * Math.cos(wp.theta), arrowY + 6 * Math.sin(wp.theta));
                    ctx.lineTo(arrowX - 8 * Math.cos(wp.theta - Math.PI / 6), arrowY - 8 * Math.sin(wp.theta - Math.PI / 6));
                    ctx.lineTo(arrowX - 8 * Math.cos(wp.theta + Math.PI / 6), arrowY - 8 * Math.sin(wp.theta + Math.PI / 6));
                    ctx.closePath();
                    ctx.fillStyle = '#f472b6';
                    ctx.fill();
                }

                // Solid Core
                ctx.beginPath();
                ctx.arc(wp.x, wp.y, 8, 0, Math.PI * 2);
                ctx.fillStyle = '#f472b6';
                ctx.fill();

                // Identifier
                ctx.fillStyle = '#0f172a'; // slate-900 background
                ctx.font = 'bold 10px monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(wp.order.toString(), wp.x, wp.y);
            });
        };

        // Standard animation loop to ensure resizing and load timing visually update the canvas
        let req = requestAnimationFrame(function loop() {
            draw();
            req = requestAnimationFrame(loop);
        });

        return () => cancelAnimationFrame(req);
    }, [mapImage, mission.waypoints]);

    return (
        <canvas
            ref={canvasRef}
            width={900}
            height={600}
            className="w-full h-full object-contain p-2"
        />
    );
}

export function MissionTrackerPage() {
    const navigate = useNavigate();
    const { showToast } = useToast();
    const { user } = useAuth();

    const [missions, setMissions] = useState<MissionWithMap[]>([]);
    const [loading, setLoading] = useState(true);
    const [expandedMissionId, setExpandedMissionId] = useState<string | null>(null);

    const loadMissionsAndMaps = useCallback(async () => {
        if (!user) return;

        try {
            setLoading(true);

            // 1. Fetch missions
            const allMissions = await localDb.getMissions();
            const filteredMissions = allMissions.filter(m => ['sent', 'completed', 'active'].includes(m.status));

            // 2. Extract unique map IDs
            const mapIds = [...new Set(filteredMissions.map(m => m.map_id).filter(Boolean))] as string[];

            // 3. Fetch related maps
            let mapsMap: Record<string, MapData> = {};
            if (mapIds.length > 0) {
                const allMaps = await localDb.getMaps();
                const matchedMaps = allMaps.filter(m => mapIds.includes(m.id));

                mapsMap = matchedMaps.reduce((acc, map) => {
                    acc[map.id] = map;
                    return acc;
                }, {} as Record<string, MapData>);
            }

            // 4. Resolve Image URLs
            const resolvedMissions: MissionWithMap[] = await Promise.all(
                filteredMissions.map(async (mission) => {
                    const missionWithMap: MissionWithMap = { ...mission };

                    if (mission.map_id && mapsMap[mission.map_id]) {
                        missionWithMap.map = mapsMap[mission.map_id];

                        // Local db stores the data url directly in source
                        if (missionWithMap.map.source) {
                            missionWithMap.mapImageUrl = missionWithMap.map.source;
                        }
                    }
                    return missionWithMap;
                })
            );

            setMissions(resolvedMissions);

        } catch (err: any) {
            showToast(err.message || 'Failed to load missions', 'error');
        } finally {
            setLoading(false);
        }
    }, [user, showToast]);

    useEffect(() => {
        loadMissionsAndMaps();
    }, [loadMissionsAndMaps]);

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString(undefined, {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    const formatTime = (dateString: string) => {
        return new Date(dateString).toLocaleTimeString(undefined, {
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const toggleExpand = (id: string) => {
        setExpandedMissionId(prev => prev === id ? null : id);
    };

    return (
        <div className="min-h-screen bg-background relative isolate">
            <Header showBack backTo="/" title="Mission Tracker" icon={ListIcon} iconColor="text-pink-400" />

            <main className="max-w-7xl mx-auto px-4 md:px-8 py-8 md:py-12">
                <div className="mb-10 animate-fade-up">
                    <h1 className="text-2xl md:text-[28px] font-mono font-bold text-text mb-2">Mission Log</h1>
                    <p className="text-textMuted text-sm md:text-base max-w-2xl leading-relaxed">
                        Track and review historical navigation data, active deployments, and waypoint strategies.
                    </p>
                </div>

                {loading ? (
                    <div className="space-y-4">
                        {[1, 2, 3].map(i => (
                            <Skeleton key={i} className="h-24 w-full rounded-2xl" />
                        ))}
                    </div>
                ) : missions.length === 0 ? (
                    <div className="animate-fade-in">
                        <EmptyState
                            icon={Route}
                            title="No missions recorded"
                            description="You have not deployed any missions from the Route Planner yet."
                            action={<button onClick={() => navigate('/route-planner')} className="px-6 py-2 bg-pink-500 hover:bg-pink-600 text-white font-bold rounded-lg transition-colors">Go to Route Planner</button>}
                        />
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-4 md:gap-6">
                        {missions.map((mission, index) => (
                            <Card
                                key={mission.id}
                                hover={true}
                                className={`flex flex-col overflow-hidden transition-all duration-300 stagger-${(index % 5) + 1} opacity-0 animate-fade-up`}
                            >
                                {/* Summary Bar (Always Visible) */}
                                <div
                                    className="p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer"
                                    onClick={() => toggleExpand(mission.id)}
                                >
                                    <div className="flex items-center gap-4">
                                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0
                                            ${mission.status === 'completed' ? 'bg-emerald-400/10 text-emerald-400' :
                                                mission.status === 'active' ? 'bg-amber-400/10 text-amber-400' :
                                                    'bg-pink-400/10 text-pink-400'}`}
                                        >
                                            <Route className="w-6 h-6" />
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-bold text-text truncate max-w-[250px] md:max-w-xs">{mission.name}</h3>
                                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                                                <Badge type={
                                                    mission.status === 'completed' ? 'emerald' :
                                                        mission.status === 'active' ? 'amber' : 'pink'
                                                }>
                                                    {mission.status.toUpperCase()}
                                                </Badge>
                                                <span className="text-xs text-textMuted font-mono flex items-center gap-1">
                                                    <Target className="w-3 h-3" /> {mission.waypoints?.length || 0} Nodes
                                                </span>
                                                <span className="text-xs text-textMuted flex items-center gap-1">
                                                    <MapIcon className="w-3 h-3" /> {mission.map?.name || 'Unknown Map'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-4 md:gap-6 text-sm">
                                        <div className="flex flex-col items-end gap-1 text-textMuted">
                                            <span className="flex items-center gap-1"><Calendar className="w-4 h-4" /> {formatDate(mission.created_at)}</span>
                                            <span className="flex items-center gap-1 font-mono"><Clock className="w-4 h-4" /> {formatTime(mission.created_at)}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Expanded Detail View */}
                                <div className={`overflow-hidden transition-all duration-500 ease-in-out bg-black/20 ${expandedMissionId === mission.id ? 'max-h-[800px] border-t border-border/50 opacity-100' : 'max-h-0 opacity-0'}`}>
                                    <div className="p-6 flex flex-col lg:flex-row gap-6">

                                        {/* Map Preview */}
                                        <div className="w-full lg:w-1/2 aspect-video bg-black/40 rounded-xl border border-white/5 flex items-center justify-center relative overflow-hidden group">
                                            {mission.mapImageUrl ? (
                                                <MissionMapPreview mission={mission} />
                                            ) : (
                                                <div className="flex flex-col items-center opacity-30">
                                                    <MapIcon className="w-10 h-10 mb-2" />
                                                    <span className="text-xs font-mono uppercase tracking-widest">No Preview</span>
                                                </div>
                                            )}
                                        </div>

                                        {/* Waypoint List */}
                                        <div className="w-full lg:w-1/2 flex flex-col">
                                            <h4 className="text-xs font-mono font-bold uppercase tracking-widest text-textMuted mb-4">Path Manifest</h4>
                                            <div className="bg-black/40 rounded-xl border border-white/5 overflow-hidden flex-1 overflow-y-auto max-h-[300px] custom-scrollbar">
                                                {mission.waypoints && mission.waypoints.length > 0 ? (
                                                    <table className="w-full text-left text-sm whitespace-nowrap">
                                                        <thead className="text-[10px] font-mono uppercase bg-white/5 text-textMuted border-b border-white/5 sticky top-0 backdrop-blur-md">
                                                            <tr>
                                                                <th className="px-4 py-3 font-medium tracking-wider">Order</th>
                                                                <th className="px-4 py-3 font-medium tracking-wider">Label</th>
                                                                <th className="px-4 py-3 font-medium tracking-wider">X Coord</th>
                                                                <th className="px-4 py-3 font-medium tracking-wider">Y Coord</th>
                                                                <th className="px-4 py-3 font-medium tracking-wider">Angle</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-white/5">
                                                            {mission.waypoints.map((wp: any, idx: number) => (
                                                                <tr key={idx} className="hover:bg-white/5 transition-colors group">
                                                                    <td className="px-4 py-3 font-mono font-bold text-pink-400">#{wp.order}</td>
                                                                    <td className="px-4 py-3 font-medium">{wp.label}</td>
                                                                    <td className="px-4 py-3 text-textMuted font-mono group-hover:text-text transition-colors">{wp.x.toFixed(2)}</td>
                                                                    <td className="px-4 py-3 text-textMuted font-mono group-hover:text-text transition-colors">{wp.y.toFixed(2)}</td>
                                                                    <td className="px-4 py-3 text-textMuted font-mono group-hover:text-text transition-colors">{wp.theta !== undefined ? `${(wp.theta * 180 / Math.PI).toFixed(0)}°` : '—'}</td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                ) : (
                                                    <div className="h-full flex flex-col items-center justify-center py-12 text-center opacity-30">
                                                        <ShieldAlert className="w-10 h-10 mb-4 text-pink-400" />
                                                        <p className="text-[10px] uppercase font-mono tracking-widest">No valid waypoints</p>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                    </div>
                                </div>
                            </Card>
                        ))}
                    </div>
                )}
            </main>
        </div>
    );
}
