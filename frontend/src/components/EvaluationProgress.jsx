import { useEffect, useState } from 'react';

/**
 * EvaluationProgress Component - Shows real-time progress during evaluation
 */
export function EvaluationProgress({ status, onComplete }) {
    const [dots, setDots] = useState('');

    useEffect(() => {
        if (status?.status === 'running' || status?.status === 'pending') {
            const interval = setInterval(() => {
                setDots(prev => prev.length >= 3 ? '' : prev + '.');
            }, 500);
            return () => clearInterval(interval);
        }
    }, [status?.status]);

    useEffect(() => {
        if (status?.status === 'completed') {
            onComplete?.();
        }
    }, [status?.status, onComplete]);

    const getStatusIcon = () => {
        switch (status?.status) {
            case 'pending': return '⏳';
            case 'running': return '🔄';
            case 'completed': return '✅';
            case 'failed': return '❌';
            default: return '⏳';
        }
    };

    const getStatusColor = () => {
        switch (status?.status) {
            case 'pending': return 'text-amber-400';
            case 'running': return 'text-indigo-400';
            case 'completed': return 'text-emerald-400';
            case 'failed': return 'text-red-400';
            default: return 'text-slate-400';
        }
    };

    const getProgressWidth = () => {
        switch (status?.status) {
            case 'pending': return '10%';
            case 'running': return '60%';
            case 'completed': return '100%';
            case 'failed': return '100%';
            default: return '0%';
        }
    };

    const agents = [
        { id: 'orchestrator', name: 'Orchestrator', icon: '🧠', desc: 'Dynamic routing' },
        { id: 'rfp', name: 'RFP Intelligence', icon: '📄', desc: 'Clause extraction' },
        { id: 'vendor', name: 'Vendor Intelligence', icon: '🏢', desc: 'Bid parsing' },
        { id: 'compliance', name: 'Compliance', icon: '✅', desc: 'Evaluation' },
        { id: 'report', name: 'Report Generator', icon: '📊', desc: 'Audit report' },
    ];

    return (
        <div className="glass rounded-2xl p-8 animate-slide-up">
            {/* Status Header */}
            <div className="text-center mb-8">
                <div className="text-6xl mb-4 animate-bounce">
                    {getStatusIcon()}
                </div>
                <h2 className={`text-2xl font-bold ${getStatusColor()}`}>
                    {status?.status === 'pending' && `Initializing${dots}`}
                    {status?.status === 'running' && `Evaluating${dots}`}
                    {status?.status === 'completed' && 'Evaluation Complete!'}
                    {status?.status === 'failed' && 'Evaluation Failed'}
                </h2>
                <p className="text-slate-400 mt-2">{status?.message || 'Please wait...'}</p>
            </div>

            {/* Progress Bar */}
            <div className="mb-8">
                <div className="h-3 bg-slate-700 rounded-full overflow-hidden">
                    <div
                        className={`h-full rounded-full transition-all duration-1000 ease-out ${status?.status === 'failed'
                                ? 'bg-gradient-to-r from-red-500 to-red-600'
                                : 'bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500'
                            }`}
                        style={{ width: getProgressWidth() }}
                    />
                </div>
            </div>

            {/* Agent Activity */}
            {(status?.status === 'running' || status?.status === 'pending') && (
                <div className="grid grid-cols-5 gap-4">
                    {agents.map((agent, index) => (
                        <div
                            key={agent.id}
                            className={`
                text-center p-4 rounded-xl transition-all duration-500
                ${index <= 2 ? 'bg-indigo-500/20 border border-indigo-400/50' : 'bg-slate-800/50 border border-slate-600/50'}
              `}
                            style={{ animationDelay: `${index * 100}ms` }}
                        >
                            <div className={`text-3xl mb-2 ${index <= 2 ? 'animate-pulse' : ''}`}>
                                {agent.icon}
                            </div>
                            <div className={`text-sm font-medium ${index <= 2 ? 'text-indigo-300' : 'text-slate-400'}`}>
                                {agent.name}
                            </div>
                            <div className="text-xs text-slate-500 mt-1">{agent.desc}</div>
                        </div>
                    ))}
                </div>
            )}

            {/* Success Message */}
            {status?.status === 'completed' && (
                <div className="text-center">
                    <p className="text-emerald-400 mb-4">
                        ✨ All agents completed successfully!
                    </p>
                    <div className="grid grid-cols-2 gap-4 max-w-md mx-auto text-sm">
                        <div className="bg-slate-800/50 rounded-lg p-3">
                            <span className="text-slate-400">RFP:</span>
                            <span className="text-white ml-2">{status?.rfp_filename}</span>
                        </div>
                        <div className="bg-slate-800/50 rounded-lg p-3">
                            <span className="text-slate-400">Vendors:</span>
                            <span className="text-white ml-2">{status?.vendor_count}</span>
                        </div>
                    </div>
                </div>
            )}

            {/* Error Message */}
            {status?.status === 'failed' && (
                <div className="text-center bg-red-500/10 border border-red-500/30 rounded-xl p-4">
                    <p className="text-red-400">{status?.message}</p>
                </div>
            )}
        </div>
    );
}
