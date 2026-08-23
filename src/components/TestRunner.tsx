'use client';

import React, { useState } from 'react';
import { ModelCapability } from '@/types/openrouter';
import { Play, Settings2, CheckCircle2, AlertTriangle, Upload, FileAudio, Zap } from 'lucide-react';
import { SAMPLE_STT_REFERENCE_TEXT, SAMPLE_WAV_BASE64 } from '@/lib/audio/sample';
import { AudioPlayer } from './AudioPlayer';

interface TestRunnerProps {
  selectedModelCount: number;
  selectedTestTypes: ModelCapability[];
  onToggleTestType: (cap: ModelCapability) => void;
  onRunTests: (customInputs: any) => void;
  isRunning: boolean;
  progressText: string;
  mockMode: boolean;
}

export const TestRunner: React.FC<TestRunnerProps> = ({
  selectedModelCount,
  selectedTestTypes,
  onToggleTestType,
  onRunTests,
  isRunning,
  progressText,
  mockMode,
}) => {
  const [showAdvancedInputs, setShowAdvancedInputs] = useState(false);

  // Custom Test Inputs State
  const [textPrompt, setTextPrompt] = useState("Explain quantum computing in one simple sentence.");
  const [sttAudioBase64, setSttAudioBase64] = useState<string | null>(null);
  const [sttFilename, setSttFilename] = useState<string | null>(null);
  const [sttReferenceText, setSttAudioReferenceText] = useState(SAMPLE_STT_REFERENCE_TEXT);
  const [ttsText, setTtsText] = useState("Welcome to OpenRouter model benchmark suite.");
  const [embeddingTextA, setEmbeddingTextA] = useState("Artificial intelligence is advancing rapidly.");
  const [embeddingTextB, setEmbeddingTextB] = useState("Machine learning is making swift progress.");
  const [rerankQuery, setRerankQuery] = useState("What is the capital of France?");
  const [rerankDocs, setRerankDocs] = useState(
    "Paris is the capital of France.\nBerlin is the capital of Germany.\nTokyo is the capital of Japan."
  );

  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleAudioFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setIsUploading(true);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/audio/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to upload audio');
      }

      setSttAudioBase64(data.audioBase64);
      setSttFilename(file.name);
    } catch (err: any) {
      setUploadError(err.message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleExecute = () => {
    const customInputs = {
      text: { prompt: textPrompt },
      stt: { audioBase64: sttAudioBase64 || undefined, referenceText: sttReferenceText },
      tts: { text: ttsText },
      embedding: { textA: embeddingTextA, textB: embeddingTextB },
      rerank: {
        query: rerankQuery,
        documents: rerankDocs.split('\n').map((d) => d.trim()).filter(Boolean),
      },
    };

    onRunTests(customInputs);
  };

  const allCapabilities: { type: ModelCapability; label: string; desc: string }[] = [
    { type: 'text', label: 'Text / Chat', desc: 'Standardized text prompt response' },
    { type: 'speech-to-text', label: 'Speech-to-Text', desc: 'Transcribe audio test payload' },
    { type: 'text-to-speech', label: 'Text-to-Speech', desc: 'Generate audio from standardized text' },
    { type: 'embedding', label: 'Embedding', desc: 'Generate vectors & calculate Cosine Similarity' },
    { type: 'rerank', label: 'Rerank', desc: 'Document re-ranking and MRR metrics' },
  ];

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            Test Suite Runner
            {mockMode && (
              <span className="text-xs bg-amber-500/20 text-amber-300 font-medium px-2 py-0.5 rounded border border-amber-500/30 flex items-center gap-1">
                <Zap className="w-3 h-3" /> Mock Mode Active
              </span>
            )}
          </h2>
          <p className="text-xs text-slate-400">
            Select target capability tests. Unsupported capabilities for selected models will be automatically <strong className="text-amber-400">Skipped</strong>.
          </p>
        </div>

        <button
          onClick={() => setShowAdvancedInputs(!showAdvancedInputs)}
          className="flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300 font-medium bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-lg transition"
        >
          <Settings2 className="w-3.5 h-3.5" />
          <span>{showAdvancedInputs ? 'Hide Custom Test Inputs' : 'Customize Test Inputs'}</span>
        </button>
      </div>

      {/* Capability Selector Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {allCapabilities.map((cap) => {
          const isSelected = selectedTestTypes.includes(cap.type);
          return (
            <div
              key={cap.type}
              onClick={() => onToggleTestType(cap.type)}
              className={`p-3.5 rounded-xl border cursor-pointer transition flex flex-col justify-between ${
                isSelected
                  ? 'bg-indigo-950/40 border-indigo-500/80 text-white shadow-lg shadow-indigo-950/50'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-xs">{cap.label}</span>
                  <div
                    className={`w-4 h-4 rounded flex items-center justify-center border text-[10px] ${
                      isSelected
                        ? 'bg-indigo-600 border-indigo-500 text-white'
                        : 'border-slate-700 bg-slate-900'
                    }`}
                  >
                    {isSelected && '✓'}
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">{cap.desc}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Custom Test Inputs Accordion */}
      {showAdvancedInputs && (
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs space-y-4">
          <h3 className="font-bold text-white border-b border-slate-800 pb-2">Custom Input Configurations</h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Text Test Input */}
            <div className="space-y-1">
              <label className="font-medium text-slate-300">Text Prompt</label>
              <textarea
                value={textPrompt}
                onChange={(e) => setTextPrompt(e.target.value)}
                rows={2}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            {/* Speech to Text Audio Upload Input */}
            <div className="space-y-1">
              <label className="font-medium text-slate-300">Speech-to-Text Audio Test Payload</label>
              <div className="flex items-center gap-2">
                <label className="flex-1 flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-lg p-2 text-slate-400 cursor-pointer hover:border-slate-700">
                  <Upload className="w-4 h-4 text-indigo-400" />
                  <span className="truncate">{sttFilename || 'Upload custom WAV/MP3 file (Max 10MB)'}</span>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioFileUpload}
                    className="hidden"
                  />
                </label>
                <AudioPlayer audioBase64={sttAudioBase64 || SAMPLE_WAV_BASE64} format="wav" />
              </div>
              {uploadError && <p className="text-rose-400 text-[11px]">{uploadError}</p>}
            </div>

            {/* Text to Speech Input */}
            <div className="space-y-1">
              <label className="font-medium text-slate-300">Text-to-Speech Prompt</label>
              <input
                type="text"
                value={ttsText}
                onChange={(e) => setTtsText(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            {/* Embedding Inputs */}
            <div className="space-y-1">
              <label className="font-medium text-slate-300">Embedding Inputs (Text A vs Text B)</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={embeddingTextA}
                  onChange={(e) => setEmbeddingTextA(e.target.value)}
                  placeholder="Text A"
                  className="bg-slate-900 border border-slate-800 rounded-lg p-2 text-white focus:outline-none"
                />
                <input
                  type="text"
                  value={embeddingTextB}
                  onChange={(e) => setEmbeddingTextB(e.target.value)}
                  placeholder="Text B"
                  className="bg-slate-900 border border-slate-800 rounded-lg p-2 text-white focus:outline-none"
                />
              </div>
            </div>

            {/* Rerank Query & Docs */}
            <div className="md:col-span-2 space-y-1">
              <label className="font-medium text-slate-300">Rerank Query & Documents (1 per line)</label>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={rerankQuery}
                  onChange={(e) => setRerankQuery(e.target.value)}
                  placeholder="Query"
                  className="bg-slate-900 border border-slate-800 rounded-lg p-2 text-white focus:outline-none"
                />
                <textarea
                  value={rerankDocs}
                  onChange={(e) => setRerankDocs(e.target.value)}
                  rows={2}
                  placeholder="Documents"
                  className="md:col-span-2 bg-slate-900 border border-slate-800 rounded-lg p-2 text-white focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Execution Control & Live Progress */}
      <div className="pt-2 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="text-xs text-slate-400">
          Target: <strong className="text-white">{selectedModelCount}</strong> models ×{' '}
          <strong className="text-white">{selectedTestTypes.length}</strong> test capabilities ={' '}
          <strong className="text-indigo-400">{selectedModelCount * selectedTestTypes.length}</strong> total test runs
        </div>

        <button
          onClick={handleExecute}
          disabled={isRunning || selectedModelCount === 0 || selectedTestTypes.length === 0}
          className="w-full sm:w-auto px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-600 text-white font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition flex items-center justify-center gap-2 text-xs"
        >
          {isRunning ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Running Benchmarks...</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-white" />
              <span>Run Benchmark Tests</span>
            </>
          )}
        </button>
      </div>

      {/* Progress Bar Indicator */}
      {isRunning && (
        <div className="bg-slate-950 border border-indigo-500/30 rounded-lg p-3 space-y-2 animate-pulse">
          <div className="flex items-center justify-between text-xs text-indigo-300 font-medium">
            <span>{progressText || 'Executing benchmark suite...'}</span>
          </div>
          <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
            <div className="bg-indigo-500 h-1.5 rounded-full animate-indeterminate" />
          </div>
        </div>
      )}
    </div>
  );
};
