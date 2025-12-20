import { useState } from 'react';

/**
 * LiveClauseTable - Clauses appear row-by-row during RFP parsing
 * 
 * Shows skeleton loading states and animated clause entries
 */
export function LiveClauseTable({ clauses, isLoading, totalExpected = null }) {
    const [expandedClauses, setExpandedClauses] = useState({});

    const toggleExpand = (clauseId) => {
        setExpandedClauses(prev => ({
            ...prev,
            [clauseId]: !prev[clauseId]
        }));
    };

    const getSeverityBadge = (severity) => {
        const styles = {
            MANDATORY: 'bg-red-500/20 text-red-400 border-red-500/50',
            PREFERRED: 'bg-amber-500/20 text-amber-400 border-amber-500/50',
            OPTIONAL: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50'
        };
        return styles[severity] || 'bg-slate-500/20 text-slate-400';
    };

    const getCategoryBadge = (category) => {
        const styles = {
            LEGAL: 'bg-purple-500/20 text-purple-400',
            TECHNICAL: 'bg-blue-500/20 text-blue-400',
            FINANCIAL: 'bg-green-500/20 text-green-400',
            ETHICAL: 'bg-pink-500/20 text-pink-400'
        };
        return styles[category] || 'bg-slate-500/20 text-slate-400';
    };

    // Show skeleton rows when loading
    const skeletonCount = totalExpected ? Math.max(0, totalExpected - clauses.length) : (isLoading ? 3 : 0);

    // Check if text is long enough to need expansion
    const isLongText = (text) => text && text.length > 120;

    return (
        <div className="glass rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-700/50">
                <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                        <span className="text-xl">📋</span>
                        RFP Requirements
                    </h3>
                    <div className="flex items-center gap-3">
                        <span className="text-sm text-slate-400">
                            {clauses.length} clauses
                        </span>
                        {isLoading && (
                            <span className="flex items-center gap-1.5 text-xs text-indigo-400">
                                <span className="w-2 h-2 bg-indigo-400 rounded-full animate-pulse"></span>
                                Extracting...
                            </span>
                        )}
                    </div>
                </div>
            </div>

            <div className="max-h-96 overflow-y-auto">
                <table className="w-full">
                    <thead className="bg-slate-800/50 sticky top-0">
                        <tr>
                            <th className="text-left text-xs font-medium text-slate-400 px-4 py-3">ID</th>
                            <th className="text-left text-xs font-medium text-slate-400 px-4 py-3">Requirement</th>
                            <th className="text-left text-xs font-medium text-slate-400 px-4 py-3">Category</th>
                            <th className="text-left text-xs font-medium text-slate-400 px-4 py-3">Severity</th>
                            <th className="text-left text-xs font-medium text-slate-400 px-4 py-3">Status</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700/50">
                        {clauses.map((clause, index) => {
                            const clauseId = clause.clause_id || index;
                            const isExpanded = expandedClauses[clauseId];
                            const needsExpansion = isLongText(clause.text);

                            return (
                                <tr
                                    key={clauseId}
                                    className="hover:bg-slate-800/30 transition-colors animate-slide-up"
                                    style={{ animationDelay: `${index * 30}ms` }}
                                >
                                    <td className="px-4 py-3 align-top">
                                        <span className="text-sm font-mono text-indigo-400">
                                            {clause.clause_id}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div>
                                            <p className={`text-sm text-slate-200 ${!isExpanded && needsExpansion ? 'line-clamp-2' : ''}`}>
                                                {clause.text}
                                            </p>
                                            {needsExpansion && (
                                                <button
                                                    onClick={() => toggleExpand(clauseId)}
                                                    className="text-xs text-indigo-400 hover:text-indigo-300 mt-1 flex items-center gap-1 transition-colors"
                                                >
                                                    {isExpanded ? (
                                                        <>
                                                            <span>▲</span> Show less
                                                        </>
                                                    ) : (
                                                        <>
                                                            <span>▼</span> See more
                                                        </>
                                                    )}
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 align-top">
                                        <span className={`text-xs px-2 py-1 rounded ${getCategoryBadge(clause.category)}`}>
                                            {clause.category}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 align-top">
                                        <span className={`text-xs px-2 py-1 rounded border ${getSeverityBadge(clause.severity)}`}>
                                            {clause.severity}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 align-top">
                                        {clause.ambiguity_flag ? (
                                            <span
                                                className="text-xs px-2 py-1 rounded bg-amber-500/20 text-amber-400 cursor-help"
                                                title={clause.ambiguity_flag.reason}
                                            >
                                                ⚠️ Ambiguous
                                            </span>
                                        ) : (
                                            <span className="text-xs px-2 py-1 rounded bg-emerald-500/20 text-emerald-400">
                                                ✓ Clear
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}

                        {/* Skeleton rows */}
                        {Array.from({ length: skeletonCount }).map((_, index) => (
                            <tr key={`skeleton-${index}`} className="animate-pulse">
                                <td className="px-4 py-3">
                                    <div className="h-4 w-16 bg-slate-700 rounded"></div>
                                </td>
                                <td className="px-4 py-3">
                                    <div className="h-4 w-full bg-slate-700 rounded"></div>
                                </td>
                                <td className="px-4 py-3">
                                    <div className="h-4 w-20 bg-slate-700 rounded"></div>
                                </td>
                                <td className="px-4 py-3">
                                    <div className="h-4 w-20 bg-slate-700 rounded"></div>
                                </td>
                                <td className="px-4 py-3">
                                    <div className="h-4 w-16 bg-slate-700 rounded"></div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {clauses.length === 0 && !isLoading && (
                    <div className="p-8 text-center text-slate-500">
                        <p>Upload an RFP to see extracted requirements</p>
                    </div>
                )}
            </div>
        </div>
    );
}
