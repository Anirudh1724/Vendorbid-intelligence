import { useState, useCallback } from 'react';

/**
 * FileUpload Component - Drag and drop file upload for RFP and vendor bids
 */
export function FileUpload({ onFilesSelected }) {
    const [rfpFile, setRfpFile] = useState(null);
    const [vendorFiles, setVendorFiles] = useState([]);
    const [dragOver, setDragOver] = useState(null);

    const handleDragOver = useCallback((e, type) => {
        e.preventDefault();
        setDragOver(type);
    }, []);

    const handleDragLeave = useCallback((e) => {
        e.preventDefault();
        setDragOver(null);
    }, []);

    const handleRfpDrop = useCallback((e) => {
        e.preventDefault();
        setDragOver(null);
        const file = e.dataTransfer.files[0];
        if (file && (file.type === 'application/pdf' || file.name.endsWith('.txt'))) {
            setRfpFile(file);
        }
    }, []);

    const handleVendorDrop = useCallback((e) => {
        e.preventDefault();
        setDragOver(null);
        const files = Array.from(e.dataTransfer.files).filter(
            f => f.type === 'application/pdf' || f.name.endsWith('.txt')
        );
        setVendorFiles(prev => [...prev, ...files]);
    }, []);

    const handleRfpChange = (e) => {
        const file = e.target.files[0];
        if (file) setRfpFile(file);
    };

    const handleVendorChange = (e) => {
        const files = Array.from(e.target.files);
        setVendorFiles(prev => [...prev, ...files]);
    };

    const removeVendorFile = (index) => {
        setVendorFiles(prev => prev.filter((_, i) => i !== index));
    };

    const handleSubmit = () => {
        if (rfpFile && vendorFiles.length > 0) {
            onFilesSelected(rfpFile, vendorFiles);
        }
    };

    return (
        <div className="space-y-6 animate-slide-up">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* RFP Upload */}
                <div>
                    <h3 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
                        <span className="text-2xl">📄</span>
                        RFP Document
                    </h3>
                    <div
                        className={`
              glass rounded-xl p-8 text-center cursor-pointer transition-all duration-300
              ${dragOver === 'rfp' ? 'border-indigo-400 bg-indigo-500/10 scale-[1.02]' : 'border-slate-600'}
              ${rfpFile ? 'border-emerald-400 bg-emerald-500/10' : ''}
              border-2 border-dashed hover:border-indigo-400
            `}
                        onDragOver={(e) => handleDragOver(e, 'rfp')}
                        onDragLeave={handleDragLeave}
                        onDrop={handleRfpDrop}
                        onClick={() => document.getElementById('rfp-input').click()}
                    >
                        <input
                            id="rfp-input"
                            type="file"
                            accept=".pdf,.txt"
                            className="hidden"
                            onChange={handleRfpChange}
                        />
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
                                <p className="text-slate-500 text-sm">Accepts PDF or TXT files</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Vendor Bids Upload */}
                <div>
                    <h3 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
                        <span className="text-2xl">🏢</span>
                        Vendor Bids
                    </h3>
                    <div
                        className={`
              glass rounded-xl p-8 text-center cursor-pointer transition-all duration-300
              ${dragOver === 'vendor' ? 'border-indigo-400 bg-indigo-500/10 scale-[1.02]' : 'border-slate-600'}
              ${vendorFiles.length > 0 ? 'border-emerald-400 bg-emerald-500/10' : ''}
              border-2 border-dashed hover:border-indigo-400
            `}
                        onDragOver={(e) => handleDragOver(e, 'vendor')}
                        onDragLeave={handleDragLeave}
                        onDrop={handleVendorDrop}
                        onClick={() => document.getElementById('vendor-input').click()}
                    >
                        <input
                            id="vendor-input"
                            type="file"
                            accept=".pdf,.txt"
                            multiple
                            className="hidden"
                            onChange={handleVendorChange}
                        />
                        {vendorFiles.length > 0 ? (
                            <div className="space-y-2">
                                <div className="text-4xl">✅</div>
                                <p className="text-emerald-400 font-medium">{vendorFiles.length} vendor bid(s)</p>
                                <p className="text-slate-500 text-sm">Click to add more</p>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                <div className="text-4xl">📤</div>
                                <p className="text-slate-300">Drop vendor bids here or click to browse</p>
                                <p className="text-slate-500 text-sm">Multiple files allowed (PDF or TXT)</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Vendor Files List */}
            {vendorFiles.length > 0 && (
                <div className="glass rounded-xl p-4">
                    <h4 className="text-sm font-medium text-slate-300 mb-3">Uploaded Vendor Bids:</h4>
                    <div className="space-y-2">
                        {vendorFiles.map((file, index) => (
                            <div key={index} className="flex items-center justify-between bg-slate-800/50 rounded-lg px-4 py-2">
                                <div className="flex items-center gap-3">
                                    <span className="text-lg">📁</span>
                                    <span className="text-slate-200">{file.name}</span>
                                    <span className="text-slate-500 text-sm">({(file.size / 1024).toFixed(1)} KB)</span>
                                </div>
                                <button
                                    onClick={(e) => { e.stopPropagation(); removeVendorFile(index); }}
                                    className="text-red-400 hover:text-red-300 transition-colors"
                                >
                                    ✕
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Submit Button */}
            <div className="flex justify-center">
                <button
                    onClick={handleSubmit}
                    disabled={!rfpFile || vendorFiles.length === 0}
                    className={`
            px-8 py-4 rounded-xl font-semibold text-lg transition-all duration-300
            ${rfpFile && vendorFiles.length > 0
                            ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white hover:from-indigo-600 hover:to-purple-600 shadow-lg hover:shadow-indigo-500/30 transform hover:scale-105 animate-pulse-glow'
                            : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                        }
          `}
                >
                    🚀 Run Evaluation
                </button>
            </div>
        </div>
    );
}
