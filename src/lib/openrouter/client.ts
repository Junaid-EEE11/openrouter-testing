import { OpenRouterModelsResponse, OpenRouterModelRaw } from '@/types/openrouter';
import { pcm16ToWavBase64 } from '@/lib/audio/sample';

const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

export class OpenRouterClientError extends Error {
  constructor(message: string, public statusCode?: number, public responseBody?: any) {
    super(message);
    this.name = 'OpenRouterClientError';
  }
}

interface FetchOptions {
  timeoutMs?: number;
  maxRetries?: number;
  apiKey?: string;
}

/**
 * Executes fetch with timeout and exponential backoff retry.
 */
async function fetchWithRetry(
  url: string,
  init: RequestInit,
  options: FetchOptions = {}
): Promise<Response> {
  const { timeoutMs = 30000, maxRetries = 2, apiKey } = options;
  const effectiveApiKey = apiKey || process.env.OPENROUTER_API_KEY;

  if (!effectiveApiKey && !url.includes('/models')) {
    throw new OpenRouterClientError('OPENROUTER_API_KEY environment variable is not configured');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> || {}),
  };

  if (effectiveApiKey) {
    headers['Authorization'] = `Bearer ${effectiveApiKey}`;
  }

  if (process.env.SITE_URL) headers['HTTP-Referer'] = process.env.SITE_URL;
  if (process.env.SITE_NAME) headers['X-Title'] = process.env.SITE_NAME;

  let attempt = 0;
  let lastError: Error | null = null;

  while (attempt <= maxRetries) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...init,
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      // Retry on 429 (Rate Limit) or 5xx server errors
      if ((response.status === 429 || response.status >= 500) && attempt < maxRetries) {
        attempt++;
        const backoffMs = Math.pow(2, attempt) * 500 + Math.random() * 200;
        await new Promise((res) => setTimeout(res, backoffMs));
        continue;
      }

      return response;
    } catch (err: any) {
      clearTimeout(timeoutId);
      lastError = err;

      if (err.name === 'AbortError') {
        throw new OpenRouterClientError(`Request timed out after ${timeoutMs}ms`);
      }

      if (attempt < maxRetries) {
        attempt++;
        const backoffMs = Math.pow(2, attempt) * 500;
        await new Promise((res) => setTimeout(res, backoffMs));
        continue;
      }

      throw new OpenRouterClientError(`Network request failed: ${err.message}`);
    }
  }

  throw lastError || new OpenRouterClientError('Unknown network failure');
}

/**
 * OpenRouter API Client
 */
export class OpenRouterClient {
  private apiKey?: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.OPENROUTER_API_KEY;
  }

  /**
   * Fetches the complete list of available models from OpenRouter API.
   */
  async getModels(): Promise<OpenRouterModelRaw[]> {
    const response = await fetchWithRetry(`${OPENROUTER_BASE_URL}/models`, {
      method: 'GET',
    }, { apiKey: this.apiKey });

    if (!response.ok) {
      const errText = await response.text();
      throw new OpenRouterClientError(`Failed to fetch models: ${response.statusText}`, response.status, errText);
    }

    const data = (await response.json()) as OpenRouterModelsResponse;
    return data.data || [];
  }

  /**
   * Sends a chat/text prompt to OpenRouter /chat/completions endpoint.
   */
  async sendTextPrompt(modelId: string, prompt: string, systemPrompt?: string) {
    const messages = [];
    if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
    messages.push({ role: 'user', content: prompt });

    const response = await fetchWithRetry(`${OPENROUTER_BASE_URL}/chat/completions`, {
      method: 'POST',
      body: JSON.stringify({
        model: modelId,
        messages,
        temperature: 0.7,
      }),
    }, { apiKey: this.apiKey });

    if (!response.ok) {
      const body = await response.text();
      throw new OpenRouterClientError(`Chat completions failed [${response.status}]: ${body}`, response.status, body);
    }

    return await response.json();
  }

  /**
   * Sends an audio file payload to /audio/transcriptions (STT) with automatic fallback
   * to multimodal /chat/completions with input_audio for models like Gemini 2.5/3.5/3.7.
   */
  async transcribeAudio(modelId: string, audioBase64: string, format: string = 'wav') {
    const cleanBase64 = audioBase64.replace(/^data:audio\/[a-z0-9]+;base64,/, '');

    // 1. First attempt dedicated /audio/transcriptions endpoint
    try {
      const response = await fetchWithRetry(`${OPENROUTER_BASE_URL}/audio/transcriptions`, {
        method: 'POST',
        body: JSON.stringify({
          model: modelId,
          input_audio: {
            data: cleanBase64,
            format,
          },
        }),
      }, { apiKey: this.apiKey, maxRetries: 0 });

      if (response.ok) {
        return await response.json();
      }
    } catch {
      // Fallthrough to multimodal chat completion fallback
    }

    // 2. Fallback: Send multimodal chat completion with input_audio payload
    const response = await fetchWithRetry(`${OPENROUTER_BASE_URL}/chat/completions`, {
      method: 'POST',
      body: JSON.stringify({
        model: modelId,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: 'Transcribe this audio clip accurately. Output only the exact transcribed text.' },
              {
                type: 'input_audio',
                input_audio: {
                  data: cleanBase64,
                  format,
                },
              },
            ],
          },
        ],
      }),
    }, { apiKey: this.apiKey });

    if (!response.ok) {
      const body = await response.text();
      throw new OpenRouterClientError(`Audio transcription failed [${response.status}]: ${body}`, response.status, body);
    }

    const data = await response.json();
    const choice = data.choices?.[0];
    let transcriptionText = '';

    if (typeof choice?.message?.content === 'string') {
      transcriptionText = choice.message.content;
    } else if (Array.isArray(choice?.message?.content)) {
      transcriptionText = choice.message.content.map((c: any) => c.text || '').join('');
    } else if (choice?.text) {
      transcriptionText = choice.text;
    }

    return {
      text: transcriptionText,
      usage: data.usage,
      raw: data,
    };
  }

  /**
   * Sends text prompt to /audio/speech endpoint (TTS) with fallback to streaming
   * /chat/completions for OpenRouter multimodal audio models (e.g. gpt-audio, lyria).
   */
  async generateSpeech(modelId: string, text: string, voice: string = 'alloy') {
    // 1. Attempt dedicated /audio/speech endpoint
    try {
      const response = await fetchWithRetry(`${OPENROUTER_BASE_URL}/audio/speech`, {
        method: 'POST',
        body: JSON.stringify({
          model: modelId,
          input: text,
          voice,
        }),
      }, { apiKey: this.apiKey, maxRetries: 0 });

      if (response.ok) {
        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const json = await response.json();
          if (json.audioBase64) return json;
        } else {
          const arrayBuffer = await response.arrayBuffer();
          const base64Audio = Buffer.from(arrayBuffer).toString('base64');
          return {
            audioBase64: base64Audio,
            format: contentType.includes('mp3') ? 'mp3' : 'wav',
          };
        }
      }
    } catch {
      // Fallthrough to streaming chat completion
    }

    // 2. Multimodal Chat Completion with streaming PCM16 audio
    const response = await fetchWithRetry(`${OPENROUTER_BASE_URL}/chat/completions`, {
      method: 'POST',
      body: JSON.stringify({
        model: modelId,
        modalities: ['text', 'audio'],
        audio: { voice, format: 'pcm16' },
        stream: true,
        messages: [{ role: 'user', content: text }],
      }),
    }, { apiKey: this.apiKey });

    if (!response.ok) {
      const body = await response.text();
      throw new OpenRouterClientError(`Text-to-speech failed [${response.status}]: ${body}`, response.status, body);
    }

    // Accumulate streamed SSE audio chunks
    const reader = response.body?.getReader();
    let fullPcm16Base64 = '';
    let usage: any = null;

    if (reader) {
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ') && !line.includes('[DONE]')) {
            try {
              const parsed = JSON.parse(line.slice(6));
              const deltaAudio = parsed.choices?.[0]?.delta?.audio;
              if (deltaAudio?.data) {
                fullPcm16Base64 += deltaAudio.data;
              }
              if (parsed.usage) {
                usage = parsed.usage;
              }
            } catch {
              // Ignore partial JSON chunks
            }
          }
        }
      }
    }

    // Convert accumulated PCM16 base64 to standard playable WAV base64
    const wavBase64 = pcm16ToWavBase64(fullPcm16Base64, 24000);

    return {
      audioBase64: wavBase64,
      format: 'wav',
      usage,
    };
  }

  /**
   * Generates text embeddings using /embeddings endpoint.
   */
  async createEmbedding(modelId: string, input: string | string[]) {
    const response = await fetchWithRetry(`${OPENROUTER_BASE_URL}/embeddings`, {
      method: 'POST',
      body: JSON.stringify({
        model: modelId,
        input,
      }),
    }, { apiKey: this.apiKey });

    if (!response.ok) {
      const body = await response.text();
      throw new OpenRouterClientError(`Embeddings failed [${response.status}]: ${body}`, response.status, body);
    }

    return await response.json();
  }

  /**
   * Executes document reranking using /rerank endpoint.
   */
  async rerankDocuments(modelId: string, query: string, documents: string[], topN: number = 5) {
    const response = await fetchWithRetry(`${OPENROUTER_BASE_URL}/rerank`, {
      method: 'POST',
      body: JSON.stringify({
        model: modelId,
        query,
        documents,
        top_n: topN,
      }),
    }, { apiKey: this.apiKey });

    if (!response.ok) {
      const body = await response.text();
      throw new OpenRouterClientError(`Rerank failed [${response.status}]: ${body}`, response.status, body);
    }

    return await response.json();
  }
}
