import type { RagChunk, RagDocument, RetrievedChunk } from '../types/smarttour';

const STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'is',
  'are',
  'was',
  'were',
  'in',
  'on',
  'at',
  'of',
  'to',
  'for',
  'with',
  'and',
  'or',
  'by',
  'from',
  'as',
  'that',
  'this',
  'it',
  'be',
  'can',
  'will',
  'about',
  'what',
  'when',
  'where',
  'how',
  'who',
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097F\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

export function computeContentHash(text: string): string {
  // Deterministic lightweight FNV-1a hex fingerprint for duplicate detection
  let hash = 2166136261;
  const normalized = text.trim().replace(/\s+/g, ' ');
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0').toUpperCase();
}

export function chunkDocument(
  docId: string,
  docTitle: string,
  rawText: string,
  chunkSizeWords = 75,
  overlapWords = 18
): RagChunk[] {
  const words = rawText.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const safeSize = Math.max(25, Math.min(250, chunkSizeWords));
  const safeOverlap = Math.max(0, Math.min(safeSize - 10, overlapWords));
  const step = Math.max(1, safeSize - safeOverlap);

  const chunks: RagChunk[] = [];
  let idx = 0;
  for (let start = 0; start < words.length; start += step) {
    const slice = words.slice(start, start + safeSize);
    if (slice.length === 0) break;
    chunks.push({
      id: `${docId}-chunk-${idx}`,
      docId,
      docTitle,
      chunkIndex: idx,
      text: slice.join(' '),
    });
    idx++;
    if (start + safeSize >= words.length) break;
  }
  return chunks;
}

export function buildAllChunks(docs: RagDocument[]): RagChunk[] {
  const out: RagChunk[] = [];
  for (const doc of docs) {
    out.push(
      ...chunkDocument(doc.id, doc.title, doc.rawText, doc.chunkSize, doc.chunkOverlap)
    );
  }
  return out;
}

/**
 * Hybrid Retrieval using:
 *  1) Okapi BM25 lexical scoring
 *  2) TF-IDF Cosine Similarity semantic approximation
 *  3) Reciprocal Rank Fusion (RRF, k = 60)
 */
export function hybridRetrieveRRF(
  query: string,
  chunks: RagChunk[],
  topK = 4
): RetrievedChunk[] {
  const qTokens = tokenize(query);
  if (qTokens.length === 0 || chunks.length === 0) return [];

  const N = chunks.length;
  const docTokens = chunks.map((c) => tokenize(c.text));
  const avgDl =
    docTokens.reduce((sum, tok) => sum + tok.length, 0) / Math.max(1, N);

  // Document frequency
  const df = new Map<string, number>();
  for (const toks of docTokens) {
    const uniq = new Set(toks);
    for (const t of uniq) {
      df.set(t, (df.get(t) ?? 0) + 1);
    }
  }

  // BM25 parameters
  const k1 = 1.5;
  const b = 0.75;

  const bm25Scores = docTokens.map((toks) => {
    const dl = toks.length;
    const tfMap = new Map<string, number>();
    for (const t of toks) tfMap.set(t, (tfMap.get(t) ?? 0) + 1);

    let score = 0;
    for (const q of qTokens) {
      const freq = tfMap.get(q) ?? 0;
      if (freq === 0) continue;
      const nq = df.get(q) ?? 0;
      const idf = Math.log(1 + (N - nq + 0.5) / (nq + 0.5));
      const num = freq * (k1 + 1);
      const den = freq + k1 * (1 - b + (b * dl) / Math.max(1, avgDl));
      score += idf * (num / den);
    }
    return score;
  });

  // TF-IDF cosine similarity
  const idfMap = new Map<string, number>();
  for (const [term, count] of df.entries()) {
    idfMap.set(term, Math.log((N + 1) / (count + 1)) + 1);
  }

  const qTf = new Map<string, number>();
  for (const q of qTokens) qTf.set(q, (qTf.get(q) ?? 0) + 1);

  let qNormSq = 0;
  for (const [q, freq] of qTf.entries()) {
    const w = freq * (idfMap.get(q) ?? 1);
    qNormSq += w * w;
  }
  const qNorm = Math.sqrt(qNormSq) || 1;

  const cosineScores = docTokens.map((toks) => {
    const tf = new Map<string, number>();
    for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1);

    let dot = 0;
    let dNormSq = 0;
    for (const [t, freq] of tf.entries()) {
      const w = freq * (idfMap.get(t) ?? 1);
      dNormSq += w * w;
      if (qTf.has(t)) {
        dot += w * (qTf.get(t)! * (idfMap.get(t) ?? 1));
      }
    }
    return dot / (Math.sqrt(dNormSq || 1) * qNorm);
  });

  // Rank lists for RRF
  const bm25Order = chunks
    .map((_, i) => i)
    .sort((a, bIdx) => bm25Scores[bIdx] - bm25Scores[a]);
  const cosOrder = chunks
    .map((_, i) => i)
    .sort((a, bIdx) => cosineScores[bIdx] - cosineScores[a]);

  const bm25Rank = new Map<number, number>();
  const cosRank = new Map<number, number>();
  bm25Order.forEach((docIdx, r) => bm25Rank.set(docIdx, r + 1));
  cosOrder.forEach((docIdx, r) => cosRank.set(docIdx, r + 1));

  const rrfK = 60;
  const results: RetrievedChunk[] = chunks.map((chunk, i) => {
    const r1 = bm25Rank.get(i) ?? N;
    const r2 = cosRank.get(i) ?? N;
    const hasSignal = bm25Scores[i] > 0 || cosineScores[i] > 0;
    const rrfScore = hasSignal ? 1 / (rrfK + r1) + 1 / (rrfK + r2) : 0;
    return {
      ...chunk,
      bm25Score: Number(bm25Scores[i].toFixed(3)),
      cosineScore: Number(cosineScores[i].toFixed(3)),
      rrfScore: Number(rrfScore.toFixed(4)),
    };
  });

  return results
    .filter((r) => r.rrfScore > 0)
    .sort((a, bIdx) => bIdx.rrfScore - a.rrfScore)
    .slice(0, topK);
}
