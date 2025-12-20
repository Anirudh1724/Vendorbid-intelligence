/**
 * ComplianceMatrix Component - Interactive compliance table with tooltips
 */
export function ComplianceMatrix({ clauses, vendors, evaluations }) {
    if (!clauses?.length || !Object.keys(vendors || {}).length || !evaluations?.length) {
        return (
            <div className="glass rounded-xl p-8 text-center">
                <div className="text-4xl mb-4">📊</div>
                <p className="text-slate-400">Complete an evaluation to see the compliance matrix.</p>
            </div>
        );
    }

    const getStatusIcon = (status) => {
        switch (status) {
            case 'COMPLIANT': return { icon: '✅', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50' };
            case 'PARTIAL': return { icon: '⚠️', color: 'bg-amber-500/20 text-amber-400 border-amber-500/50' };
            case 'NON_COMPLIANT': return { icon: '❌', color: 'bg-red-500/20 text-red-400 border-red-500/50' };
            default: return { icon: '❓', color: 'bg-slate-500/20 text-slate-400 border-slate-500/50' };
        }
    };

    const getSeverityBadge = (severity) => {
        switch (severity) {
            case 'MANDATORY': return 'bg-red-500/20 text-red-400';
            case 'PREFERRED': return 'bg-amber-500/20 text-amber-400';
            case 'OPTIONAL': return 'bg-green-500/20 text-green-400';
            default: return 'bg-slate-500/20 text-slate-400';
        }
    };

    const vendorIds = Object.keys(vendors);

    return (
        <div className="animate-slide-up">
            <div className="overflow-x-auto">
                <table className="w-full">
                    <thead>
                        <tr className="border-b border-slate-700">
                            <th className="text-left p-4 text-slate-300 font-medium">Clause</th>
                            <th className="text-left p-4 text-slate-300 font-medium">Severity</th>
                            {vendorIds.map(vid => (
                                <th key={vid} className="text-center p-4 text-slate-300 font-medium">
                                    {vendors[vid]?.company_name || vid}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {clauses.map((clause, index) => (
                            <tr
                                key={clause.clause_id}
                                className={`border-b border-slate-700/50 hover:bg-slate-800/50 transition-colors ${index % 2 === 0 ? 'bg-slate-800/20' : ''
                                    }`}
                            >
                                <td className="p-4">
                                    <div className="text-white font-medium">{clause.clause_id}</div>
                                    <div className="text-slate-400 text-sm mt-1 max-w-md truncate">{clause.text}</div>
                                </td>
                                <td className="p-4">
                                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getSeverityBadge(clause.severity)}`}>
                                        {clause.severity}
                                    </span>
                                </td>
                                {vendorIds.map(vid => {
                                    const evaluation = evaluations.find(
                                        e => e.vendor_id === vid && e.clause_id === clause.clause_id
                                    );
                                    const { icon, color } = getStatusIcon(evaluation?.status);

                                    return (
                                        <td key={vid} className="p-4 text-center">
                                            <div
                                                className={`inline-flex items-center justify-center w-10 h-10 rounded-lg border ${color} cursor-help transition-transform hover:scale-110`}
                                                title={evaluation?.reasoning || 'No evaluation data'}
                                            >
                                                {icon}
                                            </div>
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Legend */}
            <div className="flex items-center justify-center gap-6 mt-6 text-sm text-slate-400">
                <span className="flex items-center gap-2">✅ Compliant</span>
                <span className="flex items-center gap-2">⚠️ Partial</span>
                <span className="flex items-center gap-2">❌ Non-Compliant</span>
                <span className="flex items-center gap-2">❓ Unknown</span>
            </div>
        </div>
    );
}
