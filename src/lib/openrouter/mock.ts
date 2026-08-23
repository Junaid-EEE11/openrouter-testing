import { ModelCapability, DetectedModel, BenchmarkResultData } from '@/types/openrouter';
import { 
  calculateCosineSimilarity, 
  calculateWordErrorRate, 
  calculateMRR, 
  calculateTextQualityScore,
  calculateEstimatedCost 
} from './metrics';
import { SAMPLE_STT_REFERENCE_TEXT, SAMPLE_WAV_BASE64 } from '../audio/sample';

/**
 * Generates realistic mock benchmark test results without calling OpenRouter API.
 */
export async function executeMockTest(
  model: DetectedModel,
  testType: ModelCapability,
  customInputs?: any
): Promise<Omit<BenchmarkResultData, 'id' | 'createdAt'>> {
  // Check capability support
  if (!model.supportedCapabilities.includes(testType)) {
    return {
      modelId: model.id,
      modelName: model.name,
      testType,
      status: 'skipped',
      skipReason: `Model '${model.name}' does not support '${testType}' capability.`,
      input: JSON.stringify({ note: 'Skipped test' }),
      output: null,
      latencyMs: 0,
      promptTokens: null,
      completionTokens: null,
      totalTokens: null,
      estimatedCostUsd: null,
      qualityMetricName: null,
      qualityMetricValue: null,
      errorMessage: null,
    };
  }

  // Simulate network latency
  const baseLatency = {
    'text': 220,
    'speech-to-text': 310,
    'text-to-speech': 420,
    'embedding': 110,
    'rerank': 140,
  }[testType] || 200;
  
  const latencyMs = baseLatency + Math.floor(Math.random() * 80);
  await new Promise((resolve) => setTimeout(resolve, 50)); // small delay for UI live progress feel

  switch (testType) {
    case 'text': {
      const prompt = customInputs?.text?.prompt || "Explain quantum computing in one simple sentence.";
      const mockOutput = `[Mock Response for ${model.name}]: Quantum computing uses quantum bits (qubits) that can exist in multiple states simultaneously to solve complex problems exponentially faster than classical computers.`;
      const promptTokens = Math.ceil(prompt.length / 4);
      const completionTokens = Math.ceil(mockOutput.length / 4);
      const totalTokens = promptTokens + completionTokens;
      const estimatedCost = calculateEstimatedCost(
        promptTokens,
        completionTokens,
        model.pricing.promptUsdPerToken,
        model.pricing.completionUsdPerToken,
        model.pricing.requestUsd
      );
      const qualityScore = calculateTextQualityScore(mockOutput, prompt);

      return {
        modelId: model.id,
        modelName: model.name,
        testType: 'text',
        status: 'success',
        input: JSON.stringify({ prompt }),
        output: JSON.stringify({ response: mockOutput }),
        latencyMs,
        promptTokens,
        completionTokens,
        totalTokens,
        estimatedCostUsd: estimatedCost,
        qualityMetricName: 'Quality Score (0-1)',
        qualityMetricValue: qualityScore,
      };
    }

    case 'speech-to-text': {
      const referenceText = customInputs?.stt?.referenceText || SAMPLE_STT_REFERENCE_TEXT;
      const transcription = referenceText; // Perfect transcription in mock
      const wer = calculateWordErrorRate(transcription, referenceText);
      const promptTokens = 20;
      const completionTokens = 12;

      return {
        modelId: model.id,
        modelName: model.name,
        testType: 'speech-to-text',
        status: 'success',
        input: JSON.stringify({ referenceText, audio: 'sample_audio.wav' }),
        output: JSON.stringify({ transcription }),
        latencyMs,
        promptTokens,
        completionTokens,
        totalTokens: promptTokens + completionTokens,
        estimatedCostUsd: 0.0001,
        qualityMetricName: 'Word Error Rate (WER)',
        qualityMetricValue: Number((1 - wer).toFixed(4)), // Accuracy score (1 - WER)
      };
    }

    case 'text-to-speech': {
      const text = customInputs?.tts?.text || "Welcome to OpenRouter model benchmark suite.";
      const audioBase64 = SAMPLE_WAV_BASE64;
      const audioSizeKb = Number((SAMPLE_WAV_BASE64.length * 0.75 / 1024).toFixed(2));

      return {
        modelId: model.id,
        modelName: model.name,
        testType: 'text-to-speech',
        status: 'success',
        input: JSON.stringify({ text }),
        output: JSON.stringify({ audioBase64, format: 'wav', audioSizeKb }),
        latencyMs,
        promptTokens: Math.ceil(text.length / 4),
        completionTokens: 0,
        totalTokens: Math.ceil(text.length / 4),
        estimatedCostUsd: 0.00015,
        qualityMetricName: 'Audio Output Size (KB)',
        qualityMetricValue: audioSizeKb,
      };
    }

    case 'embedding': {
      const textA = customInputs?.embedding?.textA || "Artificial intelligence is advancing rapidly.";
      const textB = customInputs?.embedding?.textB || "Machine learning is making swift progress.";
      
      // Deterministic pseudo-vector generation for mock
      const vectorA = Array.from({ length: 128 }, (_, i) => Math.sin(i * 0.1));
      const vectorB = Array.from({ length: 128 }, (_, i) => Math.sin(i * 0.1 + 0.05));
      const similarity = calculateCosineSimilarity(vectorA, vectorB);
      const promptTokens = Math.ceil((textA.length + textB.length) / 4);

      return {
        modelId: model.id,
        modelName: model.name,
        testType: 'embedding',
        status: 'success',
        input: JSON.stringify({ textA, textB }),
        output: JSON.stringify({ vectorDimensions: 128, cosineSimilarity: similarity }),
        latencyMs,
        promptTokens,
        completionTokens: 0,
        totalTokens: promptTokens,
        estimatedCostUsd: calculateEstimatedCost(
          promptTokens,
          0,
          model.pricing.promptUsdPerToken,
          0,
          model.pricing.requestUsd
        ),
        qualityMetricName: 'Cosine Similarity',
        qualityMetricValue: Number(similarity.toFixed(4)),
      };
    }

    case 'rerank': {
      const query = customInputs?.rerank?.query || "What is the capital of France?";
      const docs = customInputs?.rerank?.documents || [
        "Paris is the capital of France.",
        "Berlin is the capital of Germany.",
        "Tokyo is the capital of Japan."
      ];
      
      // Mock ranking results (Paris at index 0 ranked first)
      const rankedResults = docs.map((doc: string, idx: number) => ({
        document: doc,
        originalIndex: idx,
        score: idx === 0 ? 0.98 : idx === 1 ? 0.25 : 0.12,
      })).sort((a: { score: number }, b: { score: number }) => b.score - a.score);

      const mrr = calculateMRR(rankedResults.map((r: { originalIndex: number }) => r.originalIndex), 0);

      return {
        modelId: model.id,
        modelName: model.name,
        testType: 'rerank',
        status: 'success',
        input: JSON.stringify({ query, documentsCount: docs.length }),
        output: JSON.stringify({ rankings: rankedResults }),
        latencyMs,
        promptTokens: 45,
        completionTokens: 0,
        totalTokens: 45,
        estimatedCostUsd: 0.00008,
        qualityMetricName: 'MRR Score',
        qualityMetricValue: mrr,
      };
    }

    default:
      throw new Error(`Unsupported test type '${testType}'`);
  }
}
