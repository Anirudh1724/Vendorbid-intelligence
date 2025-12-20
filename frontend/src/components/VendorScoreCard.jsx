/**
 * VendorScoreCard - Display tiered scoring for vendors
 * 
 * Shows disqualification status, comparative scores, and risk adjustments
 */
export function VendorScoreCard({ score, vendorName }) {
    if (!score) return null;

    const isDisqualified = score.is_disqualified;

    return (
        <div className={`glass rounded-xl p-5 ${isDisqualified ? 'border border-red-500/50' : ''}`}>
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                    <span className="text-2xl">🏢</span>
                    <div>
                        <h4 className="font-semibold text-white">{vendorName || score.vendor_name}</h4>
                        <p className="text-xs text-slate-400">{score.vendor_id}</p>
                    </div>
                </div>

                {isDisqualified ? (
                    <span className="px-3 py-1.5 rounded-lg bg-red-500/20 text-red-400 font-semibold text-sm border border-red-500/50">
                        ❌ DISQUALIFIED
                    </span>
                ) : (
                    <div className="text-right">
                        <div className="text-2xl font-bold text-white">
                            {Math.round(score.final_adjusted_score * 100)}
                        </div>
                        <p className="text-xs text-slate-400">Final Score</p>
                    </div>
                )}
            </div>

            {/* Disqualification Reasons */}
            {isDisqualified && score.disqualification_reasons?.length > 0 && (
                <div className="mb-4 p-3 bg-red-500/10 rounded-lg border border-red-500/30">
                    <p className="text-xs font-medium text-red-400 mb-2">Failed Mandatory Requirements:</p>
                    <ul className="space-y-1">
                        {score.disqualification_reasons.map((reason, idx) => (
                            <li key={idx} className="text-xs text-red-300">• {reason}</li>
                        ))}
                    </ul>
                </div>
            )}

            {/* Tier 1: Mandatory Compliance */}
            <div className="mb-4">
                <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-slate-400">Tier 1: Mandatory Compliance</span>
                    <span className={`text-sm font-semibold ${score.mandatory_compliance_rate === 1 ? 'text-emerald-400' : 'text-red-400'
                        }`}>
                        {score.mandatory_passed}/{score.mandatory_total} ({Math.round(score.mandatory_compliance_rate * 100)}%)
                    </span>
                </div>
                <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                    <div
                        className={`h-full rounded-full transition-all duration-500 ${score.mandatory_compliance_rate === 1 ? 'bg-emerald-500' : 'bg-red-500'
                            }`}
                        style={{ width: `${score.mandatory_compliance_rate * 100}%` }}
                    ></div>
                </div>
            </div>

            {/* Tier 2: Comparative Score (only if not disqualified) */}
            {!isDisqualified && (
                <div className="mb-4">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-medium text-slate-400">Tier 2: Comparative Score</span>
                        <span className="text-sm font-semibold text-indigo-400">
                            {Math.round(score.overall_comparative_score * 100)}%
                        </span>
                    </div>
                    <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all duration-500"
                            style={{ width: `${score.overall_comparative_score * 100}%` }}
                        ></div>
                    </div>

                    {/* Breakdown */}
                    <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                        <div className="p-2 bg-slate-800/50 rounded">
                            <p className="text-xs text-slate-400">Preferred</p>
                            <p className="text-sm font-medium text-white">{Math.round(score.preferred_score * 100)}%</p>
                        </div>
                        <div className="p-2 bg-slate-800/50 rounded">
                            <p className="text-xs text-slate-400">Optional</p>
                            <p className="text-sm font-medium text-white">{Math.round(score.optional_score * 100)}%</p>
                        </div>
                        <div className="p-2 bg-slate-800/50 rounded">
                            <p className="text-xs text-slate-400">Price</p>
                            <p className="text-sm font-medium text-white">{Math.round(score.price_competitiveness * 100)}%</p>
                        </div>
                    </div>
                </div>
            )}

            {/* Tier 3: Risk Adjustment */}
            {score.risk_flag_count > 0 && (
                <div className="p-3 bg-amber-500/10 rounded-lg border border-amber-500/30">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-amber-400">
                            ⚠️ Risk Flags: {score.risk_flag_count}
                        </span>
                        <span className="text-xs text-amber-400">
                            -{Math.round(score.risk_penalty * 100)}% penalty
                        </span>
                    </div>
                    {(score.critical_risks > 0 || score.high_risks > 0) && (
                        <p className="text-xs text-amber-300 mt-1">
                            {score.critical_risks > 0 && `${score.critical_risks} critical`}
                            {score.critical_risks > 0 && score.high_risks > 0 && ', '}
                            {score.high_risks > 0 && `${score.high_risks} high`}
                        </p>
                    )}
                </div>
            )}

            {/* Disclaimer */}
            <p className="mt-4 text-xs text-slate-500 text-center">
                ⚠️ Decision support only. Final selection by authorized officers.
            </p>
        </div>
    );
}

/**
 * VendorScoreGrid - Grid of all vendor scores
 */
export function VendorScoreGrid({ scores, vendorProfiles }) {
    if (!scores || Object.keys(scores).length === 0) {
        return null;
    }

    // Sort: qualified first by score, then disqualified
    const sortedScores = Object.values(scores).sort((a, b) => {
        if (a.is_disqualified && !b.is_disqualified) return 1;
        if (!a.is_disqualified && b.is_disqualified) return -1;
        return b.final_adjusted_score - a.final_adjusted_score;
    });

    return (
        <div className="space-y-4">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                <span className="text-xl">🏆</span>
                Vendor Scores
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {sortedScores.map((score) => (
                    <VendorScoreCard
                        key={score.vendor_id}
                        score={score}
                        vendorName={vendorProfiles?.[score.vendor_id]?.company_name}
                    />
                ))}
            </div>
        </div>
    );
}
