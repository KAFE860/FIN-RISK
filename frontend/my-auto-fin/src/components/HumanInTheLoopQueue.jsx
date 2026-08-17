import React, { useState, useEffect, useCallback } from 'react';
import { Loader2, CheckCircle, Target, FileText, ArrowUpDown } from 'lucide-react';
import ReviewCard from './ReviewCard';
import { API_BASE_URL } from '../api.js';

export default function HumanInTheLoopQueue() {
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sortByScore, setSortByScore] = useState(true);

  const fetchQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/queue?sort_by_score=${sortByScore}`);
      if (!response.ok) throw new Error('Failed to fetch queue');
      const data = await response.json();
      setQueue(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [sortByScore]);

  useEffect(() => {
    fetchQueue();
  }, [fetchQueue]);

  const handleReviewComplete = (flagId) => {
    setQueue((prev) => prev.filter((flag) => flag.flag_id !== flagId));
  };

  const toggleSort = () => setSortByScore((prev) => !prev);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-slate-400">
        <Loader2 className="w-10 h-10 animate-spin mb-4 text-blue-500" />
        <p className="font-medium">Loading review queue...</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto mt-8 px-4">
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-slate-800 to-slate-500 mb-2 tracking-tight">
            Human-in-the-Loop Review
          </h2>
          <p className="text-slate-500 font-medium">Verify AI-flagged risk clauses to improve SBERT model accuracy.</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={toggleSort}
            className={`bg-white border px-5 py-2.5 rounded-xl font-bold shadow-sm transition-all flex items-center gap-2 text-sm ${
              sortByScore
                ? 'border-blue-200 text-blue-700 bg-blue-50/50'
                : 'border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <ArrowUpDown className="w-4 h-4" /> By Confidence
          </button>
          <div className="bg-white border border-slate-200 px-5 py-2.5 rounded-xl font-bold text-slate-700 shadow-sm flex items-center gap-2">
            <Target className="w-5 h-5 text-indigo-500" />
            {queue.length} Pending
          </div>
        </div>
      </div>

      {error ? (
        <div className="text-center py-24 bg-red-50/50 rounded-[2rem] border border-red-100">
          <p className="text-lg font-bold text-red-600">{error}</p>
          <button
            onClick={fetchQueue}
            className="mt-4 px-5 py-2.5 bg-white border border-red-200 text-red-600 rounded-xl font-bold text-sm hover:bg-red-50 transition-colors"
          >
            Retry
          </button>
        </div>
      ) : queue.length === 0 ? (
        <div className="text-center py-32 bg-white/80 backdrop-blur-sm rounded-[2rem] border border-slate-200 shadow-xl shadow-slate-200/40">
          <div className="bg-emerald-50 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-12 h-12 text-emerald-500" />
          </div>
          <h3 className="text-2xl font-black text-slate-800 mb-2">Inbox Zero</h3>
          <p className="text-slate-500 text-lg">All flagged documents have been verified and logged.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {queue.map((flag) => (
            <ReviewCard key={flag.flag_id} flag={flag} onReview={handleReviewComplete} />
          ))}
        </div>
      )}
    </div>
  );
}
