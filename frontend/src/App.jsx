import { useState, useEffect, useCallback, useRef } from 'react';
import { AgentActivityLog } from './components/AgentActivityLog';
import { LiveClauseTable } from './components/LiveClauseTable';
import { VendorScoreGrid } from './components/VendorScoreCard';
import { ComplianceMatrix } from './components/ComplianceMatrix';
import { RiskFlags } from './components/RiskFlags';
import { ReportPreview } from './components/ReportPreview';
import {
  uploadRfp,
  streamRfpProgress,
  uploadVendors,
  streamVendorProgress,
  getSessionResults,
  generateReport,
  checkHealth
} from './api/client';
import './index.css';

/**
 * Main App Component
 * 
 * Implements incremental agentic workflow:
 * 1. Upload RFP → Immediate processing with SSE streaming
 * 2. Upload Vendors → Incremental processing with live compliance updates
 * 3. View Results → Tiered scoring with disqualification
 * 4. Generate Report → Fast compilation from existing data
 */
function App() {
  // Session state
  const [rfpId, setRfpId] = useState(null);
  const [phase, setPhase] = useState('upload_rfp'); // upload_rfp, rfp_processing, upload_vendors, vendor_processing, results, report

  // RFP state
  const [rfpFile, setRfpFile] = useState(null);
  const [clauses, setClauses] = useState([]);
  const [rfpComplete, setRfpComplete] = useState(false);

  // Vendor state
  const [vendorFiles, setVendorFiles] = useState([]);
  const [vendorProfiles, setVendorProfiles] = useState({});
  const [evaluations, setEvaluations] = useState([]);
  const [riskFlags, setRiskFlags] = useState([]);
  const [vendorScores, setVendorScores] = useState({});
  const [processingComplete, setProcessingComplete] = useState(false);

  // Report state
  const [reportMarkdown, setReportMarkdown] = useState(null);

  // UI state
  const [activities, setActivities] = useState([]);
  const [error, setError] = useState(null);
  const [apiHealthy, setApiHealthy] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // SSE connections
  const eventSourceRef = useRef(null);

  // Check API health on mount
  useEffect(() => {
    checkHealth()
      .then(data => setApiHealthy(data))
      .catch(() => setApiHealthy({ status: 'unhealthy', openai_configured: false }));
  }, []);

  // Cleanup SSE on unmount
  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  // Add activity to log
  const addActivity = useCallback((agent, message, type = 'agent_progress') => {
    setActivities(prev => [...prev, {
      agent,
      message,
      type,
      timestamp: new Date().toISOString()
    }]);
  }, []);

  // Handle RFP file selection
  const handleRfpSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setRfpFile(file);
    }
  };

  // Handle RFP upload and start processing
  const handleRfpUpload = async () => {
    if (!rfpFile) return;

    setError(null);
    setIsLoading(true);
    setClauses([]);
    setActivities([]);

    try {
      // Upload RFP
      addActivity('System', 'Uploading RFP document...', 'agent_start');
      const response = await uploadRfp(rfpFile);
      setRfpId(response.rfp_id);
      setPhase('rfp_processing');

      // Start SSE stream
      eventSourceRef.current = streamRfpProgress(response.rfp_id, {
        onAgentStart: (data) => {
          addActivity(data.agent, data.message, 'agent_start');
        },
        onAgentProgress: (data) => {
          addActivity(data.agent, data.message, 'agent_progress');
        },
        onClauseExtracted: (clause) => {
          setClauses(prev => [...prev, clause]);
        },
        onRfpComplete: (data) => {
          addActivity('RFP Intelligence', `Completed: ${data.total_clauses} clauses (${data.mandatory} mandatory)`, 'agent_complete');
          setRfpComplete(true);
          setPhase('upload_vendors');
          setIsLoading(false);
        },
        onError: (message) => {
          setError(message);
          setIsLoading(false);
        },
        onDone: () => {
          setIsLoading(false);
        }
      });

    } catch (err) {
      setError(err.message);
      setIsLoading(false);
    }
  };

  // Handle vendor file selection
  const handleVendorSelect = (e) => {
    const files = Array.from(e.target.files);
    setVendorFiles(prev => [...prev, ...files]);
  };

  // Remove vendor file
  const removeVendorFile = (index) => {
    setVendorFiles(prev => prev.filter((_, i) => i !== index));
  };

  // Handle vendor upload and processing
  const handleVendorUpload = async () => {
    if (vendorFiles.length === 0 || !rfpId) return;

    setError(null);
    setIsLoading(true);
    setPhase('vendor_processing');

    try {
      // Upload vendors
      addActivity('System', `Uploading ${vendorFiles.length} vendor bid(s)...`, 'agent_start');
      await uploadVendors(rfpId, vendorFiles);

      // Start SSE stream for vendor processing
      eventSourceRef.current = streamVendorProgress(rfpId, {
        onAgentProgress: (data) => {
          addActivity(data.agent, data.message, 'agent_progress');
        },
        onVendorParsing: (data) => {
          addActivity('Vendor Intelligence', `Processing ${data.vendor_name}...`, 'agent_start');
        },
        onVendorComplete: (data) => {
          addActivity('Vendor Intelligence', `Profile extracted: ${data.vendor_name}`, 'agent_complete');
        },
        onComplianceUpdate: (data) => {
          // Update evaluations state
          setEvaluations(prev => [...prev, {
            vendor_id: data.vendor_id,
            clause_id: data.clause_id,
            status: data.status,
            confidence: data.confidence,
            reasoning: data.reasoning
          }]);
        },
        onScoreUpdate: (data) => {
          setVendorScores(prev => ({
            ...prev,
            [data.vendor_id]: data.score
          }));
          addActivity('Scoring', `Score calculated for ${data.vendor_id}: ${Math.round(data.score.final_adjusted_score * 100)}`, 'agent_complete');
        },
        onError: (message) => {
          setError(message);
        },
        onDone: async () => {
          // Fetch final results
          try {
            const results = await getSessionResults(rfpId);
            setVendorProfiles(results.vendor_profiles || {});
            setEvaluations(results.evaluations || []);
            setRiskFlags(results.risk_flags || []);
            setVendorScores(results.vendor_scores || {});
            setProcessingComplete(true);
            setPhase('results');
          } catch (e) {
            console.error('Failed to fetch final results:', e);
          }
          setIsLoading(false);
        }
      });

    } catch (err) {
      setError(err.message);
      setIsLoading(false);
    }
  };

  // Generate report
  const handleGenerateReport = async () => {
    if (!rfpId) return;

    setIsLoading(true);
    addActivity('Report Generator', 'Compiling final report...', 'agent_start');

    try {
      const result = await generateReport(rfpId);
      setReportMarkdown(result.report_markdown);
      addActivity('Report Generator', 'Report generated successfully', 'agent_complete');
      setPhase('report');
    } catch (err) {
      setError(err.message);
    }
    setIsLoading(false);
  };

  // Reset everything
  const handleReset = () => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }
    setRfpId(null);
    setPhase('upload_rfp');
    setRfpFile(null);
    setClauses([]);
    setRfpComplete(false);
    setVendorFiles([]);
    setVendorProfiles({});
    setEvaluations([]);
    setRiskFlags([]);
    setVendorScores({});
    setProcessingComplete(false);
    setReportMarkdown(null);
    setActivities([]);
    setError(null);
    setIsLoading(false);
  };

  // Get phase-based tabs
  const tabs = [
    { id: 'upload', label: 'Upload', icon: '📤', active: phase === 'upload_rfp' || phase === 'rfp_processing' || phase === 'upload_vendors' || phase === 'vendor_processing' },
    { id: 'results', label: 'Results', icon: '📊', active: phase === 'results', disabled: !processingComplete },
    { id: 'report', label: 'Report', icon: '📋', active: phase === 'report', disabled: !reportMarkdown },
  ];

  return (
    <div className="min-h-screen text-slate-100">
      {/* Header */}
      <header className="glass border-b border-slate-700/50 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <h1 className="text-2xl font-bold gradient-text">📋 Vendor Bid Evaluator</h1>
              <span className="text-slate-500 text-sm hidden sm:block">AI-powered compliance evaluation</span>
            </div>
            <div className="flex items-center gap-4">
              {apiHealthy && (
                <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm ${apiHealthy.openai_configured
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-red-500/20 text-red-400'
                  }`}>
                  <div className={`w-2 h-2 rounded-full ${apiHealthy.openai_configured ? 'bg-emerald-400' : 'bg-red-400'}`} />
                  {apiHealthy.openai_configured ? 'API Ready' : 'API Not Configured'}
                </div>
              )}
              {rfpId && (
                <button
                  onClick={handleReset}
                  className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm transition-colors"
                >
                  🔄 New Evaluation
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Tabs */}
        <div className="flex gap-2 mb-8">
          {tabs.map(tab => (
            <button
              key={tab.id}
              disabled={tab.disabled}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition-all ${tab.active
                  ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-lg shadow-indigo-500/30'
                  : tab.disabled
                    ? 'bg-slate-800/30 text-slate-600 cursor-not-allowed'
                    : 'bg-slate-800/50 text-slate-300 hover:bg-slate-700/50'
                }`}
            >
              <span className="text-lg">{tab.icon}</span>
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/50 rounded-xl text-red-400 animate-slide-up">
            <span className="font-medium">❌ Error: </span>{error}
          </div>
        )}

        {/* Tab Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Panel */}
          <div className="lg:col-span-2 space-y-6">
            {/* Phase: Upload RFP */}
            {phase === 'upload_rfp' && (
              <div className="glass rounded-xl p-8 animate-slide-up">
                <h2 className="text-xl font-semibold text-white mb-6 flex items-center gap-2">
                  <span className="text-2xl">📄</span>
                  Step 1: Upload RFP Document
                </h2>
                <div className="border-2 border-dashed border-slate-600 rounded-xl p-8 text-center hover:border-indigo-400 transition-colors">
                  <input
                    type="file"
                    accept=".pdf,.txt"
                    onChange={handleRfpSelect}
                    className="hidden"
                    id="rfp-input"
                  />
                  <label htmlFor="rfp-input" className="cursor-pointer">
                    {rfpFile ? (
                      <div className="space-y-2">
                        <div className="text-4xl">✅</div>
                        <p className="text-emerald-400 font-medium">{rfpFile.name}</p>
                        <p className="text-slate-400 text-sm">{(rfpFile.size / 1024).toFixed(1)} KB</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="text-4xl">📤</div>
                        <p className="text-slate-300">Drop RFP here or click to browse</p>
                        <p className="text-slate-500 text-sm">PDF or TXT files</p>
                      </div>
                    )}
                  </label>
                </div>
                <button
                  onClick={handleRfpUpload}
                  disabled={!rfpFile || isLoading}
                  className={`mt-6 w-full px-6 py-4 rounded-xl font-semibold text-lg transition-all ${rfpFile && !isLoading
                      ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white hover:shadow-lg hover:shadow-indigo-500/30'
                      : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                    }`}
                >
                  {isLoading ? '⏳ Processing...' : '🚀 Start RFP Analysis'}
                </button>
              </div>
            )}

            {/* Phase: RFP Processing / Upload Vendors */}
            {(phase === 'rfp_processing' || phase === 'upload_vendors' || phase === 'vendor_processing') && (
              <>
                <LiveClauseTable clauses={clauses} isLoading={!rfpComplete} />

                {/* Vendor Upload */}
                {(phase === 'upload_vendors' || phase === 'vendor_processing') && (
                  <div className="glass rounded-xl p-6 animate-slide-up">
                    <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                      <span className="text-xl">🏢</span>
                      Step 2: Upload Vendor Bids
                    </h2>

                    <div className="border-2 border-dashed border-slate-600 rounded-xl p-6 text-center hover:border-indigo-400 transition-colors mb-4">
                      <input
                        type="file"
                        accept=".pdf,.txt"
                        multiple
                        onChange={handleVendorSelect}
                        className="hidden"
                        id="vendor-input"
                        disabled={phase === 'vendor_processing'}
                      />
                      <label htmlFor="vendor-input" className={phase === 'vendor_processing' ? 'cursor-not-allowed' : 'cursor-pointer'}>
                        <div className="text-2xl mb-2">📤</div>
                        <p className="text-slate-300">Drop vendor bids here or click to browse</p>
                        <p className="text-slate-500 text-sm">Multiple files allowed</p>
                      </label>
                    </div>

                    {/* Vendor file list */}
                    {vendorFiles.length > 0 && (
                      <div className="space-y-2 mb-4">
                        {vendorFiles.map((file, index) => (
                          <div key={index} className="flex items-center justify-between bg-slate-800/50 rounded-lg px-4 py-2">
                            <span className="text-slate-200">{file.name}</span>
                            {phase !== 'vendor_processing' && (
                              <button
                                onClick={() => removeVendorFile(index)}
                                className="text-red-400 hover:text-red-300"
                              >
                                ✕
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <button
                      onClick={handleVendorUpload}
                      disabled={vendorFiles.length === 0 || isLoading}
                      className={`w-full px-6 py-3 rounded-xl font-semibold transition-all ${vendorFiles.length > 0 && !isLoading
                          ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white hover:shadow-lg'
                          : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                        }`}
                    >
                      {isLoading ? '⏳ Processing Vendors...' : `🚀 Evaluate ${vendorFiles.length} Vendor(s)`}
                    </button>
                  </div>
                )}
              </>
            )}

            {/* Phase: Results */}
            {phase === 'results' && (
              <div className="space-y-6 animate-slide-up">
                <VendorScoreGrid scores={vendorScores} vendorProfiles={vendorProfiles} />

                <div className="glass rounded-xl p-6">
                  <h2 className="text-xl font-semibold text-white mb-6 flex items-center gap-2">
                    <span className="text-2xl">📊</span>
                    Compliance Matrix
                  </h2>
                  <ComplianceMatrix
                    clauses={clauses}
                    vendors={vendorProfiles}
                    evaluations={evaluations}
                  />
                </div>

                {riskFlags.length > 0 && (
                  <div className="glass rounded-xl p-6">
                    <h2 className="text-xl font-semibold text-white mb-6 flex items-center gap-2">
                      <span className="text-2xl">⚠️</span>
                      Risk Flags ({riskFlags.length})
                    </h2>
                    <RiskFlags riskFlags={riskFlags} />
                  </div>
                )}

                <button
                  onClick={handleGenerateReport}
                  disabled={isLoading}
                  className="w-full px-6 py-4 rounded-xl font-semibold text-lg bg-gradient-to-r from-emerald-500 to-teal-500 text-white hover:shadow-lg hover:shadow-emerald-500/30 transition-all"
                >
                  {isLoading ? '⏳ Generating...' : '📋 Generate Final Report'}
                </button>
              </div>
            )}

            {/* Phase: Report */}
            {phase === 'report' && reportMarkdown && (
              <ReportPreview report={reportMarkdown} jobId={rfpId} />
            )}
          </div>

          {/* Side Panel - Agent Activity */}
          <div className="space-y-6">
            <AgentActivityLog activities={activities} />

            {/* Progress Summary */}
            {rfpId && (
              <div className="glass rounded-xl p-4">
                <h4 className="text-sm font-medium text-slate-400 mb-3">Progress</h4>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <span className={`text-lg ${rfpComplete ? 'opacity-100' : 'opacity-30'}`}>✅</span>
                    <span className={rfpComplete ? 'text-white' : 'text-slate-500'}>RFP Analyzed</span>
                    {clauses.length > 0 && <span className="text-xs text-indigo-400 ml-auto">{clauses.length} clauses</span>}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-lg ${Object.keys(vendorProfiles).length > 0 ? 'opacity-100' : 'opacity-30'}`}>✅</span>
                    <span className={Object.keys(vendorProfiles).length > 0 ? 'text-white' : 'text-slate-500'}>Vendors Processed</span>
                    {Object.keys(vendorProfiles).length > 0 && <span className="text-xs text-indigo-400 ml-auto">{Object.keys(vendorProfiles).length} vendors</span>}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-lg ${processingComplete ? 'opacity-100' : 'opacity-30'}`}>✅</span>
                    <span className={processingComplete ? 'text-white' : 'text-slate-500'}>Compliance Evaluated</span>
                    {evaluations.length > 0 && <span className="text-xs text-indigo-400 ml-auto">{evaluations.length} evaluations</span>}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-lg ${reportMarkdown ? 'opacity-100' : 'opacity-30'}`}>✅</span>
                    <span className={reportMarkdown ? 'text-white' : 'text-slate-500'}>Report Generated</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="glass border-t border-slate-700/50 mt-12">
        <div className="max-w-7xl mx-auto px-6 py-4 text-center text-slate-500 text-sm">
          <p>⚠️ This is a decision-support tool. Final vendor selection must be made by authorized human officers.</p>
        </div>
      </footer>
    </div>
  );
}

export default App;
