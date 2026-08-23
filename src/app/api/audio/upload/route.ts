import { NextResponse } from 'next/server';
import { validateAudioFile } from '@/lib/audio/sample';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No audio file provided' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Validate size and format
    const validation = validateAudioFile(buffer);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const base64 = buffer.toString('base64');
    const dataUri = `data:audio/${validation.format || 'wav'};base64,${base64}`;

    return NextResponse.json({
      success: true,
      audioBase64: dataUri,
      format: validation.format,
      sizeBytes: validation.sizeBytes,
      filename: file.name,
    });
  } catch (error: any) {
    console.error('Audio upload route error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to process audio upload' },
      { status: 500 }
    );
  }
}
