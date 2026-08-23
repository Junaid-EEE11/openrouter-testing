'use client';

import React, { useMemo } from 'react';
import { BenchmarkResultData } from '@/types/openrouter';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { BarChart2, DollarSign, Clock, Award } from 'lucide-react';

interface ModelComparisonProps {
  results: BenchmarkResultData[];
}

export const ModelComparison: React.FC<ModelComparisonProps> = ({ results }) => {
  // Group results by model and calculate averages
  const chartData = useMemo(() => {
    const map: Record<
      string,
      {
        modelName: string;
        totalLatency: number;
        totalCost: number;
        totalQuality: number;
        testCount: number;
        qualityCount: number;
      }
    > = {};

    for (const res of results) {
      if (res.status !== 'success') continue;

      const key = res.modelName;
      if (!map[key]) {
        map[key] = {
          modelName: key,
          totalLatency: 0,
          totalCost: 0,
          totalQuality: 0,
          testCount: 0,
          qualityCount: 0,
        };
      }

      map[key].totalLatency += res.latencyMs;
      map[key].totalCost += res.estimatedCostUsd || 0;
      map[key].testCount += 1;

      if (res.qualityMetricValue !== null && res.qualityMetricValue !== undefined) {
        map[key].totalQuality += res.qualityMetricValue;
        map[key].qualityCount += 1;
      }
    }

    return Object.values(map).map((item) => ({
      modelName: item.modelName.length > 18 ? item.modelName.substring(0, 18) + '...' : item.modelName,
      avgLatencyMs: Math.round(item.totalLatency / item.testCount),
      totalCostUsd: Number(item.totalCost.toFixed(6)),
      avgQualityScore: item.qualityCount > 0 ? Number((item.totalQuality / item.qualityCount).toFixed(2)) : 0,
      testCount: item.testCount,
    }));
  }, [results]);

  if (chartData.length === 0) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-500 shadow-xl">
        <BarChart2 className="w-8 h-8 mx-auto mb-2 text-slate-600" />
        <p className="text-xs">
          No successful benchmark test data recorded yet for model comparison. Run tests above to visualize comparison charts.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl space-y-6">
      <div>
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          Model Benchmark Comparison
          <span className="text-xs bg-indigo-500/20 text-indigo-300 font-medium px-2 py-0.5 rounded border border-indigo-500/30">
            {chartData.length} Models
          </span>
        </h2>
        <p className="text-xs text-slate-400">
          Comparing response latency, estimated cost, and quality metrics across models.
        </p>
      </div>

      {/* Summary Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
        <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl flex items-center gap-3">
          <div className="p-2.5 bg-indigo-600/20 text-indigo-400 rounded-lg">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <span className="text-slate-400 text-[11px] block">FASTEST MODEL</span>
            <span className="font-bold text-white text-sm">
              {[...chartData].sort((a, b) => a.avgLatencyMs - b.avgLatencyMs)[0]?.modelName}
            </span>
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl flex items-center gap-3">
          <div className="p-2.5 bg-emerald-600/20 text-emerald-400 rounded-lg">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <span className="text-slate-400 text-[11px] block">LOWEST COST MODEL</span>
            <span className="font-bold text-white text-sm">
              {[...chartData].sort((a, b) => a.totalCostUsd - b.totalCostUsd)[0]?.modelName}
            </span>
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl flex items-center gap-3">
          <div className="p-2.5 bg-purple-600/20 text-purple-400 rounded-lg">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <span className="text-slate-400 text-[11px] block">HIGHEST QUALITY SCORE</span>
            <span className="font-bold text-white text-sm">
              {[...chartData].sort((a, b) => b.avgQualityScore - a.avgQualityScore)[0]?.modelName}
            </span>
          </div>
        </div>
      </div>

      {/* Visual Recharts Bar Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
        {/* Latency Comparison Chart */}
        <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-3">
          <h3 className="text-xs font-bold text-slate-300">Average Response Latency (ms) - Lower is Better</h3>
          <div className="h-60 text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="modelName" stroke="#64748b" tick={{ fontSize: 10 }} />
                <YAxis stroke="#64748b" tick={{ fontSize: 10 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }}
                />
                <Bar dataKey="avgLatencyMs" name="Avg Latency (ms)" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Quality Score Comparison Chart */}
        <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-3">
          <h3 className="text-xs font-bold text-slate-300">Average Quality Score - Higher is Better</h3>
          <div className="h-60 text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="modelName" stroke="#64748b" tick={{ fontSize: 10 }} />
                <YAxis stroke="#64748b" tick={{ fontSize: 10 }} domain={[0, 1]} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }}
                />
                <Bar dataKey="avgQualityScore" name="Avg Quality Score" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
