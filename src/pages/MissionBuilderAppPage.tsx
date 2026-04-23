import React, { useState, useRef } from 'react';
import {
    LayoutDashboard, MapPin, Grid, ListTree, FolderHeart,
    Battery, Activity, Clock, Server, Plus, ArrowUp, ArrowDown, Trash2,
    Camera, Mic, Navigation, Play, ServerCog, Droplets, Siren
} from 'lucide-react';
import { Header } from '../components/layout/Header';
import { useToast } from '../components/ui/Toast';
import { Badge, Card, Button } from '../components/ui/Layout';

// Base Interfaces
export interface AppLocation { id: string; name: string; x: number | null; y: number | null; theta: number | null; }
export interface CustomSkill { id: string; baseType: 'Navigate' | 'Capture' | 'Speak' | 'Sanitize' | 'Lights'; name: string; params: Record<string, string | number>; icon: React.ElementType; theme: 'blue' | 'emerald' | 'amber' | 'purple' | 'rose' | 'cyan' | 'red'; }
export interface Mission { id: string; name: string; blocks: CustomSkill[]; timestamp: number; }

export function MissionBuilderAppPage() {
    const { showToast } = useToast();
    const [activeTab, setActiveTab] = useState<'dashboard' | 'locations' | 'skills' | 'builder' | 'saved'>('dashboard');

    const [locations, setLocations] = useState<AppLocation[]>([
        { id: 'l1', name: 'Kitchen', x: 20, y: 30, theta: null },
        { id: 'l2', name: 'Room 1', x: 75, y: 25, theta: null },
        { id: 'l3', name: 'Charging Dock', x: 10, y: 80, theta: null }
    ]);

    const [customSkills, setCustomSkills] = useState<CustomSkill[]>([
        { id: 'c1', baseType: 'Navigate', name: 'Navigate to Kitchen', params: { locationId: 'l1' }, icon: Navigation, theme: 'blue' },
        { id: 'c2', baseType: 'Capture', name: 'Take 4 Photos', params: { count: 4 }, icon: Camera, theme: 'emerald' },
        { id: 'c3', baseType: 'Speak', name: 'Say Hello', params: { text: "Hello Everyone" }, icon: Mic, theme: 'purple' },
        { id: 'c4', baseType: 'Sanitize', name: 'Sanitize for 30s', params: { duration: 30 }, icon: Droplets, theme: 'cyan' },
        { id: 'c5', baseType: 'Lights', name: 'Red Alert Lights', params: { color: 'Red' }, icon: Siren, theme: 'red' },
    ]);

    const [savedMissions, setSavedMissions] = useState<Mission[]>([]);
    const [activeMission, setActiveMission] = useState<Mission | null>(null);
    const [selectedMapUrl, setSelectedMapUrl] = useState<string | null>(null);

    const TABS = [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'locations', label: 'Locations', icon: MapPin },
        { id: 'skills', label: 'Skills', icon: Grid },
        { id: 'builder', label: 'Builder', icon: ListTree },
        { id: 'saved', label: 'Saved', icon: FolderHeart }
    ];

    return (
        <div className="min-h-screen bg-background text-text flex flex-col">
            <Header showBack title="Mission Builder" icon={ServerCog} />

            <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-8 flex flex-col h-full">
                {/* Horizontal Tab Switcher */}
                <div className="flex bg-surface border border-border/50 rounded-xl p-1 mb-6 w-full overflow-x-auto no-scrollbar shadow-sm flex-none">
                    {TABS.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as 'dashboard' | 'locations' | 'skills' | 'builder' | 'saved')}
                            className={`flex flex-1 items-center justify-center gap-2 px-4 md:px-6 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 whitespace-nowrap ${activeTab === tab.id
                                ? 'bg-blue-500/10 text-blue-400 shadow-sm'
                                : 'text-textMuted hover:text-text hover:bg-white/5'
                                }`}
                        >
                            <tab.icon className="w-4 h-4" />
                            <span className="hidden sm:inline">{tab.label}</span>
                        </button>
                    ))}
                </div>

                <div className="flex-1 w-full pb-10">
                    {activeTab === 'dashboard' && <DashboardTab activeMission={activeMission} selectedMapUrl={selectedMapUrl} />}
                    {activeTab === 'locations' && <LocationsTab locations={locations} setLocations={setLocations} selectedMapUrl={selectedMapUrl} setSelectedMapUrl={setSelectedMapUrl} showToast={showToast} />}
                    {activeTab === 'skills' && <SkillsTab locations={locations} customSkills={customSkills} setCustomSkills={setCustomSkills} showToast={showToast} />}
                    {activeTab === 'builder' && <BuilderTab customSkills={customSkills} locations={locations} setSavedMissions={setSavedMissions} setActiveMission={setActiveMission} setActiveTab={setActiveTab} showToast={showToast} selectedMapUrl={selectedMapUrl} />}
                    {activeTab === 'saved' && <SavedTab missions={savedMissions} setActiveMission={setActiveMission} setActiveTab={setActiveTab} />}
                </div>
            </main>
        </div>
    );
}

// ----------------------------------------------------
// Dashboard
// ----------------------------------------------------
function DashboardTab({ activeMission, selectedMapUrl }: { activeMission: Mission | null, selectedMapUrl: string | null }) {
    return (
        <div className="space-y-6 animate-fade-in max-w-5xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card className="p-6" theme="emerald">
                    <div className="flex items-center gap-2 mb-4">
                        <Activity className="w-5 h-5 text-emerald-400" />
                        <span className="text-sm font-mono text-textMuted">Status</span>
                    </div>
                    <div className="font-bold text-2xl">{activeMission ? 'Running' : 'Idle'}</div>
                </Card>
                <Card className="p-6" theme="amber">
                    <div className="flex items-center gap-2 mb-4">
                        <Battery className="w-5 h-5 text-amber-400" />
                        <span className="text-sm font-mono text-textMuted">Battery</span>
                    </div>
                    <div className="font-bold text-2xl">82%</div>
                </Card>
                <Card className="p-6" theme="blue">
                    <div className="flex items-center gap-2 mb-4">
                        <MapPin className="w-5 h-5 text-blue-400" />
                        <span className="text-sm font-mono text-textMuted">Current Run</span>
                    </div>
                    <div className="font-bold text-lg truncate">{activeMission ? activeMission.name : 'None'}</div>
                </Card>
                <Card className="p-6" theme="purple">
                    <div className="flex items-center gap-2 mb-4">
                        <Server className="w-5 h-5 text-purple-400" />
                        <span className="text-sm font-mono text-textMuted">Data Stream</span>
                    </div>
                    <div className="font-bold text-2xl">Active</div>
                </Card>
            </div>

            <Card className="p-6">
                <h3 className="font-mono text-sm text-textMuted mb-4">
                    {activeMission ? 'Executing Mission Map Preview' : 'Idle Dashboard Preview'}
                </h3>
                <div
                    className="w-full bg-[#0a0e17] rounded-xl border border-[#1a2234] relative overflow-hidden flex flex-col"
                    style={{
                        minHeight: '400px',
                        ...(selectedMapUrl ? { backgroundImage: `url(${selectedMapUrl})`, backgroundSize: 'contain', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' } : {})
                    }}
                >
                    {!selectedMapUrl && <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-900 via-[#0a0e17] to-black opacity-80" />}

                    {activeMission ? (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm z-50">
                            <span className="text-blue-500 font-mono font-bold animate-pulse tracking-widest bg-black/60 px-4 py-2 rounded-lg border border-blue-500/50">RUNNING "{activeMission.name}"...</span>
                        </div>
                    ) : !selectedMapUrl ? (
                        <div className="absolute inset-0 flex flex-col items-center justify-center opacity-50 z-10 pointer-events-none">
                            <ListTree className="w-12 h-12 mb-4 text-textMuted" />
                            <span className="text-textMuted font-mono text-sm">No Map Uploaded</span>
                        </div>
                    ) : null}
                </div>
            </Card>
        </div>
    );
}

// ----------------------------------------------------
// Locations Tab
// ----------------------------------------------------
function LocationsTab({ locations, setLocations, selectedMapUrl, setSelectedMapUrl, showToast }: { locations: AppLocation[], setLocations: React.Dispatch<React.SetStateAction<AppLocation[]>>, selectedMapUrl: string | null, setSelectedMapUrl: React.Dispatch<React.SetStateAction<string | null>>, showToast: (title: string, type: 'success' | 'error') => void }) {
    const [selectedLocId, setSelectedLocId] = useState<string | null>(null);
    const [newLocName, setNewLocName] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [customMapUrl, setCustomMapUrl] = useState<string | null>(null);
    const [dragStart, setDragStart] = useState<{ x: number, y: number } | null>(null);

    const MOCK_MAPS = [
        { id: '1', name: 'Office floor 1', url: 'https://placehold.co/1000x800/1a2234/3b82f6?text=Office+Map' },
        { id: '2', name: 'Warehouse', url: 'https://placehold.co/1000x800/2a3550/10b981?text=Warehouse+Map' },
        { id: '3', name: 'Kitchen Area', url: 'https://placehold.co/1000x800/1a2234/f59e0b?text=Kitchen+Map' }
    ];

    const processPGM = async (file: File): Promise<string> => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                try {
                    const buffer = reader.result as ArrayBuffer;
                    const view = new Uint8Array(buffer);
                    let i = 0;

                    const nextString = () => {
                        let str = '';
                        while (i < view.length) {
                            const char = String.fromCharCode(view[i]);
                            if (char === '#') {
                                while (i < view.length && String.fromCharCode(view[i]) !== '\n') i++;
                            } else if (char.trim() === '') {
                                if (str.length > 0) { i++; break; }
                            } else {
                                str += char;
                            }
                            i++;
                        }
                        return str;
                    };

                    const magic = nextString();
                    if (magic !== 'P5' && magic !== 'P2') throw new Error("Only P2 or P5 PGM supported");
                    const width = parseInt(nextString());
                    const height = parseInt(nextString());
                    const maxVal = parseInt(nextString());

                    const canvas = document.createElement('canvas');
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    if (!ctx) throw new Error("Canvas context failed");
                    const imgData = ctx.createImageData(width, height);
                    const data = imgData.data;

                    if (magic === 'P5') {
                        // Next byte exactly aligns with start of binary stream
                        const dataOffset = i;
                        for (let p = 0; p < width * height; p++) {
                            const val = view[dataOffset + p];
                            data[p * 4] = val;
                            data[p * 4 + 1] = val;
                            data[p * 4 + 2] = val;
                            data[p * 4 + 3] = 255;
                        }
                    } else if (magic === 'P2') {
                        for (let p = 0; p < width * height; p++) {
                            const val = parseInt(nextString());
                            const scaled = Math.floor((val / maxVal) * 255);
                            data[p * 4] = scaled;
                            data[p * 4 + 1] = scaled;
                            data[p * 4 + 2] = scaled;
                            data[p * 4 + 3] = 255;
                        }
                    }
                    ctx.putImageData(imgData, 0, 0);
                    resolve(canvas.toDataURL("image/png"));
                } catch (e) { reject(e); }
            };
            reader.readAsArrayBuffer(file);
        });
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            try {
                if (file.name.toLowerCase().endsWith('.pgm')) {
                    const dataUrl = await processPGM(file);
                    setCustomMapUrl(dataUrl);
                    setSelectedMapUrl(dataUrl);
                } else {
                    const reader = new FileReader();
                    reader.onload = (ev) => {
                        const dataUrl = ev.target?.result as string;
                        setCustomMapUrl(dataUrl);
                        setSelectedMapUrl(dataUrl);
                    };
                    reader.readAsDataURL(file);
                }
            } catch (err) {
                console.error("Failed to parse map:", err);
                showToast("Failed to parse map file", "error");
            }
        }
    };

    const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!selectedLocId) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;

        setDragStart({ x, y });
        setLocations(prev => prev.map(loc => loc.id === selectedLocId ? { ...loc, x, y, theta: 0 } : loc));
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!selectedLocId || !dragStart) return;
        const rect = e.currentTarget.getBoundingClientRect();

        // Use raw pixels for arctan so angle is true to screen ratio
        const pixelStartX = (dragStart.x / 100) * rect.width;
        const pixelStartY = (dragStart.y / 100) * rect.height;
        const pixelCurX = e.clientX - rect.left;
        const pixelCurY = e.clientY - rect.top;

        const dy = pixelCurY - pixelStartY;
        const dx = pixelCurX - pixelStartX;
        const theta = Math.atan2(dy, dx);

        setLocations(prev => prev.map(loc => loc.id === selectedLocId ? { ...loc, theta } : loc));
    };

    const handleMouseUp = () => {
        setDragStart(null);
    };

    const addLocation = () => {
        if (!newLocName.trim()) return;
        const newLoc: AppLocation = { id: Math.random().toString(36).substr(2, 9), name: newLocName, x: null, y: null, theta: null };
        setLocations([...locations, newLoc]);
        setSelectedLocId(newLoc.id);
        setNewLocName('');
    };

    return (
        <div className="w-full flex flex-col gap-6 animate-fade-in">
            {/* Top Panel */}
            <div className="w-full flex-shrink-0 flex flex-col gap-4">
                <Card className="p-4 bg-black/20">
                    <h3 className="font-bold text-lg mb-4">Location Roster</h3>
                    <div className="flex gap-2 mb-4">
                        <input
                            placeholder="New location name..."
                            value={newLocName}
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewLocName(e.target.value)}
                            onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => e.key === 'Enter' && addLocation()}
                            className="bg-background border border-[#2a3550] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 flex-1"
                        />
                        <Button icon={Plus} onClick={addLocation}>Add</Button>
                    </div>
                    <div className="space-y-2 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                        {locations.map(loc => (
                            <div
                                key={loc.id}
                                className={`w-full text-left p-2 pl-3 rounded-lg border transition-all text-sm flex justify-between items-center group ${selectedLocId === loc.id ? 'bg-blue-500/10 border-blue-500' : 'bg-surface border-border/50 hover:border-white/20'}`}
                            >
                                <button className="flex-1 flex justify-between items-center text-left focus:outline-none" onClick={() => setSelectedLocId(loc.id)}>
                                    <span className={selectedLocId === loc.id ? 'font-bold text-blue-400' : ''}>{loc.name}</span>
                                    {loc.x !== null ? <Badge type="emerald">Mapped</Badge> : <Badge type="amber">Unmapped</Badge>}
                                </button>

                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setLocations(locations.filter(l => l.id !== loc.id));
                                        if (selectedLocId === loc.id) setSelectedLocId(null);
                                    }}
                                    className="ml-3 p-1.5 text-textMuted hover:text-rose-400 hover:bg-rose-500/10 rounded-lg sm:opacity-0 sm:group-hover:opacity-100 transition-all flex-shrink-0"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        ))}
                    </div>
                </Card>
            </div>

            {/* Bottom Panel - Map */}
            <Card className="w-full p-4 flex flex-col min-h-[600px]">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
                    <div className="flex items-center gap-3 w-full sm:w-auto">
                        <h3 className="font-bold text-base whitespace-nowrap">Load Map:</h3>
                        <div className="flex items-center gap-2 w-full">
                            <select
                                value={selectedMapUrl === customMapUrl && selectedMapUrl ? 'custom' : (selectedMapUrl || '')}
                                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                                    if (e.target.value === 'custom' && customMapUrl) {
                                        setSelectedMapUrl(customMapUrl);
                                    } else {
                                        setSelectedMapUrl(e.target.value);
                                    }
                                }}
                                className="bg-background border border-[#2a3550] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 w-full md:w-48"
                            >
                                <option value="" disabled>Select Map...</option>
                                {customMapUrl && <option value="custom">✓ Custom Uploaded Map</option>}
                                <optgroup label="Default Maps">
                                    {MOCK_MAPS.map(m => (
                                        <option key={m.id} value={m.url}>{m.name}</option>
                                    ))}
                                </optgroup>
                            </select>

                            <button
                                onClick={() => fileInputRef.current?.click()}
                                className="bg-surface border border-[#2a3550] hover:bg-white/5 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap"
                            >
                                📁 Upload Local
                            </button>

                            <input
                                type="file"
                                accept="image/*,.pgm"
                                className="hidden"
                                ref={fileInputRef}
                                onChange={handleFileUpload}
                            />
                        </div>
                    </div>
                    {selectedLocId && (
                        <span className="text-xs font-mono text-amber-400 animate-pulse text-right">Click map to assign.</span>
                    )}
                </div>
                {/* Mock Map Image / Container */}
                <div
                    className={`w-full bg-[#0a0e17] rounded-xl border border-[#1a2234] relative overflow-hidden group ${selectedMapUrl ? (dragStart ? 'cursor-grabbing' : 'cursor-crosshair') : 'cursor-not-allowed opacity-50'}`}
                    onMouseDown={(e) => selectedMapUrl && handleMouseDown(e)}
                    onMouseMove={(e) => selectedMapUrl && handleMouseMove(e)}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseUp}
                    style={{
                        minHeight: '600px',
                        ...(selectedMapUrl ? { backgroundImage: `url(${selectedMapUrl})`, backgroundSize: 'contain', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' } : {})
                    }}
                >
                    {!selectedMapUrl && <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-900 via-[#0a0e17] to-black opacity-80" />}
                    {/* Grid lines */}
                    {!selectedMapUrl && <div className="absolute inset-0" style={{ backgroundImage: 'linear-gradient(#1a2234 1px, transparent 1px), linear-gradient(90deg, #1a2234 1px, transparent 1px)', backgroundSize: '40px 40px' }} />}

                    {!selectedMapUrl && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <span className="text-textMuted font-mono">No Map Selected</span>
                        </div>
                    )}

                    {/* Location Pins */}
                    {locations.filter(l => l.x !== null).map(loc => (
                        <div
                            key={loc.id}
                            className={`absolute transform -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition-all duration-300 ${selectedLocId === loc.id ? 'scale-125 z-10' : 'opacity-60 hover:opacity-100 z-0'}`}
                            style={{ left: `${loc.x}%`, top: `${loc.y}%` }}
                        >
                            {loc.theta !== null ? (
                                <Navigation
                                    fill="currentColor"
                                    className={`w-6 h-6 mb-1 drop-shadow-lg ${selectedLocId === loc.id ? 'text-blue-400' : 'text-textMuted'}`}
                                    style={{ transform: `rotate(${loc.theta + Math.PI / 2}rad)` }}
                                />
                            ) : (
                                <MapPin className={`w-6 h-6 mb-1 drop-shadow-lg ${selectedLocId === loc.id ? 'text-blue-400' : 'text-textMuted'}`} />
                            )}
                            <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-sm border ${selectedLocId === loc.id ? 'border-blue-500/50 text-blue-400 font-bold' : 'border-[#2a3550] text-textMuted max-w-[100px] truncate'}`}>
                                {loc.name}
                            </span>
                        </div>
                    ))}
                </div>
            </Card>
        </div>
    );
}

// ----------------------------------------------------
// Skills Tab
// ----------------------------------------------------
function SkillsTab({ locations, customSkills, setCustomSkills, showToast }: { locations: AppLocation[], customSkills: CustomSkill[], setCustomSkills: React.Dispatch<React.SetStateAction<CustomSkill[]>>, showToast: (title: string, type: 'success' | 'error') => void }) {
    const [selectedBase, setSelectedBase] = useState<'Navigate' | 'Capture' | 'Speak' | 'Sanitize' | 'Lights' | null>(null);
    const [skillName, setSkillName] = useState('');
    const [skillParamStr, setSkillParamStr] = useState('');

    const saveCustomSkill = () => {
        if (!selectedBase || !skillName) return;

        let params: Record<string, string | number> = {};
        if (selectedBase === 'Navigate') params = { locationId: skillParamStr };
        else if (selectedBase === 'Capture') params = { count: parseInt(skillParamStr) || 1 };
        else if (selectedBase === 'Speak') params = { text: skillParamStr || "Hello" };
        else if (selectedBase === 'Sanitize') params = { duration: parseInt(skillParamStr) || 30 };
        else if (selectedBase === 'Lights') params = { color: skillParamStr || "Red" };

        let icon = Navigation;
        let theme: 'blue' | 'emerald' | 'amber' | 'purple' | 'rose' | 'cyan' | 'red' = 'blue';
        if (selectedBase === 'Capture') { icon = Camera; theme = 'emerald'; }
        if (selectedBase === 'Speak') { icon = Mic; theme = 'purple'; }
        if (selectedBase === 'Sanitize') { icon = Droplets; theme = 'cyan'; }
        if (selectedBase === 'Lights') { icon = Siren; theme = 'red'; }

        setCustomSkills((prev: CustomSkill[]) => [...prev, {
            id: 'cs' + Math.random().toString(36).substr(2, 9),
            baseType: selectedBase,
            name: skillName,
            params,
            icon,
            theme
        }]);

        showToast('Skill Saved Successfully', 'success');
        setSelectedBase(null);
        setSkillName('');
        setSkillParamStr('');
    };

    return (
        <div className="w-full flex flex-col gap-6 animate-fade-in">
            {/* Top Panel - Creator */}
            <div className="w-full flex-shrink-0 flex flex-col gap-4">
                <Card className="p-4 bg-black/20">
                    <h3 className="font-bold text-lg mb-4">Create Skill</h3>
                    <div className="space-y-4">
                        <div>
                            <label className="text-xs font-mono text-textMuted uppercase mb-1 block">1. Select Base Skill</label>
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                                {['Navigate', 'Capture', 'Speak', 'Sanitize', 'Lights'].map((type: string) => (
                                    <button
                                        key={type}
                                        onClick={() => {
                                            setSelectedBase(type as 'Navigate' | 'Capture' | 'Speak' | 'Sanitize' | 'Lights');
                                            setSkillName('');
                                            if (type === 'Navigate' && locations.length > 0) setSkillParamStr(locations[0].id);
                                            else if (type === 'Sanitize') setSkillParamStr('30');
                                            else if (type === 'Lights') setSkillParamStr('Red');
                                            else setSkillParamStr('');
                                        }}
                                        className={`p-2 rounded-lg border text-xs font-bold transition-all ${selectedBase === type ? 'bg-blue-500/20 border-blue-500 text-blue-400' : 'bg-surface border-border/50 text-textMuted'}`}
                                    >
                                        {type}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {selectedBase && (
                            <div className="space-y-4 animate-fade-in">
                                <div>
                                    <label className="text-xs font-mono text-textMuted uppercase mb-1 block">2. Configure Details</label>
                                    {selectedBase === 'Navigate' && (
                                        <select
                                            value={skillParamStr}
                                            onChange={e => {
                                                setSkillParamStr(e.target.value);
                                                const locName = locations.find((l: AppLocation) => l.id === e.target.value)?.name;
                                                setSkillName(locName ? `Navigate to ${locName}` : '');
                                            }}
                                            className="w-full bg-background border border-[#2a3550] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                        >
                                            <option value="" disabled>Select a location...</option>
                                            {locations.map((loc: AppLocation) => <option key={loc.id} value={loc.id}>{loc.name}</option>)}
                                        </select>
                                    )}
                                    {selectedBase === 'Capture' && (
                                        <input
                                            type="number"
                                            placeholder="Number of photos..."
                                            value={skillParamStr}
                                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setSkillParamStr(e.target.value); setSkillName(`Take ${e.target.value} Photos`); }}
                                            className="w-full bg-background border border-[#2a3550] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                        />
                                    )}
                                    {selectedBase === 'Speak' && (
                                        <input
                                            placeholder="Text to speak..."
                                            value={skillParamStr}
                                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setSkillParamStr(e.target.value); setSkillName(`Say "${e.target.value}"`); }}
                                            className="w-full bg-background border border-[#2a3550] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                        />
                                    )}
                                    {selectedBase === 'Sanitize' && (
                                        <input
                                            type="number"
                                            placeholder="Duration in seconds..."
                                            value={skillParamStr}
                                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setSkillParamStr(e.target.value); setSkillName(`Sanitize for ${e.target.value}s`); }}
                                            className="w-full bg-background border border-[#2a3550] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                        />
                                    )}
                                    {selectedBase === 'Lights' && (
                                        <select
                                            value={skillParamStr}
                                            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => { setSkillParamStr(e.target.value); setSkillName(`${e.target.value} Alert Lights`); }}
                                            className="w-full bg-background border border-[#2a3550] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                        >
                                            <option value="" disabled>Select a color...</option>
                                            <option value="Red">Red (Danger)</option>
                                            <option value="Yellow">Yellow (Warning)</option>
                                            <option value="Green">Green (Safe)</option>
                                            <option value="Blue">Blue (Info)</option>
                                        </select>
                                    )}
                                </div>

                                <div>
                                    <label className="text-xs font-mono text-textMuted uppercase mb-1 block">3. Skill Name</label>
                                    <input
                                        placeholder="Name your skill..."
                                        value={skillName}
                                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSkillName(e.target.value)}
                                        className="w-full bg-background border border-[#2a3550] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                    />
                                </div>

                                <Button className="w-full bg-blue-500 hover:bg-blue-400 text-black mt-2" onClick={saveCustomSkill} disabled={!skillName}>
                                    Save Custom Skill
                                </Button>
                            </div>
                        )}
                    </div>
                </Card>
            </div>

            {/* Bottom Panel - Custom Skills Inventory */}
            <Card className="w-full p-4 bg-surface max-h-[700px] overflow-y-auto custom-scrollbar">
                <h3 className="font-bold text-base mb-4">Custom Skills Library</h3>
                {customSkills.length === 0 ? (
                    <div className="h-40 flex items-center justify-center text-textMuted text-sm border-2 border-dashed border-[#2a3550] rounded-xl">
                        No custom skills defined. Create one on the left.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {customSkills.map((skill: CustomSkill) => (
                            <div key={skill.id} className="bg-[#0a0e17] border border-[#2a3550] p-4 pr-3 flex items-center gap-3 rounded-xl group hover:border-[#3a4a70] transition-colors">
                                <div className={`w-10 h-10 rounded-lg flex-shrink-0 flex items-center justify-center bg-${skill.theme}-400/10`}>
                                    <skill.icon className={`w-5 h-5 text-${skill.theme}-400`} />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="font-bold text-sm truncate">{skill.name}</div>
                                    <div className="text-[10px] uppercase font-mono text-textMuted">{skill.baseType}</div>
                                </div>

                                <button
                                    onClick={() => {
                                        setCustomSkills(customSkills.filter((s: CustomSkill) => s.id !== skill.id));
                                    }}
                                    className="ml-auto p-2 bg-transparent text-textMuted hover:text-rose-400 hover:bg-rose-500/10 rounded-lg sm:opacity-0 sm:group-hover:opacity-100 transition-all"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </Card>
        </div>
    );
}

// ----------------------------------------------------
// Builder Tab
// ----------------------------------------------------
function BuilderTab({ customSkills, locations, setSavedMissions, setActiveMission, setActiveTab, showToast, selectedMapUrl }: { customSkills: CustomSkill[], locations: AppLocation[], setSavedMissions: React.Dispatch<React.SetStateAction<Mission[]>>, setActiveMission: React.Dispatch<React.SetStateAction<Mission | null>>, setActiveTab: React.Dispatch<React.SetStateAction<'dashboard' | 'locations' | 'skills' | 'builder' | 'saved'>>, showToast: (title: string, type: 'success' | 'error') => void, selectedMapUrl: string | null }) {
    const [timeline, setTimeline] = useState<CustomSkill[]>([]);
    const [missionName, setMissionName] = useState('New Mission Plan');

    const executeAndSaveMission = () => {
        if (timeline.length === 0) return;
        const newMission: Mission = {
            id: 'm' + Date.now(),
            name: missionName,
            blocks: timeline,
            timestamp: Date.now()
        };
        setSavedMissions((prev: Mission[]) => [...prev, newMission]);
        setActiveMission(newMission);
        showToast('Mission Saved & Executing!', 'success');
        setActiveTab('dashboard');
    };

    // Calculate map paths from timeline
    const pathNodes = timeline
        .filter(b => b.baseType === 'Navigate')
        .map(b => locations.find((l: AppLocation) => l.id === b.params.locationId))
        .filter((n): n is AppLocation => !!n);

    return (
        <div className="w-full flex flex-col gap-6 animate-fade-in">
            {/* Top Panel Custom Skills Selection */}
            <div className="w-full flex-shrink-0 flex flex-col gap-4">
                <Card className="p-4 flex flex-col pb-2 pr-2">
                    <h3 className="font-bold mb-4">Add Skills</h3>
                    <div className="flex-1 overflow-x-auto flex gap-4 pb-2 custom-scrollbar">
                        {customSkills.map((skill: CustomSkill) => (
                            <button
                                key={skill.id}
                                onClick={() => setTimeline([...timeline, { ...skill, id: Math.random().toString(36).substring(7) }])}
                                className={`min-w-[200px] flex-shrink-0 text-left p-3 rounded-lg border bg-surface hover:bg-black/40 border-border/50 hover:border-${skill.theme}-500/50 transition-all flex items-center gap-3`}
                            >
                                <div className={`w-8 h-8 rounded-md flex items-center justify-center bg-${skill.theme}-400/10`}>
                                    <skill.icon className={`w-4 h-4 text-${skill.theme}-400`} />
                                </div>
                                <span className="font-bold text-xs flex-1 truncate">{skill.name}</span>
                                <Plus className="w-4 h-4 text-textMuted" />
                            </button>
                        ))}
                        {customSkills.length === 0 && (
                            <p className="text-xs text-textMuted text-center mt-10">No skills available. Create some in the Skills Tab.</p>
                        )}
                    </div>
                </Card>
            </div>

            {/* Middle Panel - Timeline */}
            <div className="w-full flex-shrink-0 flex flex-col gap-4">
                <Card className="max-h-[650px] p-4 bg-black/20 flex flex-col">
                    <div className="flex flex-col mb-4 pb-2 border-b border-[#2a3550] gap-2">
                        <input
                            value={missionName}
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setMissionName(e.target.value)}
                            className="bg-transparent text-xl font-bold font-mono focus:outline-none focus:text-blue-400 placeholder:text-textMuted/50 w-full"
                        />
                        <span className="text-xs text-textMuted whitespace-nowrap">{timeline.length} Actions</span>
                    </div>

                    <div className="flex-1 overflow-y-auto space-y-3 pb-4 px-2 custom-scrollbar">
                        {timeline.length === 0 && (
                            <div className="h-full flex flex-col items-center justify-center text-textMuted border-2 border-dashed border-[#2a3550] rounded-xl p-6">
                                <ListTree className="w-10 h-10 mb-3 opacity-30" />
                                <p className="text-sm">Sequence empty.</p>
                                <p className="text-xs opacity-60">Tap skills on the left to build a sequence.</p>
                            </div>
                        )}
                        {timeline.map((block, idx) => (
                            <div key={block.id} className="bg-[#111827] border border-[#2a3550] rounded-xl p-3 flex items-center gap-3 group animate-fade-in">
                                <div className="text-[10px] text-textMuted font-mono w-4">{idx + 1}.</div>
                                <div className={`w-10 h-10 rounded-lg flex flex-shrink-0 items-center justify-center bg-${block.theme}-400/10`}>
                                    <block.icon className={`w-5 h-5 text-${block.theme}-400`} />
                                </div>
                                <div className="flex-1 truncate">
                                    <div className="font-bold text-sm truncate">{block.name}</div>
                                </div>
                                <div className="flex gap-1">
                                    <button onClick={() => {
                                        if (idx === 0) return;
                                        const t = [...timeline];
                                        [t[idx - 1], t[idx]] = [t[idx], t[idx - 1]];
                                        setTimeline(t);
                                    }} className="p-1.5 text-textMuted hover:text-white disabled:opacity-30"><ArrowUp className="w-4 h-4" /></button>

                                    <button onClick={() => {
                                        if (idx === timeline.length - 1) return;
                                        const t = [...timeline];
                                        [t[idx + 1], t[idx]] = [t[idx], t[idx + 1]];
                                        setTimeline(t);
                                    }} className="p-1.5 text-textMuted hover:text-white disabled:opacity-30"><ArrowDown className="w-4 h-4" /></button>

                                    <button onClick={() => {
                                        setTimeline(timeline.filter((_, i) => i !== idx));
                                    }} className="p-1.5 text-rose-500/50 hover:text-rose-400 bg-transparent hover:bg-rose-500/10 rounded ml-1 transition-colors"><Trash2 className="w-4 h-4" /></button>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="pt-4 flex gap-2">
                        <Button className="w-full bg-emerald-500 hover:bg-emerald-400 text-black shadow-[0_0_15px_rgba(16,185,129,0.3)]" icon={Play} onClick={executeAndSaveMission} disabled={timeline.length === 0}>
                            Execute & Save Mission
                        </Button>
                    </div>
                </Card>
            </div>

            {/* Bottom Panel - Map Visualization */}
            <Card className="w-full p-4 flex flex-col">
                <h3 className="font-bold mb-4">Mission Visualization</h3>
                <div
                    className="w-full bg-[#0a0e17] rounded-xl border border-[#1a2234] relative overflow-hidden flex flex-col"
                    style={{
                        minHeight: '600px',
                        ...(selectedMapUrl ? { backgroundImage: `url(${selectedMapUrl})`, backgroundSize: 'contain', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' } : {})
                    }}
                >
                    {!selectedMapUrl && <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-900 via-[#0a0e17] to-black opacity-80" />}
                    {!selectedMapUrl && <div className="absolute inset-0" style={{ backgroundImage: 'linear-gradient(#1a2234 1px, transparent 1px), linear-gradient(90deg, #1a2234 1px, transparent 1px)', backgroundSize: '40px 40px' }} />}

                    {/* SVG line path connecting navigation points */}
                    <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
                        {pathNodes.length > 1 && pathNodes.map((pn, i) => {
                            if (i === pathNodes.length - 1) return null;
                            const next = pathNodes[i + 1];
                            if (pn.x === null || pn.y === null || next.x === null || next.y === null) return null;
                            return (
                                <line
                                    key={i}
                                    x1={`${pn.x}%`} y1={`${pn.y}%`}
                                    x2={`${next.x}%`} y2={`${next.y}%`}
                                    stroke="#3b82f6" strokeWidth="2" strokeDasharray="4 4"
                                    className="animate-pulse"
                                />
                            );
                        })}
                    </svg>

                    {/* Rendering the points */}
                    {pathNodes.map((pn, i) => {
                        if (pn.x === null || pn.y === null) return null;
                        return (
                            <div
                                key={`pn_${i}_${pn.id}`}
                                className="absolute transform -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-10"
                                style={{ left: `${pn.x}%`, top: `${pn.y}%` }}
                            >
                                <div
                                    className="w-5 h-5 bg-blue-500/20 rounded-full border border-blue-500 flex items-center justify-center shadow-[0_0_15px_rgba(59,130,246,0.5)] bg-black/50 backdrop-blur"
                                    style={{ transform: pn.theta !== null ? `rotate(${pn.theta + Math.PI / 2}rad)` : 'none' }}
                                >
                                    {pn.theta !== null ? (
                                        <Navigation className="w-3 h-3 text-blue-400" fill="currentColor" />
                                    ) : (
                                        <span className="text-[10px] font-bold text-blue-400">{i + 1}</span>
                                    )}
                                </div>
                                <span className="text-[9px] font-mono mt-1 text-blue-300 bg-black/60 px-1 rounded">{pn.name}</span>
                            </div>
                        );
                    })}

                    {pathNodes.length === 0 && (
                        <div className="absolute inset-0 flex items-center justify-center opacity-50 px-6 text-center pointer-events-none">
                            <p className="text-xs text-textMuted font-mono bg-black/50 p-2 rounded">Map preview will appear once Navigate commands are added.</p>
                        </div>
                    )}

                    {!selectedMapUrl && (
                        <div className="absolute inset-x-0 top-[20%] flex items-center justify-center opacity-50 px-6 text-center pointer-events-none">
                            <p className="text-sm font-bold text-amber-400 p-2 bg-black/80 border border-amber-500/50 rounded">No Map Selected. Select a map in Locations Tab.</p>
                        </div>
                    )}
                </div>
            </Card>
        </div>
    );
}

// ----------------------------------------------------
// Saved Tab
// ----------------------------------------------------
function SavedTab({ missions, setActiveMission, setActiveTab }: { missions: Mission[], setActiveMission: React.Dispatch<React.SetStateAction<Mission | null>>, setActiveTab: React.Dispatch<React.SetStateAction<'dashboard' | 'locations' | 'skills' | 'builder' | 'saved'>> }) {
    if (missions.length === 0) {
        return (
            <div className="flex-1 flex flex-col items-center justify-center h-[500px] animate-fade-in opacity-50">
                <FolderHeart className="w-16 h-16 mb-4 text-textMuted" />
                <h3 className="text-xl font-bold text-textMuted">No missions saved yet</h3>
                <p className="text-sm mt-2 text-textMuted">Build and run missions in the Builder to save them.</p>
            </div>
        );
    }
    return (
        <div className="space-y-4 animate-fade-in max-w-4xl mx-auto">
            <h2 className="text-2xl font-bold font-mono mb-6">Execution Log & Library</h2>
            {missions.map(m => (
                <div key={m.id} className="bg-surface border border-[#2a3550] rounded-2xl p-6 flex flex-col sm:flex-row justify-between sm:items-center gap-4 hover:border-blue-500/50 transition-colors">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-bold text-lg">{m.name}</h3>
                            <Badge type="blue">BT Sequence</Badge>
                        </div>
                        <div className="text-sm text-textMuted font-mono flex items-center gap-4">
                            <span className="flex items-center gap-1"><ListTree className="w-4 h-4" /> {m.blocks.length} Steps</span>
                            <span className="flex items-center gap-1"><Clock className="w-4 h-4" /> {new Date(m.timestamp).toLocaleTimeString()}</span>
                        </div>
                    </div>

                    <Button onClick={() => { setActiveMission(m); setActiveTab('dashboard'); }} className="bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 hover:text-emerald-300" icon={Play}>Run Again</Button>
                </div>
            ))}
        </div>
    );
}
