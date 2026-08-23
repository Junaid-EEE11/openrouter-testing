'use client';

import React from 'react';
import { Cpu, RefreshCw, Trash2, ShieldCheck, Zap, AlertCircle } from 'lucide-react';

interface HeaderProps {
  mockMode: boolean;
  onToggleMockMode: (val: boolean) => void;
  onRefreshModels: () => void;
  onClearHistory: () => void;
  isRefreshing: boolean;
  hasApiKey: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  mockMode,
  onToggleMockMode,
  onRefreshModels,
  onClearHistory,
  isRefreshing,
  hasApiKey,
}) => {
  return (
    <header className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-indigo-600 rounded-lg text-white shadow-lg shadow-indigo-500/20">
            <Cpu className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-bold text-lg leading-tight flex items-center gap-2">
              OpenRouter Model Testing Suite
              <span className="text-xs bg-indigo-500/20 text-indigo-300 font-semibold px-2 py-0.5 rounded border border-indigo-500/30">
                v1.0
              </span>
            </h1>
            <p className="text-xs text-slate-400">
              Dynamic Discovery & Dynamic Capability Benchmarking
            </p>
          </div>
        </div>

        {/* Status Badges & Controls */}
        <div className="flex items-center space-x-4">
          {/* API Key Status */}
          <div className="hidden sm:flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-medium bg-slate-800 border border-slate-700">
            {hasApiKey ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-slate-300">API Key Configured</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-amber-300">No Key (.env)</span>
              </>
            )}
          </div>

          {/* Mock Mode Toggle */}
          <label className="flex items-center gap-2 bg-slate-800 border border-slate-700 px-3 py-1 rounded-full text-xs cursor-pointer hover:bg-slate-700 transition">
            <Zap className={`w-3.5 h-3.5 ${mockMode ? 'text-amber-400' : 'text-slate-500'}`} />
            <span className="text-slate-300 font-medium">Mock Mode</span>
            <input
              type="checkbox"
              checked={mockMode}
              onChange={(e) => onToggleMockMode(e.target.checked)}
              className="w-3.5 h-3.5 accent-indigo-500 rounded cursor-pointer"
            />
          </label>

          {/* Refresh Models Button */}
          <button
            onClick={onRefreshModels}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-1.5 rounded-lg font-medium transition disabled:opacity-50"
            title="Refresh OpenRouter Model List"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-indigo-400' : ''}`} />
            <span>Refresh Models</span>
          </button>

          {/* Clear History */}
          <button
            onClick={onClearHistory}
            className="flex items-center gap-1.5 text-xs bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 px-3 py-1.5 rounded-lg font-medium transition"
            title="Clear all local benchmark results"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Database</span>
          </button>
        </div>
      </div>
    </header>
  );
};
