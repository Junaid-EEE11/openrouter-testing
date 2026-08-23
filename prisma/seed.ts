import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding initial OpenRouter model cache and sample benchmark results...');

  // Sample models across all 5 capabilities
  const sampleModels = [
    {
      id: 'openai/gpt-4o',
      name: 'GPT-4o',
      description: 'High-intelligence flagship multimodal model',
      contextLength: 128000,
      inputModalities: JSON.stringify(['text', 'image']),
      outputModalities: JSON.stringify(['text']),
      supportedCapabilities: JSON.stringify(['text']),
      pricingPrompt: 0.0000025,
      pricingCompletion: 0.00001,
      pricingRequest: 0,
      pricingImage: 0,
    },
    {
      id: 'openai/whisper-large-v3',
      name: 'Whisper Large v3',
      description: 'State of the art speech recognition & transcription model',
      contextLength: 4096,
      inputModalities: JSON.stringify(['audio']),
      outputModalities: JSON.stringify(['text']),
      supportedCapabilities: JSON.stringify(['speech-to-text']),
      pricingPrompt: 0.000001,
      pricingCompletion: 0.000001,
      pricingRequest: 0,
      pricingImage: 0,
    },
    {
      id: 'elevenlabs/eleven-turbo-v2',
      name: 'Eleven Turbo v2',
      description: 'High quality text-to-speech audio generation model',
      contextLength: 4096,
      inputModalities: JSON.stringify(['text']),
      outputModalities: JSON.stringify(['audio']),
      supportedCapabilities: JSON.stringify(['text-to-speech']),
      pricingPrompt: 0.000015,
      pricingCompletion: 0,
      pricingRequest: 0,
      pricingImage: 0,
    },
    {
      id: 'openai/text-embedding-3-small',
      name: 'Text Embedding 3 Small',
      description: 'Highly efficient text embedding model for semantic search',
      contextLength: 8191,
      inputModalities: JSON.stringify(['text']),
      outputModalities: JSON.stringify(['embeddings']),
      supportedCapabilities: JSON.stringify(['embedding']),
      pricingPrompt: 0.00000002,
      pricingCompletion: 0,
      pricingRequest: 0,
      pricingImage: 0,
    },
    {
      id: 'cohere/rerank-v3.5',
      name: 'Cohere Rerank v3.5',
      description: 'State of the art search result & document cross-encoder reranker',
      contextLength: 4096,
      inputModalities: JSON.stringify(['text']),
      outputModalities: JSON.stringify(['text']),
      supportedCapabilities: JSON.stringify(['rerank']),
      pricingPrompt: 0.000002,
      pricingCompletion: 0,
      pricingRequest: 0,
      pricingImage: 0,
    },
  ];

  for (const model of sampleModels) {
    await prisma.modelCache.upsert({
      where: { id: model.id },
      update: model,
      create: model,
    });
  }

  // Seed sample benchmark result
  await prisma.benchmarkResult.createMany({
    data: [
      {
        modelId: 'openai/gpt-4o',
        modelName: 'GPT-4o',
        testType: 'text',
        status: 'success',
        input: JSON.stringify({ prompt: 'Explain quantum computing in one simple sentence.' }),
        output: JSON.stringify({ response: 'Quantum computing uses qubits to process complex states simultaneously.' }),
        latencyMs: 245,
        promptTokens: 18,
        completionTokens: 38,
        totalTokens: 56,
        estimatedCostUsd: 0.000425,
        qualityMetricName: 'Quality Score (0-1)',
        qualityMetricValue: 0.94,
      },
      {
        modelId: 'openai/gpt-4o',
        modelName: 'GPT-4o',
        testType: 'speech-to-text',
        status: 'skipped',
        skipReason: "Model 'GPT-4o' does not support the 'speech-to-text' capability.",
        input: JSON.stringify({ note: 'Skipped capability check' }),
        latencyMs: 0,
      },
    ],
  });

  console.log('Database successfully seeded!');
}

main()
  .catch((e) => {
    console.error('Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
