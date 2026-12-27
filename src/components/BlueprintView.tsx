import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import {
  BLUEPRINT_CODE_FILES,
  CSV_DATASET_SCHEMAS,
  FOLDER_STRUCTURE_TREE,
  POSTGRES_SCHEMA_TABLES,
  SECURITY_CHECKLIST,
} from '../data/blueprintData';

export function BlueprintView() {
  const [subTab, setSubTab] = useState<'architecture' | 'database' | 'datasets' | 'code' | 'security'>('architecture');
  const [selectedFileId, setSelectedFileId] = useState(BLUEPRINT_CODE_FILES[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [dbFilter, setDbFilter] = useState('All');

  const activeFile =
    BLUEPRINT_CODE_FILES.find((f) => f.id === selectedFileId) ?? BLUEPRINT_CODE_FILES[0];

  const domains = ['All', ...Array.from(new Set(POSTGRES_SCHEMA_TABLES.map((t) => t.domain)))];
  const visibleTables =
    dbFilter === 'All'
      ? POSTGRES_SCHEMA_TABLES
      : POSTGRES_SCHEMA_TABLES.filter((t) => t.domain === dbFilter);

  const copyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // clipboard fallback omitted cleanly
    }
  };

  const downloadFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename.split('/').pop() || filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-ink">
            System Blueprint & Python/Streamlit Code
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Complete industry-level reference blueprint covering the 12-layer architecture, 27
            PostgreSQL tables, CSV dataset schemas, folder tree, and downloadable Python modules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-surface-subtle p-1">
          {[
            { id: 'architecture', label: 'Architecture' },
            { id: 'database', label: 'PostgreSQL (27)' },
            { id: 'datasets', label: 'CSV Datasets' },
            { id: 'code', label: 'Python Code' },
            { id: 'security', label: 'Security & Testing' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                subTab === t.id ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'architecture' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-line bg-surface p-6">
            <h2 className="font-serif text-xl font-semibold text-ink">
              Layered System Architecture (Streamlit + PostgreSQL + LangGraph + RAG)
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              End-to-end request flow from presentation UI through service orchestration, vector
              retrieval, transactional database storage, and external APIs.
            </p>
            <div className="mt-5 overflow-x-auto">
              <svg
                viewBox="0 0 920 340"
                className="w-full min-w-[700px] h-auto"
                role="img"
                aria-label="SmartTour AI Layered Architecture Diagram"
              >
                <defs>
                  <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#52525b" />
                  </marker>
                </defs>

                {/* Layer 1: Presentation */}
                <rect x="20" y="16" width="880" height="58" rx="8" fill="#f4f2ec" stroke="#d6d3cb" />
                <text x="40" y="40" fontSize="12" fontWeight="700" fill="#18181b">Presentation Layer (Streamlit Multipage UI)</text>
                <text x="40" y="59" fontSize="11" fill="#52525b">Discovery · Events & QR · Hotels/Dining · AI Trip Planner · Multilingual Chat · RAG Hub · Folium Maps · Plotly Analytics · Admin</text>

                <line x1="460" y1="74" x2="460" y2="96" stroke="#52525b" strokeWidth="1.5" markerEnd="url(#arr)" />

                {/* Layer 2: Auth & Services */}
                <rect x="20" y="98" width="425" height="62" rx="8" fill="#ffffff" stroke="#1e3a5f" strokeWidth="1.5" />
                <text x="40" y="122" fontSize="12" fontWeight="700" fill="#1e3a5f">Auth, RBAC & Validation Layer</text>
                <text x="40" y="142" fontSize="11" fill="#52525b">bcrypt/Argon2 · Pydantic · Roles (Tourist / Organizer / Admin) · Audit Logs</text>

                <rect x="475" y="98" width="425" height="62" rx="8" fill="#ffffff" stroke="#b45309" strokeWidth="1.5" />
                <text x="495" y="122" fontSize="12" fontWeight="700" fill="#b45309">Booking, Payment & Notification Layer</text>
                <text x="495" y="142" fontSize="11" fill="#52525b">Razorpay Orders · HMAC-SHA256 · Idempotency · QR Pass · Consent Email</text>

                <line x1="230" y1="160" x2="230" y2="184" stroke="#52525b" strokeWidth="1.5" markerEnd="url(#arr)" />
                <line x1="690" y1="160" x2="690" y2="184" stroke="#52525b" strokeWidth="1.5" markerEnd="url(#arr)" />

                {/* Layer 3: AI, RAG, ML */}
                <rect x="20" y="186" width="280" height="68" rx="8" fill="#ffffff" stroke="#d6d3cb" />
                <text x="36" y="210" fontSize="12" fontWeight="700" fill="#18181b">Agentic AI (LangGraph)</text>
                <text x="36" y="229" fontSize="11" fill="#52525b">Intent Router → 10 Agents → Tools</text>
                <text x="36" y="244" fontSize="10" fill="#71717a">HITL Gate · Memory · Retry Limits</text>

                <rect x="320" y="186" width="280" height="68" rx="8" fill="#ffffff" stroke="#d6d3cb" />
                <text x="336" y="210" fontSize="12" fontWeight="700" fill="#18181b">Hybrid RAG Pipeline</text>
                <text x="336" y="229" fontSize="11" fill="#52525b">BGE-M3 + FAISS + BM25 + RRF</text>
                <text x="336" y="244" fontSize="10" fill="#71717a">Chunking · Dedup Hash · Citations</text>

                <rect x="620" y="186" width="280" height="68" rx="8" fill="#ffffff" stroke="#d6d3cb" />
                <text x="636" y="210" fontSize="12" fontWeight="700" fill="#18181b">ML & Recommendations</text>
                <text x="636" y="229" fontSize="11" fill="#52525b">Content + CF + Popularity Hybrid</text>
                <text x="636" y="244" fontSize="10" fill="#71717a">Precision@K · Recall@K · NDCG · RMSE</text>

                <line x1="160" y1="254" x2="160" y2="276" stroke="#52525b" strokeWidth="1.5" markerEnd="url(#arr)" />
                <line x1="460" y1="254" x2="460" y2="276" stroke="#52525b" strokeWidth="1.5" markerEnd="url(#arr)" />
                <line x1="760" y1="254" x2="760" y2="276" stroke="#52525b" strokeWidth="1.5" markerEnd="url(#arr)" />

                {/* Layer 4: Persistence & External */}
                <rect x="20" y="278" width="425" height="50" rx="8" fill="#1e3a5f" />
                <text x="40" y="301" fontSize="12" fontWeight="700" fill="#ffffff">PostgreSQL + SQLAlchemy 2.0 + Alembic (27 Tables)</text>
                <text x="40" y="317" fontSize="10" fill="#e2e8f0">ACID Transactions · Foreign Keys · Row-level Locks · Indexes</text>

                <rect x="475" y="278" width="425" height="50" rx="8" fill="#18181b" />
                <text x="495" y="301" fontSize="12" fontWeight="700" fill="#ffffff">External APIs & Providers</text>
                <text x="495" y="317" fontSize="10" fill="#d4d4d8">Gemini API · Open-Meteo · OSM Overpass · Google/Foursquare · Razorpay</text>
              </svg>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-xl font-semibold text-ink">
                Recommended Folder Structure
              </h2>
              <button
                onClick={() => copyText(FOLDER_STRUCTURE_TREE, 'folder-tree')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-subtle"
              >
                {copiedId === 'folder-tree' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                Copy Tree
              </button>
            </div>
            <pre className="mt-4 overflow-x-auto rounded-lg bg-canvas border border-line p-4 font-mono text-xs leading-relaxed text-ink">
              {FOLDER_STRUCTURE_TREE}
            </pre>
          </div>
        </div>
      )}

      {subTab === 'database' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {domains.map((dom) => (
              <button
                key={dom}
                onClick={() => setDbFilter(dom)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  dbFilter === dom
                    ? 'bg-lapis text-white'
                    : 'border border-line bg-surface text-ink-muted hover:text-ink'
                }`}
              >
                {dom}
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-line bg-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-line bg-surface-subtle text-ink-subtle">
                  <tr>
                    <th className="px-4 py-3 font-medium">Table</th>
                    <th className="px-4 py-3 font-medium">Domain</th>
                    <th className="px-4 py-3 font-medium">PK / Foreign Keys</th>
                    <th className="px-4 py-3 font-medium">Key Columns & Constraints</th>
                    <th className="px-4 py-3 font-medium">Indexes & Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visibleTables.map((t) => (
                    <tr key={t.name} className="hover:bg-canvas align-top">
                      <td className="px-4 py-3 font-mono font-semibold text-lapis whitespace-nowrap">
                        {t.name}
                      </td>
                      <td className="px-4 py-3 text-ink-muted whitespace-nowrap">{t.domain}</td>
                      <td className="px-4 py-3 font-mono text-[11px] text-ink">
                        <div>PK: {t.primaryKey}</div>
                        {t.foreignKeys.length > 0 && (
                          <div className="text-ink-subtle mt-0.5">FK: {t.foreignKeys.join(', ')}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-ink-muted max-w-xs">
                        {t.columns.join(', ')}
                      </td>
                      <td className="px-4 py-3 text-ink-muted max-w-xs">
                        <div className="font-mono text-[10px] text-ink-subtle">{t.indexes.join(', ')}</div>
                        <div className="mt-1">{t.notes}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'datasets' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {CSV_DATASET_SCHEMAS.map((ds) => (
            <article key={ds.file} className="rounded-xl border border-line bg-surface p-5 space-y-2.5 text-sm">
              <h3 className="font-mono text-base font-semibold text-lapis">{ds.file}</h3>
              <p className="text-xs text-ink-subtle">Source: {ds.source}</p>
              <dl className="space-y-1.5 text-xs pt-2 border-t border-line">
                <div>
                  <dt className="font-semibold text-ink">Download / Sync</dt>
                  <dd className="text-ink-muted">{ds.downloadMethod}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-ink">Columns</dt>
                  <dd className="font-mono text-[11px] text-ink-muted">{ds.columns}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-ink">Cleaning Steps</dt>
                  <dd className="text-ink-muted">{ds.cleaning}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-ink">Usage</dt>
                  <dd className="text-ink-muted">{ds.usage}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      )}

      {subTab === 'code' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-4 space-y-1.5">
            {BLUEPRINT_CODE_FILES.map((file) => (
              <button
                key={file.id}
                onClick={() => setSelectedFileId(file.id)}
                className={`w-full rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                  selectedFileId === file.id
                    ? 'border-lapis bg-surface text-lapis'
                    : 'border-line bg-surface text-ink-muted hover:text-ink'
                }`}
              >
                <div className="font-mono text-xs font-semibold truncate">{file.path}</div>
                <div className="mt-0.5 text-[11px] text-ink-subtle line-clamp-1">
                  {file.summary}
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 rounded-xl border border-line bg-surface overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-subtle px-4 py-3">
              <div>
                <div className="font-mono text-xs font-semibold text-ink">{activeFile.path}</div>
                <div className="text-[11px] text-ink-subtle">{activeFile.summary}</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => copyText(activeFile.code, activeFile.id)}
                  className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-canvas"
                >
                  {copiedId === activeFile.id ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  Copy
                </button>
                <button
                  onClick={() => downloadFile(activeFile.path, activeFile.code)}
                  className="inline-flex items-center gap-1 rounded-md bg-lapis px-2.5 py-1.5 text-xs font-medium text-white hover:bg-lapis-hover"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
              </div>
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-ink bg-canvas max-h-[560px] smarttour-scrollbar">
              {activeFile.code}
            </pre>
          </div>
        </div>
      )}

      {subTab === 'security' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {SECURITY_CHECKLIST.map((item) => (
            <div key={item.area} className="rounded-xl border border-line bg-surface p-5">
              <h3 className="text-sm font-semibold text-ink">{item.area}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{item.measure}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
