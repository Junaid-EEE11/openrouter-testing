import { describe, it, expect } from 'vitest';
import { detectCapabilities, parsePricing, parseDetectedModel } from '@/lib/openrouter/capabilities';
import { OpenRouterModelRaw } from '@/types/openrouter';

describe('OpenRouter Dynamic Capability Detection', () => {
  it('detects text capability for standard LLM metadata', () => {
    const modelRaw: OpenRouterModelRaw = {
      id: 'openai/gpt-4o',
      name: 'GPT-4o',
      architecture: {
        input_modalities: ['text', 'image'],
        output_modalities: ['text'],
      },
    };

    const capabilities = detectCapabilities(modelRaw);
    expect(capabilities).toContain('text');
    expect(capabilities).not.toContain('speech-to-text');
  });

  it('detects speech-to-text capability for audio input models', () => {
    const modelRaw: OpenRouterModelRaw = {
      id: 'openai/whisper-large-v3',
      name: 'Whisper Large v3',
      architecture: {
        input_modalities: ['audio'],
        output_modalities: ['text'],
      },
    };

    const capabilities = detectCapabilities(modelRaw);
    expect(capabilities).toContain('speech-to-text');
  });

  it('detects text-to-speech capability for audio output models', () => {
    const modelRaw: OpenRouterModelRaw = {
      id: 'elevenlabs/eleven-turbo-v2',
      name: 'Eleven Turbo v2',
      architecture: {
        input_modalities: ['text'],
        output_modalities: ['audio'],
      },
    };

    const capabilities = detectCapabilities(modelRaw);
    expect(capabilities).toContain('text-to-speech');
  });

  it('detects embedding capability for vector models', () => {
    const modelRaw: OpenRouterModelRaw = {
      id: 'openai/text-embedding-3-small',
      name: 'Text Embedding 3 Small',
      architecture: {
        input_modalities: ['text'],
        output_modalities: ['embeddings'],
      },
    };

    const capabilities = detectCapabilities(modelRaw);
    expect(capabilities).toContain('embedding');
  });

  it('detects rerank capability for reranker models', () => {
    const modelRaw: OpenRouterModelRaw = {
      id: 'cohere/rerank-v3.5',
      name: 'Cohere Rerank v3.5',
      description: 'Document re-ranking cross encoder model',
      architecture: {
        input_modalities: ['text'],
        output_modalities: ['text'],
      },
    };

    const capabilities = detectCapabilities(modelRaw);
    expect(capabilities).toContain('rerank');
  });

  it('parses pricing correctly from string and number values', () => {
    const pricing = parsePricing({
      prompt: '0.0000025',
      completion: '0.0000100',
      request: 0,
    });

    expect(pricing.promptUsdPerToken).toBe(0.0000025);
    expect(pricing.completionUsdPerToken).toBe(0.0000100);
    expect(pricing.requestUsd).toBe(0);
  });
});
