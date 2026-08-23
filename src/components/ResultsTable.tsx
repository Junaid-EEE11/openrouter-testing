'use client';

import React, { useState, useMemo } from 'react';
import { BenchmarkResultData, TestStatus, ModelCapability } from '@/types/openrouter';
import { AudioPlayer } from './AudioPlayer';
import { SAMPLE_WAV_BASE64 } from '@/lib/audio/sample';
import { Search, Download, CheckCircle2, AlertCircle, HelpCircle, Eye, Clock, Coins, Activity, X } from 'lucide-react';

interface ResultsTableProps {
  results: BenchmarkResultData[];
  isLoading: boolean;
}

export const ResultsTable: React.FC<ResultsTableProps> = ({ results, isLoading }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [testTypeFilter, setTestTypeFilter] = useState<string>('all');
  const [selectedResult, setSelectedResult] = useState<BenchmarkResultData | null>(null);

  const filteredResults = useMemo(() => {
    return results.filter((item) => {
      const matchesSearch =
        item.modelName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.modelId.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
      const matchesType = testTypeFilter === 'all' || item.testType === testTypeFilter;

      return matchesSearch && matchesStatus && matchesType;
    });
  }, [results, searchQuery, statusFilter, testTypeFilter]);

  const exportToCSV = () => {
    if (filteredResults.length === 0) return;

    const headers = [
      'ID',
      'Model Name',
      'Model ID',
      'Test Type',
      'Status',
      'Skip Reason',
      'Latency (ms)',
      'Total Tokens',
      'Cost (USD)',
      'Metric Name',
      'Metric Value',
      'Created At',
    ];

    const rows = filteredResults.map((r) => [
      r.id,
      `"${r.modelName}"`,
      `"${r.modelId}"`,
      r.testType,
      r.status,
      `"${r.skipReason || ''}"`,
      r.latencyMs,
      r.totalTokens ?? '',
      r.estimatedCostUsd ?? '',
      `"${r.qualityMetricName || ''}"`,
      r.qualityMetricValue ?? '',
      new Date(r.createdAt).toISOString(),
    ]);

    const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `openrouter_benchmarks_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderStatusBadge = (status: TestStatus, skipReason?: string | null) => {
    switch (status) {
      case 'success':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
            <CheckCircle2 className="w-3 h-3" /> Success
          </span>
        );
      case 'skipped':
        return (
          <span
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full cursor-help"
            title={skipReason || 'Capability not supported by model'}
          >
            <HelpCircle className="w-3 h-3" /> Skipped
          </span>
        );
      case 'failed':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded-full">
            <AlertCircle className="w-3 h-3" /> Failed
          </span>
        );
    }
  };

  const parseAudioFromResult = (result: BenchmarkResultData) => {
    // 1. Text-to-Speech generated output audio
    if (result.output) {
      try {
        const parsed = JSON.parse(result.output);
        if (parsed.audioBase64) return { base64: parsed.audioBase64, format: parsed.format || 'wav' };
      } catch {
        // Fallthrough
      }
    }

    // 2. Speech-to-Text test input audio
    if (result.input) {
      try {
        const parsed = JSON.parse(result.input);
        if (parsed.audioBase64) return { base64: parsed.audioBase64, format: parsed.format || 'wav' };
      } catch {
        // Fallthrough
      }
    }

    // 3. Default fallback for STT success
    if (result.testType === 'speech-to-text' && result.status === 'success') {
      return { base64: SAMPLE_WAV_BASE64, format: 'wav' };
    }

    return null;
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl space-y-4">
      {/* Header controls */}
      <div className="p-4 sm:p-6 border-b border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              Benchmark Results
              <span className="text-xs bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full border border-slate-700">
                {filteredResults.length} Tests Recorded
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              Recorded benchmark results stored locally in SQLite database.
            </p>
          </div>

          <button
            onClick={exportToCSV}
            disabled={filteredResults.length === 0}
            className="flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded-lg font-medium transition disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-indigo-400" />
            <span>Export CSV</span>
          </button>
        </div>

        {/* Filter controls */}
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between text-xs">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
            <input
              type="text"
              placeholder="Search by model name or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-300 focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="success">Success Only</option>
              <option value="skipped">Skipped Only</option>
              <option value="failed">Failed Only</option>
            </select>

            {/* Capability Filter */}
            <select
              value={testTypeFilter}
              onChange={(e) => setTestTypeFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-300 focus:outline-none"
            >
              <option value="all">All Capabilities</option>
              <option value="text">Text/Chat</option>
              <option value="speech-to-text">Speech-to-Text</option>
              <option value="text-to-speech">Text-to-Speech</option>
              <option value="embedding">Embedding</option>
              <option value="rerank">Rerank</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto max-h-[500px]">
        <table className="w-full text-left text-xs text-slate-300">
          <thead className="bg-slate-950 text-slate-400 font-medium border-b border-slate-800 sticky top-0 z-10">
            <tr>
              <th className="p-3">Model</th>
              <th className="p-3">Test Type</th>
              <th className="p-3">Status</th>
              <th className="p-3">Latency</th>
              <th className="p-3">Token Usage</th>
              <th className="p-3">Estimated Cost</th>
              <th className="p-3">Quality Metric</th>
              <th className="p-3 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-500">
                  Loading benchmark history...
                </td>
              </tr>
            ) : filteredResults.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-500">
                  No benchmark results recorded yet. Select models and click &quot;Run Benchmark Tests&quot;.
                </td>
              </tr>
            ) : (
              filteredResults.map((result) => {
                const audio = parseAudioFromResult(result);
                return (
                  <tr key={result.id} className="hover:bg-slate-800/40 transition">
                    <td className="p-3">
                      <div className="font-bold text-white">{result.modelName}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{result.modelId}</div>
                    </td>

                    <td className="p-3 font-medium text-indigo-300 capitalize">
                      {result.testType}
                    </td>

                    <td className="p-3">
                      {renderStatusBadge(result.status, result.skipReason)}
                    </td>

                    <td className="p-3 font-mono">
                      {result.status === 'skipped' ? '-' : `${result.latencyMs} ms`}
                    </td>

                    <td className="p-3 font-mono text-[11px] text-slate-400">
                      {result.status === 'skipped'
                        ? '-'
                        : result.totalTokens !== null
                        ? `${result.totalTokens} tokens`
                        : 'N/A'}
                    </td>

                    <td className="p-3 font-mono text-[11px] text-slate-400">
                      {result.status === 'skipped'
                        ? '-'
                        : result.estimatedCostUsd !== null && result.estimatedCostUsd !== undefined
                        ? `$${result.estimatedCostUsd.toFixed(6)}`
                        : 'N/A'}
                    </td>

                    <td className="p-3">
                      {result.status === 'skipped' ? (
                        <span className="text-slate-500 text-[11px]">{result.skipReason}</span>
                      ) : result.qualityMetricName ? (
                        <div>
                          <span className="font-bold text-indigo-400 font-mono">
                            {result.qualityMetricValue}
                          </span>{' '}
                          <span className="text-[10px] text-slate-400">({result.qualityMetricName})</span>
                        </div>
                      ) : (
                        '-'
                      )}
                    </td>

                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {audio && <AudioPlayer audioBase64={audio.base64} format={audio.format} />}
                        <button
                          onClick={() => setSelectedResult(result)}
                          className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition"
                          title="View Full Payload Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Details Modal */}
      {selectedResult && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-2xl w-full p-6 space-y-4 shadow-2xl overflow-y-auto max-h-[90vh] text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">{selectedResult.modelName}</h3>
                <p className="text-slate-400 font-mono">{selectedResult.modelId} • Capability: {selectedResult.testType}</p>
              </div>
              <button
                onClick={() => setSelectedResult(null)}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-950 p-3 rounded-lg border border-slate-800 font-mono">
              <div>
                <span className="text-slate-500 block text-[10px]">STATUS</span>
                <span className="font-bold uppercase text-white">{selectedResult.status}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">LATENCY</span>
                <span className="font-bold text-indigo-400">{selectedResult.latencyMs} ms</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">TOTAL TOKENS</span>
                <span className="font-bold text-white">{selectedResult.totalTokens ?? 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">ESTIMATED COST</span>
                <span className="font-bold text-emerald-400">${selectedResult.estimatedCostUsd?.toFixed(6) ?? '0.00'}</span>
              </div>
            </div>

            {/* Input Payload */}
            <div className="space-y-1">
              <label className="font-bold text-slate-300">Input Payload:</label>
              <pre className="bg-slate-950 border border-slate-800 p-3 rounded-lg overflow-x-auto text-[11px] text-slate-300 font-mono">
                {selectedResult.input}
              </pre>
            </div>

            {/* Output Payload */}
            <div className="space-y-1">
              <label className="font-bold text-slate-300">Output Payload:</label>
              <pre className="bg-slate-950 border border-slate-800 p-3 rounded-lg overflow-x-auto text-[11px] text-emerald-300 font-mono max-h-48">
                {selectedResult.output || selectedResult.errorMessage || selectedResult.skipReason || 'No output text'}
              </pre>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedResult(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
