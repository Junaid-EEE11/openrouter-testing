import { z } from 'zod';

// OpenRouter API Raw Model Types
export interface OpenRouterPricing {
  prompt?: string | number;
  completion?: string | number;
  request?: string | number;
  image?: string | number;
  web_search?: string | number;
}

export interface OpenRouterArchitecture {
  input_modalities?: string[];
  output_modalities?: string[];
  tokenizer?: string;
  instruct_type?: string;
  modality?: string;
}

export interface OpenRouterTopProvider {
  context_length?: number;
  max_completion_tokens?: number;
  is_moderated?: boolean;
}

export interface OpenRouterModelRaw {
  id: string;
  name: string;
  created?: number;
  description?: string;
  context_length?: number;
  architecture?: OpenRouterArchitecture;
  pricing?: OpenRouterPricing;
  top_provider?: OpenRouterTopProvider;
  supported_parameters?: string[];
  per_request_limits?: Record<string, number> | null;
}

export interface OpenRouterModelsResponse {
  data: OpenRouterModelRaw[];
}

// Supported Capability Enum
export type ModelCapability = 
  | 'text'
  | 'speech-to-text'
  | 'text-to-speech'
  | 'embedding'
  | 'rerank';

// Processed Model Model
export interface DetectedModel {
  id: string;
  name: string;
  description: string;
  contextLength: number;
  inputModalities: string[];
  outputModalities: string[];
  supportedCapabilities: ModelCapability[];
  supportedParameters: string[];
  pricing: {
    promptUsdPerToken: number;
    completionUsdPerToken: number;
    requestUsd: number;
    imageUsd: number;
  };
}

// Test Configuration & Inputs
export interface TextTestInput {
  prompt: string;
  systemPrompt?: string;
}

export interface STTTestInput {
  audioBase64: string; // Base64 encoded audio
  audioFormat: 'wav' | 'mp3' | 'ogg' | 'm4a';
  referenceText?: string; // Expected transcription for WER calculation
}

export interface TTSTestInput {
  text: string;
  voice?: string;
}

export interface EmbeddingTestInput {
  textA: string;
  textB: string;
}

export interface RerankTestInput {
  query: string;
  documents: string[];
  relevantDocIndex?: number; // Ground truth index for MRR calculation
}

export type TestInput = 
  | TextTestInput 
  | STTTestInput 
  | TTSTestInput 
  | EmbeddingTestInput 
  | RerankTestInput;

// Single Benchmark Result Schema
export type TestStatus = 'success' | 'failed' | 'skipped';

export interface BenchmarkResultData {
  id: string;
  modelId: string;
  modelName: string;
  testType: ModelCapability;
  status: TestStatus;
  skipReason?: string | null;
  input: string; // JSON string
  output?: string | null; // JSON string or text or audio base64/url
  latencyMs: number;
  promptTokens?: number | null;
  completionTokens?: number | null;
  totalTokens?: number | null;
  estimatedCostUsd?: number | null;
  qualityMetricName?: string | null;
  qualityMetricValue?: number | null;
  errorMessage?: string | null;
  createdAt: string | Date;
}

// Request Schemas for Zod Validation
export const RunTestSchema = z.object({
  modelIds: z.array(z.string()).min(1, 'Select at least one model'),
  testTypes: z.array(z.enum(['text', 'speech-to-text', 'text-to-speech', 'embedding', 'rerank'])).min(1, 'Select at least one test type'),
  mockMode: z.boolean().optional(),
  customInputs: z.object({
    text: z.object({ prompt: z.string().optional() }).optional(),
    stt: z.object({ audioBase64: z.string().optional(), referenceText: z.string().optional() }).optional(),
    tts: z.object({ text: z.string().optional() }).optional(),
    embedding: z.object({ textA: z.string().optional(), textB: z.string().optional() }).optional(),
    rerank: z.object({ query: z.string().optional(), documents: z.array(z.string()).optional() }).optional(),
  }).optional(),
});

export type RunTestRequest = z.infer<typeof RunTestSchema>;
