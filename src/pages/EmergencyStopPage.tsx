import { useEffect, useState, useCallback, useRef } from 'react';
import { OctagonX, RotateCcw, Clock, Shield, ArrowDown, ArrowUp } from 'lucide-react';
import { localDb } from '../lib/localDb';
import { Header } from '../components/layout/Header';
import { Card, Badge, Skeleton } from '../components/ui/Layout';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../hooks/useAuth';

export function EmergencyStopPage() {
    const { user } = useAuth();
    const { showToast } = useToast();
    const [eStop, setEStop] = useState<any>(null);
    const [history, setHistory] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [robotId, setRobotId] = useState<string | null>(null);
    const historyRef = useRef<any[]>([]);

    const fetchData = useCallback(async () => {
        if (!user) return;
        try {
            // Fetch the user's robot first
            const robotData = await localDb.getRobot();
            if (robotData) setRobotId(robotData.id);

            // Fetch history and current state
            const historyData = await localDb.getEmergencyStops(10);

            setEStop(historyData.length > 0 ? historyData[0] : null);
            setHistory(historyData);
            historyRef.current = historyData;
        } catch (err: any) {
            showToast(err.message, 'error');
        } finally {
            setLoading(false);
        }
    }, [user, showToast]);

    useEffect(() => {
        fetchData();

        if (!user) return;

        const handleRealtimeUpdate = (event: Event) => {
            const customEvent = event as CustomEvent;
            const newStop = customEvent.detail;
            setEStop(newStop);
            setHistory(prev => [newStop, ...prev].slice(0, 10));
        };

        window.addEventListener('localdb-estop-updated', handleRealtimeUpdate);

        return () => {
            window.removeEventListener('localdb-estop-updated', handleRealtimeUpdate);
        };
    }, [user, fetchData]);

    const toggleEStop = useCallback(async () => {
        if (!user || !robotId) return;

        const isCurrentlyActive = eStop?.is_active || false;
        const newState = !isCurrentlyActive;

        try {
            const reason = newState ? 'Manual operator intervention' : 'Operator safety clear';

            await localDb.triggerEmergencyStop(robotId, newState, reason);

            if (newState) {
                showToast('EMERGENCY STOP ACTIVATED — Robot halted', 'error');
            } else {
                showToast('Emergency stop released — Robot resuming operations', 'success');
            }
        } catch (err: any) {
            showToast(err.message, 'error');
        }
    }, [user, robotId, eStop, showToast]);

    useEffect(() => {
        const handleKeyPress = (e: KeyboardEvent) => {
            if (e.code === 'Space' && !loading) {
                e.preventDefault();
                const isCurrentlyActive = eStop?.is_active || false;
                if (!isCurrentlyActive) {
                    if (confirm('Trigger System Emergency Stop?')) {
                        toggleEStop();
                    }
                } else {
                    toggleEStop();
                }
            }
        };
        window.addEventListener('keydown', handleKeyPress);
        return () => window.removeEventListener('keydown', handleKeyPress);
    }, [eStop, loading, robotId, toggleEStop]);

    if (loading && !eStop) {
        return (
            <div className="min-h-screen bg-background flex flex-col">
                <Header showBack title="Emergency Stop" icon={OctagonX} iconColor="text-rose-500" />
                <main className="flex-1 max-w-[700px] mx-auto w-full p-6 space-y-8 py-12">
                    <Skeleton className="h-24 w-full rounded-2xl" />
                    <div className="flex justify-center py-12">
                        <Skeleton className="w-52 h-52 rounded-full" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        <Skeleton className="h-44 rounded-2xl" />
                        <Skeleton className="h-44 rounded-2xl" />
                    </div>
                    <Skeleton className="h-64 rounded-2xl" />
                </main>
            </div>
        );
    }

    const isActive = eStop?.is_active || false;

    return (
        <div className={`min-h-screen bg-background flex flex-col transition-all duration-700 ${isActive ? 'ring-inset ring-[12px] md:ring-[20px] ring-rose-500/10' : ''}`}>
            <Header showBack title="Emergency Stop" icon={OctagonX} iconColor="text-rose-500" />

            <main className="flex-1 max-w-[700px] mx-auto w-full p-4 md:p-6 py-8 md:py-12 space-y-8 md:space-y-12 animate-fade-up">
                {/* Status Banner */}
                <Card hover={false} className={`p-6 border-2 transition-all duration-500 ${isActive ? 'bg-rose-500/10 border-rose-500/30' : 'bg-emerald-500/5 border-emerald-500/20'}`}>
                    <div className="flex items-center gap-4">
                        <div className={`w-3.5 h-3.5 rounded-full ${isActive ? 'bg-rose-500 animate-pulse shadow-[0_0_15px_rgba(244,63,94,0.6)]' : 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.3)]'}`} />
                        <div>
                            <h2 className={`text-lg md:text-xl font-mono font-bold tracking-tight uppercase ${isActive ? 'text-rose-400 [text-shadow:0_0_10px_rgba(244,63,94,0.3)]' : 'text-emerald-400'}`}>
                                {isActive ? 'EMERGENCY STOP ACTIVE' : 'System Operational'}
                            </h2>
                            <p className="text-[13px] text-textMuted mt-0.5">
                                {isActive ? 'All robot operations halted' : 'All robot functions are running normally'}
                            </p>
                            {isActive && eStop.triggered_at && (
                                <p className="text-[10px] font-mono text-textMuted/50 mt-2 uppercase tracking-widest">
                                    Triggered at {new Date(eStop.triggered_at).toLocaleTimeString()}
                                </p>
                            )}
                        </div>
                    </div>
                </Card>

                {/* The Big Centerpiece Button */}
                <div className="flex flex-col items-center justify-center relative py-8 md:py-12">
                    {/* Pulsing Outer Ring */}
                    {!isActive ? (
                        <div className="absolute w-[220px] md:w-[240px] h-[220px] md:h-[240px] rounded-full border border-rose-500/30 animate-pulse-gentle" />
                    ) : (
                        <div className="absolute w-[220px] md:w-[240px] h-[220px] md:h-[240px] rounded-full border-2 border-dashed border-rose-500/20 animate-spin-slow" />
                    )}

                    <button
                        onClick={toggleEStop}
                        className={`
                            relative w-48 h-48 md:w-52 md:h-52 rounded-full border-4 flex flex-col items-center justify-center transition-all duration-300 group z-10
                            ${isActive
                                ? 'bg-[#1a1a2e] border-rose-500/50 shadow-[0_0_30px_rgba(244,63,94,0.1)]'
                                : 'bg-rose-500 border-rose-700/50 hover:scale(1.05) shadow-[0_0_40px_rgba(244,63,94,0.3)] hover:shadow-[0_0_60px_rgba(244,63,94,0.5)]'
                            }
                        `}
                    >
                        {isActive ? (
                            <>
                                <RotateCcw className="w-10 h-10 md:w-12 md:h-12 text-emerald-400 mb-2 group-hover:rotate-[-45deg] transition-transform duration-500" />
                                <span className="text-xs md:text-sm font-mono font-bold text-emerald-400">RELEASE</span>
                            </>
                        ) : (
                            <>
                                <OctagonX className="w-14 h-14 md:w-16 md:h-16 text-white mb-2 group-hover:scale-110 transition-transform" />
                                <span className="text-base md:text-lg font-mono font-bold text-white uppercase">E-STOP</span>
                            </>
                        )}

                        {/* Interactive inner shadow */}
                        {!isActive && (
                            <div className="absolute inset-0 rounded-full shadow-[inset_0_0_20px_rgba(0,0,0,0.2)]" />
                        )}
                    </button>
                    <p className="mt-8 md:mt-10 text-[10px] font-mono text-textMuted uppercase tracking-[0.3em] font-bold">
                        {isActive ? 'Safety lock engaged' : 'System Hot-Link Active'}
                    </p>
                </div>

                {/* Sub-Info Action Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6">
                    <Card hover={false} className="p-5 md:p-6 bg-black/20 border-border/30">
                        <h4 className="text-[10px] font-mono font-bold text-rose-400 uppercase tracking-widest mb-5">When Triggered</h4>
                        <ul className="space-y-3.5">
                            {[
                                'Motors — Immediate power cut',
                                'Navigation — All missions aborted',
                                'Movement — Wheels locked',
                                'Sensors — Record black box'
                            ].map((item, i) => (
                                <li key={i} className="flex items-start gap-3">
                                    <div className="w-1.5 h-1.5 rounded-full bg-rose-500/60 mt-1.5 flex-shrink-0" />
                                    <span className="text-[13px] text-textMuted leading-tight">{item}</span>
                                </li>
                            ))}
                        </ul>
                    </Card>

                    <Card hover={false} className="p-5 md:p-6 bg-black/20 border-border/30">
                        <h4 className="text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-widest mb-5">When Released</h4>
                        <ul className="space-y-3.5">
                            {[
                                'Motors — Gradual power restore',
                                'Navigation — Returns to standby',
                                'Movement — Wheels unlocked',
                                'Sensors — Normal operation'
                            ].map((item, i) => (
                                <li key={i} className="flex items-start gap-3">
                                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500/60 mt-1.5 flex-shrink-0" />
                                    <span className="text-[13px] text-textMuted leading-tight">{item}</span>
                                </li>
                            ))}
                        </ul>
                    </Card>
                </div>

                {/* Interactive Event History Log */}
                <Card hover={false} className="bg-black/20 border-border/30">
                    <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <Clock className="w-4 h-4 text-textMuted" />
                            <h3 className="text-xs font-mono font-bold uppercase tracking-widest">Safety Event Log</h3>
                        </div>
                        <Badge type="muted">History Manifest</Badge>
                    </div>

                    <div className="divide-y divide-white/5 max-h-[400px] overflow-y-auto custom-scrollbar">
                        {history.length === 0 ? (
                            <div className="py-16 flex flex-col items-center justify-center text-textMuted/30">
                                <Shield className="w-10 h-10 mb-4 opacity-20" />
                                <p className="text-[10px] font-mono uppercase tracking-[0.2em]">Secure state: No events</p>
                            </div>
                        ) : (
                            history.map((entry) => {
                                const isTrigger = entry.is_active;
                                return (
                                    <div key={entry.id} className="flex items-center justify-between p-4 px-6 hover:bg-white/[0.02] transition-colors">
                                        <div className="flex items-center gap-4">
                                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isTrigger ? 'bg-rose-500/10 text-rose-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
                                                {isTrigger ? <ArrowDown className="w-4 h-4" /> : <ArrowUp className="w-4 h-4" />}
                                            </div>
                                            <div>
                                                <p className={`text-xs font-mono font-bold uppercase tracking-wide ${isTrigger ? 'text-rose-400' : 'text-emerald-400'}`}>
                                                    E-STOP {isTrigger ? 'ACTIVATED' : 'RELEASED'}
                                                </p>
                                                <p className="text-[11px] text-textMuted/60 mt-0.5">{entry.reason || (isTrigger ? 'Manual kill switch' : 'Safety release')}</p>
                                            </div>
                                        </div>
                                        <div className="text-right flex flex-col items-end">
                                            <p className="text-[10px] font-mono text-text uppercase font-bold">
                                                {new Date(entry.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                            </p>
                                            <p className="text-[9px] font-mono text-textMuted uppercase mt-0.5">
                                                {new Date(entry.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                                            </p>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </Card>
            </main>
        </div>
    );
}
