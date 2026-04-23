import { useState, useEffect, useRef, useCallback } from 'react';
import {
    BotMessageSquare,
    Keyboard,
    Mic,
    SendHorizontal,
    Loader2,
    Volume2,
    Plus,
    Bot
} from 'lucide-react';
import { localDb } from '../lib/localDb';
import { Header } from '../components/layout/Header';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../hooks/useAuth';
import type { Message } from '../types';


export function InteractiveRobotPage() {
    const { user } = useAuth();
    const { showToast } = useToast();
    const [mode, setMode] = useState<'text' | 'voice'>('text');
    const [input, setInput] = useState('');
    const [messages, setMessages] = useState<Message[]>([]);
    const [isGenerating, setIsGenerating] = useState(false);
    const [conversationId, setConversationId] = useState<string | null>(null);
    const [robotId, setRobotId] = useState<string | null>(null);
    const [isRecording, setIsRecording] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);
    const [lastTranscription, setLastTranscription] = useState('');
    const [isSpeaking, setIsSpeaking] = useState(false);

    const scrollRef = useRef<HTMLDivElement>(null);
    const recognitionRef = useRef<any>(null);
    const timerRef = useRef<any>(null);

    // Fetch initial robot and conversation
    const initialize = useCallback(async () => {
        if (!user) return;

        try {
            const robotData = await localDb.getRobot();
            if (robotData) setRobotId(robotData.id);

            const convData = await localDb.getConversation(user.id);
            if (convData) {
                setConversationId(convData.id);
                setMessages(convData.messages);
                setMode(convData.mode);
            } else {
                const newConv = await localDb.saveConversation({
                    user_id: user.id,
                    robot_id: robotData?.id || null,
                    mode: 'text',
                    messages: []
                });

                if (newConv) {
                    setConversationId(newConv.id);
                }
            }
        } catch (err: any) {
            console.error('Initialization error:', err);
        }
    }, [user]);

    useEffect(() => {
        initialize();
    }, [initialize]);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages, isGenerating]);

    const saveMessages = async (newMessages: Message[]) => {
        if (!conversationId) return;

        await localDb.saveConversation({
            id: conversationId,
            messages: newMessages,
            mode: mode
        });
    };

    const generateResponse = async (userText: string) => {
        setIsGenerating(true);

        // Mock API logic
        setTimeout(() => {
            let responseText = "";
            const lowerText = userText.toLowerCase();

            if (lowerText.includes('battery')) {
                responseText = "Current battery level is 78%. Estimated runtime: 4.2 hours at current load. Charging station ETA if dispatched now: 3 minutes.";
            } else if (lowerText.includes('diagnostic')) {
                responseText = "Running system-wide diagnostics... All core systems nominal. LiDAR signal strength at 98%. Motor temperatures within threshold (42°C). Navigation stack is stable.";
            } else if (lowerText.includes('sensor')) {
                responseText = "Sensor status check: 6/6 sensors active. LiDAR (VLP-16) reporting 20Hz. Front Intel RealSense D435i depth stream is clear. IMU calibration offset < 0.02%.";
            } else if (lowerText.includes('navigate') || lowerText.includes('station')) {
                responseText = "Mapping local path to Station A. Path verified with current safety zones. Ready for dispatch upon your confirmation.";
            } else if (lowerText.includes('emergency') || lowerText.includes('safety')) {
                responseText = "Safety protocols are currently set to 'Standard'. E-Stop is clear. In case of emergency, use the Kill Switch application or physical stop button.";
            } else {
                responseText = "I'm RoboAssistant. I can help you with robot status, navigation, and diagnostics. What would you like to know about our current AMR-X200 mission?";
            }

            const assistantMessage: Message = {
                role: 'assistant',
                content: responseText,
                timestamp: new Date().toISOString()
            };

            setMessages(prev => {
                const updatedMessages = [...prev, assistantMessage];
                saveMessages(updatedMessages);
                return updatedMessages;
            });
            setIsGenerating(false);

            if (mode === 'voice') {
                speak(responseText);
            }
        }, 1500);
    };

    const handleSend = () => {
        if (!input.trim() || isGenerating) return;

        const userMessage: Message = {
            role: 'user',
            content: input.trim(),
            timestamp: new Date().toISOString(),
            mode: 'text'
        };

        setMessages(prev => [...prev, userMessage]);
        setInput('');

        generateResponse(userMessage.content);
    };

    const startNewConversation = async () => {
        if (!user) return;

        const newConv = await localDb.saveConversation({
            user_id: user.id,
            robot_id: robotId || null,
            mode: 'text',
            messages: []
        });

        if (newConv) {
            setConversationId(newConv.id);
            setMessages([]);
            setMode('text');
            showToast('New conversation started', 'info');
        }
    };

    // Voice Mode Implementation
    const speak = (text: string) => {
        if (!window.speechSynthesis) return;

        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utterance);
    };

    const toggleRecording = () => {
        if (isRecording) {
            stopRecording();
        } else {
            startRecording();
        }
    };

    const startRecording = () => {
        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

        if (!SpeechRecognition) {
            showToast('Voice recognition not supported in this browser', 'error');
            return;
        }

        recognitionRef.current = new SpeechRecognition();
        recognitionRef.current.continuous = false;
        recognitionRef.current.interimResults = false;
        recognitionRef.current.lang = 'en-US';

        recognitionRef.current.onstart = () => {
            setIsRecording(true);
            setRecordingTime(0);
            timerRef.current = setInterval(() => {
                setRecordingTime(prev => prev + 1);
            }, 1000);
        };

        recognitionRef.current.onresult = (event: any) => {
            const transcript = event.results[0][0].transcript;
            setLastTranscription(transcript);
            handleVoiceResult(transcript);
        };

        recognitionRef.current.onerror = (event: any) => {
            console.error('Recognition error:', event.error);
            stopRecording();
            if (event.error === 'not-allowed') {
                showToast('Microphone access denied', 'error');
            }
        };

        recognitionRef.current.onend = () => {
            stopRecording();
        };

        recognitionRef.current.start();
    };

    const stopRecording = () => {
        if (recognitionRef.current) {
            recognitionRef.current.stop();
        }
        setIsRecording(false);
        if (timerRef.current) {
            clearInterval(timerRef.current);
        }
    };

    const handleVoiceResult = (text: string) => {
        if (!text.trim()) return;

        const userMessage: Message = {
            role: 'user',
            content: text.trim(),
            timestamp: new Date().toISOString(),
            mode: 'voice'
        };

        setMessages(prev => [...prev, userMessage]);
        generateResponse(text);
    };

    const formatTime = (seconds: number) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    const formatRelativeTime = (timestamp: string) => {
        const date = new Date(timestamp);
        const now = new Date();
        const diff = Math.floor((now.getTime() - date.getTime()) / 1000);

        if (diff < 60) return 'just now';
        if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    const quickActions = [
        "What is my battery level?",
        "Run diagnostics",
        "Show sensor status",
        "Navigate to Station A",
        "Emergency protocols",
        "System health check"
    ];

    return (
        <div className="min-h-screen bg-background text-text flex flex-col h-screen">
            <Header showBack title="Interactive Robot" icon={BotMessageSquare} iconColor="text-purple-400" />

            {/* Mode Selector */}
            <div className="flex justify-center py-4 bg-background/50 backdrop-blur-sm border-b border-border/30">
                <div className="flex p-1 bg-[#111827] border border-[#2a3550] rounded-full relative w-64 h-11 items-center">
                    {/* Sliding active background */}
                    <div
                        className={`absolute top-1 bottom-1 w-[calc(50%-4px)] bg-purple-500 rounded-full transition-all duration-300 ease-out shadow-lg shadow-purple-500/20 ${mode === 'voice' ? 'left-[calc(50%+2px)]' : 'left-1'}`}
                    />

                    <button
                        onClick={() => {
                            setMode('text');
                            if (conversationId) localDb.saveConversation({ id: conversationId, mode: 'text' });
                        }}
                        className={`flex-1 relative z-10 flex items-center justify-center gap-2 text-xs font-mono font-bold transition-colors duration-300 ${mode === 'text' ? 'text-black' : 'text-textMuted hover:text-text'}`}
                    >
                        <Keyboard className="w-4 h-4" />
                        <span>TEXT MODE</span>
                    </button>

                    <button
                        onClick={() => {
                            setMode('voice');
                            if (conversationId) localDb.saveConversation({ id: conversationId, mode: 'voice' });
                        }}
                        className={`flex-1 relative z-10 flex items-center justify-center gap-2 text-xs font-mono font-bold transition-colors duration-300 ${mode === 'voice' ? 'text-black' : 'text-textMuted hover:text-text'}`}
                    >
                        <Mic className="w-4 h-4" />
                        <span>VOICE MODE</span>
                    </button>
                </div>
            </div>

            {/* Chat Display Area */}
            <main className="flex-1 overflow-hidden flex flex-col items-center">
                <div
                    ref={scrollRef}
                    className="flex-1 w-full max-w-3xl overflow-y-auto px-4 py-8 space-y-6 flex flex-col custom-scrollbar"
                >
                    {messages.length === 0 && !isGenerating ? (
                        <div className="flex-1 flex flex-col items-center justify-center opacity-0 animate-fade-in py-12">
                            <div className="w-20 h-20 rounded-3xl bg-purple-500/10 flex items-center justify-center mb-6 border border-purple-500/20">
                                <BotMessageSquare className="w-10 h-10 text-purple-400 opacity-60" />
                            </div>
                            <h3 className="text-lg font-semibold text-text mb-2">Start a conversation with your robot</h3>
                            <p className="text-sm text-textMuted">Choose text or voice mode below to begin interacton.</p>
                        </div>
                    ) : (
                        <>
                            {messages.map((msg, i) => (
                                <div
                                    key={i}
                                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'} animate-fade-up stagger-${(i % 5) + 1}`}
                                >
                                    {msg.role === 'assistant' && (
                                        <div className="flex items-center gap-2 mb-1.5 ml-1">
                                            <Bot className="w-3.5 h-3.5 text-purple-400" />
                                            <span className="text-[10px] font-mono font-bold text-purple-400 uppercase tracking-widest">RoboAssistant</span>
                                            {isSpeaking && i === messages.length - 1 && (
                                                <Volume2 className="w-3 h-3 text-purple-400 animate-pulse" />
                                            )}
                                        </div>
                                    )}

                                    <div className={`
                                        relative px-4 py-3 rounded-2xl max-w-[85%] sm:max-w-[75%] shadow-sm
                                        ${msg.role === 'user'
                                            ? 'bg-purple-500/15 border-l-2 border-purple-500 rounded-br-sm text-text'
                                            : 'bg-[#151d2e] border border-[#2a3550] rounded-bl-sm text-text'}
                                    `}>
                                        {msg.mode === 'voice' && msg.role === 'user' && (
                                            <Mic className="absolute -top-1 -right-1 w-3 h-3 text-purple-400 bg-background rounded-full p-0.5 border border-purple-500/30" />
                                        )}
                                        <p className="text-sm leading-relaxed">{msg.content}</p>
                                    </div>
                                    <span className="text-[10px] font-mono text-textMuted mt-1.5 px-1 uppercase tracking-tight opacity-50">
                                        {formatRelativeTime(msg.timestamp)}
                                    </span>
                                </div>
                            ))}

                            {isGenerating && (
                                <div className="flex flex-col items-start animate-fade-in">
                                    <div className="flex items-center gap-2 mb-1.5 ml-1">
                                        <Bot className="w-3.5 h-3.5 text-purple-400" />
                                        <span className="text-[10px] font-mono font-bold text-purple-400 uppercase tracking-widest">RoboAssistant</span>
                                    </div>
                                    <div className="bg-[#151d2e] border border-[#2a3550] px-4 py-3 rounded-2xl rounded-bl-sm flex gap-1 items-center">
                                        <div className="w-1.5 h-1.5 bg-purple-500/60 rounded-full animate-bounce [animation-delay:-0.3s]" />
                                        <div className="w-1.5 h-1.5 bg-purple-500/60 rounded-full animate-bounce [animation-delay:-0.15s]" />
                                        <div className="w-1.5 h-1.5 bg-purple-500/60 rounded-full animate-bounce" />
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* Bottom Interaction Area */}
                <div className="w-full bg-[#111827] border-t border-border/50 rounded-t-3xl shadow-2xl overflow-hidden transition-all duration-300">
                    {/* Quick Actions */}
                    <div className="px-4 pt-4 pb-2">
                        <div className="max-w-3xl mx-auto flex gap-2 overflow-x-auto pb-2 no-scrollbar scroll-smooth">
                            {quickActions.map((action, i) => (
                                <button
                                    key={i}
                                    onClick={() => {
                                        if (mode === 'text') setInput(action);
                                        else handleVoiceResult(action);
                                    }}
                                    className="whitespace-nowrap px-4 py-2 rounded-full bg-[#1a2234] border border-[#2a3550] text-[11px] font-medium text-textMuted hover:border-purple-500/50 hover:text-purple-400 transition-all active:scale-95"
                                >
                                    {action}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="max-w-3xl mx-auto p-4 md:p-6 pt-2">
                        {mode === 'text' ? (
                            <div className="flex gap-3">
                                <div className="flex-1 relative">
                                    <textarea
                                        rows={1}
                                        value={input}
                                        onChange={(e) => setInput(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && !e.shiftKey) {
                                                e.preventDefault();
                                                handleSend();
                                            }
                                        }}
                                        placeholder="Type a message to your robot..."
                                        className="w-full bg-[#0a0e17] border border-[#2a3550] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 transition-all resize-none max-h-32"
                                    />
                                    <button
                                        onClick={startNewConversation}
                                        className="absolute -top-12 right-0 p-2 text-textMuted hover:text-purple-400 flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider"
                                    >
                                        <Plus className="w-3.5 h-3.5" />
                                        NEW THREAD
                                    </button>
                                </div>
                                <button
                                    disabled={!input.trim() || isGenerating}
                                    onClick={handleSend}
                                    className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all duration-300 ${input.trim() && !isGenerating ? 'bg-purple-500 text-black shadow-lg shadow-purple-500/20 hover:scale-105 active:scale-95 hover:bg-purple-400' : 'bg-[#2a3550] text-textMuted cursor-not-allowed'}`}
                                >
                                    {isGenerating ? <Loader2 className="w-5 h-5 animate-spin" /> : <SendHorizontal className="w-5 h-5" />}
                                </button>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center py-2 relative">
                                <button
                                    onClick={startNewConversation}
                                    className="absolute -top-12 right-0 p-2 text-textMuted hover:text-purple-400 flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider"
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                    NEW THREAD
                                </button>

                                <div className="relative flex items-center justify-center mb-4">
                                    {isRecording && (
                                        <div className="absolute inset-x-[-40px] inset-y-[-40px] pointer-events-none">
                                            <div className="absolute inset-0 rounded-full border border-purple-500/40 animate-ping-slow" />
                                            <div className="absolute inset-[-15px] rounded-full border border-purple-500/20 animate-ping-slow [animation-delay:0.5s]" />
                                            <div className="absolute inset-[-30px] rounded-full border border-purple-500/10 animate-ping-slow [animation-delay:1s]" />
                                        </div>
                                    )}
                                    <button
                                        onClick={toggleRecording}
                                        className={`w-20 h-20 rounded-full flex items-center justify-center border-2 transition-all duration-300 z-10 ${isRecording ? 'bg-purple-500/20 border-purple-500 shadow-[0_0_30px_rgba(167,139,250,0.3)]' : 'bg-[#1a2234] border-[#2a3550] hover:border-purple-500/50 group'}`}
                                    >
                                        {isGenerating ? (
                                            <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
                                        ) : (
                                            <Mic className={`w-8 h-8 transition-colors ${isRecording ? 'text-purple-400' : 'text-textMuted group-hover:text-purple-400'}`} />
                                        )}
                                    </button>
                                </div>

                                <div className="flex flex-col items-center gap-2">
                                    <p className={`text-xs font-mono font-bold uppercase tracking-widest ${isRecording ? 'text-purple-400' : isGenerating ? 'text-text' : 'text-textMuted'}`}>
                                        {isRecording ? 'Listening...' : isGenerating ? 'Processing...' : 'Tap to speak'}
                                    </p>

                                    {isRecording && (
                                        <div className="flex flex-col items-center gap-3 mt-1">
                                            {/* Audio bars animation */}
                                            <div className="flex items-end gap-1 h-5">
                                                {[1, 2, 3, 4, 5].map((i) => (
                                                    <div key={i} className={`w-1 bg-purple-500 rounded-full animate-voice-bar-${i}`} />
                                                ))}
                                            </div>
                                            <span className="text-[11px] font-mono text-textMuted font-bold">{formatTime(recordingTime)}</span>
                                        </div>
                                    )}

                                    {!isRecording && !isGenerating && lastTranscription && (
                                        <p className="text-[11px] text-textMuted italic mt-2 animate-fade-out">
                                            You said: "{lastTranscription}"
                                        </p>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </main>

            <style>{`
                .custom-scrollbar::-webkit-scrollbar { width: 4px; }
                .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
                .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(167, 139, 250, 0.1); border-radius: 20px; }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(167, 139, 250, 0.3); }
                .no-scrollbar::-webkit-scrollbar { display: none; }
                
                @keyframes ping-slow {
                    0% { transform: scale(1); opacity: 0.8; }
                    100% { transform: scale(1.8); opacity: 0; }
                }
                .animate-ping-slow { animation: ping-slow 2s cubic-bezier(0, 0, 0.2, 1) infinite; }
                
                .animate-fade-out { animation: fade-out 5s forwards; }
                @keyframes fade-out { 0% { opacity: 1; } 80% { opacity: 1; } 100% { opacity: 0; } }
                
                .animate-voice-bar-1 { animation: voice-bar 0.5s ease-in-out infinite alternate; }
                .animate-voice-bar-2 { animation: voice-bar 0.7s ease-in-out infinite alternate; }
                .animate-voice-bar-3 { animation: voice-bar 0.4s ease-in-out infinite alternate; }
                .animate-voice-bar-4 { animation: voice-bar 0.8s ease-in-out infinite alternate; }
                .animate-voice-bar-5 { animation: voice-bar 0.6s ease-in-out infinite alternate; }
                
                @keyframes voice-bar {
                    from { height: 4px; }
                    to { height: 20px; }
                }
            `}</style>
        </div>
    );
}
