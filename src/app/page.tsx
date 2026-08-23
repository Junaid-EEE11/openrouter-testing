'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Header } from '@/components/Header';
import { ModelDiscovery } from '@/components/ModelDiscovery';
import { TestRunner } from '@/components/TestRunner';
import { ResultsTable } from '@/components/ResultsTable';
import { ModelComparison } from '@/components/ModelComparison';
import { DetectedModel, ModelCapability, BenchmarkResultData } from '@/types/openrouter';
import { Table, BarChart2, Layers, AlertCircle, Info } from 'lucide-react';

export default function Home() {
  const [models, setModels] = useState<DetectedModel[]>([]);
  const [selectedModelIds, setSelectedModelIds] = useState<string[]>([]);
  const [selectedTestTypes, setSelectedTestTypes] = useState<ModelCapability[]>([
    'text',
    'speech-to-text',
    'text-to-speech',
    'embedding',
    'rerank',
  ]);

  const [results, setResults] = useState<BenchmarkResultData[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState(true);
  const [isLoadingResults, setIsLoadingResults] = useState(true);
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [progressText, setProgressText] = useState('');

  const [mockMode, setMockMode] = useState<boolean>(false);
  const [hasApiKey, setHasApiKey] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'results' | 'comparison'>('results');

  const isInitialLoadRef = useRef<boolean>(true);

  // Fetch models list from API
  const fetchModels = useCallback(async (refresh = false) => {
    setIsLoadingModels(true);
    try {
      const res = await fetch(`/api/models${refresh ? '?refresh=true' : ''}`);
      const data = await res.json();
      if (res.ok && data.models) {
        setModels(data.models);

        if (data.hasApiKey !== undefined) {
          setHasApiKey(data.hasApiKey);
          if (!data.hasApiKey) {
            setMockMode(true); // Fallback to mock mode if no API key configured
          }
        }

        // Select first 3 models ONLY on initial page load
        if (isInitialLoadRef.current && data.models.length > 0) {
          setSelectedModelIds(data.models.slice(0, 3).map((m: DetectedModel) => m.id));
          isInitialLoadRef.current = false;
        }
      }
    } catch (err) {
      console.error('Failed to load models:', err);
    } finally {
      setIsLoadingModels(false);
    }
  }, []);

  // Fetch benchmark results history
  const fetchResults = useCallback(async () => {
    setIsLoadingResults(true);
    try {
      const res = await fetch('/api/results');
      const data = await res.json();
      if (res.ok && data.results) {
        setResults(data.results);
      }
    } catch (err) {
      console.error('Failed to load results:', err);
    } finally {
      setIsLoadingResults(false);
    }
  }, []);

  useEffect(() => {
    fetchModels();
    fetchResults();
  }, [fetchModels, fetchResults]);

  const handleToggleSelectModel = (id: string) => {
    setSelectedModelIds((prev) =>
      prev.includes(id) ? prev.filter((mId) => mId !== id) : [...prev, id]
    );
  };

  const handleSelectAllModels = (ids: string[]) => {
    setSelectedModelIds(ids);
  };

  const handleClearModelSelection = () => {
    setSelectedModelIds([]);
  };

  const handleToggleTestType = (cap: ModelCapability) => {
    setSelectedTestTypes((prev) =>
      prev.includes(cap) ? prev.filter((c) => c !== cap) : [...prev, cap]
    );
  };

  const handleClearHistory = async () => {
    if (!confirm('Are you sure you want to delete all local benchmark results?')) return;
    try {
      await fetch('/api/results', { method: 'DELETE' });
      setResults([]);
    } catch (err) {
      console.error('Failed to clear history:', err);
    }
  };

  const handleRunTests = async (customInputs: any) => {
    if (selectedModelIds.length === 0 || selectedTestTypes.length === 0) return;

    setIsRunningTests(true);
    setProgressText('Preparing test execution batch...');

    try {
      setProgressText(`Running ${selectedTestTypes.length} tests on ${selectedModelIds.length} models...`);

      const response = await fetch('/api/tests/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modelIds: selectedModelIds,
          testTypes: selectedTestTypes,
          mockMode,
          customInputs,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to execute tests');
      }

      setProgressText('Test suite completed! Updating local results database...');
      await fetchResults();
    } catch (err: any) {
      alert(`Test execution error: ${err.message}`);
    } finally {
      setIsRunningTests(false);
      setProgressText('');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <Header
        mockMode={mockMode}
        onToggleMockMode={setMockMode}
        onRefreshModels={() => fetchModels(true)}
        onClearHistory={handleClearHistory}
        isRefreshing={isLoadingModels}
        hasApiKey={hasApiKey}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Banner Notice */}
        <div className="bg-indigo-950/40 border border-indigo-500/30 p-4 rounded-xl flex items-start gap-3 text-xs text-indigo-200">
          <Info className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-white">
              Local-First Dynamic Model Capability Testing
            </p>
            <p className="text-indigo-300/80 leading-relaxed">
              Every OpenRouter model is automatically inspected for capability support (Text/Chat, Speech-to-Text, Text-to-Speech, Embedding, Rerank). 
              Tests are only routed to models that support the requested capability — unsupported tests are strictly marked <strong className="text-amber-300 font-mono font-bold">Skipped</strong> to preserve test integrity.
            </p>
          </div>
        </div>

        {/* Section 1: Model Discovery */}
        <ModelDiscovery
          models={models}
          selectedModelIds={selectedModelIds}
          onToggleSelectModel={handleToggleSelectModel}
          onSelectAll={handleSelectAllModels}
          onClearSelection={handleClearModelSelection}
          isLoading={isLoadingModels}
        />

        {/* Section 2: Test Suite Runner */}
        <TestRunner
          selectedModelCount={selectedModelIds.length}
          selectedTestTypes={selectedTestTypes}
          onToggleTestType={handleToggleTestType}
          onRunTests={handleRunTests}
          isRunning={isRunningTests}
          progressText={progressText}
          mockMode={mockMode}
        />

        {/* Section 3: Results & Comparison Tabs */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveTab('results')}
                className={`flex items-center gap-2 text-xs font-bold px-4 py-2 rounded-lg transition ${
                  activeTab === 'results'
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                    : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Table className="w-4 h-4" />
                <span>Results Table</span>
              </button>

              <button
                onClick={() => setActiveTab('comparison')}
                className={`flex items-center gap-2 text-xs font-bold px-4 py-2 rounded-lg transition ${
                  activeTab === 'comparison'
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                    : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <BarChart2 className="w-4 h-4" />
                <span>Model Comparison Dashboard</span>
              </button>
            </div>
          </div>

          {activeTab === 'results' ? (
            <ResultsTable results={results} isLoading={isLoadingResults} />
          ) : (
            <ModelComparison results={results} />
          )}
        </div>
      </main>

      <footer className="border-t border-slate-900 py-6 text-center text-xs text-slate-600">
        OpenRouter Benchmark Suite • Built with Next.js, Prisma, SQLite, Zod & Tailwind CSS
      </footer>
    </div>
  );
}
