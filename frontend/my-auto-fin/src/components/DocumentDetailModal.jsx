import React, { useState, useEffect } from 'react';
import { Loader2, X, AlertOctagon, ShieldAlert, Zap } from 'lucide-react';
import { API_BASE_URL } from '../api.js';

const STATUS_STYLES = {
  Unverified: 'bg-amber-100 text-amber-700',
  Confirmed: 'bg-emerald-100 text-emerald-700',
  'False Alarm': 'bg-slate-100 text-slate-500',
};

export default function DocumentDetailModal({ documentId, onClose }) {
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/documents/${documentId}`);
        if (!response.ok) throw new Error('Failed to load document detail');
        setDoc(await response.json());
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchDetail();
  }, [documentId]);

  useEffect(() => {
    const handleKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-2xl max-h-[85vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between px-8 py-5 border-b border-slate-100 bg-slate-50/50">
          <div>
            <h3 className="text-lg font-bold text-slate-800">{doc?.name ?? 'Document Detail'}</h3>
            {doc && (
              <p className="text-xs font-semibold text-slate-400 mt-0.5">
                Uploaded {doc.date} · {doc.riskLevel} risk
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-200/60 text-slate-400 hover:text-slate-600 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-8">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin mb-3 text-blue-500" />
              <p className="font-medium">Loading risk profile...</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-16 text-red-500">
              <AlertOctagon className="w-10 h-10 mb-3" />
              <p className="font-bold">{error}</p>
            </div>
          ) : doc.flags.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <div className="bg-emerald-50 w-20 h-20 rounded-full flex items-center justify-center mb-4">
                <ShieldAlert className="w-10 h-10 text-emerald-500" />
              </div>
              <p className="font-bold text-slate-600 text-lg">No risks flagged</p>
              <p className="text-sm mt-1">This document passed the semantic risk scan.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {doc.flags.map((flag) => (
                <div key={flag.flag_id} className="bg-slate-50 border border-slate-200/60 rounded-2xl p-5">
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="bg-red-50 border border-red-100 text-red-700 text-sm font-bold px-3 py-1 rounded-lg flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5" /> {flag.risk_category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100">
                      <Zap className="w-3 h-3" /> {(flag.similarity_score * 100).toFixed(1)}%
                    </span>
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold ${STATUS_STYLES[flag.review_status] ?? STATUS_STYLES.Unverified}`}>
                      {flag.review_status}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-700 leading-relaxed">
                    {flag.anonymized_text.split(/(<[^>]+>)/g).map((part, index) =>
                      part.startsWith('<') ? (
                        <span key={index} className="inline-block bg-blue-100/50 border border-blue-200 text-blue-700 font-bold px-1.5 py-0.5 rounded-md mx-1 tracking-wide text-xs align-middle">
                          {part.replace(/[<>]/g, '')}
                        </span>
                      ) : part
                    )}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
