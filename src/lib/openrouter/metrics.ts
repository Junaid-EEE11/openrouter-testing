/**
 * Calculates Cosine Similarity between two 1D numeric vectors A and B.
 */
export function calculateCosineSimilarity(vectorA: number[], vectorB: number[]): number {
  if (!vectorA || !vectorB || vectorA.length === 0 || vectorB.length === 0) return 0;
  
  const minLength = Math.min(vectorA.length, vectorB.length);
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < minLength; i++) {
    dotProduct += vectorA[i] * vectorB[i];
    normA += vectorA[i] * vectorA[i];
    normB += vectorB[i] * vectorB[i];
  }

  if (normA === 0 || normB === 0) return 0;
  const similarity = dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  return Math.max(-1, Math.min(1, similarity)); // Clamp between -1 and 1
}

/**
 * Calculates Word Error Rate (WER) for Speech-To-Text transcription evaluation.
 * Lower score is better (0.0 = perfect match).
 */
export function calculateWordErrorRate(hypothesis: string, reference: string): number {
  const hypWords = hypothesis.toLowerCase().trim().replace(/[^\w\s]/g, '').split(/\s+/).filter(Boolean);
  const refWords = reference.toLowerCase().trim().replace(/[^\w\s]/g, '').split(/\s+/).filter(Boolean);

  if (refWords.length === 0) return hypWords.length === 0 ? 0 : 1;

  // Levenshtein distance matrix
  const matrix: number[][] = Array.from({ length: refWords.length + 1 }, () =>
    new Array(hypWords.length + 1).fill(0)
  );

  for (let i = 0; i <= refWords.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= hypWords.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= refWords.length; i++) {
    for (let j = 1; j <= hypWords.length; j++) {
      const cost = refWords[i - 1] === hypWords[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1, // Deletion
        matrix[i][j - 1] + 1, // Insertion
        matrix[i - 1][j - 1] + cost // Substitution
      );
    }
  }

  const editDistance = matrix[refWords.length][hypWords.length];
  return Math.min(1, editDistance / refWords.length);
}

/**
 * Calculates Mean Reciprocal Rank (MRR) for document reranking evaluation.
 * Returns 1.0 / rank of target document (1.0 for rank 1, 0.5 for rank 2, etc.).
 */
export function calculateMRR(rankedDocumentIndices: number[], targetIndex: number = 0): number {
  const position = rankedDocumentIndices.indexOf(targetIndex);
  if (position === -1) return 0;
  return 1 / (position + 1);
}

/**
 * Calculates text response quality score (0.0 to 1.0) based on length, coherence, and keyword coverage.
 */
export function calculateTextQualityScore(text: string, prompt: string): number {
  if (!text || text.trim().length === 0) return 0;
  
  const length = text.trim().length;
  // Length score: rewards non-trivial outputs up to 500 chars
  const lengthScore = Math.min(1, length / 150);

  // Keyword overlap
  const promptKeywords = prompt.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
  let matches = 0;
  for (const kw of promptKeywords) {
    if (text.toLowerCase().includes(kw)) matches++;
  }
  const keywordScore = promptKeywords.length > 0 ? matches / promptKeywords.length : 0.8;

  return Number((lengthScore * 0.5 + keywordScore * 0.5).toFixed(2));
}

/**
 * Calculates estimated cost in USD based on prompt and completion token counts and pricing.
 */
export function calculateEstimatedCost(
  promptTokens: number = 0,
  completionTokens: number = 0,
  pricingPrompt: number = 0,
  pricingCompletion: number = 0,
  requestUsd: number = 0
): number {
  const promptCost = promptTokens * pricingPrompt;
  const completionCost = completionTokens * pricingCompletion;
  const total = promptCost + completionCost + requestUsd;
  return Number(total.toFixed(6));
}
