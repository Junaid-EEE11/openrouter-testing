'use client';

import React, { useState, useMemo } from 'react';
import { DetectedModel, ModelCapability } from '@/types/openrouter';
import { Search, Filter, CheckSquare, Square, Info, MessageSquare, Mic, Volume2, Binary, ArrowUpDown } from 'lucide-react';

interface ModelDiscoveryProps {
  models: DetectedModel[];
  selectedModelIds: string[];
  onToggleSelectModel: (id: string) => void;
  onSelectAll: (ids: string[]) => void;
  onClearSelection: () => void;
  isLoading: boolean;
}

const CAPABILITY_LABELS: Record<ModelCapability, { name: string; icon: React.ReactNode; color: string }> = {
  'text': { name: 'Text/Chat', icon: <MessageSquare className="w-3 h-3" />, color: 'bg-blue-500/10 text-blue-400 border-blue-500/20' },
  'speech-to-text': { name: 'STT (Audio)', icon: <Mic className="w-3 h-3" />, color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
  'text-to-speech': { name: 'TTS (Audio)', icon: <Volume2 className="w-3 h-3" />, color: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
  'embedding': { name: 'Embedding', icon: <Binary className="w-3 h-3" />, color: 'bg-purple-500/10 text-purple-400 border-purple-500/20' },
  'rerank': { name: 'Rerank', icon: <ArrowUpDown className="w-3 h-3" />, color: 'bg-pink-500/10 text-pink-400 border-pink-500/20' },
};

export const ModelDiscovery: React.FC<ModelDiscoveryProps> = ({
  models,
  selectedModelIds,
  onToggleSelectModel,
  onSelectAll,
  onClearSelection,
  isLoading,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCapabilityFilter, setActiveCapabilityFilter] = useState<string>('all');

  // Filter models based on search query and capability filter
  const filteredModels = useMemo(() => {
    return models.filter((model) => {
      const matchesSearch =
        model.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        model.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        model.description.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesCap =
        activeCapabilityFilter === 'all' ||
        model.supportedCapabilities.includes(activeCapabilityFilter as ModelCapability);

      return matchesSearch && matchesCap;
    });
  }, [models, searchQuery, activeCapabilityFilter]);

  const allFilteredSelected =
    filteredModels.length > 0 &&
    filteredModels.every((m) => selectedModelIds.includes(m.id));

  const handleHeaderCheckbox = () => {
    if (allFilteredSelected) {
      onClearSelection();
    } else {
      onSelectAll(filteredModels.map((m) => m.id));
    }
  };

  const formatPricePerMillion = (usdPerToken: number) => {
    if (!usdPerToken) return '$0.00';
    const pricePerMillion = usdPerToken * 1000000;
    return `$${pricePerMillion.toFixed(2)}`;
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
      {/* Header controls */}
      <div className="p-4 sm:p-6 border-b border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              Model Discovery
              <span className="text-xs bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full border border-slate-700">
                {models.length} Models Found
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              Select models to benchmark. Capabilities are detected dynamically from OpenRouter metadata.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">
              Selected: <strong className="text-indigo-400">{selectedModelIds.length}</strong>
            </span>
            {selectedModelIds.length > 0 && (
              <button
                onClick={onClearSelection}
                className="text-rose-400 hover:underline text-xs ml-2"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Search & Capability Filter Tabs */}
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
            <input
              type="text"
              placeholder="Search by model name, provider (e.g. openai, anthropic, cohere), or description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition"
            />
          </div>

          {/* Capability Filters */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0 text-xs">
            <button
              onClick={() => setActiveCapabilityFilter('all')}
              className={`px-3 py-1.5 rounded-lg border font-medium transition whitespace-nowrap ${
                activeCapabilityFilter === 'all'
                  ? 'bg-indigo-600 text-white border-indigo-500'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
              }`}
            >
              All Capabilities
            </button>
            {(Object.keys(CAPABILITY_LABELS) as ModelCapability[]).map((cap) => (
              <button
                key={cap}
                onClick={() => setActiveCapabilityFilter(cap)}
                className={`px-3 py-1.5 rounded-lg border font-medium flex items-center gap-1.5 transition whitespace-nowrap ${
                  activeCapabilityFilter === cap
                    ? 'bg-indigo-600 text-white border-indigo-500'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                }`}
              >
                {CAPABILITY_LABELS[cap].icon}
                <span>{CAPABILITY_LABELS[cap].name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Model List Table */}
      <div className="overflow-x-auto max-h-[450px]">
        <table className="w-full text-left text-xs text-slate-300">
          <thead className="bg-slate-950 text-slate-400 font-medium border-b border-slate-800 sticky top-0 z-10">
            <tr>
              <th className="p-3 w-10 text-center">
                <button
                  onClick={handleHeaderCheckbox}
                  className="text-slate-400 hover:text-white"
                  title={allFilteredSelected ? 'Deselect all' : 'Select all shown'}
                >
                  {allFilteredSelected ? (
                    <CheckSquare className="w-4 h-4 text-indigo-400" />
                  ) : (
                    <Square className="w-4 h-4" />
                  )}
                </button>
              </th>
              <th className="p-3">Model Name & ID</th>
              <th className="p-3">Capabilities</th>
              <th className="p-3">Context Length</th>
              <th className="p-3">Pricing (/1M tokens)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                    <span>Discovering OpenRouter models & metadata...</span>
                  </div>
                </td>
              </tr>
            ) : filteredModels.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-slate-500">
                  No models match your search query or filter.
                </td>
              </tr>
            ) : (
              filteredModels.map((model) => {
                const isSelected = selectedModelIds.includes(model.id);
                return (
                  <tr
                    key={model.id}
                    onClick={() => onToggleSelectModel(model.id)}
                    className={`cursor-pointer transition hover:bg-slate-800/40 ${
                      isSelected ? 'bg-indigo-950/20' : ''
                    }`}
                  >
                    <td className="p-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => onToggleSelectModel(model.id)}
                        className="text-slate-400 hover:text-white"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-indigo-400" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-600" />
                        )}
                      </button>
                    </td>

                    <td className="p-3 font-mono">
                      <div className="font-bold text-white flex items-center gap-1.5">
                        {model.name}
                      </div>
                      <div className="text-[11px] text-slate-500">{model.id}</div>
                      {model.description && (
                        <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5 max-w-md font-sans">
                          {model.description}
                        </p>
                      )}
                    </td>

                    <td className="p-3">
                      <div className="flex flex-wrap gap-1">
                        {model.supportedCapabilities.map((cap) => {
                          const config = CAPABILITY_LABELS[cap];
                          return (
                            <span
                              key={cap}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-medium ${
                                config ? config.color : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {config?.icon}
                              <span>{config?.name || cap}</span>
                            </span>
                          );
                        })}
                      </div>
                    </td>

                    <td className="p-3 text-slate-400 font-mono">
                      {model.contextLength ? `${(model.contextLength / 1024).toFixed(0)}k` : 'N/A'}
                    </td>

                    <td className="p-3 font-mono text-[11px] text-slate-400">
                      <div>Prompt: {formatPricePerMillion(model.pricing.promptUsdPerToken)}</div>
                      <div>Comp: {formatPricePerMillion(model.pricing.completionUsdPerToken)}</div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
