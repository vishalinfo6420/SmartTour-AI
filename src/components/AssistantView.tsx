import { useState } from 'react';
import { Send } from 'lucide-react';
import { hybridRetrieveRRF } from '../lib/ragEngine';
import type {
  ChatMessage,
  Destination,
  PlaceListing,
  RagChunk,
  TourismEvent,
  UserRole,
} from '../types/smarttour';

const QUICK_PROMPTS = [
  'Plan a 3-day Lucknow trip under ₹5,000',
  'Varanasi mein Ganga Aarti aur Sarnath kaise cover karein?',
  'Ayodhya temple locker aur travel tips kya hain?',
  'Book 2 passes for Dev Deepawali Riverfront Cultural Guide Pass',
];

interface AssistantViewProps {
  messages: ChatMessage[];
  activeRole: UserRole;
  destinations: Destination[];
  events: TourismEvent[];
  places: PlaceListing[];
  ragChunks: RagChunk[];
  onAppendMessage: (msg: ChatMessage) => void;
  onResolvePendingBooking: (
    msgId: string,
    eventId: string,
    quantity: number
  ) => void;
}

export function AssistantView({
  messages,
  activeRole,
  destinations,
  events,
  places,
  ragChunks,
  onAppendMessage,
  onResolvePendingBooking,
}: AssistantViewProps) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = async (textToSend?: string) => {
    const query = (textToSend ?? input).trim();
    if (!query || sending) return;

    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: new Date().toISOString(),
    };
    onAppendMessage(userMsg);
    setInput('');
    setSending(true);
    setError(null);

    // Retrieve top RAG chunks via hybrid BM25 + TF-IDF Cosine RRF
    const retrieved = hybridRetrieveRRF(query, ragChunks, 4);

    try {
      const resp = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          history: messages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
          activeRole,
          destinations,
          events,
          places,
          ragChunks: retrieved.map((r) => ({
            docTitle: r.docTitle,
            chunkIndex: r.chunkIndex,
            rrfScore: r.rrfScore,
            text: r.text,
          })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Assistant request failed.');

      const assistantMsg: ChatMessage = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        content: data.reply || 'No response generated.',
        timestamp: new Date().toISOString(),
        language: data.language,
        agentsExecuted: data.agentsExecuted || [],
        citations: data.citations || [],
        suggestedFollowUps: data.suggestedFollowUps || [],
        pendingAction:
          data.hasPendingAction && data.pendingAction?.eventId
            ? {
                type: 'book_event',
                eventId: data.pendingAction.eventId,
                eventTitle: data.pendingAction.eventTitle,
                quantity: data.pendingAction.quantity || 1,
                estimatedInr: data.pendingAction.estimatedInr || 0,
                reason: data.pendingAction.reason || 'Awaiting explicit user approval.',
              }
            : undefined,
      };
      onAppendMessage(assistantMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach SmartTour AI Assistant.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-line pb-4">
        <h1 className="font-serif text-3xl font-semibold text-ink">
          SmartTour AI Multi-Agent Assistant
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Supports English, Hindi, and Hinglish. Routes each query across specialized agents,
          grounds facts in your RAG knowledge base, and enforces Human-in-the-Loop approval before
          booking tickets.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Chat Stream */}
        <div className="lg:col-span-8 flex flex-col rounded-xl border border-line bg-surface overflow-hidden h-[640px]">
          <div className="flex-1 overflow-y-auto p-5 space-y-5 smarttour-scrollbar">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-lapis text-white'
                      : 'border border-line bg-canvas text-ink'
                  }`}
                >
                  {msg.content}
                </div>

                {msg.citations && msg.citations.length > 0 && (
                  <div className="mt-2 max-w-[85%] text-[11px] text-ink-subtle space-y-0.5">
                    {msg.citations.map((c, idx) => (
                      <div key={idx}>
                        <span className="font-mono font-medium text-ink">{c.label}</span> {c.title}
                      </div>
                    ))}
                  </div>
                )}

                {msg.pendingAction && !msg.pendingAction.resolved && (
                  <div className="mt-3 max-w-[85%] rounded-xl border border-saffron/40 bg-saffron-soft/40 p-4 text-sm">
                    <p className="text-xs font-semibold text-saffron">
                      Human-in-the-Loop Confirmation Required
                    </p>
                    <p className="mt-1 text-ink">
                      {msg.pendingAction.eventTitle} · {msg.pendingAction.quantity} pass(es) ·
                      Estimated INR {(msg.pendingAction.estimatedInr || 0).toLocaleString('en-IN')}
                    </p>
                    <p className="mt-1 text-xs text-ink-muted">{msg.pendingAction.reason}</p>
                    <div className="mt-3 flex gap-2">
                      <button
                        onClick={() =>
                          onResolvePendingBooking(
                            msg.id,
                            msg.pendingAction!.eventId!,
                            msg.pendingAction!.quantity || 1
                          )
                        }
                        className="rounded-lg bg-lapis px-3.5 py-1.5 text-xs font-medium text-white hover:bg-lapis-hover"
                      >
                        Approve & Issue Test QR Pass
                      </button>
                    </div>
                  </div>
                )}

                {msg.pendingAction?.resolved && (
                  <p className="mt-1.5 text-xs text-lapis font-medium">
                    Action approved and recorded in My QR Tickets.
                  </p>
                )}

                {msg.agentsExecuted && msg.agentsExecuted.length > 0 && (
                  <div className="mt-2 max-w-[85%] text-[11px] text-ink-subtle">
                    Agents invoked: {msg.agentsExecuted.map((a) => a.agent).join(' · ')}
                  </div>
                )}

                {msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 max-w-[85%]">
                    {msg.suggestedFollowUps.map((sug) => (
                      <button
                        key={sug}
                        onClick={() => sendMessage(sug)}
                        className="rounded-md border border-line bg-surface px-2.5 py-1 text-xs text-ink-muted hover:text-ink hover:border-lapis transition-colors text-left"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div className="text-xs text-ink-subtle">
                Routing query across SmartTour AI agents and grounding with RAG context...
              </div>
            )}
          </div>

          {error && (
            <div className="mx-4 mb-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-center gap-2 border-t border-line bg-surface p-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask in English, Hindi, or Hinglish..."
              className="flex-1 rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-lapis focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-lapis px-4 py-2.5 text-sm font-medium text-white hover:bg-lapis-hover disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          </form>
        </div>

        {/* Agent Orchestration Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-line bg-surface p-5">
            <h2 className="font-serif text-lg font-semibold text-ink">Try Sample Queries</h2>
            <div className="mt-3 space-y-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  onClick={() => sendMessage(q)}
                  className="w-full rounded-lg border border-line bg-canvas px-3 py-2.5 text-left text-xs text-ink hover:border-lapis transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface p-5">
            <h2 className="font-serif text-lg font-semibold text-ink">
              Latest Agent Execution Trace
            </h2>
            {(() => {
              const lastAi = [...messages].reverse().find((m) => m.role === 'assistant');
              const steps = lastAi?.agentsExecuted ?? [];
              if (steps.length === 0) {
                return (
                  <p className="mt-2 text-xs text-ink-muted">
                    Send a message to inspect selective multi-agent routing and tool execution.
                  </p>
                );
              }
              return (
                <ul className="mt-3 divide-y divide-line text-xs">
                  {steps.map((s, idx) => (
                    <li key={idx} className="py-2.5">
                      <div className="flex items-center justify-between gap-2 font-medium text-ink">
                        <span>{s.agent}</span>
                        <span className="text-[11px] text-ink-subtle">{s.status}</span>
                      </div>
                      <p className="mt-0.5 text-ink-muted">{s.reason}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-ink-subtle">
                        Tool: {s.toolUsed}
                      </p>
                    </li>
                  ))}
                </ul>
              );
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}
