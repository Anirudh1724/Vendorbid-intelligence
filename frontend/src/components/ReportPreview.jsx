import { useState } from 'react';
import { downloadReportPDF } from '../api/client';

/**
 * ReportPreview Component - Markdown report preview with download buttons
 */
export function ReportPreview({ report, jobId }) {
    const [downloading, setDownloading] = useState(false);

    if (!report) {
        return (
            <div className="glass rounded-xl p-8 text-center">
                <div className="text-4xl mb-4">📋</div>
                <p className="text-slate-400">Complete an evaluation to generate a report.</p>
            </div>
        );
    }

    const handleDownloadMD = () => {
        const blob = new Blob([report], { type: 'text/markdown' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `evaluation_report_${jobId?.substring(0, 8) || 'report'}.md`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    };

    const handleDownloadPDF = async () => {
        if (!jobId) return;
        setDownloading(true);
        try {
            await downloadReportPDF(jobId);
        } catch (error) {
            console.error('PDF download failed:', error);
            alert('PDF download failed. Please try again.');
        } finally {
            setDownloading(false);
        }
    };

    return (
        <div className="animate-slide-up">
            {/* Download Buttons */}
            <div className="flex gap-4 mb-6">
                <button
                    onClick={handleDownloadMD}
                    className="flex-1 px-6 py-3 bg-gradient-to-r from-indigo-500 to-purple-500 text-white rounded-xl font-medium hover:from-indigo-600 hover:to-purple-600 transition-all shadow-lg hover:shadow-indigo-500/30 flex items-center justify-center gap-2"
                >
                    <span className="text-xl">📥</span>
                    Download Markdown
                </button>
                <button
                    onClick={handleDownloadPDF}
                    disabled={downloading || !jobId}
                    className={`flex-1 px-6 py-3 rounded-xl font-medium transition-all flex items-center justify-center gap-2 ${downloading
                            ? 'bg-slate-600 text-slate-300 cursor-wait'
                            : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white hover:from-emerald-600 hover:to-teal-600 shadow-lg hover:shadow-emerald-500/30'
                        }`}
                >
                    <span className="text-xl">{downloading ? '⏳' : '📄'}</span>
                    {downloading ? 'Generating...' : 'Export as PDF'}
                </button>
            </div>

            {/* Report Preview */}
            <div className="glass rounded-xl overflow-hidden">
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
                    <h3 className="text-lg font-semibold text-white">Report Preview</h3>
                    <span className="text-slate-400 text-sm">{report.length.toLocaleString()} characters</span>
                </div>
                <div className="p-6 max-h-[600px] overflow-y-auto">
                    <div className="prose prose-invert prose-sm max-w-none">
                        {/* Simple markdown rendering */}
                        {report.split('\n').map((line, i) => {
                            if (line.startsWith('# ')) {
                                return <h1 key={i} className="text-2xl font-bold text-white mt-6 mb-4">{line.slice(2)}</h1>;
                            }
                            if (line.startsWith('## ')) {
                                return <h2 key={i} className="text-xl font-semibold text-indigo-300 mt-5 mb-3">{line.slice(3)}</h2>;
                            }
                            if (line.startsWith('### ')) {
                                return <h3 key={i} className="text-lg font-medium text-purple-300 mt-4 mb-2">{line.slice(4)}</h3>;
                            }
                            if (line.startsWith('- ')) {
                                return <li key={i} className="text-slate-300 ml-4">{line.slice(2)}</li>;
                            }
                            if (line.startsWith('**') && line.endsWith('**')) {
                                return <p key={i} className="text-white font-semibold">{line.slice(2, -2)}</p>;
                            }
                            if (line.trim() === '') {
                                return <br key={i} />;
                            }
                            return <p key={i} className="text-slate-300">{line}</p>;
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
