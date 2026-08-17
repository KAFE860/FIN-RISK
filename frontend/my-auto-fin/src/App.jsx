import React, { useState } from 'react';
import { ShieldAlert, Database, UploadCloud, LayoutDashboard, ListChecks } from 'lucide-react';
import UploadSection from './components/UploadSection';
import HumanInTheLoopQueue from './components/HumanInTheLoopQueue';
import RiskDashboard from './components/RiskDashboard';
import { API_BASE_URL } from './api.js';

export default function App() {
  const [activeTab, setActiveTab] = useState('upload');

  const seedDatabase = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/seed`, { method: 'POST' });
      const data = await res.json();
      alert(data.message);
    } catch (e) {
      alert('Make sure your Python backend is running!');
    }
  };

  const tabs = [
    { id: 'upload', label: 'Upload', icon: UploadCloud },
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'queue', label: 'Review Queue', icon: ListChecks },
  ];

  return (
    <div className="min-h-screen bg-slate-50/50 font-sans selection:bg-blue-100">
      {/* Premium Glassmorphism Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200/60 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">

          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-blue-600 to-indigo-600 p-2.5 rounded-xl shadow-lg shadow-blue-200">
              <ShieldAlert className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight">
              Risk<span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600">Assessor</span>
            </h1>
          </div>

          <div className="hidden md:flex items-center gap-1 bg-slate-100/80 p-1.5 rounded-2xl border border-slate-200/50">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all duration-300 ${
                    isActive ? 'bg-white shadow-sm text-blue-700' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/50'
                  }`}
                >
                  <Icon className="w-4 h-4" /> {tab.label}
                </button>
              );
            })}
          </div>

          <button
            onClick={seedDatabase}
            className="group flex items-center gap-2 bg-slate-50 border border-slate-200 hover:border-slate-300 hover:bg-slate-100 text-slate-600 px-4 py-2 rounded-xl text-sm font-semibold transition-all"
          >
            <Database className="w-4 h-4 text-slate-400 group-hover:text-blue-500 transition-colors" />
            <span className="hidden sm:inline">Seed Data</span>
            <span className="sm:hidden">Seed</span>
          </button>
        </div>
      </header>

      {/* Main Content Router */}
      <main className="pb-24 md:pb-12 pt-8">
        {activeTab === 'upload' && <UploadSection setActiveTab={setActiveTab} />}
        {activeTab === 'dashboard' && <RiskDashboard />}
        {activeTab === 'queue' && <HumanInTheLoopQueue />}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-white/90 backdrop-blur-md border-t border-slate-200/60 pb-4 pt-2">
        <div className="flex items-center justify-around max-w-lg mx-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center gap-1 px-4 py-2 rounded-xl transition-colors ${
                  isActive ? 'text-blue-700' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-blue-600' : ''}`} />
                <span className="text-[11px] font-bold">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
