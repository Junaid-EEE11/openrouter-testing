import { NextResponse } from 'next/server';
import { RunTestSchema } from '@/types/openrouter';
import { executeBenchmarkTest } from '@/lib/openrouter/runner';
import { OpenRouterClient } from '@/lib/openrouter/client';
import { parseDetectedModel } from '@/lib/openrouter/capabilities';
import { prisma } from '@/lib/prisma';
import { DetectedModel } from '@/types/openrouter';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const validated = RunTestSchema.safeParse(body);

    if (!validated.success) {
      return NextResponse.json(
        { error: 'Invalid test execution request', details: validated.error.format() },
        { status: 400 }
      );
    }

    const { modelIds, testTypes, mockMode, customInputs } = validated.data;

    // 1. Fetch model details from cache or API
    let modelsMap: Map<string, DetectedModel> = new Map();

    const cachedModels = await prisma.modelCache.findMany({
      where: { id: { in: modelIds } },
    });

    for (const item of cachedModels) {
      modelsMap.set(item.id, {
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
      });
    }

    // Fetch missing models from OpenRouter API if needed
    const missingIds = modelIds.filter((id) => !modelsMap.has(id));
    if (missingIds.length > 0) {
      try {
        const client = new OpenRouterClient();
        const rawModels = await client.getModels();
        for (const raw of rawModels) {
          if (modelIds.includes(raw.id)) {
            modelsMap.set(raw.id, parseDetectedModel(raw));
          }
        }
      } catch (err) {
        console.warn('Failed to fetch missing models live:', err);
      }
    }

    // 2. Execute tests for each model and each test type
    const results = [];

    for (const modelId of modelIds) {
      const model = modelsMap.get(modelId) || {
        id: modelId,
        name: modelId,
        description: '',
        contextLength: 4096,
        inputModalities: ['text'],
        outputModalities: ['text'],
        supportedCapabilities: ['text'],
        supportedParameters: [],
        pricing: { promptUsdPerToken: 0, completionUsdPerToken: 0, requestUsd: 0, imageUsd: 0 },
      };

      for (const testType of testTypes) {
        const testResult = await executeBenchmarkTest({
          model,
          testType,
          mockMode,
          customInputs,
        });

        // 3. Save benchmark result into SQLite database
        const saved = await prisma.benchmarkResult.create({
          data: {
            modelId: testResult.modelId,
            modelName: testResult.modelName,
            testType: testResult.testType,
            status: testResult.status,
            skipReason: testResult.skipReason,
            input: testResult.input,
            output: testResult.output,
            latencyMs: testResult.latencyMs,
            promptTokens: testResult.promptTokens,
            completionTokens: testResult.completionTokens,
            totalTokens: testResult.totalTokens,
            estimatedCostUsd: testResult.estimatedCostUsd,
            qualityMetricName: testResult.qualityMetricName,
            qualityMetricValue: testResult.qualityMetricValue,
            errorMessage: testResult.errorMessage,
          },
        });

        results.push(saved);
      }
    }

    return NextResponse.json({ results });
  } catch (error: any) {
    console.error('Test execution route error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to execute test suite' },
      { status: 500 }
    );
  }
}
