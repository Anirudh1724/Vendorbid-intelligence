/**
 * RiskFlags Component - Risk flag cards with severity colors
 */
export function RiskFlags({ riskFlags }) {
    if (!riskFlags?.length) {
        return (
            <div className="glass rounded-xl p-8 text-center">
                <div className="text-4xl mb-4">🎉</div>
                <p className="text-emerald-400 font-medium">No risk flags identified!</p>
                <p className="text-slate-400 text-sm mt-2">All vendors passed without major concerns.</p>
            </div>
        );
    }

    const getSeverityStyle = (severity) => {
        switch (severity) {
            case 'CRITICAL':
                return {
                    bg: 'bg-red-500/10',
                    border: 'border-red-500/50',
                    icon: '🚨',
                    badge: 'bg-red-500 text-white'
                };
            case 'HIGH':
                return {
                    bg: 'bg-orange-500/10',
                    border: 'border-orange-500/50',
                    icon: '⚠️',
                    badge: 'bg-orange-500 text-white'
                };
            case 'MEDIUM':
                return {
                    bg: 'bg-amber-500/10',
                    border: 'border-amber-500/50',
                    icon: '⚡',
                    badge: 'bg-amber-500 text-black'
                };
            case 'LOW':
                return {
                    bg: 'bg-green-500/10',
                    border: 'border-green-500/50',
                    icon: '💡',
                    badge: 'bg-green-500 text-white'
                };
            default:
                return {
                    bg: 'bg-slate-500/10',
                    border: 'border-slate-500/50',
                    icon: 'ℹ️',
                    badge: 'bg-slate-500 text-white'
                };
        }
    };

    return (
        <div className="space-y-4 animate-slide-up">
            {riskFlags.map((flag, index) => {
                const style = getSeverityStyle(flag.severity);

                return (
                    <div
                        key={index}
                        className={`${style.bg} ${style.border} border rounded-xl p-5 card-hover`}
                        style={{ animationDelay: `${index * 100}ms` }}
                    >
                        <div className="flex items-start gap-4">
                            <div className="text-3xl">{style.icon}</div>
                            <div className="flex-1">
                                <div className="flex items-center gap-3 mb-2">
                                    <span className={`px-2 py-1 rounded text-xs font-bold ${style.badge}`}>
                                        {flag.severity}
                                    </span>
                                    <span className="text-slate-400 text-sm">{flag.flag_type}</span>
                                    {flag.vendor_id && (
                                        <span className="text-indigo-400 text-sm">• {flag.vendor_id}</span>
                                    )}
                                </div>
                                <p className="text-white mb-3">{flag.description}</p>
                                <div className="bg-slate-800/50 rounded-lg p-3">
                                    <span className="text-slate-400 text-sm">Recommended Action: </span>
                                    <span className="text-slate-200 text-sm">{flag.recommended_action}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
