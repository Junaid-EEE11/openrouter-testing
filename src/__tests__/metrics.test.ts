import { describe, it, expect } from 'vitest';
import {
  calculateCosineSimilarity,
  calculateWordErrorRate,
  calculateMRR,
  calculateTextQualityScore,
  calculateEstimatedCost,
} from '@/lib/openrouter/metrics';

describe('Quality Metrics Calculations', () => {
  it('calculates cosine similarity correctly for identical and orthogonal vectors', () => {
    const vecA = [1, 0, 0];
    const vecB = [1, 0, 0];
    const vecC = [0, 1, 0];

    expect(calculateCosineSimilarity(vecA, vecB)).toBeCloseTo(1.0);
    expect(calculateCosineSimilarity(vecA, vecC)).toBeCloseTo(0.0);
  });

  it('calculates Word Error Rate (WER) accurately', () => {
    const ref = 'the quick brown fox jumps';
    const hypPerfect = 'the quick brown fox jumps';
    const hypOneError = 'the quick brown dog jumps'; // 1 substitution out of 5 = 0.2

    expect(calculateWordErrorRate(hypPerfect, ref)).toBe(0.0);
    expect(calculateWordErrorRate(hypOneError, ref)).toBeCloseTo(0.2);
  });

  it('calculates Mean Reciprocal Rank (MRR)', () => {
    expect(calculateMRR([0, 1, 2], 0)).toBe(1.0); // Rank 1 -> 1/1 = 1.0
    expect(calculateMRR([1, 0, 2], 0)).toBe(0.5); // Rank 2 -> 1/2 = 0.5
    expect(calculateMRR([2, 1, 0], 0)).toBeCloseTo(0.3333, 3); // Rank 3 -> 1/3
  });

  it('calculates estimated cost accurately', () => {
    const cost = calculateEstimatedCost(1000, 500, 0.000002, 0.000008, 0);
    // (1000 * 0.000002) + (500 * 0.000008) = 0.002 + 0.004 = 0.006
    expect(cost).toBe(0.006);
  });
});
