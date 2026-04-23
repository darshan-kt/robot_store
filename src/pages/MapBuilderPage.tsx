import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Map as MapIcon, Plus, Upload, Shield, StopCircle, Trash2, Crosshair, Check } from 'lucide-react';
import { localDb } from '../lib/localDb';
import { Header } from '../components/layout/Header';
import { Card, Badge, Skeleton, Button } from '../components/ui/Layout';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../hooks/useAuth';
import { parsePgmToDataUrl } from '../lib/pgmParser';
import type { MapData, SafetyZone } from '../types';

type ViewState = 'home' | 'build' | 'upload' | 'zones';

export function MapBuilderPage() {
    const [view, setView] = useState<ViewState>('home');
    const { showToast } = useToast();
    const { user } = useAuth();

    // BUILD VIEW STATE
    const [mappingProgress, setMappingProgress] = useState(0);
    const [pointsCount, setPointsCount] = useState(0);
    const buildCanvasRef = useRef<HTMLCanvasElement>(null);

    // UPLOAD VIEW STATE
    const [uploadFile, setUploadFile] = useState<File | null>(null);
    const [isUploading, setIsUploading] = useState(false);

    // ZONES VIEW STATE
    const [maps, setMaps] = useState<MapData[]>([]);
    const [selectedMapId, setSelectedMapId] = useState<string>('');
    const [zones, setZones] = useState<SafetyZone[]>([]);
    const [drawMode, setDrawMode] = useState(false);
    const [currentPolygon, setCurrentPolygon] = useState<{ x: number; y: number }[]>([]);
    const [loadingZones, setLoadingZones] = useState(false);
    const zonesCanvasRef = useRef<HTMLCanvasElement>(null);
    const [mapImage, setMapImage] = useState<HTMLImageElement | null>(null);

    const loadMaps = useCallback(async () => {
        try {
            const data = await localDb.getMaps();
            setMaps(data);
            if (data && data.length > 0 && !selectedMapId) {
                setSelectedMapId(data[0].id);
            }
        } catch (err: any) {
            showToast(err.message || 'Failed to load maps', 'error');
        }
    }, [selectedMapId, showToast]);

    const loadZones = useCallback(async (mapId: string) => {
        if (!mapId) return;
        try {
            setLoadingZones(true);
            const data = await localDb.getSafetyZones(mapId);
            setZones(data);
        } catch (err: any) {
            showToast(err.message || 'Failed to load safety zones', 'error');
        } finally {
            setLoadingZones(false);
        }
    }, [showToast]);

    useEffect(() => {
        if (!selectedMapId || view !== 'zones') {
            setMapImage(null);
            return;
        }

        const map = maps.find(m => m.id === selectedMapId);
        if (map?.source) {
            const img = new Image();
            img.src = map.source;
            img.onload = () => setMapImage(img);
            img.onerror = () => {
                console.error('Failed to load map image:', map.source);
                showToast('Map image asset format unsupported', 'error');
            };
        } else {
            setMapImage(null);
        }
    }, [selectedMapId, maps, view, showToast]);

    useEffect(() => {
        if (view === 'zones') loadMaps();
    }, [view, loadMaps]);

    useEffect(() => {
        if (selectedMapId && view === 'zones') loadZones(selectedMapId);
    }, [selectedMapId, view, loadZones]);

    // SLAM Animation Loop
    useEffect(() => {
        if (view !== 'build') return;

        let animationId: number;
        let progressInterval: number;
        const canvas = buildCanvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let startTime = Date.now();
        let walls: { x: number; y: number }[] = [];

        setMappingProgress(0);
        progressInterval = window.setInterval(() => {
            setMappingProgress(prev => {
                if (prev >= 100) {
                    clearInterval(progressInterval);
                    return 100;
                }
                return prev + (100 / 300);
            });
        }, 100);

        const draw = () => {
            const time = Date.now() - startTime;
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            // Grid
            ctx.strokeStyle = 'rgba(255,255,255,0.03)';
            ctx.lineWidth = 1;
            for (let i = 0; i < canvas.width; i += 20) {
                ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height); ctx.stroke();
            }
            for (let i = 0; i < canvas.height; i += 20) {
                ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(canvas.width, i); ctx.stroke();
            }

            const centerX = canvas.width / 2 + Math.sin(time / 2000) * 50;
            const centerY = canvas.height / 2 + Math.cos(time / 1500) * 50;

            if (Math.random() > 0.3 && walls.length < 5000) {
                const angle = Math.random() * Math.PI * 2;
                const dist = 50 + Math.random() * 150;
                walls.push({
                    x: centerX + Math.cos(angle) * dist,
                    y: centerY + Math.sin(angle) * dist
                });
                setPointsCount(walls.length);
            }

            ctx.fillStyle = '#10b981'; // emerald-400
            walls.forEach(w => ctx.fillRect(w.x, w.y, 2, 2));

            const scanAngle = (time / 500) % (Math.PI * 2);
            ctx.beginPath();
            ctx.moveTo(centerX, centerY);
            ctx.lineTo(centerX + Math.cos(scanAngle) * 200, centerY + Math.sin(scanAngle) * 200);
            ctx.strokeStyle = 'rgba(16, 185, 129, 0.15)';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Robot Dot
            ctx.beginPath();
            ctx.arc(centerX, centerY, 6, 0, Math.PI * 2);
            ctx.fillStyle = '#10b981';
            ctx.fill();

            // Pulse
            const pulseRadius = (time % 2000) / 10;
            ctx.beginPath();
            ctx.arc(centerX, centerY, pulseRadius, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(16, 185, 129, ${Math.max(0, 0.5 - pulseRadius / 200)})`;
            ctx.stroke();

            animationId = requestAnimationFrame(draw);
        };

        draw();
        return () => { cancelAnimationFrame(animationId); clearInterval(progressInterval); };
    }, [view]);

    const stopAndSaveMap = async () => {
        if (!user) return;
        const name = prompt("Enter a unique handle for this map:");
        if (!name) return;

        try {
            await localDb.saveMap({
                name,
                status: 'published',
                resolution: 0.05,
                user_id: user.id
            });
            showToast(`Map "${name}" archived successfully`, 'success');
            setView('home');
        } catch (err: any) {
            showToast(err.message || 'Storage error', 'error');
        }
    };

    const handleFileUpload = async () => {
        if (!uploadFile || !user) return;
        try {
            setIsUploading(true);
            const isPgm = uploadFile.name.toLowerCase().endsWith('.pgm');
            const reader = new FileReader();

            if (isPgm) {
                reader.readAsArrayBuffer(uploadFile);
            } else {
                reader.readAsDataURL(uploadFile);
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

                    await localDb.saveMap({
                        name: uploadFile.name,
                        status: 'published',
                        source: base64Data,
                        user_id: user.id
                    });
                    showToast('Map uploaded and indexed', 'success');
                    setView('home');
                } catch (dbError: any) {
                    showToast(dbError.message || 'Upload failed', 'error');
                } finally {
                    setIsUploading(false);
                }
            };

            reader.onerror = () => {
                showToast('Failed to read file', 'error');
                setIsUploading(false);
            };
        } catch (err: any) {
            showToast(err.message || 'Upload failed', 'error');
            setIsUploading(false);
        }
    };

    // Safety Zones Preview Sync
    useEffect(() => {
        if (view !== 'zones') return;
        const canvas = zonesCanvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const draw = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            // Draw Map Image if available
            if (mapImage) {
                // Center and fit the image
                const scale = Math.min(canvas.width / mapImage.width, canvas.height / mapImage.height);
                const x = (canvas.width / 2) - (mapImage.width / 2) * scale;
                const y = (canvas.height / 2) - (mapImage.height / 2) * scale;
                ctx.drawImage(mapImage, x, y, mapImage.width * scale, mapImage.height * scale);
            }

            // Grid helper
            ctx.strokeStyle = 'rgba(255,255,255,0.02)';
            ctx.lineWidth = 1;
            for (let i = 0; i < canvas.width; i += 40) {
                ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(canvas.width, i); ctx.stroke();
            }

            // Existing Zones
            zones.forEach(zone => {
                const vertices = zone.vertices as any as { x: number, y: number }[];
                if (!vertices || vertices.length < 2) return;
                ctx.beginPath();
                ctx.moveTo(vertices[0].x, vertices[0].y);
                for (let i = 1; i < vertices.length; i++) {
                    ctx.lineTo(vertices[i].x, vertices[i].y);
                }
                ctx.closePath();
                ctx.fillStyle = `${zone.color}25`; // More transparent
                ctx.fill();
                ctx.strokeStyle = zone.color;
                ctx.lineWidth = 2;
                ctx.stroke();
            });

            // Current Drawing
            if (currentPolygon.length > 0) {
                ctx.beginPath();
                ctx.moveTo(currentPolygon[0].x, currentPolygon[0].y);
                for (let i = 1; i < currentPolygon.length; i++) {
                    ctx.lineTo(currentPolygon[i].x, currentPolygon[i].y);
                }
                ctx.strokeStyle = '#fb7185'; // rose-400
                ctx.lineWidth = 2;
                ctx.setLineDash([6, 4]);
                ctx.stroke();
                ctx.setLineDash([]);

                currentPolygon.forEach(pt => {
                    ctx.beginPath();
                    ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
                    ctx.fillStyle = '#fb7185';
                    ctx.fill();
                });
            }
        };

        let req = requestAnimationFrame(function loop() {
            draw();
            req = requestAnimationFrame(loop);
        });
        return () => cancelAnimationFrame(req);
    }, [view, zones, currentPolygon, mapImage]);

    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!drawMode) return;
        const canvas = zonesCanvasRef.current;
        const rect = canvas?.getBoundingClientRect();
        if (!rect || !canvas) return;

        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;

        setCurrentPolygon([...currentPolygon, { x, y }]);
    };

    const closeZone = async () => {
        if (currentPolygon.length < 3) {
            showToast('Need at least 3 vertices', 'info');
            return;
        }
        try {
            const newZone = {
                map_id: selectedMapId,
                name: `Restricted Area ${zones.length + 1}`,
                vertices: currentPolygon as any,
                color: '#f43f5e',
                zone_type: 'no_go'
            };
            const data = await localDb.saveSafetyZone(newZone);

            setZones([...zones, data]);
            setCurrentPolygon([]);
            setDrawMode(false);
            showToast('Safety zone perimeter locked', 'success');
        } catch (err: any) {
            showToast(err.message || 'Db error', 'error');
        }
    };

    const deleteZone = async (id: string) => {
        try {
            await localDb.deleteSafetyZone(id);
            setZones(zones.filter(z => z.id !== id));
            showToast('Zone removed from registry', 'info');
        } catch (err: any) {
            showToast(err.message || 'Delete failed', 'error');
        }
    };

    return (
        <div className="min-h-screen bg-background relative isolate">
            <Header
                showBack={true}
                backTo={view === 'home' ? '/' : undefined}
                onBack={view !== 'home' ? () => setView('home') : undefined}
                title="Map Builder"
                icon={MapIcon}
                iconColor="text-blue-400"
            />

            <main className="max-w-7xl mx-auto px-4 md:px-8 py-8 md:py-12">
                {view === 'home' && (
                    <div className="animate-fade-up">
                        <div className="mb-10">
                            <h1 className="text-2xl md:text-[28px] font-mono font-bold text-text mb-2">Spatial Control Center</h1>
                            <p className="text-textMuted text-sm md:text-base max-w-2xl leading-relaxed">
                                Coordinate environmental mapping and safety perimeter definitions.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                            <ModeCard
                                title="SLAM Generation"
                                desc="Generate new environment models using active robot sensors."
                                icon={Plus}
                                theme="emerald"
                                onClick={() => setView('build')}
                                delay="stagger-1"
                            />
                            <ModeCard
                                title="Import Model"
                                desc="Manually register pre-processed mapping files (YAML/PGM)."
                                icon={Upload}
                                theme="blue"
                                onClick={() => setView('upload')}
                                delay="stagger-2"
                            />
                            <ModeCard
                                title="Safety Registry"
                                desc="Define and manage restricted operation zones on saved maps."
                                icon={Shield}
                                theme="rose"
                                onClick={() => setView('zones')}
                                delay="stagger-3"
                            />
                        </div>
                    </div>
                )}

                {view === 'build' && (
                    <div className="animate-fade-in grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-8">
                        <Card hover={false} className="p-6 flex flex-col justify-center items-center">
                            <div className="w-full flex justify-between items-center mb-6">
                                <h2 className="text-lg font-semibold flex items-center gap-2">
                                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse-status" />
                                    Live SLAM Feed
                                </h2>
                                <Badge type="amber">Active Scan</Badge>
                            </div>
                            <div className="relative border border-border/50 rounded-2xl bg-black/40 w-full max-w-[500px] aspect-square flex items-center justify-center p-1">
                                <canvas ref={buildCanvasRef} width={500} height={500} className="w-full h-full rounded-xl" />
                                <div className="absolute top-6 left-6 flex flex-col gap-1.5 pointer-events-none">
                                    <MetricPill label="Nodes" value={pointsCount} />
                                    <MetricPill label="Res" value="0.05m" />
                                    <MetricPill label="Refresh" value="60Hz" />
                                </div>
                            </div>
                        </Card>

                        <div className="space-y-6">
                            <Card hover={false} className="p-6">
                                <h3 className="text-[10px] font-mono font-bold uppercase tracking-widest text-textMuted mb-6">Internal Registry Status</h3>
                                <div className="space-y-6">
                                    <div>
                                        <div className="flex justify-between text-[10px] font-mono mb-2">
                                            <span className="text-textMuted">Buffer Fill</span>
                                            <span className="text-emerald-400 font-bold">{Math.floor(mappingProgress)}%</span>
                                        </div>
                                        <div className="w-full h-1.5 bg-black/40 rounded-full overflow-hidden border border-white/5">
                                            <div className="h-full bg-emerald-400 transition-all duration-300" style={{ width: `${mappingProgress}%` }} />
                                        </div>
                                    </div>
                                    <Button variant="primary" className="w-full" icon={StopCircle} onClick={stopAndSaveMap}>
                                        Stop & Commit Map
                                    </Button>
                                </div>
                            </Card>
                        </div>
                    </div>
                )}

                {view === 'upload' && (
                    <div className="animate-fade-in max-w-2xl mx-auto py-12">
                        <Card hover={false} className="p-8 md:p-12 text-center">
                            <div className="w-16 h-16 bg-blue-400/10 rounded-2xl flex items-center justify-center mx-auto mb-6">
                                <Upload className="w-8 h-8 text-blue-400" />
                            </div>
                            <h2 className="text-xl font-bold mb-2">Import Spatial Data</h2>
                            <p className="text-sm text-textMuted mb-8">Upload established environment layouts to the central registry.</p>

                            <label className="block border-2 border-dashed border-border/50 hover:border-blue-400/50 cursor-pointer rounded-2xl p-12 transition-all mb-8 bg-black/10 group focus-within:ring-2 focus-within:ring-blue-400/50">
                                <MapIcon className="w-12 h-12 text-textMuted/30 group-hover:text-blue-400/50 transition-colors mx-auto mb-4" />
                                <p className="text-sm text-textMuted group-hover:text-blue-400 transition-colors">
                                    {uploadFile ? uploadFile.name : 'Click to select or drag environment file'}
                                </p>
                                <input type="file" className="hidden" accept=".yaml,.pgm,.json,.png,.jpg,.jpeg,.svg" onChange={(e) => setUploadFile(e.target.files?.[0] || null)} />
                            </label>

                            <div className="flex gap-4">
                                <Button variant="ghost" className="flex-1" onClick={() => setView('home')}>Abort</Button>
                                <Button variant="secondary" className="flex-1" onClick={handleFileUpload} disabled={!uploadFile || isUploading}>
                                    {isUploading ? 'Transferring...' : 'Execute Import'}
                                </Button>
                            </div>
                        </Card>
                    </div>
                )}

                {view === 'zones' && (
                    <div className="animate-fade-in grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8">
                        <Card hover={false} className="p-6 flex flex-col items-center">
                            <div className="w-full flex justify-between items-center mb-6">
                                <h2 className="text-lg font-semibold">Active Layer Editor</h2>
                                <select
                                    className="bg-black/40 border border-border/50 text-text text-xs rounded-lg px-4 py-2 outline-none focus:ring-2 focus:ring-rose-400/50 transition-all font-mono"
                                    value={selectedMapId}
                                    onChange={(e) => setSelectedMapId(e.target.value)}
                                >
                                    <option value="">Select context map...</option>
                                    {maps.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                                </select>
                            </div>

                            <div className={`relative border border-border/50 rounded-2xl bg-black/40 w-full aspect-[4/3] flex items-center justify-center overflow-hidden transition-all ${drawMode ? 'ring-2 ring-rose-500/30' : ''}`} style={{ cursor: drawMode ? 'crosshair' : 'default' }}>
                                <canvas ref={zonesCanvasRef} width={800} height={600} className="w-full h-full" onClick={handleCanvasClick} />
                                {drawMode && (
                                    <div className="absolute top-6 left-6 bg-rose-500 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 shadow-2xl animate-fade-in">
                                        <Crosshair className="w-4 h-4 animate-spin-slow" /> PERIMETER DEF ACTIVE
                                    </div>
                                )}
                            </div>
                        </Card>

                        <div className="space-y-6">
                            <Card hover={false} className="p-6">
                                <h3 className="text-[10px] font-mono font-bold uppercase tracking-widest text-textMuted mb-6">Execution Tools</h3>
                                <div className="space-y-4">
                                    {!drawMode ? (
                                        <Button variant="danger" className="w-full py-4 text-xs tracking-widest" icon={Crosshair} onClick={() => setDrawMode(true)} disabled={!selectedMapId}>
                                            MARK RESTRICTED BOUNDARY
                                        </Button>
                                    ) : (
                                        <>
                                            <Button variant="primary" className="w-full py-4 text-xs tracking-widest" icon={Check} onClick={closeZone}>
                                                FINALIZE POLYGON
                                            </Button>
                                            <Button variant="ghost" className="w-full" onClick={() => { setDrawMode(false); setCurrentPolygon([]); }}>
                                                Cancel Layer
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </Card>

                            <Card hover={false} className="flex-1 flex flex-col min-h-[300px]">
                                <div className="px-6 py-4 border-b border-border/50 bg-black/10">
                                    <h3 className="text-[10px] font-mono font-bold uppercase tracking-widest text-textMuted">Layer Inventory</h3>
                                </div>
                                <div className="p-4 space-y-2 overflow-y-auto max-h-[400px]">
                                    {loadingZones ? (
                                        [1, 2].map(i => <Skeleton key={i} className="h-12 w-full" />)
                                    ) : zones.length === 0 ? (
                                        <div className="py-12 flex flex-col items-center opacity-30">
                                            <Shield className="w-8 h-8 mb-2" />
                                            <p className="text-[10px] uppercase font-mono tracking-widest">No active layers</p>
                                        </div>
                                    ) : (
                                        zones.map((z) => (
                                            <div key={z.id} className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5 group animate-fade-in">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]" />
                                                    <span className="text-xs font-medium text-text">{z.name}</span>
                                                </div>
                                                <button onClick={() => deleteZone(z.id)} className="p-2 text-textMuted hover:text-rose-400 hover:bg-rose-400/10 rounded-lg transition-all opacity-0 group-hover:opacity-100">
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </Card>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}

function ModeCard({ title, desc, icon: Icon, theme, onClick, delay }: any) {
    return (
        <Card theme={theme} onClick={onClick} className={`p-8 md:p-10 flex flex-col items-center text-center group ${delay} opacity-0 animate-fade-up`}>
            <div className={`w-14 h-14 md:w-16 md:h-16 rounded-3xl flex items-center justify-center mb-8 bg-${theme}-400/10 group-hover:scale-110 transition-transform duration-500 shadow-inner`}>
                <Icon className={`w-7 h-7 md:w-8 md:h-8 text-${theme}-400`} />
            </div>
            <h3 className="text-lg md:text-xl font-bold text-text mb-3 group-hover:text-white transition-colors tracking-tight">{title}</h3>
            <p className="text-xs md:text-sm text-textMuted leading-relaxed max-w-[200px]">{desc}</p>
        </Card>
    );
}

function MetricPill({ label, value }: { label: string; value: string | number }) {
    return (
        <div className="bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-lg text-[10px] font-mono border border-white/10 flex items-center gap-2">
            <span className="text-textMuted uppercase">{label}:</span>
            <span className="text-emerald-400 font-bold">{value}</span>
        </div>
    );
}
