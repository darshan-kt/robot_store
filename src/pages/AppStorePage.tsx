import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LayoutDashboard, Map as MapIcon, Route, ArrowRight, OctagonX, BotMessageSquare, CalendarClock, Smartphone } from 'lucide-react';
import { Header } from '../components/layout/Header';
import { Card, Badge, Skeleton } from '../components/ui/Layout';

export function AppStorePage() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Simulate loading for animations
        const timer = setTimeout(() => setLoading(false), 800);
        return () => clearTimeout(timer);
    }, []);

    const apps = [
        {
            id: 'dashboard',
            title: 'Dashboard',
            icon: LayoutDashboard,
            theme: 'emerald' as const,
            tag: 'Core',
            description: 'Robot info, sensors, configuration & system monitoring',
            version: 'v3.1.2',
            path: '/dashboard'
        },
        {
            id: 'map-builder',
            title: 'Map Builder',
            icon: MapIcon,
            theme: 'blue' as const,
            tag: 'Navigation',
            description: 'Build, upload & manage maps with safety zone editing',
            version: 'v2.0.8',
            path: '/map-builder'
        },
        {
            id: 'route-planner',
            title: 'Route Planner',
            icon: Route,
            theme: 'amber' as const,
            tag: 'Navigation',
            description: 'Load maps, set waypoints & send navigation missions',
            version: 'v1.5.3',
            path: '/route-planner'
        },
        {
            id: 'mission-tracker',
            title: 'Mission Tracker',
            icon: Route, // using Route or List icon
            theme: 'pink' as const,
            tag: 'Logs',
            description: 'Track and review historical navigation routes and deployments',
            version: 'v1.0.0',
            path: '/mission-tracker'
        },
        {
            id: 'scheduler',
            title: 'Scheduler',
            icon: CalendarClock,
            theme: 'teal' as const,
            tag: 'Automation',
            description: 'Schedule and automate navigation routes on a timeline',
            version: 'v1.0.0',
            path: '/scheduler'
        },
        {
            id: 'emergency-stop',
            title: 'Emergency Stop',
            icon: OctagonX,
            theme: 'rose' as const,
            tag: 'Safety',
            description: 'Instantly halt all robot operations with software E-Stop',
            version: 'v1.0.0',
            path: '/emergency-stop'
        },
        {
            id: 'interactive-robot',
            title: 'Interactive Robot',
            icon: BotMessageSquare,
            theme: 'purple' as const,
            tag: 'AI',
            description: 'Chat or speak with your robot using AI-powered conversation',
            version: 'v1.0.0',
            path: '/interactive-robot'
        },
        {
            id: 'mission-builder',
            title: 'Mission Builder',
            icon: Smartphone,
            theme: 'blue' as const,
            tag: 'Automation',
            description: 'Visual mobile interface for constructing repeatable robot missions',
            version: 'v1.0.0',
            path: '/mission-builder'
        }
    ];

    return (
        <div className="min-h-screen bg-background text-text flex flex-col">
            <Header />

            <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-8 md:py-12">
                <div className="mb-10 md:mb-12 animate-fade-up">
                    <h1 className="text-2xl md:text-3xl font-mono font-bold text-text mb-2">Application Hub</h1>
                    <p className="text-sm md:text-base text-textMuted max-w-2xl leading-relaxed">
                        Select an application to configure, monitor, and control your robot fleet.
                    </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 md:gap-6">
                    {loading ? (
                        [1, 2, 3, 4, 5].map((i) => (
                            <Skeleton key={i} className="h-[320px] rounded-2xl" />
                        ))
                    ) : (
                        apps.map((app, i) => (
                            <Card
                                key={app.id}
                                theme={app.theme}
                                onClick={() => navigate(app.path)}
                                className={`stagger-${i + 1} opacity-0 animate-fade-up flex flex-col`}
                            >
                                <div className="p-6 md:p-8 flex-1">
                                    <div className={`w-12 h-12 md:w-14 md:h-14 rounded-2xl flex items-center justify-center mb-6 
                                        ${app.theme === 'emerald' ? 'bg-emerald-400/10' :
                                            app.theme === 'blue' ? 'bg-blue-400/10' :
                                                app.theme === 'amber' ? 'bg-amber-400/10' :
                                                    app.theme === 'rose' ? 'bg-rose-400/10' :
                                                        app.theme === 'teal' ? 'bg-teal-400/10' :
                                                            app.theme === 'pink' ? 'bg-pink-400/10' : 'bg-purple-400/10'}`}>
                                        <app.icon className={`w-6 h-6 md:w-7 md:h-7 
                                            ${app.theme === 'emerald' ? 'text-emerald-400' :
                                                app.theme === 'blue' ? 'text-blue-400' :
                                                    app.theme === 'amber' ? 'text-amber-400' :
                                                        app.theme === 'rose' ? 'text-rose-400' :
                                                            app.theme === 'teal' ? 'text-teal-400' :
                                                                app.theme === 'pink' ? 'text-pink-400' : 'text-purple-400'}`} />
                                    </div>

                                    <div className="flex items-center gap-3 mb-3">
                                        <h3 className="text-xl font-bold text-text">{app.title}</h3>
                                        <Badge type={app.theme}>{app.tag}</Badge>
                                    </div>

                                    <p className="text-sm md:text-base text-textMuted leading-relaxed">
                                        {app.description}
                                    </p>
                                </div>

                                <div className="px-6 md:px-8 py-4 bg-black/20 border-t border-border/30 flex items-center justify-between group">
                                    <span className="text-xs font-mono text-textMuted">{app.version}</span>
                                    <div className="flex items-center gap-2 text-sm font-semibold group-hover:gap-3 transition-all">
                                        <span>Open</span>
                                        <ArrowRight className="w-4 h-4" />
                                    </div>
                                </div>
                            </Card>
                        ))
                    )}
                </div>
            </main>

            <footer className="py-8 px-4 border-t border-border/30 text-center">
                <p className="text-xs font-mono text-textMuted">
                    &copy; 2026 ROBOSTORE SYSTEMS · ALL RIGHTS RESERVED
                </p>
            </footer>
        </div>
    );
}
