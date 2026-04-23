import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Route, Map as MapIcon, Upload, Target, Trash2, Send, CheckCircle2, ChevronRight, X } from 'lucide-react';
import { localDb } from '../lib/localDb';
import { Header } from '../components/layout/Header';
import { Card, Badge, Skeleton, Button, EmptyState } from '../components/ui/Layout';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../hooks/useAuth';
import { parsePgmToDataUrl } from '../lib/pgmParser';
import type { MapData, Waypoint } from '../types';

export function RoutePlannerPage() {
    const navigate = useNavigate();
    const { showToast } = useToast();
    const { user } = useAuth();
    const [step, setStep] = useState<1 | 2>(1);

    // Step 1 State
    const [maps, setMaps] = useState<MapData[]>([]);
    const [loadingMaps, setLoadingMaps] = useState(true);
    const [showMapModal, setShowMapModal] = useState(false);
    const [selectedMap, setSelectedMap] = useState<MapData | null>(null);
    const [isUploading, setIsUploading] = useState(false);

    // Step 2 State
    const [waypoints, setWaypoints] = useState<Waypoint[]>([]);
    const [drawMode, setDrawMode] = useState(false);
    const [missionId, setMissionId] = useState<string | null>(null);
    const [isSending, setIsSending] = useState(false);
    const [sentSuccess, setSentSuccess] = useState(false);
    const [mapImage, setMapImage] = useState<HTMLImageElement | null>(null);
    const [pendingWaypoint, setPendingWaypoint] = useState<{ x: number, y: number } | null>(null);
    const [mousePos, setMousePos] = useState<{ x: number, y: number } | null>(null);

    const canvasRef = useRef<HTMLCanvasElement>(null);

    const fetchMaps = useCallback(async () => {
        try {
            setLoadingMaps(true);
            const data = await localDb.getMaps();
            setMaps(data.filter(m => ['published', 'complete'].includes(m.status)));
        } catch (err: any) {
            showToast(err.message || 'Map index unreachable', 'error');
        } finally {
            setLoadingMaps(false);
        }
    }, [showToast]);

    useEffect(() => {
        fetchMaps();
    }, [fetchMaps]);

    useEffect(() => {
        if (!selectedMap || step !== 2) {
            setMapImage(null);
            return;
        }

        if (selectedMap.source) {
            const img = new Image();
            img.src = selectedMap.source;
            img.onload = () => setMapImage(img);
            img.onerror = () => {
                console.error('Failed to load map image:', selectedMap.source);
                showToast('Map image asset format unsupported', 'error');
            };
        }
    }, [selectedMap, step, showToast]);

    const selectMap = async (map: MapData) => {
        if (!user) return;
        try {
            setSelectedMap(map);
            setShowMapModal(false);
            setStep(2);

            const data = await localDb.saveMission({
                map_id: map.id,
                name: `${map.name} Strategy`,
                status: 'draft',
                waypoints: [],
                user_id: user.id
            });

            if (data) setMissionId(data.id);
            showToast('New mission session initialized', 'info');
        } catch (err: any) {
            showToast(err.message || 'Initialization failed', 'error');
        }
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !user) return;
        try {
            setIsUploading(true);
            const isPgm = file.name.toLowerCase().endsWith('.pgm');
            const reader = new FileReader();

            if (isPgm) {
                reader.readAsArrayBuffer(file);
            } else {
                reader.readAsDataURL(file);
            }

            reader.onload = async () => {
                try {
                    let base64Data = '';
                    if (isPgm) {
                        const buffer = reader.result as ArrayBuffer;
                        base64Data = await parsePgmToDataUrl(buffer);
                    } else {
                        base64Data = reader.result as string;
                    }

                    const newMap = await localDb.saveMap({
                        name: file.name,
                        status: 'published',
                        source: base64Data,
                        user_id: user.id
                    });

                    if (newMap) selectMap(newMap as MapData);
                } catch (dbError: any) {
                    showToast(dbError.message || 'Import failure', 'error');
                } finally {
                    setIsUploading(false);
                }
            };

            reader.onerror = () => {
                showToast('Failed to read file', 'error');
                setIsUploading(false);
            };
        } catch (err: any) {
            showToast(err.message || 'Import failure', 'error');
            setIsUploading(false);
        }
    };

    // Canvas Logic
    useEffect(() => {
        if (step !== 2) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const draw = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            // Draw Map Image if available
            if (mapImage) {
                const scale = Math.min(canvas.width / mapImage.width, canvas.height / mapImage.height);
                const x = (canvas.width / 2) - (mapImage.width / 2) * scale;
                const y = (canvas.height / 2) - (mapImage.height / 2) * scale;
                ctx.drawImage(mapImage, x, y, mapImage.width * scale, mapImage.height * scale);
            }

            // Grid System
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.03)';
            ctx.lineWidth = 1;
            for (let i = 0; i < canvas.width; i += 40) {
                ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(canvas.width, i); ctx.stroke();
            }

            // Connecting Path
            if (waypoints.length > 1) {
                ctx.beginPath();
                ctx.moveTo(waypoints[0].x, waypoints[0].y);
                for (let i = 1; i < waypoints.length; i++) {
                    ctx.lineTo(waypoints[i].x, waypoints[i].y);
                }
                ctx.strokeStyle = '#fbbf24'; // amber-400
                ctx.lineWidth = 2;
                ctx.setLineDash([8, 6]);
                ctx.stroke();
                ctx.setLineDash([]);
            }

            // Waypoint Nodes
            waypoints.forEach((wp) => {
                // Outer Halo
                ctx.beginPath();
                ctx.arc(wp.x, wp.y, 16, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(251, 191, 36, 0.2)';
                ctx.fill();
                ctx.strokeStyle = 'rgba(251, 191, 36, 0.4)';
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
                    ctx.strokeStyle = '#fbbf24'; // amber-400
                    ctx.lineWidth = 3;
                    ctx.stroke();

                    // Arrowhead
                    ctx.beginPath();
                    ctx.moveTo(arrowX + 6 * Math.cos(wp.theta), arrowY + 6 * Math.sin(wp.theta));
                    ctx.lineTo(arrowX - 8 * Math.cos(wp.theta - Math.PI / 6), arrowY - 8 * Math.sin(wp.theta - Math.PI / 6));
                    ctx.lineTo(arrowX - 8 * Math.cos(wp.theta + Math.PI / 6), arrowY - 8 * Math.sin(wp.theta + Math.PI / 6));
                    ctx.closePath();
                    ctx.fillStyle = '#fbbf24';
                    ctx.fill();
                }

                // Solid Core
                ctx.beginPath();
                ctx.arc(wp.x, wp.y, 8, 0, Math.PI * 2);
                ctx.fillStyle = '#fbbf24';
                ctx.fill();

                // Identifier
                ctx.fillStyle = '#0f172a'; // slate-900
                ctx.font = 'bold 10px monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(wp.order.toString(), wp.x, wp.y);
            });

            // Pending Waypoint Preview
            if (pendingWaypoint && mousePos) {
                const x = pendingWaypoint.x;
                const y = pendingWaypoint.y;
                const theta = Math.atan2(mousePos.y - pendingWaypoint.y, mousePos.x - pendingWaypoint.x);

                // Halo
                ctx.beginPath();
                ctx.arc(x, y, 16, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(251, 191, 36, 0.2)';
                ctx.fill();
                ctx.strokeStyle = 'rgba(251, 191, 36, 0.4)';
                ctx.lineWidth = 1;
                ctx.stroke();

                // Arrow
                const arrowLen = 28;
                const arrowX = x + Math.cos(theta) * arrowLen;
                const arrowY = y + Math.sin(theta) * arrowLen;

                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(arrowX, arrowY);
                ctx.strokeStyle = '#fbbf24';
                ctx.lineWidth = 3;
                ctx.stroke();

                ctx.beginPath();
                ctx.moveTo(arrowX + 6 * Math.cos(theta), arrowY + 6 * Math.sin(theta));
                ctx.lineTo(arrowX - 8 * Math.cos(theta - Math.PI / 6), arrowY - 8 * Math.sin(theta - Math.PI / 6));
                ctx.lineTo(arrowX - 8 * Math.cos(theta + Math.PI / 6), arrowY - 8 * Math.sin(theta + Math.PI / 6));
                ctx.closePath();
                ctx.fillStyle = '#fbbf24';
                ctx.fill();

                // Inner Core
                ctx.beginPath();
                ctx.arc(x, y, 8, 0, Math.PI * 2);
                ctx.fillStyle = '#fbbf24';
                ctx.fill();

                // Text
                ctx.fillStyle = '#0f172a';
                ctx.font = 'bold 10px monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText((waypoints.length + 1).toString(), x, y);
            }
        };

        let req = requestAnimationFrame(function loop() {
            draw();
            req = requestAnimationFrame(loop);
        });
        return () => cancelAnimationFrame(req);
    }, [step, waypoints, mapImage, pendingWaypoint, mousePos]);

    const handleCanvasClick = async (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!drawMode) return;
        const canvas = canvasRef.current;
        const rect = canvas?.getBoundingClientRect();
        if (!rect || !canvas) return;

        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;

        if (!pendingWaypoint) {
            setPendingWaypoint({ x, y });
        } else {
            const theta = Math.atan2(y - pendingWaypoint.y, x - pendingWaypoint.x);
            const newWp: Waypoint = { x: pendingWaypoint.x, y: pendingWaypoint.y, theta, order: waypoints.length + 1, label: `WP-${waypoints.length + 1}` };
            const updated = [...waypoints, newWp];
            setWaypoints(updated);
            setPendingWaypoint(null);

            if (missionId) {
                await localDb.saveMission({ id: missionId, waypoints: updated });
            }
        }
    };

    const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!drawMode || !pendingWaypoint) return;
        const canvas = canvasRef.current;
        const rect = canvas?.getBoundingClientRect();
        if (!rect || !canvas) return;

        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;
        setMousePos({ x, y });
    };

    const removeWaypoint = async (idxToRemove: number) => {
        const updated = waypoints.filter((_, idx) => idx !== idxToRemove).map((wp, idx) => ({
            ...wp,
            order: idx + 1,
            label: `WP-${idx + 1}`
        }));
        setWaypoints(updated);
        if (missionId) {
            await localDb.saveMission({ id: missionId, waypoints: updated });
        }
    };

    const clearAll = async () => {
        if (!confirm('Purge all waypoints from current session?')) return;
        setWaypoints([]);
        setPendingWaypoint(null);
        if (missionId) {
            await localDb.saveMission({ id: missionId, waypoints: [] });
        }
    };

    const sendMission = async () => {
        if (waypoints.length === 0 || !missionId) return;
        try {
            setIsSending(true);
            await localDb.updateMissionStatus(missionId, 'sent');

            // Trigger actual API request to FastAPI Bridge on port 8000
            const payload = {
                mission_id: missionId,
                map_id: selectedMap?.id || 'unknown',
                waypoints: waypoints
            };

            const response = await fetch('http://localhost:8000/api/mission', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                console.warn('FastAPI backend unreachable, but saved locally.', await response.text());
                showToast('API unreachable. Local save only.', 'info');
            } else {
                setSentSuccess(true);
                showToast('Navigation Goal Dispatched to API.', 'success');
                setTimeout(() => setSentSuccess(false), 3000);
            }
        } catch (err: any) {
            // Network error = backend offline. Mission was already saved locally.
            const isNetErr = err instanceof TypeError && err.message.toLowerCase().includes('fetch');
            if (isNetErr) {
                showToast('Backend offline — mission saved locally. Start the FastAPI server to send to the real robot.', 'info');
            } else {
                showToast(err.message || 'Telemetry send failed', 'error');
            }
        } finally {
            setIsSending(false);
        }
    };

    return (
        <div className="min-h-screen bg-background relative isolate">
            <Header
                showBack={true}
                backTo={step === 1 ? '/' : undefined}
                onBack={step === 2 ? () => setStep(1) : undefined}
                title="Route Planner"
                icon={Route}
                iconColor="text-amber-400"
            />

            <main className="max-w-7xl mx-auto px-4 md:px-8 py-8 md:py-12">
                {step === 1 && (
                    <div className="animate-fade-up max-w-4xl mx-auto">
                        <div className="mb-10 text-center">
                            <h1 className="text-2xl md:text-[28px] font-mono font-bold text-text mb-2">Initialize Mission Context</h1>
                            <p className="text-textMuted text-sm md:text-base">Define the environment model for path computation.</p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 md:gap-8">
                            <Card theme="amber" onClick={() => setShowMapModal(true)} className="p-8 md:p-10 flex flex-col items-center text-center group stagger-1 opacity-0 animate-fade-up">
                                <div className="w-16 h-16 rounded-3xl flex items-center justify-center bg-amber-400/10 mb-8 group-hover:scale-110 transition-all duration-500">
                                    <MapIcon className="w-8 h-8 text-amber-400" />
                                </div>
                                <h3 className="text-xl font-bold mb-3">Load from Registry</h3>
                                <p className="text-xs text-textMuted leading-relaxed max-w-[240px]">Access verified environment models from the SLAM archive.</p>
                            </Card>

                            <label className="group relative">
                                <Card theme="blue" className="p-8 md:p-10 flex flex-col items-center text-center stagger-2 opacity-0 animate-fade-up">
                                    <div className="w-16 h-16 rounded-3xl flex items-center justify-center bg-blue-400/10 mb-8 group-hover:scale-110 transition-all duration-500">
                                        <Upload className="w-8 h-8 text-blue-400" />
                                    </div>
                                    <h3 className="text-xl font-bold mb-3">{isUploading ? 'Transferring...' : 'Load from device'}</h3>
                                    <p className="text-xs text-textMuted leading-relaxed max-w-[240px]">Broadcast a local map file into the active planning session.</p>
                                    <input type="file" className="hidden" accept=".yaml,.pgm,.json,.png,.jpg,.jpeg,.svg" onChange={handleFileUpload} disabled={isUploading} />
                                </Card>
                            </label>
                        </div>
                    </div>
                )}

                {step === 2 && (
                    <div className="animate-fade-in grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8">
                        {/* Map Interaction Area */}
                        <Card hover={false} className="p-6 flex flex-col overflow-hidden">
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                                <div>
                                    <h2 className="text-lg font-bold text-text truncate max-w-[300px]">{selectedMap?.name}</h2>
                                    <p className="text-[10px] font-mono text-textMuted uppercase tracking-widest">Active Planning Canvas</p>
                                </div>
                                <Button
                                    variant={drawMode ? 'primary' : 'outline'}
                                    onClick={() => {
                                        setDrawMode(!drawMode);
                                        if (drawMode) setPendingWaypoint(null);
                                    }}
                                    className={drawMode ? 'bg-amber-500 hover:bg-amber-600 border-amber-500' : ''}
                                    icon={Target}
                                >
                                    {drawMode ? 'STOP PLACING' : 'PLACE WAYPOINT'}
                                </Button>
                            </div>

                            <div className={`relative border border-border/50 rounded-2xl bg-black/40 flex-1 flex items-center justify-center overflow-hidden min-h-[500px] transition-all ${drawMode ? 'ring-2 ring-amber-400/30' : ''}`} style={{ cursor: drawMode ? (pendingWaypoint ? 'alias' : 'crosshair') : 'default' }}>
                                <canvas
                                    ref={canvasRef}
                                    width={900}
                                    height={600}
                                    className="w-full h-full object-contain"
                                    onClick={handleCanvasClick}
                                    onMouseMove={handleCanvasMouseMove}
                                />

                                {drawMode && (
                                    <div className="absolute top-6 left-1/2 -translate-x-1/2 bg-amber-500 text-background px-4 py-2 rounded-full text-xs font-bold shadow-2xl animate-fade-in flex items-center gap-2">
                                        <div className="w-1.5 h-1.5 bg-background rounded-full animate-pulse" />
                                        {pendingWaypoint ? 'CLICK TO SET ORIENTATION' : 'SELECT POINT ON GRID'}
                                    </div>
                                )}
                            </div>
                        </Card>

                        {/* Path Manifest Sidebar */}
                        <div className="flex flex-col gap-6">
                            <Card hover={false} className="flex-1 flex flex-col overflow-hidden">
                                <div className="px-6 py-4 border-b border-border/50 bg-black/10 flex items-center justify-between">
                                    <h3 className="text-xs font-mono font-bold uppercase tracking-widest text-textMuted">Path Manifest</h3>
                                    <Badge type="amber">{waypoints.length} Nodes</Badge>
                                </div>

                                <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[400px]">
                                    {waypoints.length === 0 ? (
                                        <div className="h-full flex flex-col items-center justify-center py-12 text-center opacity-30">
                                            <Target className="w-10 h-10 mb-4" />
                                            <p className="text-[10px] uppercase font-mono tracking-widest">No nodes registered</p>
                                        </div>
                                    ) : (
                                        waypoints.map((wp, idx) => (
                                            <div key={idx} className="bg-black/20 border border-white/5 rounded-xl p-4 flex items-center justify-between group animate-fade-in">
                                                <div className="flex items-center gap-4">
                                                    <div className="w-8 h-8 rounded-lg bg-amber-400/10 text-amber-400 text-xs font-bold flex items-center justify-center border border-amber-400/20 shadow-inner">
                                                        {wp.order}
                                                    </div>
                                                    <div>
                                                        <p className="text-xs font-bold text-text uppercase tracking-tight">{wp.label}</p>
                                                        <p className="text-[10px] font-mono text-textMuted mt-0.5">
                                                            X:{wp.x.toFixed(1)} / Y:{wp.y.toFixed(1)} {wp.theta !== undefined && `/ θ:${(wp.theta * 180 / Math.PI).toFixed(0)}°`}
                                                        </p>
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => removeWaypoint(idx)}
                                                    className="p-2 text-textMuted hover:text-rose-400 hover:bg-rose-400/10 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                                                    aria-label="Remove node"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        ))
                                    )}
                                </div>

                                <div className="p-6 border-t border-border/50 bg-black/10 space-y-4">
                                    {waypoints.length > 0 && (
                                        <Button variant="outline" className="w-full text-xs" onClick={clearAll}>
                                            PURGE MANIFEST
                                        </Button>
                                    )}
                                    <Button
                                        variant="secondary"
                                        className={`w-full py-4 tracking-widest font-bold ${sentSuccess ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/50' : ''}`}
                                        disabled={waypoints.length === 0 || isSending || sentSuccess}
                                        onClick={sendMission}
                                        icon={sentSuccess ? CheckCircle2 : Send}
                                    >
                                        {sentSuccess ? 'TELEMETRY CONFIRMED' : isSending ? 'TRANSMITTING...' : 'INITIATE NAVIGATION'}
                                    </Button>
                                </div>
                            </Card>
                        </div>
                    </div>
                )}
            </main>

            {/* Map Inventory Modal */}
            {showMapModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-6 animate-fade-in">
                    <Card hover={false} className="w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
                        <div className="px-8 py-6 border-b border-border/50 flex items-center justify-between bg-black/30">
                            <h3 className="text-lg font-bold">Select SLAM Archive</h3>
                            <button onClick={() => setShowMapModal(false)} className="p-2 -mr-2 text-textMuted hover:text-text transition-colors"><X className="w-5 h-5" /></button>
                        </div>
                        <div className="p-4 overflow-y-auto flex-1 custom-scrollbar">
                            {loadingMaps ? (
                                <div className="space-y-3">
                                    {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-20 w-full rounded-2xl" />)}
                                </div>
                            ) : maps.length === 0 ? (
                                <EmptyState
                                    icon={MapIcon}
                                    title="Archive Exhausted"
                                    description="No validated environment models were found in the registry."
                                    action={<Button variant="outline" onClick={() => navigate('/map-builder')}>Go Generate Map</Button>}
                                />
                            ) : (
                                <div className="space-y-3 p-2">
                                    {maps.map(m => (
                                        <div
                                            key={m.id}
                                            onClick={() => selectMap(m)}
                                            className="p-5 border border-white/5 bg-white/5 hover:border-amber-400/50 hover:bg-amber-400/5 rounded-2xl cursor-pointer transition-all flex items-center justify-between group"
                                        >
                                            <div className="flex flex-col gap-1">
                                                <span className="font-bold text-text group-hover:text-amber-400 transition-colors">{m.name}</span>
                                                <div className="flex items-center gap-3">
                                                    <Badge type="amber">RES: {m.resolution}m</Badge>
                                                    <span className="text-[10px] text-textMuted font-mono">
                                                        {new Date(m.created_at).toLocaleDateString()}
                                                    </span>
                                                </div>
                                            </div>
                                            <ChevronRight className="w-5 h-5 text-textMuted group-hover:text-amber-400 transition-transform group-hover:translate-x-1" />
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </Card>
                </div>
            )}
        </div>
    );
}
