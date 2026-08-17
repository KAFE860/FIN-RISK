import React, { useState } from 'react';
import { Check, X, ShieldAlert, Zap, FileText } from 'lucide-react';
import { API_BASE_URL } from '../api.js';

export default function ReviewCard({ flag, onReview }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleAction = async (status) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/review/${flag.flag_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || 'Failed to update');
      }
      onReview(flag.flag_id);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const confidence = (flag.similarity_score * 100).toFixed(1);
  const isHighConfidence = confidence > 85;

  return (
    <div className="bg-white rounded-2xl shadow-lg shadow-slate-200/40 border border-slate-100 p-6 md:p-8 flex flex-col md:flex-row gap-8 items-center hover:shadow-xl transition-shadow group relative overflow-hidden">

      <div className="absolute top-0 left-0 w-1.5 h-full bg-red-400"></div>

      <div className="flex-1 w-full">
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <span className="bg-red-50 border border-red-100 text-red-700 text-sm font-bold px-4 py-1.5 rounded-lg flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" /> {flag.risk_category}
          </span>
          <span className={`text-sm font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 ${
            isHighConfidence ? 'bg-indigo-50 text-indigo-700 border border-indigo-100' : 'bg-slate-50 text-slate-600 border border-slate-200'
          }`}>
            <Zap className="w-3.5 h-3.5" /> AI Confidence: {confidence}%
          </span>
          {flag.filename && (
            <span className="text-xs font-semibold text-slate-400 flex items-center gap-1.5 ml-auto">
              <FileText className="w-3.5 h-3.5" /> {flag.filename}
            </span>
          )}
        </div>

        <div className="bg-slate-50 p-5 rounded-xl border border-slate-200/60 font-medium text-slate-700 leading-relaxed text-[15px]">
          {flag.anonymized_text.split(/(<[^>]+>)/g).map((part, i) =>
            part.startsWith('<') ? (
              <span key={i} className="inline-block bg-blue-100/50 border border-blue-200 text-blue-700 font-bold px-1.5 py-0.5 rounded-md mx-1 tracking-wide text-xs align-middle">
                {part.replace(/[<>]/g, '')}
              </span>
            ) : part
          )}
        </div>

        {error && <p className="mt-3 text-sm font-semibold text-red-600">{error}</p>}
      </div>

      <div className="flex md:flex-col gap-3 w-full md:w-48 shrink-0">
        <button
          onClick={() => handleAction('Confirmed')}
          disabled={loading}
          className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-200 px-4 py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
        >
          <Check className="w-5 h-5" /> Confirm
        </button>
        <button
          onClick={() => handleAction('False Alarm')}
          disabled={loading}
          className="flex-1 bg-white border-2 border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-600 px-4 py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
        >
          <X className="w-5 h-5" /> Reject
        </button>
      </div>
    </div>
  );
}
