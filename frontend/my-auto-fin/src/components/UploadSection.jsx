import React, { useState, useRef } from 'react';
import { UploadCloud, CheckCircle2, AlertOctagon, FileText, Loader2, Sparkles, LayoutDashboard, ListChecks } from 'lucide-react';
import { API_BASE_URL } from '../api.js';

export default function UploadSection({ setActiveTab }) {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [uploadMeta, setUploadMeta] = useState(null);
  const fileInputRef = useRef(null);

  const handleFileChange = (event) => {
    if (event.target.files && event.target.files[0]) {
      setFile(event.target.files[0]);
      setMessage(null);
      setUploadMeta(null);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    setMessage(null);
    setUploadMeta(null);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch(`${API_BASE_URL}/upload`, { method: 'POST', body: formData });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Upload failed');

      setMessage({ type: 'success', text: 'Document analyzed successfully! AI flags are ready for review.' });
      setUploadMeta({ flags: data.flags ?? 0, documentId: data.document_id });
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto mt-12 px-4 relative">
      <div className="absolute top-0 left-10 w-64 h-64 bg-blue-400/10 rounded-full blur-3xl -z-10"></div>
      <div className="absolute bottom-0 right-10 w-64 h-64 bg-indigo-400/10 rounded-full blur-3xl -z-10"></div>

      <div className="bg-white/80 backdrop-blur-xl p-10 rounded-[2.5rem] shadow-2xl shadow-slate-200/50 border border-slate-100">

        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 text-blue-600 text-xs font-bold mb-4">
            <Sparkles className="w-3.5 h-3.5" /> NLP Processing Engine
          </div>
          <h2 className="text-3xl font-extrabold text-slate-800 mb-3">Upload Financial Filing</h2>
          <p className="text-slate-500 text-lg max-w-lg mx-auto">Upload SEC filings, loan applications, or contracts to run them through our semantic risk detection pipeline.</p>
        </div>

        <div
          className={`border-2 border-dashed rounded-3xl p-14 flex flex-col items-center justify-center transition-all cursor-pointer group
            ${file ? 'border-blue-400 bg-blue-50/50' : 'border-slate-300 bg-slate-50 hover:bg-blue-50/30 hover:border-blue-300'}`}
          onClick={() => fileInputRef.current?.click()}
        >
          <div className={`p-4 rounded-full mb-5 transition-transform duration-300 group-hover:scale-110 group-hover:-translate-y-1
            ${file ? 'bg-blue-600 text-white shadow-lg shadow-blue-200' : 'bg-white text-slate-400 shadow-sm'}`}>
            <UploadCloud className="w-10 h-10" />
          </div>
          <p className="text-slate-800 font-bold text-lg mb-2">
            {file ? file.name : 'Click or drag PDF here to upload'}
          </p>
          <p className="text-sm font-medium text-slate-400">Supported formats: PDF (Max 15MB)</p>
          <input type="file" accept=".pdf" className="hidden" ref={fileInputRef} onChange={handleFileChange} />
        </div>

        {message && (
          <div className={`mt-6 p-5 rounded-2xl flex items-center gap-4 border ${
            message.type === 'success' ? 'bg-emerald-50 border-emerald-100 text-emerald-800' : 'bg-red-50 border-red-100 text-red-800'
          }`}>
            {message.type === 'success' ? <CheckCircle2 className="w-6 h-6 shrink-0" /> : <AlertOctagon className="w-6 h-6 shrink-0" />}
            <div>
              <p className="font-semibold">{message.text}</p>
              {message.type === 'success' && uploadMeta && (
                <p className="text-sm text-emerald-600 mt-1 font-medium">
                  {uploadMeta.flags} risk flag{uploadMeta.flags === 1 ? '' : 's'} detected
                </p>
              )}
            </div>
          </div>
        )}

        {message?.type === 'success' && (
          <div className="mt-4 flex flex-col sm:flex-row justify-center gap-3">
            <button
              onClick={() => setActiveTab('queue')}
              className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-2xl font-bold shadow-lg shadow-indigo-600/20 transition-all"
            >
              <ListChecks className="w-5 h-5" /> Review Flags
            </button>
            <button
              onClick={() => setActiveTab('dashboard')}
              className="flex items-center justify-center gap-2 bg-white border-2 border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 px-6 py-3 rounded-2xl font-bold transition-all"
            >
              <LayoutDashboard className="w-5 h-5" /> View Dashboard
            </button>
          </div>
        )}

        <div className="mt-10 flex justify-center">
          <button
            onClick={handleUpload}
            disabled={!file || loading}
            className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:from-slate-300 disabled:to-slate-300 disabled:cursor-not-allowed text-white px-10 py-4 rounded-2xl font-bold text-lg flex items-center gap-3 transition-all shadow-xl shadow-blue-600/20 hover:shadow-blue-600/40"
          >
            {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : <FileText className="w-6 h-6" />}
            {loading ? 'Running Semantic Analysis...' : 'Extract & Analyze Document'}
          </button>
        </div>
      </div>
    </div>
  );
}
