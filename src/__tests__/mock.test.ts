import { describe, it, expect } from 'vitest';
import { executeMockTest } from '@/lib/openrouter/mock';
import { DetectedModel } from '@/types/openrouter';

const mockTextModel: DetectedModel = {
  id: 'openai/gpt-4o',
  name: 'GPT-4o',
  description: 'Flagship model',
  contextLength: 128000,
  inputModalities: ['text'],
  outputModalities: ['text'],
  supportedCapabilities: ['text'],
  supportedParameters: [],
  pricing: { promptUsdPerToken: 0.0000025, completionUsdPerToken: 0.00001, requestUsd: 0, imageUsd: 0 },
};

describe('Mock Benchmark Test Runner', () => {
  it('executes text test successfully on supported text model', async () => {
    const result = await executeMockTest(mockTextModel, 'text');
    expect(result.status).toBe('success');
    expect(result.testType).toBe('text');
    expect(result.output).toContain('Quantum computing');
    expect(result.latencyMs).toBeGreaterThan(0);
    expect(result.qualityMetricName).toBe('Quality Score (0-1)');
  });

  it('marks test as SKIPPED when model lacks capability', async () => {
    // mockTextModel does not support 'speech-to-text'
    const result = await executeMockTest(mockTextModel, 'speech-to-text');
    expect(result.status).toBe('skipped');
    expect(result.skipReason).toContain("does not support 'speech-to-text'");
    expect(result.latencyMs).toBe(0);
  });
});
