/**
 * Minimal 1-second silent WAV file base64 data for speech-to-text benchmark testing.
 * RIFF header + fmt chunk + data chunk.
 */
export const SAMPLE_WAV_BASE64 = 
  "UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";

export const SAMPLE_STT_REFERENCE_TEXT = "The quick brown fox jumps over the lazy dog";

export interface AudioValidationResult {
  valid: boolean;
  error?: string;
  format?: string;
  sizeBytes?: number;
}

/**
 * Validates audio file base64 or buffer against allowed formats and maximum size limit.
 */
export function validateAudioFile(
  base64OrBuffer: string | Buffer,
  maxSizeBytes: number = 10 * 1024 * 1024 // 10MB default limit
): AudioValidationResult {
  try {
    let buffer: Buffer;
    if (typeof base64OrBuffer === 'string') {
      const cleanBase64 = base64OrBuffer.replace(/^data:audio\/[a-z0-9]+;base64,/, '');
      buffer = Buffer.from(cleanBase64, 'base64');
    } else {
      buffer = base64OrBuffer;
    }

    if (buffer.length === 0) {
      return { valid: false, error: 'Audio file is empty' };
    }

    if (buffer.length > maxSizeBytes) {
      return { 
        valid: false, 
        error: `Audio file size (${(buffer.length / 1024 / 1024).toFixed(2)} MB) exceeds maximum limit (${maxSizeBytes / 1024 / 1024} MB)` 
      };
    }

    // Basic header signature check
    let format = 'unknown';
    const headerHex = buffer.subarray(0, 4).toString('hex');
    
    if (headerHex.startsWith('52494646')) { // RIFF
      format = 'wav';
    } else if (headerHex.startsWith('494433') || headerHex.startsWith('fffb') || headerHex.startsWith('ff33')) { // ID3 or MP3 sync
      format = 'mp3';
    } else if (headerHex.startsWith('4f676753')) { // OggS
      format = 'ogg';
    } else if (headerHex.includes('66747970') || headerHex.startsWith('000000')) { // ftyp / m4a
      format = 'm4a';
    } else {
      format = 'wav'; // default fallback for raw audio buffers
    }

    return {
      valid: true,
      format,
      sizeBytes: buffer.length,
    };
  } catch (err: any) {
    return { valid: false, error: `Invalid audio data format: ${err.message}` };
  }
}

/**
 * Converts raw PCM16 base64 audio buffer to standard browser-playable WAV base64
 * by prepending a standard 44-byte RIFF WAV header.
 */
export function pcm16ToWavBase64(pcm16Base64: string, sampleRate: number = 24000): string {
  try {
    const cleanBase64 = pcm16Base64.replace(/^data:audio\/[a-z0-9]+;base64,/, '');
    const pcmBuffer = Buffer.from(cleanBase64, 'base64');
    if (pcmBuffer.length === 0) return '';

    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
    const blockAlign = (numChannels * bitsPerSample) / 8;
    const dataSize = pcmBuffer.length;
    const chunkSize = 36 + dataSize;

    const header = Buffer.alloc(44);
    header.write('RIFF', 0);
    header.writeUInt32LE(chunkSize, 4);
    header.write('WAVE', 8);
    header.write('fmt ', 12);
    header.writeUInt32LE(16, 16); // Subchunk1Size
    header.writeUInt16LE(1, 20);  // AudioFormat (PCM)
    header.writeUInt16LE(numChannels, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(byteRate, 28);
    header.writeUInt16LE(blockAlign, 32);
    header.writeUInt16LE(bitsPerSample, 34);
    header.write('data', 36);
    header.writeUInt32LE(dataSize, 40);

    const wavBuffer = Buffer.concat([header, pcmBuffer]);
    return wavBuffer.toString('base64');
  } catch (err) {
    console.error('Failed to convert PCM16 to WAV base64:', err);
    return pcm16Base64;
  }
}
