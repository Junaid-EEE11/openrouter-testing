import { NextResponse } from 'next/server';
import { OpenRouterClient } from '@/lib/openrouter/client';
import { parseDetectedModel } from '@/lib/openrouter/capabilities';
import { prisma } from '@/lib/prisma';
import { DetectedModel } from '@/types/openrouter';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const forceRefresh = searchParams.get('refresh') === 'true';

  try {
    const rawKey = process.env.OPENROUTER_API_KEY || '';
    const hasApiKey = Boolean(rawKey.trim() && !rawKey.includes('your-api-key'));

    // 1. Check SQLite ModelCache first if not forcing refresh
    if (!forceRefresh) {
      const cached = await prisma.modelCache.findMany();
      if (cached.length > 0) {
        const models: DetectedModel[] = cached.map((item) => ({
          id: item.id,
          name: item.name,
          description: item.description || '',
          contextLength: item.contextLength || 4096,
          inputModalities: JSON.parse(item.inputModalities || '[]'),
          outputModalities: JSON.parse(item.outputModalities || '[]'),
          supportedCapabilities: JSON.parse(item.supportedCapabilities || '[]'),
          supportedParameters: [],
          pricing: {
            promptUsdPerToken: item.pricingPrompt || 0,
            completionUsdPerToken: item.pricingCompletion || 0,
            requestUsd: item.pricingRequest || 0,
            imageUsd: item.pricingImage || 0,
          },
        }));
        return NextResponse.json({ models, cached: true, hasApiKey });
      }
    }

    // 2. Fetch fresh models list from OpenRouter API
    const client = new OpenRouterClient();
    const rawModels = await client.getModels();

    const models: DetectedModel[] = rawModels.map(parseDetectedModel);

    // 3. Upsert into SQLite ModelCache
    try {
      await prisma.$transaction(
        models.map((model) =>
          prisma.modelCache.upsert({
            where: { id: model.id },
            update: {
              name: model.name,
              description: model.description,
              contextLength: model.contextLength,
              inputModalities: JSON.stringify(model.inputModalities),
              outputModalities: JSON.stringify(model.outputModalities),
              supportedCapabilities: JSON.stringify(model.supportedCapabilities),
              pricingPrompt: model.pricing.promptUsdPerToken,
              pricingCompletion: model.pricing.completionUsdPerToken,
              pricingRequest: model.pricing.requestUsd,
              pricingImage: model.pricing.imageUsd,
            },
            create: {
              id: model.id,
              name: model.name,
              description: model.description,
              contextLength: model.contextLength,
              inputModalities: JSON.stringify(model.inputModalities),
              outputModalities: JSON.stringify(model.outputModalities),
              supportedCapabilities: JSON.stringify(model.supportedCapabilities),
              pricingPrompt: model.pricing.promptUsdPerToken,
              pricingCompletion: model.pricing.completionUsdPerToken,
              pricingRequest: model.pricing.requestUsd,
              pricingImage: model.pricing.imageUsd,
            },
          })
        )
      );
    } catch (cacheErr) {
      console.warn('Failed to update SQLite ModelCache:', cacheErr);
    }

    return NextResponse.json({ models, cached: false, hasApiKey });
  } catch (error: any) {
    console.error('Error fetching OpenRouter models:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch OpenRouter models' },
      { status: 500 }
    );
  }
}
