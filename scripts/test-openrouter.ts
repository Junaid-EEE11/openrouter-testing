import { OpenRouterClient } from '../src/lib/openrouter/client';

async function main() {
  console.log('Connecting to OpenRouter API...');
  const client = new OpenRouterClient();
  try {
    const models = await client.getModels();
    console.log(`✅ Successfully connected to OpenRouter API!`);
    console.log(`📊 Discovered ${models.length} live OpenRouter models.`);
    console.log(`Sample models:`, models.slice(0, 3).map((m) => m.id));
  } catch (error: any) {
    console.error('❌ OpenRouter API connection test failed:', error.message);
    process.exit(1);
  }
}

main();
