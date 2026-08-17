import React, { useState, useEffect, useCallback } from 'react';
import {
  Loader2, FileText, Activity, ShieldAlert, AlertOctagon,
  CheckCircle2, Download, ChevronRight, Inbox, RefreshCw,
} from 'lucide-react';
import DocumentDetailModal from './DocumentDetailModal';
import { API_BASE_URL } from '../api.js';

const RISK_BADGE_STYLES = {
  Critical: 'bg-red-50 text-red-700 border-red-200',
  High: 'bg-orange-50 text-orange-700 border-orange-200',
  Low: 'bg-amber-50 text-amber-700 border-amber-200',
  Safe: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

function StatCard({ icon: Icon, iconClass, label, value }) {
  return (
    <div className="bg-white/80 backdrop-blur-xl p-6 rounded-3xl shadow-xl shadow-slate-200/40 border border-slate-100">
      <div className="flex justify-between items-start mb-4">
        <div className={`p-3 rounded-2xl ${iconClass}`}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
      <h3 className="text-4xl font-black text-slate-800 tracking-tight">{value}</h3>
      <p className="text-sm font-semibold text-slate-500 mt-1">{label}</p>
    </div>
  );
}

export default function RiskDashboard() {
  const [documents, setDocuments] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedDocId, setSelectedDocId] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [docRes, statsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/documents`),
        fetch(`${API_BASE_URL}/stats`),
      ]);
      if (!docRes.ok || !statsRes.ok) throw new Error('Failed to load dashboard data');
      setDocuments(await docRes.json());
      setStats(await statsRes.json());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const exportCsv = () => {
    const link = document.createElement('a');
    link.href = `${API_BASE_URL}/export`;
    link.download = '';
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-slate-400">
        <Loader2 className="w-10 h-10 animate-spin mb-4 text-blue-500" />
        <p className="font-medium animate-pulse">Aggregating Risk Analytics...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <div className="bg-red-50 text-red-600 p-6 rounded-2xl flex flex-col items-center border border-red-100 shadow-sm">
          <AlertOctagon className="w-12 h-12 mb-3 text-red-500" />
          <h3 className="text-lg font-bold">Connection Error</h3>
          <p className="text-sm opacity-80 mt-1">{error}</p>
          <button
            onClick={fetchData}
            className="mt-4 flex items-center gap-2 bg-white border border-red-200 text-red-600 px-4 py-2 rounded-xl text-sm font-bold hover:bg-red-50 transition-colors"
          >
            <RefreshCw className="w-4 h-4" /> Retry
          </button>
        </div>
      </div>
    );
  }

  const totalFlags = stats?.totalFlags ?? documents.reduce((acc, doc) => acc + doc.flags, 0);
  const pendingReview = stats?.pendingReview ?? documents.reduce((acc, doc) => acc + doc.pendingReview, 0);
  const confirmed = stats?.confirmedFlags ?? 0;
  const categories = Object.entries(stats?.byCategory ?? {}).sort((a, b) => b[1] - a[1]);
  const maxCategory = categories.length ? categories[0][1] : 1;

  return (
    <div className="max-w-6xl mx-auto mt-8 px-4 pb-12">
      {selectedDocId && (
        <DocumentDetailModal documentId={selectedDocId} onClose={() => setSelectedDocId(null)} />
      )}

      <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-slate-800 to-slate-500 mb-2 tracking-tight">
            Security & Audit Dashboard
          </h2>
          <p className="text-slate-500 font-medium">Enterprise risk telemetry and historical document processing logs.</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchData}
            className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 px-5 py-2.5 rounded-xl font-semibold shadow-sm transition-all flex items-center gap-2 text-sm"
          >
            <RefreshCw className="w-4 h-4 text-slate-400" /> Refresh
          </button>
          <button
            onClick={exportCsv}
            className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-5 py-2.5 rounded-xl font-semibold shadow-lg shadow-blue-600/20 transition-all flex items-center gap-2 text-sm"
          >
            <Download className="w-4 h-4" /> Export Report
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
        <StatCard icon={FileText} iconClass="bg-blue-100/50 text-blue-600" label="Total Documents Analyzed" value={stats?.totalDocuments ?? documents.length} />
        <StatCard icon={Activity} iconClass="bg-amber-100/50 text-amber-600" label="Pending Human Review" value={pendingReview} />
        <StatCard icon={CheckCircle2} iconClass="bg-emerald-100/50 text-emerald-600" label="Confirmed Risks" value={confirmed} />
        <StatCard icon={ShieldAlert} iconClass="bg-rose-100/50 text-rose-600" label="Total Risks Flagged" value={totalFlags} />
      </div>

      {categories.length > 0 && (
        <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100 p-8 mb-10">
          <h3 className="text-lg font-bold text-slate-800 mb-6">Risk Category Breakdown</h3>
          <div className="flex flex-col gap-4">
            {categories.map(([category, count]) => (
              <div key={category} className="flex items-center gap-4">
                <span className="w-48 shrink-0 text-sm font-bold text-slate-600 truncate">{category}</span>
                <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(4, (count / maxCategory) * 100)}%` }}
                  />
                </div>
                <span className="w-8 text-right text-sm font-black text-slate-700">{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden">
        <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <h3 className="text-lg font-bold text-slate-800">Processing Logs</h3>
        </div>

        {documents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400">
            <div className="bg-slate-50 w-20 h-20 rounded-full flex items-center justify-center mb-4">
              <Inbox className="w-10 h-10" />
            </div>
            <p className="font-bold text-slate-600 text-lg">No documents analyzed yet</p>
            <p className="text-sm mt-1">Upload a financial PDF from the Upload tab to get started.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-white text-xs uppercase tracking-wider font-bold text-slate-400 border-b border-slate-100">
                  <th className="px-8 py-5">Document Name</th>
                  <th className="px-8 py-5">Upload Date</th>
                  <th className="px-8 py-5">Status</th>
                  <th className="px-8 py-5">Risk Level</th>
                  <th className="px-8 py-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-blue-50/30 transition-colors group">
                    <td className="px-8 py-5">
                      <p className="font-bold text-slate-700">{doc.name}</p>
                      <p className="text-xs font-medium text-slate-400 mt-0.5">
                        {doc.flags} flag{doc.flags === 1 ? '' : 's'} · {doc.pendingReview} pending · {doc.confirmedFlags} confirmed
                      </p>
                    </td>
                    <td className="px-8 py-5 text-slate-500 font-medium text-sm">{doc.date}</td>
                    <td className="px-8 py-5">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${
                        doc.status === 'Completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                      }`}>
                        {doc.status}
                      </span>
                    </td>
                    <td className="px-8 py-5">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold border ${
                        RISK_BADGE_STYLES[doc.riskLevel] ?? RISK_BADGE_STYLES.Safe
                      }`}>
                        {doc.riskLevel}
                      </span>
                    </td>
                    <td className="px-8 py-5 text-right">
                      <button
                        onClick={() => setSelectedDocId(doc.id)}
                        className="inline-flex items-center gap-1 text-sm font-bold text-blue-600 hover:text-blue-700 hover:bg-blue-50 px-3 py-2 rounded-xl transition-colors"
                      >
                        View Detail <ChevronRight className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
