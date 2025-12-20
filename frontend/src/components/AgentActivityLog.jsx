import { useEffect, useRef } from 'react';

/**
 * AgentActivityLog - Live streaming agent activity feed
 * 
 * Shows real-time agent activities with animated entries
 */
export function AgentActivityLog({ activities }) {
    const logRef = useRef(null);

    // Auto-scroll to bottom on new activity
    useEffect(() => {
        if (logRef.current) {
            logRef.current.scrollTop = logRef.current.scrollHeight;
        }
    }, [activities]);

    const getAgentIcon = (agent) => {
        const icons = {
            'RFP Intelligence': '📄',
            'Vendor Intelligence': '🏢',
            'Compliance Agent': '✅',
            'Report Generator': '📋',
            'Orchestrator': '🎯'
        };
        return icons[agent] || '🤖';
    };

    const getActivityColor = (type) => {
        switch (type) {
            case 'agent_start':
                return 'text-blue-400';
            case 'agent_complete':
                return 'text-emerald-400';
            case 'error':
                return 'text-red-400';
            default:
                return 'text-slate-300';
        }
    };

    return (
        <div className="glass rounded-xl p-4">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <span className="text-xl">🤖</span>
                Agent Activity
                {activities.length > 0 && (
                    <span className="ml-auto flex items-center gap-1.5">
                        <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></span>
                        <span className="text-xs text-emerald-400">Live</span>
                    </span>
                )}
            </h3>

            <div
                ref={logRef}
                className="h-64 overflow-y-auto space-y-2 pr-2 scrollbar-thin scrollbar-thumb-slate-600"
            >
                {activities.length === 0 ? (
                    <div className="flex items-center justify-center h-full text-slate-500">
                        <p>Waiting for agent activity...</p>
                    </div>
                ) : (
                    activities.map((activity, index) => (
                        <div
                            key={index}
                            className="flex items-start gap-3 p-2 bg-slate-800/50 rounded-lg animate-slide-up"
                            style={{ animationDelay: `${index * 50}ms` }}
                        >
                            <span className="text-lg flex-shrink-0">
                                {getAgentIcon(activity.agent)}
                            </span>
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                    <span className="text-sm font-medium text-indigo-400">
                                        {activity.agent}
                                    </span>
                                    <span className="text-xs text-slate-500">
                                        {new Date(activity.timestamp).toLocaleTimeString()}
                                    </span>
                                </div>
                                <p className={`text-sm ${getActivityColor(activity.type)} truncate`}>
                                    {activity.message}
                                </p>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
