import { ModelCapability, DetectedModel, BenchmarkResultData } from '@/types/openrouter';
import { OpenRouterClient } from './client';
import { executeMockTest } from './mock';
import { 
  calculateCosineSimilarity, 
  calculateWordErrorRate, 
  calculateMRR, 
  calculateTextQualityScore,
  calculateEstimatedCost 
} from './metrics';
import { SAMPLE_STT_REFERENCE_TEXT, SAMPLE_WAV_BASE64 } from '../audio/sample';

export interface ExecuteTestOptions {
  model: DetectedModel;
  testType: ModelCapability;
  mockMode?: boolean;
  customInputs?: any;
  apiKey?: string;
}

/**
 * Runs a single benchmark test for a given model and test capability.
 * Unsupported capabilities are strictly marked SKIPPED, not Failed.
 */
export async function executeBenchmarkTest(
  options: ExecuteTestOptions
): Promise<Omit<BenchmarkResultData, 'id' | 'createdAt'>> {
  const { model, testType, mockMode, customInputs, apiKey } = options;

  // 1. Capability Check: Mark SKIPPED if capability is not supported
  if (!model.supportedCapabilities.includes(testType)) {
    return {
      modelId: model.id,
      modelName: model.name,
      testType,
      status: 'skipped',
      skipReason: `Model '${model.name}' does not support the '${testType}' capability.`,
      input: JSON.stringify({ note: 'Skipped capability check' }),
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

  // 2. Check Mock Mode or missing API Key fallback
  const effectiveApiKey = apiKey || process.env.OPENROUTER_API_KEY;
  const isMock = mockMode || process.env.MOCK_MODE === 'true' || !effectiveApiKey;

  if (isMock) {
    return await executeMockTest(model, testType, customInputs);
  }

  // 3. Live API Execution
  const client = new OpenRouterClient(effectiveApiKey);
  const startTime = performance.now();

  try {
    switch (testType) {
      case 'text': {
        const prompt = customInputs?.text?.prompt || "Explain quantum computing in one simple sentence.";
        const response = await client.sendTextPrompt(model.id, prompt);
        const endTime = performance.now();
        const latencyMs = Math.round(endTime - startTime);

        const choice = response.choices?.[0];
        const content = choice?.message?.content || choice?.text || '';
        const usage = response.usage || {};
        const promptTokens = usage.prompt_tokens || 0;
        const completionTokens = usage.completion_tokens || 0;
        const totalTokens = usage.total_tokens || (promptTokens + completionTokens);

        const estimatedCost = calculateEstimatedCost(
          promptTokens,
          completionTokens,
          model.pricing.promptUsdPerToken,
          model.pricing.completionUsdPerToken,
          model.pricing.requestUsd
        );

        const qualityScore = calculateTextQualityScore(content, prompt);

        return {
          modelId: model.id,
          modelName: model.name,
          testType: 'text',
          status: 'success',
          input: JSON.stringify({ prompt }),
          output: JSON.stringify({ response: content }),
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
        const audioBase64 = customInputs?.stt?.audioBase64 || SAMPLE_WAV_BASE64;
        const referenceText = customInputs?.stt?.referenceText || SAMPLE_STT_REFERENCE_TEXT;

        const response = await client.transcribeAudio(model.id, audioBase64);
        const endTime = performance.now();
        const latencyMs = Math.round(endTime - startTime);

        const transcription = response.text || response.transcription || JSON.stringify(response);
        const wer = calculateWordErrorRate(transcription, referenceText);
        const accuracy = Number((1 - wer).toFixed(4));

        const usage = response.usage || {};
        const promptTokens = usage.prompt_tokens || null;
        const completionTokens = usage.completion_tokens || null;
        const totalTokens = usage.total_tokens || (promptTokens && completionTokens ? promptTokens + completionTokens : null);

        const estimatedCost = promptTokens !== null
          ? calculateEstimatedCost(
              promptTokens || 0,
              completionTokens || 0,
              model.pricing.promptUsdPerToken,
              model.pricing.completionUsdPerToken,
              model.pricing.requestUsd
            )
          : null;

        return {
          modelId: model.id,
          modelName: model.name,
          testType: 'speech-to-text',
          status: 'success',
          input: JSON.stringify({ referenceText, audioBase64 }),
          output: JSON.stringify({ transcription }),
          latencyMs,
          promptTokens,
          completionTokens,
          totalTokens,
          estimatedCostUsd: estimatedCost,
          qualityMetricName: 'Word Error Rate (WER) Accuracy',
          qualityMetricValue: accuracy,
        };
      }

      case 'text-to-speech': {
        const text = customInputs?.tts?.text || "Welcome to OpenRouter model benchmark suite.";
        const response = await client.generateSpeech(model.id, text);
        const endTime = performance.now();
        const latencyMs = Math.round(endTime - startTime);

        const audioBase64 = response.audioBase64 || '';
        const audioSizeKb = Number((audioBase64.length * 0.75 / 1024).toFixed(2));

        return {
          modelId: model.id,
          modelName: model.name,
          testType: 'text-to-speech',
          status: 'success',
          input: JSON.stringify({ text }),
          output: JSON.stringify({ audioBase64, format: response.format || 'wav', audioSizeKb }),
          latencyMs,
          promptTokens: Math.ceil(text.length / 4),
          completionTokens: null,
          totalTokens: Math.ceil(text.length / 4),
          estimatedCostUsd: null,
          qualityMetricName: 'Audio Output Size (KB)',
          qualityMetricValue: audioSizeKb,
        };
      }

      case 'embedding': {
        const textA = customInputs?.embedding?.textA || "Artificial intelligence is advancing rapidly.";
        const textB = customInputs?.embedding?.textB || "Machine learning is making swift progress.";

        const [resA, resB] = await Promise.all([
          client.createEmbedding(model.id, textA),
          client.createEmbedding(model.id, textB),
        ]);
        const endTime = performance.now();
        const latencyMs = Math.round(endTime - startTime);

        const vecA = resA.data?.[0]?.embedding || [];
        const vecB = resB.data?.[0]?.embedding || [];
        const similarity = calculateCosineSimilarity(vecA, vecB);

        const promptTokens = (resA.usage?.prompt_tokens || 0) + (resB.usage?.prompt_tokens || 0);

        return {
          modelId: model.id,
          modelName: model.name,
          testType: 'embedding',
          status: 'success',
          input: JSON.stringify({ textA, textB }),
          output: JSON.stringify({ vectorDimensions: vecA.length, cosineSimilarity: similarity }),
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

        const response = await client.rerankDocuments(model.id, query, docs);
        const endTime = performance.now();
        const latencyMs = Math.round(endTime - startTime);

        const results = response.results || response.data || [];
        const topIndex = results[0]?.index ?? 0;
        const mrr = calculateMRR([topIndex], 0);

        return {
          modelId: model.id,
          modelName: model.name,
          testType: 'rerank',
          status: 'success',
          input: JSON.stringify({ query, documentsCount: docs.length }),
          output: JSON.stringify({ rankings: results }),
          latencyMs,
          promptTokens: response.usage?.prompt_tokens || null,
          completionTokens: null,
          totalTokens: response.usage?.total_tokens || null,
          estimatedCostUsd: null,
          qualityMetricName: 'MRR Score',
          qualityMetricValue: mrr,
        };
      }

      default:
        throw new Error(`Unsupported test type '${testType}'`);
    }
  } catch (err: any) {
    const endTime = performance.now();
    const latencyMs = Math.round(endTime - startTime);

    return {
      modelId: model.id,
      modelName: model.name,
      testType,
      status: 'failed',
      input: JSON.stringify({ customInputs }),
      output: null,
      latencyMs,
      promptTokens: null,
      completionTokens: null,
      totalTokens: null,
      estimatedCostUsd: null,
      qualityMetricName: null,
      qualityMetricValue: null,
      errorMessage: err.message || 'Unknown test execution error',
    };
  }
}
