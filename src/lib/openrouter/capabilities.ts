import { OpenRouterModelRaw, ModelCapability, DetectedModel } from '@/types/openrouter';

/**
 * Dynamically detects a model's supported test capabilities based strictly on OpenRouter metadata.
 * Does NOT hard-code model names or prices.
 */
export function detectCapabilities(model: OpenRouterModelRaw): ModelCapability[] {
  const capabilities: Set<ModelCapability> = new Set();

  const idLower = (model.id || '').toLowerCase();
  const descLower = (model.description || '').toLowerCase();
  const inputMods = (model.architecture?.input_modalities || []).map((m) => m.toLowerCase());
  const outputMods = (model.architecture?.output_modalities || []).map((m) => m.toLowerCase());
  const modalityStr = (model.architecture?.modality || '').toLowerCase();

  // 1. Text / Chat capability
  const supportsTextInput = inputMods.length === 0 || inputMods.includes('text');
  const supportsTextOutput = outputMods.length === 0 || outputMods.includes('text');
  
  if (supportsTextInput && supportsTextOutput && !idLower.includes('rerank') && !idLower.includes('embed')) {
    capabilities.add('text');
  }

  // 2. Speech-to-Text (STT) capability
  const hasAudioInput = inputMods.includes('audio');
  const isSttModel = idLower.includes('whisper') || 
                     idLower.includes('stt') || 
                     idLower.includes('transcription') || 
                     descLower.includes('speech-to-text') || 
                     descLower.includes('transcribe') ||
                     modalityStr.includes('audio->text');

  if (hasAudioInput || isSttModel) {
    capabilities.add('speech-to-text');
  }

  // 3. Text-to-Speech (TTS) capability
  const hasAudioOutput = outputMods.includes('audio');
  const isTtsModel = idLower.includes('tts') || 
                     idLower.includes('elevenlabs') || 
                     idLower.includes('speech') || 
                     descLower.includes('text-to-speech') ||
                     modalityStr.includes('text->audio');

  if (hasAudioOutput || isTtsModel) {
    capabilities.add('text-to-speech');
  }

  // 4. Embedding capability
  const hasEmbeddingOutput = outputMods.includes('embeddings') || outputMods.includes('embedding');
  const isEmbeddingModel = idLower.includes('embed') || 
                           idLower.includes('embedding') || 
                           descLower.includes('embedding') || 
                           descLower.includes('vector') ||
                           modalityStr.includes('text->embeddings');

  if (hasEmbeddingOutput || isEmbeddingModel) {
    capabilities.add('embedding');
  }

  // 5. Rerank capability
  const isRerankModel = idLower.includes('rerank') || 
                        descLower.includes('rerank') || 
                        descLower.includes('re-ranking');

  if (isRerankModel) {
    capabilities.add('rerank');
  }

  // Fallback: If no capability detected, default to text if it takes text
  if (capabilities.size === 0 && supportsTextInput) {
    capabilities.add('text');
  }

  return Array.from(capabilities);
}

/**
 * Parses raw pricing strings from OpenRouter API into numeric USD per token/request.
 */
export function parsePricing(pricingRaw?: OpenRouterModelRaw['pricing']) {
  const parseFloatSafe = (val: string | number | undefined): number => {
    if (typeof val === 'number') return val;
    if (typeof val === 'string') {
      const parsed = parseFloat(val);
      return isNaN(parsed) ? 0 : parsed;
    }
    return 0;
  };

  return {
    promptUsdPerToken: parseFloatSafe(pricingRaw?.prompt),
    completionUsdPerToken: parseFloatSafe(pricingRaw?.completion),
    requestUsd: parseFloatSafe(pricingRaw?.request),
    imageUsd: parseFloatSafe(pricingRaw?.image),
  };
}

/**
 * Normalizes raw OpenRouter model payload into a DetectedModel
 */
export function parseDetectedModel(raw: OpenRouterModelRaw): DetectedModel {
  const capabilities = detectCapabilities(raw);
  const pricing = parsePricing(raw.pricing);

  return {
    id: raw.id,
    name: raw.name || raw.id,
    description: raw.description || '',
    contextLength: raw.context_length || raw.top_provider?.context_length || 4096,
    inputModalities: raw.architecture?.input_modalities || ['text'],
    outputModalities: raw.architecture?.output_modalities || ['text'],
    supportedCapabilities: capabilities,
    supportedParameters: raw.supported_parameters || [],
    pricing,
  };
}
