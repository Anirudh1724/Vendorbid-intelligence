/**
 * API Client for Vendor Bid Evaluator Backend
 * 
 * v2.0 - Incremental Processing with SSE Streaming
 */

const API_BASE = '/api';

// ============================================================================
// NEW INCREMENTAL API - RFP First, Then Vendors
// ============================================================================

/**
 * Upload RFP document and start immediate processing
 * @param {File} rfpFile - RFP document file
 * @returns {Promise<{rfp_id: string, stream_url: string}>}
 */
export async function uploadRfp(rfpFile) {
    const formData = new FormData();
    formData.append('rfp_file', rfpFile);

    const response = await fetch(`${API_BASE}/rfp/upload`, {
        method: 'POST',
        body: formData,
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Failed to upload RFP');
    }

    return response.json();
}

/**
 * Stream RFP processing progress via SSE
 * @param {string} rfpId - RFP session ID
 * @param {Object} callbacks - Event callbacks
 * @param {Function} callbacks.onAgentStart - Called when agent starts
 * @param {Function} callbacks.onAgentProgress - Called for progress updates
 * @param {Function} callbacks.onClauseExtracted - Called for each clause
 * @param {Function} callbacks.onRfpComplete - Called when RFP processing is done
 * @param {Function} callbacks.onError - Called on error
 * @param {Function} callbacks.onDone - Called when stream ends
 * @returns {EventSource} - The SSE connection (call .close() to disconnect)
 */
export function streamRfpProgress(rfpId, callbacks) {
    const eventSource = new EventSource(`${API_BASE}/rfp/${rfpId}/stream`);

    eventSource.onmessage = (event) => {
        try {
            const data = JSON.parse(event.data);

            switch (data.type) {
                case 'agent_start':
                    callbacks.onAgentStart?.(data);
                    break;
                case 'agent_progress':
                    callbacks.onAgentProgress?.(data);
                    break;
                case 'agent_complete':
                    callbacks.onAgentProgress?.(data);
                    break;
                case 'clause_extracted':
                    callbacks.onClauseExtracted?.(data.clause);
                    break;
                case 'rfp_complete':
                    callbacks.onRfpComplete?.(data);
                    break;
                case 'error':
                    callbacks.onError?.(data.message);
                    break;
                case 'done':
                    callbacks.onDone?.(data);
                    eventSource.close();
                    break;
                default:
                    console.log('Unknown event:', data);
            }
        } catch (e) {
            console.error('Failed to parse SSE event:', e);
        }
    };

    eventSource.onerror = (error) => {
        callbacks.onError?.('SSE connection error');
        eventSource.close();
    };

    return eventSource;
}

/**
 * Get extracted clauses for an RFP
 * @param {string} rfpId - RFP session ID
 * @returns {Promise<{clauses: Array}>}
 */
export async function getRfpClauses(rfpId) {
    const response = await fetch(`${API_BASE}/rfp/${rfpId}/clauses`);
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Failed to get clauses');
    }
    return response.json();
}

/**
 * Upload vendor bids to an existing RFP session
 * @param {string} rfpId - RFP session ID
 * @param {File[]} vendorFiles - Array of vendor bid files
 * @returns {Promise<{vendor_ids: string[]}>}
 */
export async function uploadVendors(rfpId, vendorFiles) {
    const formData = new FormData();
    vendorFiles.forEach((file) => {
        formData.append('vendor_files', file);
    });

    const response = await fetch(`${API_BASE}/rfp/${rfpId}/vendors`, {
        method: 'POST',
        body: formData,
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Failed to upload vendors');
    }

    return response.json();
}

/**
 * Stream vendor processing + compliance progress via SSE
 * @param {string} rfpId - RFP session ID
 * @param {Object} callbacks - Event callbacks
 * @param {Function} callbacks.onVendorParsing - Called when vendor parsing starts
 * @param {Function} callbacks.onVendorComplete - Called when vendor profile extracted
 * @param {Function} callbacks.onComplianceUpdate - Called for each clause evaluation
 * @param {Function} callbacks.onScoreUpdate - Called when vendor score is calculated
 * @param {Function} callbacks.onError - Called on error
 * @param {Function} callbacks.onDone - Called when all processing complete
 * @returns {EventSource}
 */
export function streamVendorProgress(rfpId, callbacks) {
    const eventSource = new EventSource(`${API_BASE}/rfp/${rfpId}/vendor-stream`);

    eventSource.onmessage = (event) => {
        try {
            const data = JSON.parse(event.data);

            switch (data.type) {
                case 'agent_start':
                case 'agent_progress':
                case 'agent_complete':
                    callbacks.onAgentProgress?.(data);
                    break;
                case 'vendor_parsing':
                    callbacks.onVendorParsing?.(data);
                    break;
                case 'vendor_complete':
                    callbacks.onVendorComplete?.(data);
                    break;
                case 'compliance_update':
                    callbacks.onComplianceUpdate?.(data);
                    break;
                case 'score_update':
                    callbacks.onScoreUpdate?.(data);
                    break;
                case 'error':
                    callbacks.onError?.(data.message);
                    break;
                case 'done':
                    callbacks.onDone?.(data);
                    eventSource.close();
                    break;
            }
        } catch (e) {
            console.error('Failed to parse SSE event:', e);
        }
    };

    eventSource.onerror = (error) => {
        callbacks.onError?.('SSE connection error');
        eventSource.close();
    };

    return eventSource;
}

/**
 * Get complete results for an RFP session
 * @param {string} rfpId - RFP session ID
 * @returns {Promise<Object>}
 */
export async function getSessionResults(rfpId) {
    const response = await fetch(`${API_BASE}/rfp/${rfpId}/results`);
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Failed to get results');
    }
    return response.json();
}

/**
 * Generate final report from existing results
 * @param {string} rfpId - RFP session ID
 * @returns {Promise<{report_markdown: string}>}
 */
export async function generateReport(rfpId) {
    const response = await fetch(`${API_BASE}/rfp/${rfpId}/generate-report`, {
        method: 'POST',
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Failed to generate report');
    }
    return response.json();
}


// ============================================================================
// LEGACY API - Batch Processing (Backward Compatibility)
// ============================================================================

/**
 * Start a new evaluation job (legacy batch endpoint)
 * @param {File} rfpFile - RFP document file
 * @param {File[]} vendorFiles - Array of vendor bid files
 * @returns {Promise<{job_id: string, status: string, message: string}>}
 */
export async function startEvaluation(rfpFile, vendorFiles) {
    const formData = new FormData();
    formData.append('rfp_file', rfpFile);

    vendorFiles.forEach((file) => {
        formData.append('vendor_files', file);
    });

    const response = await fetch(`${API_BASE}/evaluate`, {
        method: 'POST',
        body: formData,
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Failed to start evaluation');
    }

    return response.json();
}

/**
 * Get evaluation job status
 * @param {string} jobId - Job ID
 * @returns {Promise<Object>}
 */
export async function getEvaluationStatus(jobId) {
    const response = await fetch(`${API_BASE}/status/${jobId}`);

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Failed to get status');
    }

    return response.json();
}

/**
 * Get evaluation results
 * @param {string} jobId - Job ID
 * @returns {Promise<Object>}
 */
export async function getEvaluationResults(jobId) {
    const response = await fetch(`${API_BASE}/results/${jobId}`);

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Failed to get results');
    }

    return response.json();
}

/**
 * Get report in markdown format
 * @param {string} jobId - Job ID
 * @returns {Promise<{report: string}>}
 */
export async function getReportMarkdown(jobId) {
    const response = await fetch(`${API_BASE}/report/${jobId}?format=markdown`);

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Failed to get report');
    }

    return response.json();
}

/**
 * Download report as PDF
 * @param {string} jobId - Job ID
 */
export async function downloadReportPDF(jobId) {
    const response = await fetch(`${API_BASE}/report/${jobId}?format=pdf`);

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Failed to download PDF');
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `evaluation_report_${jobId.substring(0, 8)}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
}

/**
 * Check API health
 * @returns {Promise<{status: string, openai_configured: boolean}>}
 */
export async function checkHealth() {
    const response = await fetch(`${API_BASE}/health`);
    return response.json();
}
