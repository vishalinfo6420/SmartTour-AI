import { useMemo, useState } from 'react';
import { FileUp, Search, Trash2 } from 'lucide-react';
import { chunkDocument, computeContentHash, hybridRetrieveRRF } from '../lib/ragEngine';
import type { RagChunk, RagDocument, RetrievedChunk } from '../types/smarttour';

interface RagHubViewProps {
  docs: RagDocument[];
  allChunks: RagChunk[];
  onAddDoc: (doc: RagDocument) => void;
  onDeleteDoc: (docId: string) => void;
}

export function RagHubView({
  docs,
  allChunks,
  onAddDoc,
  onDeleteDoc,
}: RagHubViewProps) {
  const [title, setTitle] = useState('');
  const [textInput, setTextInput] = useState('');
  const [chunkSize, setChunkSize] = useState(75);
  const [chunkOverlap, setChunkOverlap] = useState(18);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);

  const [query, setQuery] = useState('When is Taj Mahal closed and what are Varanasi boat tips?');
  const [topK, setTopK] = useState(4);
  const [answer, setAnswer] = useState<string | null>(null);
  const [ragLoading, setRagLoading] = useState(false);
  const [ragError, setRagError] = useState<string | null>(null);

  const retrieved: RetrievedChunk[] = useMemo(() => {
    if (!query.trim()) return [];
    return hybridRetrieveRRF(query, allChunks, topK);
  }, [query, allChunks, topK]);

  const ingestContent = (docTitle: string, fileName: string, fileType: string, rawText: string) => {
    const clean = rawText.trim();
    if (!clean) {
      setUploadMsg('Document content is empty.');
      return;
    }
    const hash = computeContentHash(clean);
    if (docs.some((d) => d.contentHash === hash)) {
      setUploadMsg(`Duplicate document skipped (fingerprint ${hash} already indexed).`);
      return;
    }
    const id = `rag-${Date.now()}`;
    const chunks = chunkDocument(id, docTitle, clean, chunkSize, chunkOverlap);
    onAddDoc({
      id,
      title: docTitle,
      fileName,
      fileType,
      contentHash: hash,
      chunkCount: chunks.length,
      chunkSize,
      chunkOverlap,
      uploadedAt: new Date().toISOString().slice(0, 10),
      source: 'User Uploaded',
      rawText: clean,
    });
    setTitle('');
    setTextInput('');
    setUploadMsg(`Indexed "${docTitle}" into ${chunks.length} chunk(s) (hash ${hash}).`);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_000_000) {
      setUploadMsg('Please upload a text/CSV/Markdown file under 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      ingestContent(file.name.replace(/\.[^.]+$/, ''), file.name, file.type || 'text/plain', content);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSynthesize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setRagLoading(true);
    setRagError(null);
    setAnswer(null);
    try {
      const resp = await fetch('/api/rag/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: query,
          chunks: retrieved,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'RAG synthesis failed.');
      setAnswer(data.answer);
    } catch (err) {
      setRagError(err instanceof Error ? err.message : 'Unable to synthesize grounded answer.');
    } finally {
      setRagLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-line pb-4">
        <h1 className="font-serif text-3xl font-semibold text-ink">
          RAG Knowledge Hub
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Upload `.txt`, `.csv`, `.md`, or `.json` travel notes, tune chunk size and overlap, inspect
          real hybrid BM25 + TF-IDF Cosine RRF scores, and synthesize Gemini-grounded answers.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Document Ingestion Panel */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-line bg-surface p-5 space-y-4">
            <h2 className="font-serif text-xl font-semibold text-ink">Ingest Document</h2>
            <div className="grid grid-cols-2 gap-3 text-xs text-ink-subtle">
              <label>
                Chunk Size (words): <span className="font-mono text-ink">{chunkSize}</span>
                <input
                  type="range"
                  min={35}
                  max={180}
                  step={5}
                  value={chunkSize}
                  onChange={(e) => setChunkSize(Number(e.target.value))}
                  className="mt-1 w-full accent-[#1e3a5f]"
                />
              </label>
              <label>
                Overlap (words): <span className="font-mono text-ink">{chunkOverlap}</span>
                <input
                  type="range"
                  min={0}
                  max={50}
                  step={2}
                  value={chunkOverlap}
                  onChange={(e) => setChunkOverlap(Number(e.target.value))}
                  className="mt-1 w-full accent-[#1e3a5f]"
                />
              </label>
            </div>

            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-ink-subtle/60 bg-canvas py-3 text-xs font-medium text-ink hover:border-lapis transition-colors">
              <FileUp className="h-4 w-4 text-lapis" />
              Upload .txt, .csv, .md, or .json
              <input
                type="file"
                accept=".txt,.csv,.md,.json,text/plain,text/csv"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>

            <div className="border-t border-line pt-3 space-y-2.5">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Document title (e.g., Mathura Temple Timings)"
                className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink"
              />
              <textarea
                rows={4}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Or paste tourism policy / itinerary / festival notes here..."
                className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink"
              />
              <button
                type="button"
                onClick={() =>
                  ingestContent(
                    title.trim() || `Travel Note ${docs.length + 1}`,
                    'pasted_note.txt',
                    'text/plain',
                    textInput
                  )
                }
                disabled={!textInput.trim()}
                className="w-full rounded-lg bg-lapis px-4 py-2 text-xs font-medium text-white hover:bg-lapis-hover disabled:opacity-50"
              >
                Chunk & Index Note
              </button>
            </div>

            {uploadMsg && <p className="text-xs font-medium text-lapis">{uploadMsg}</p>}
          </div>

          <div className="rounded-xl border border-line bg-surface p-5">
            <h2 className="font-serif text-lg font-semibold text-ink">
              Indexed Corpus ({docs.length} docs · {allChunks.length} chunks)
            </h2>
            <ul className="mt-3 divide-y divide-line text-xs">
              {docs.map((doc) => (
                <li key={doc.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="font-medium text-ink truncate">{doc.title}</div>
                    <div className="mt-0.5 text-ink-subtle font-mono text-[11px] tabular-nums">
                      {doc.chunkCount} chunks · Hash {doc.contentHash} · {doc.source}
                    </div>
                  </div>
                  {doc.source === 'User Uploaded' && (
                    <button
                      onClick={() => onDeleteDoc(doc.id)}
                      className="rounded p-1 text-ink-subtle hover:text-red-700"
                      aria-label={`Delete ${doc.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Hybrid Retrieval & Grounded Q&A */}
        <div className="lg:col-span-7 space-y-5">
          <form
            onSubmit={handleSynthesize}
            className="rounded-xl border border-line bg-surface p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-serif text-xl font-semibold text-ink">
                Hybrid Search & Grounded Answer
              </h2>
              <label className="text-xs text-ink-subtle whitespace-nowrap">
                Top-K:
                <select
                  value={topK}
                  onChange={(e) => setTopK(Number(e.target.value))}
                  className="ml-1.5 rounded border border-line bg-canvas px-2 py-1 text-xs font-mono text-ink"
                >
                  <option value={2}>2</option>
                  <option value={4}>4</option>
                  <option value={6}>6</option>
                </select>
              </label>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Query your indexed tourism documents..."
                  className="w-full rounded-lg border border-line bg-canvas py-2.5 pl-9 pr-3 text-sm text-ink focus:border-lapis focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={ragLoading || !query.trim()}
                className="rounded-lg bg-lapis px-4 py-2.5 text-sm font-medium text-white hover:bg-lapis-hover disabled:opacity-50 whitespace-nowrap"
              >
                {ragLoading ? 'Generating...' : 'Ask with RAG'}
              </button>
            </div>

            {ragError && (
              <p className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                {ragError}
              </p>
            )}

            {answer && (
              <div className="rounded-lg border border-line bg-canvas p-4">
                <p className="text-xs font-semibold text-lapis">Grounded Gemini Synthesis</p>
                <p className="mt-2 text-sm leading-relaxed text-ink whitespace-pre-wrap">
                  {answer}
                </p>
              </div>
            )}
          </form>

          <div className="rounded-xl border border-line bg-surface p-5">
            <h3 className="text-sm font-semibold text-ink">
              Retrieved Chunks Ranked by Reciprocal Rank Fusion (RRF)
            </h3>
            <p className="mt-0.5 text-xs text-ink-subtle">
              Combining Okapi BM25 lexical matching + TF-IDF Cosine similarity (k = 60).
            </p>
            {retrieved.length === 0 ? (
              <p className="mt-4 text-xs text-ink-muted">
                No matching chunks found for this query.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-line">
                {retrieved.map((chunk, idx) => (
                  <li key={chunk.id} className="py-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-ink">
                        [{idx + 1}] {chunk.docTitle} · Chunk {chunk.chunkIndex + 1}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-ink-subtle">
                        RRF {chunk.rrfScore} · BM25 {chunk.bm25Score} · Cosine {chunk.cosineScore}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                      {chunk.text}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
