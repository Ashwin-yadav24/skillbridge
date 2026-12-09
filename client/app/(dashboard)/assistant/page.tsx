"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import {
  Send,
  Plus,
  Trash2,
  Copy,
  Check,
  MessageSquareText,
  Loader2,
  Sparkles,
  BookOpen,
  RotateCcw,
  Pencil,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  assistantApi,
  type ApiChatMessage,
} from "@/services/api-client";

const STARTER_QUESTIONS = [
  "Which skills am I missing for my selected occupation?",
  "Why is my skill-match score what it is, and what should I learn next?",
  "Which courses in the catalogue cover my missing skills?",
  "Explain the qualification requirements for Data Analyst.",
  "What should I work on next according to my career roadmap?",
];

export default function AssistantPage() {
  const { getToken } = useAuth();
  const [conversations, setConversations] = useState<
    Array<{ _id: string; title: string; updatedAt: string }>
  >([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ApiChatMessage[]>([]);

  const [input, setInput] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingConvo, setLoadingConvo] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadConversations = useCallback(async () => {
    setLoadingList(true);
    try {
      const tok = await getToken();
      if (!tok) return;
      const res = await assistantApi.listConversations(tok);
      setConversations(res.data ?? []);
    } catch {
      // non-fatal
    } finally {
      setLoadingList(false);
    }
  }, [getToken]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function handleSelectConversation(id: string) {
    setActiveId(id);
    setLoadingConvo(true);
    setError(null);
    try {
      const tok = await getToken();
      if (!tok) return;
      const res = await assistantApi.getConversation(tok, id);
      setMessages(res.data.messages ?? []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load conversation.");
    } finally {
      setLoadingConvo(false);
    }
  }

  function handleNewConversation() {
    setActiveId(null);
    setMessages([]);
    setError(null);
    setLastFailedMessage(null);
  }

  async function handleSend(textToSend?: string) {
    const content = (textToSend ?? input).trim();
    if (!content || sending) return;

    setSending(true);
    setError(null);
    setLastFailedMessage(null);
    if (!textToSend) setInput("");

    // Optimistically show user message
    const optimisticUser: ApiChatMessage = {
      role: "user",
      content,
      timestamp: new Date().toISOString(),
      sourceReferences: [],
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const tok = await getToken();
      if (!tok) throw new Error("Please sign in to use the AI Assistant.");

      const res = await assistantApi.chat(tok, {
        conversationId: activeId ?? undefined,
        message: content,
      });

      setActiveId(res.data.conversationId);
      setMessages(res.data.conversation.messages);
      loadConversations();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Assistant request failed.");
      setLastFailedMessage(content);
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setSending(false);
    }
  }

  async function handleRename(id: string, currentTitle: string) {
    const next = prompt("Rename conversation:", currentTitle)?.trim();
    if (!next || next === currentTitle) return;
    const tok = await getToken();
    if (!tok) return;
    await assistantApi.renameConversation(tok, id, next);
    setConversations((prev) =>
      prev.map((c) => (c._id === id ? { ...c, title: next } : c))
    );
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this conversation?")) return;
    const tok = await getToken();
    if (!tok) return;
    await assistantApi.deleteConversation(tok, id);
    setConversations((prev) => prev.filter((c) => c._id !== id));
    if (activeId === id) handleNewConversation();
  }

  function handleCopy(text: string, idx: number) {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 2000);
  }

  return (
    <div className="max-w-7xl space-y-5">
      <PageHeader
        badge="RAG AI ASSISTANT"
        title="Career Guidance Assistant"
        highlight="Assistant"
        description="Ask questions grounded in your Skill Gap Analysis, Career Roadmap, and the SkillBridge knowledge base."
      />

      <div className="grid lg:grid-cols-4 gap-5 min-h-[560px]">
        {/* Conversation History Sidebar */}
        <div className="lg:col-span-1 rounded-xl border-2 border-[var(--sb-navy)] bg-white p-4 shadow-navy-sm flex flex-col gap-3 max-h-[620px]">
          <button
            type="button"
            onClick={handleNewConversation}
            className="w-full flex items-center justify-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-3 py-2.5 text-xs font-bold text-white shadow-navy-sm hover:bg-[var(--sb-blue-hover)]"
          >
            <Plus className="h-4 w-4" /> New Conversation
          </button>

          <p className="label-tech text-[10px] text-[var(--sb-secondary-text)] pt-1">
            History ({conversations.length})
          </p>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
            {loadingList ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-[var(--sb-blue)]" />
              </div>
            ) : conversations.length === 0 ? (
              <p className="text-xs text-[var(--sb-secondary-text)] py-4 text-center">
                No conversations yet.
              </p>
            ) : (
              conversations.map((c) => (
                <div
                  key={c._id}
                  className={`rounded-xl border p-2.5 flex items-center justify-between gap-1.5 transition-colors ${
                    activeId === c._id
                      ? "border-[var(--sb-blue)] bg-[var(--sb-blue)]/5"
                      : "border-gray-200 hover:border-[var(--sb-navy)]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectConversation(c._id)}
                    className="flex-1 text-left min-w-0"
                  >
                    <p className="text-xs font-bold text-[var(--sb-navy)] truncate">
                      {c.title}
                    </p>
                    <p className="text-[10px] text-gray-400">
                      {new Date(c.updatedAt).toLocaleDateString("en-IN")}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRename(c._id, c.title)}
                    className="p-1 text-gray-400 hover:text-[var(--sb-navy)]"
                    title="Rename"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(c._id)}
                    className="p-1 text-gray-400 hover:text-red-500"
                    title="Delete"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Chat Area */}
        <div className="lg:col-span-3 rounded-xl border-2 border-[var(--sb-navy)] bg-white shadow-navy-sm flex flex-col max-h-[620px]">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {loadingConvo ? (
              <div className="flex justify-center py-20">
                <Loader2 className="h-8 w-8 animate-spin text-[var(--sb-blue)]" />
              </div>
            ) : messages.length === 0 ? (
              <div className="py-8 space-y-5 text-center max-w-xl mx-auto">
                <div className="inline-flex items-center justify-center h-12 w-12 rounded-2xl bg-[var(--sb-blue)]/10 text-[var(--sb-blue)]">
                  <MessageSquareText className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-[var(--sb-navy)]">
                    Ask SkillBridge AI
                  </h2>
                  <p className="text-xs text-[var(--sb-secondary-text)] mt-1">
                    Answers are grounded in your authorized analyses, roadmaps, and indexed knowledge base records.
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-2 text-left">
                  {STARTER_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleSend(q)}
                      className="rounded-xl border border-gray-200 bg-[var(--sb-card)] p-3 text-xs font-semibold text-[var(--sb-navy)] hover:border-[var(--sb-blue)] transition-colors flex items-start gap-2"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[var(--sb-blue)] shrink-0 mt-0.5" />
                      <span>{q}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex ${
                    m.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl p-4 space-y-2.5 ${
                      m.role === "user"
                        ? "bg-[var(--sb-navy)] text-white dark:bg-[var(--sb-blue)] dark:text-white"
                        : "border-2 border-gray-200 bg-[var(--sb-card)] text-[var(--sb-navy)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="label-tech text-[10px] opacity-70">
                        {m.role === "user" ? "YOU" : "SKILLBRIDGE ASSISTANT"}
                      </span>
                      {m.role === "assistant" && (
                        <div className="flex items-center gap-2">
                          {m.metadata?.aiStatus === "insufficient_evidence" && (
                            <StatusBadge status="warning" label="Insufficient Evidence" />
                          )}
                          {m.metadata?.retrievalMethod && (
                            <span className="text-[10px] text-gray-500">
                              {m.metadata.retrievalMethod}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopy(m.content, idx)}
                            className="p-1 rounded hover:bg-gray-200 text-gray-500"
                            title="Copy answer"
                          >
                            {copiedIdx === idx ? (
                              <Check className="h-3.5 w-3.5 text-[var(--sb-green)]" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="text-sm whitespace-pre-wrap leading-relaxed">
                      {m.content}
                    </div>

                    {m.role === "assistant" && m.sourceReferences?.length > 0 && (
                      <div className="pt-2 border-t border-gray-200 space-y-1">
                        <p className="text-[10px] font-bold uppercase text-gray-500 flex items-center gap-1">
                          <BookOpen className="h-3 w-3" /> Sources
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {m.sourceReferences.map((ref, rIdx) => {
                            const href =
                              ref.category === "course" && ref.referenceId
                                ? `/courses/${ref.referenceId}`
                                : ref.category === "occupation" && ref.referenceId
                                ? `/opportunities/${ref.referenceId}`
                                : null;

                            return href ? (
                              <Link
                                key={rIdx}
                                href={href}
                                className="text-[10px] rounded-full bg-white border border-gray-300 px-2.5 py-0.5 font-semibold text-[var(--sb-blue)] hover:underline"
                              >
                                {ref.title} ({ref.verificationStatus})
                              </Link>
                            ) : (
                              <span
                                key={rIdx}
                                className="text-[10px] rounded-full bg-white border border-gray-200 px-2.5 py-0.5 text-gray-600"
                              >
                                {ref.title} ({ref.verificationStatus})
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl border-2 border-gray-200 bg-[var(--sb-card)] px-4 py-3 flex items-center gap-2 text-xs font-semibold text-[var(--sb-navy)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--sb-blue)]" />
                  Retrieving context and generating grounded answer…
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl border-2 border-red-300 bg-red-50 px-4 py-3 text-xs text-red-700 flex items-center justify-between gap-3">
                <span>{error}</span>
                {lastFailedMessage && (
                  <button
                    type="button"
                    onClick={() => handleSend(lastFailedMessage)}
                    className="inline-flex items-center gap-1 font-bold underline shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Retry
                  </button>
                )}
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="border-t-2 border-[var(--sb-navy)] p-3 flex gap-2 bg-[var(--sb-cream)] rounded-b-xl"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about your skill gaps, courses, qualifications, or roadmap…"
              className="flex-1 rounded-xl border-2 border-[var(--sb-navy)] bg-white px-4 py-2.5 text-sm text-[var(--sb-navy)] outline-none focus:border-[var(--sb-blue)]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] px-5 py-2.5 text-sm font-bold text-white shadow-navy-sm hover:bg-[var(--sb-blue-hover)] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
