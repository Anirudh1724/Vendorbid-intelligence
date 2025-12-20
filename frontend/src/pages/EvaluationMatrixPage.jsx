import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { CheckCircle, XCircle, AlertCircle, HelpCircle, Download } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { Card, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { getSessionResults } from '../api/client';
import { cn } from '../lib/utils';

const ICONS = {
    COMPLIANT: <CheckCircle className="w-4 h-4 text-emerald-500" />,
    PARTIAL: <AlertCircle className="w-4 h-4 text-amber-500" />,
    NON_COMPLIANT: <XCircle className="w-4 h-4 text-red-500" />,
    UNABLE_TO_DETERMINE: <HelpCircle className="w-4 h-4 text-slate-400" />,
};

export function EvaluationMatrixPage() {
    const { rfpId } = useParams();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [clauses, setClauses] = useState([]);
    const [vendors, setVendors] = useState([]);
    const [evaluations, setEvaluations] = useState({});

    useEffect(() => { if (rfpId) loadResults(); }, [rfpId]);
    const loadResults = async () => {
        try {
            const r = await getSessionResults(rfpId);
            setClauses(r.clauses || []);
            setVendors(Object.keys(r.vendor_profiles || {}));

            // Group evaluations by vendor_id
            const grouped = {};
            (r.evaluations || []).forEach(e => {
                if (!grouped[e.vendor_id]) grouped[e.vendor_id] = [];
                grouped[e.vendor_id].push(e);
            });
            setEvaluations(grouped);
        } finally {
            setLoading(false);
        }
    };
    const getEval = (vid, cid) => (evaluations[vid] || []).find(e => e.clause_id === cid);

    if (loading) return <AppLayout title="Evaluation Matrix"><div className="flex items-center justify-center h-64 text-slate-400">Loading...</div></AppLayout>;

    return (
        <AppLayout title="Evaluation Matrix" subtitle="Compliance evaluation sheet">
            <Card className="mb-6">
                <CardHeader className="flex flex-row items-center justify-between"><CardTitle>{clauses.length} Clauses × {vendors.length} Vendors</CardTitle><Button variant="secondary" size="sm"><Download className="w-4 h-4" />Export</Button></CardHeader>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[600px]">
                        <thead className="bg-slate-50 sticky top-0">
                            <tr>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase border-b">Clause</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase border-b min-w-[200px]">Requirement</th>
                                <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase border-b">Mandatory</th>
                                {vendors.map(v => <th key={v} className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase border-b">{v.substring(0, 8)}...</th>)}
                            </tr>
                        </thead>
                        <tbody>
                            {clauses.map((c, i) => (
                                <tr key={c.clause_id} className={cn("border-b hover:bg-slate-50", i % 2 === 0 ? 'bg-white' : 'bg-slate-50/50')}>
                                    <td className="px-4 py-3 font-medium text-slate-900">{c.clause_id}</td>
                                    <td className="px-4 py-3 text-sm text-slate-600 line-clamp-2">{c.text}</td>
                                    <td className="px-4 py-3 text-center">{c.severity === 'MANDATORY' ? <Badge variant="danger">Yes</Badge> : <Badge variant="neutral">No</Badge>}</td>
                                    {vendors.map(v => { const ev = getEval(v, c.clause_id); return <td key={v} className="px-4 py-3 text-center">{ev ? ICONS[ev.status] : <span className="text-slate-300">—</span>}</td>; })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <div className="px-4 py-3 bg-slate-50 border-t flex items-center gap-4 text-xs">
                    <span className="font-medium text-slate-500">Legend:</span>
                    <span className="flex items-center gap-1"><CheckCircle className="w-3 h-3 text-emerald-500" />Compliant</span>
                    <span className="flex items-center gap-1"><AlertCircle className="w-3 h-3 text-amber-500" />Partial</span>
                    <span className="flex items-center gap-1"><XCircle className="w-3 h-3 text-red-500" />Non-Compliant</span>
                </div>
            </Card>
            <div className="flex justify-end gap-3"><Button variant="secondary" onClick={() => navigate(`/rfp/${rfpId}/clauses`)}>Back</Button><Button onClick={() => navigate(`/rfp/${rfpId}/scores`)} className="bg-violet-600 hover:bg-violet-700">View Scores</Button></div>
        </AppLayout>
    );
}
