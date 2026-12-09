"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import {
  Bot,
  Compass,
  Loader2,
  Mic,
  MicOff,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { websiteAssistantApi } from "@/services/api-client";

interface GuideMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  suggestedActions?: Array<{ label: string; route: string }>;
  relatedPages?: Array<{ title: string; route: string }>;
  mode?: "gemini" | "fallback";
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

const WELCOME_MESSAGE =
  "Hi! Welcome to SkillBridge AI. I'm here to help you understand the platform, explore opportunities, analyse your skills, and find the right learning path.";

const SUGGESTED_QUESTIONS = [
  "What is SkillBridge AI?",
  "Is SkillBridge AI affiliated with PMKVY?",
  "How does skill gap analysis work?",
  "Is my resume data secure?",
  "Can I use SkillBridge AI for free?",
  "What file formats are supported for resume upload?",
  "How do I upload my resume?",
  "How can I explore PMKVY opportunities?",
  "How do I find recommended courses?",
  "How do I track my progress?",
];

const SEEN_STORAGE_KEY = "sb_website_guide_seen_v1";

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^[-*]\s+/gm, "")
    .replace(/\n+/g, ". ")
    .trim();
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-[var(--sb-navy)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-[var(--sb-cream)] px-1 py-0.5 font-mono text-[11px] text-[var(--sb-blue)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedAnswer({ content }: { content: string }) {
  const lines = content.split("\n");
  return (
    <div className="space-y-1.5 text-xs leading-relaxed text-[var(--sb-navy)]">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          return (
            <div key={i} className="flex items-start gap-1.5 pl-1">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--sb-blue)]" />
              <span>{renderInlineFormatting(trimmed.slice(2))}</span>
            </div>
          );
        }
        if (trimmed.startsWith("_") && trimmed.endsWith("_") && trimmed.length > 2) {
          return (
            <p key={i} className="italic text-[var(--sb-secondary-text)]">
              {trimmed.slice(1, -1)}
            </p>
          );
        }
        return <p key={i}>{renderInlineFormatting(trimmed)}</p>;
      })}
    </div>
  );
}

export function WebsiteGuideWidget() {
  const pathname = usePathname() || "/";
  const { getToken, isSignedIn } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [showFirstVisitDot, setShowFirstVisitDot] = useState(false);

  const [statusState, setStatusState] = useState<{
    checked: boolean;
    ready: boolean;
    aiConfigured: boolean;
  }>({ checked: false, ready: false, aiConfigured: false });

  const [messages, setMessages] = useState<GuideMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: WELCOME_MESSAGE,
      timestamp: new Date().toISOString(),
    },
  ]);
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Voice Input (STT) state
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // Voice Output (TTS) state
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isSpeechPaused, setIsSpeechPaused] = useState(false);
  const [speechRate, setSpeechRate] = useState<number>(1);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>("");

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const nextIdRef = useRef<number>(1);

  // First-time visitor notification dot
  useEffect(() => {
    try {
      const seen = window.localStorage.getItem(SEEN_STORAGE_KEY);
      if (!seen) {
        setShowFirstVisitDot(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Load TTS voices
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) {
        setVoices(list);
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
    };
  }, []);

  // Check backend status when opened
  useEffect(() => {
    if (!isOpen || statusState.checked) return;
    let cancelled = false;
    websiteAssistantApi
      .status()
      .then((res) => {
        if (!cancelled && res.success) {
          setStatusState({
            checked: true,
            ready: res.data.ready,
            aiConfigured: res.data.aiConfigured,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatusState({ checked: true, ready: false, aiConfigured: false });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, statusState.checked]);

  // Scroll to bottom when messages change
  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isLoading, isOpen, isMinimized]);

  const stopSpeech = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
    setIsSpeechPaused(false);
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  // Cleanup on unmount or panel close/minimize
  useEffect(() => {
    if (!isOpen || isMinimized) {
      stopSpeech();
      stopListening();
    }
  }, [isOpen, isMinimized, stopSpeech, stopListening]);

  useEffect(() => {
    return () => {
      stopSpeech();
      stopListening();
    };
  }, [stopSpeech, stopListening]);

  const handleOpen = () => {
    setIsOpen(true);
    setIsMinimized(false);
    setShowFirstVisitDot(false);
    try {
      window.localStorage.setItem(SEEN_STORAGE_KEY, "1");
    } catch {
      // ignore
    }
  };

  const handleClose = () => {
    stopSpeech();
    stopListening();
    setIsOpen(false);
    setIsMinimized(false);
  };

  const handleClear = () => {
    stopSpeech();
    stopListening();
    setErrorMsg(null);
    setVoiceError(null);
    setConversationId(undefined);
    setMessages([
      {
        id: `welcome-${nextIdRef.current++}`,
        role: "assistant",
        content: WELCOME_MESSAGE,
        timestamp: new Date().toISOString(),
      },
    ]);
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isLoading) return;

    stopSpeech();
    setErrorMsg(null);
    setVoiceError(null);

    const userMsg: GuideMessage = {
      id: `u-${nextIdRef.current++}`,
      role: "user",
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInputValue("");
    setIsLoading(true);

    try {
      const token = isSignedIn ? await getToken().catch(() => null) : null;
      const historyPayload = nextMessages
        .filter((m) => m.id !== "welcome" && !m.id.startsWith("welcome-"))
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await websiteAssistantApi.chat(
        {
          message: trimmed,
          currentPage: pathname,
          conversationId,
          history: historyPayload.slice(0, -1),
        },
        token
      );

      setConversationId(res.data.conversationId);
      setStatusState({ checked: true, ready: true, aiConfigured: res.data.mode === "gemini" });

      const assistantMsg: GuideMessage = {
        id: `a-${nextIdRef.current++}`,
        role: "assistant",
        content: res.data.answer,
        timestamp: new Date().toISOString(),
        suggestedActions: res.data.suggestedActions,
        relatedPages: res.data.relatedPages,
        mode: res.data.mode,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Unable to reach SkillBridge Assistant right now. Please try again.";
      setErrorMsg(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleMic = () => {
    setVoiceError(null);
    if (isListening) {
      stopListening();
      return;
    }

    if (typeof window === "undefined") return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const win = window as any;
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceError("Voice input is not supported in this browser. Please type your question.");
      return;
    }

    try {
      const recognition: SpeechRecognitionInstance = new SpeechRec();
      recognition.lang = "en-IN";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setInputValue((prev) => (prev ? `${prev.trim()} ${transcript}` : transcript));
        }
      };

      recognition.onerror = (event) => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setVoiceError("Microphone permission was denied. Please allow mic access or type instead.");
        } else if (event.error === "no-speech") {
          setVoiceError("No speech detected. Please try speaking again.");
        } else if (event.error === "network") {
          const isBrave = Boolean((navigator as { brave?: unknown }).brave);
          setVoiceError(
            isBrave
              ? "Brave blocks Google's cloud speech-to-text service by default. Please type your question or use Chrome/Edge/Safari for voice input."
              : "Speech recognition service could not be reached (browser privacy shields or firewall may block it). Please type your question or try Chrome/Edge/Safari."
          );
        } else if (event.error !== "aborted") {
          setVoiceError("Voice input stopped unexpectedly. Please try again.");
        }
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setVoiceError("Could not start microphone. Please check browser permissions.");
      setIsListening(false);
    }
  };

  const handleSpeakMessage = (msg: GuideMessage) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setVoiceError("Text-to-speech is not supported in this browser.");
      return;
    }

    if (speakingMessageId === msg.id) {
      if (isSpeechPaused) {
        window.speechSynthesis.resume();
        setIsSpeechPaused(false);
      } else {
        window.speechSynthesis.pause();
        setIsSpeechPaused(true);
      }
      return;
    }

    stopSpeech();

    const utterance = new SpeechSynthesisUtterance(stripMarkdownForSpeech(msg.content));
    utterance.rate = speechRate;
    if (selectedVoiceURI) {
      const match = voices.find((v) => v.voiceURI === selectedVoiceURI);
      if (match) utterance.voice = match;
    }

    utterance.onend = () => {
      setSpeakingMessageId(null);
      setIsSpeechPaused(false);
    };
    utterance.onerror = () => {
      setSpeakingMessageId(null);
      setIsSpeechPaused(false);
    };

    setSpeakingMessageId(msg.id);
    setIsSpeechPaused(false);
    window.speechSynthesis.speak(utterance);
  };

  const englishOrHindiVoices = useMemo(
    () => voices.filter((v) => v.lang.startsWith("en") || v.lang.startsWith("hi")).slice(0, 12),
    [voices]
  );

  // Offset slightly higher on /assistant so it never covers the page's Send button
  const buttonBottomClass = pathname.startsWith("/assistant")
    ? "bottom-20 right-3 sm:right-5"
    : "bottom-3 right-3 sm:bottom-5 sm:right-5";

  return (
    <>
      {/* Floating Launcher Button */}
      {!isOpen && (
        <div className={`fixed ${buttonBottomClass} z-50 group`}>
          <button
            type="button"
            onClick={handleOpen}
            aria-label="Open SkillBridge Assistant"
            title="Need help? Ask SkillBridge AI"
            className="relative flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[var(--sb-navy)] bg-[var(--sb-blue)] text-white shadow-navy transition-transform duration-200 hover:-translate-y-0.5 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-[var(--sb-blue)] focus:ring-offset-2 motion-safe:animate-bounce"
            style={{ animationIterationCount: 2, animationDuration: "1.4s" }}
          >
            <Bot className="h-6 w-6" />
            {showFirstVisitDot && (
              <span
                aria-hidden="true"
                className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-white bg-[var(--sb-orange)]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-white" />
              </span>
            )}
          </button>
          <div className="pointer-events-none absolute bottom-16 right-0 hidden whitespace-nowrap rounded-lg border border-[var(--sb-navy)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--sb-navy)] shadow-navy-sm group-hover:block group-focus-within:block">
            Need help? Ask SkillBridge AI
          </div>
        </div>
      )}

      {/* Floating Chat Panel */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="SkillBridge Assistant"
          className={`fixed bottom-3 right-3 left-3 sm:left-auto sm:bottom-4 sm:right-4 z-50 flex flex-col overflow-hidden rounded-2xl border-2 border-[var(--sb-navy)] bg-white shadow-navy transition-all duration-200 ${
            isMinimized
              ? "h-14 w-auto sm:w-80"
              : "h-[min(600px,calc(100dvh-1.5rem))] w-auto sm:w-[400px]"
          }`}
        >
          {/* Panel Header */}
          <div className="flex items-center justify-between border-b-2 border-[var(--sb-navy)] bg-[var(--sb-cream)] px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--sb-navy)] bg-[var(--sb-blue)] text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-sm font-bold text-[var(--sb-navy)]">
                    SkillBridge Assistant
                  </h2>
                  {statusState.checked && statusState.ready && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      {statusState.aiConfigured ? "Ready" : "Guide"}
                    </span>
                  )}
                </div>
                {!isMinimized && (
                  <p className="truncate text-[11px] text-[var(--sb-secondary-text)]">
                    Your personal guide to SkillBridge AI
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {!isMinimized && (
                <button
                  type="button"
                  onClick={handleClear}
                  title="Clear conversation"
                  aria-label="Clear conversation"
                  className="rounded-lg p-1.5 text-[var(--sb-secondary-text)] transition-colors hover:bg-white hover:text-[var(--sb-navy)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsMinimized((prev) => !prev)}
                title={isMinimized ? "Expand" : "Minimize"}
                aria-label={isMinimized ? "Expand assistant" : "Minimize assistant"}
                className="rounded-lg p-1.5 text-[var(--sb-secondary-text)] transition-colors hover:bg-white hover:text-[var(--sb-navy)]"
              >
                <Minimize2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleClose}
                title="Close"
                aria-label="Close assistant"
                className="rounded-lg p-1.5 text-[var(--sb-secondary-text)] transition-colors hover:bg-white hover:text-[var(--sb-navy)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {!isMinimized && (
            <>
              {/* Current Page Context + TTS Controls Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--sb-border)] bg-white px-3.5 py-1.5 text-[11px] text-[var(--sb-secondary-text)]">
                <span className="inline-flex items-center gap-1 truncate">
                  <Compass className="h-3 w-3 text-[var(--sb-blue)]" />
                  Page: <strong className="font-mono text-[var(--sb-navy)]">{pathname}</strong>
                </span>
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Speech speed"
                    value={speechRate}
                    onChange={(e) => setSpeechRate(Number(e.target.value))}
                    className="rounded border border-[var(--sb-border)] bg-[var(--sb-cream)] px-1.5 py-0.5 text-[10px] text-[var(--sb-navy)]"
                  >
                    <option value={0.9}>0.9x</option>
                    <option value={1}>1.0x</option>
                    <option value={1.25}>1.25x</option>
                  </select>
                  {englishOrHindiVoices.length > 0 && (
                    <select
                      aria-label="Voice selection"
                      value={selectedVoiceURI}
                      onChange={(e) => setSelectedVoiceURI(e.target.value)}
                      className="max-w-[110px] truncate rounded border border-[var(--sb-border)] bg-[var(--sb-cream)] px-1.5 py-0.5 text-[10px] text-[var(--sb-navy)]"
                    >
                      <option value="">Default Voice</option>
                      {englishOrHindiVoices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Messages Area */}
              <div className="flex-1 space-y-3 overflow-y-auto bg-[var(--sb-cream)]/40 p-3.5">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.role === "user" ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl border px-3.5 py-2.5 ${
                        msg.role === "user"
                          ? "border-[var(--sb-navy)] bg-[var(--sb-blue)] text-white"
                          : "border-[var(--sb-navy)]/30 bg-white text-[var(--sb-navy)] shadow-sm"
                      }`}
                    >
                      {msg.role === "user" ? (
                        <p className="text-xs leading-relaxed">{msg.content}</p>
                      ) : (
                        <FormattedAnswer content={msg.content} />
                      )}

                      {/* Suggested Navigation Actions */}
                      {msg.role === "assistant" &&
                        msg.suggestedActions &&
                        msg.suggestedActions.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-[var(--sb-border)] pt-2">
                            {msg.suggestedActions.map((act) => (
                              <Link
                                key={`${msg.id}-${act.route}`}
                                href={act.route}
                                className="inline-flex items-center rounded-lg border border-[var(--sb-blue)]/40 bg-[var(--sb-blue)]/10 px-2 py-1 text-[11px] font-semibold text-[var(--sb-blue)] transition-colors hover:bg-[var(--sb-blue)] hover:text-white"
                              >
                                {act.label} →
                              </Link>
                            ))}
                          </div>
                        )}

                      {/* Related Pages */}
                      {msg.role === "assistant" &&
                        msg.relatedPages &&
                        msg.relatedPages.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[10px] text-[var(--sb-secondary-text)]">
                            <span>Pages:</span>
                            {msg.relatedPages.map((p) => (
                              <Link
                                key={`${msg.id}-rel-${p.route}`}
                                href={p.route}
                                className="underline decoration-dotted hover:text-[var(--sb-blue)]"
                              >
                                {p.title}
                              </Link>
                            ))}
                          </div>
                        )}
                    </div>

                    {/* Message Footer: Timestamp + TTS Controls */}
                    <div className="mt-1 flex items-center gap-2 px-1 text-[10px] text-[var(--sb-secondary-text)]">
                      <span>{formatTime(msg.timestamp)}</span>
                      {msg.role === "assistant" && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleSpeakMessage(msg)}
                            aria-label={
                              speakingMessageId === msg.id
                                ? isSpeechPaused
                                  ? "Resume reading"
                                  : "Pause reading"
                                : "Read response aloud"
                            }
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-white hover:text-[var(--sb-navy)]"
                          >
                            {speakingMessageId === msg.id ? (
                              isSpeechPaused ? (
                                <>
                                  <Play className="h-3 w-3 text-[var(--sb-blue)]" />
                                  <span>Resume</span>
                                </>
                              ) : (
                                <>
                                  <Pause className="h-3 w-3 text-[var(--sb-blue)]" />
                                  <span>Pause</span>
                                </>
                              )
                            ) : (
                              <>
                                <Volume2 className="h-3 w-3" />
                                <span>Listen</span>
                              </>
                            )}
                          </button>
                          {speakingMessageId === msg.id && (
                            <button
                              type="button"
                              onClick={stopSpeech}
                              aria-label="Stop reading"
                              className="inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-rose-600 hover:bg-white"
                            >
                              <Square className="h-2.5 w-2.5 fill-current" />
                              <span>Stop</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {/* Suggested Quick Questions (shown initially) */}
                {messages.length <= 1 && !isLoading && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--sb-secondary-text)]">
                      Popular Questions
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {SUGGESTED_QUESTIONS.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => sendMessage(q)}
                          className="rounded-xl border border-[var(--sb-navy)]/30 bg-white px-2.5 py-1.5 text-left text-[11px] font-medium text-[var(--sb-navy)] transition-colors hover:border-[var(--sb-blue)] hover:text-[var(--sb-blue)]"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {isLoading && (
                  <div className="flex items-center gap-2 rounded-xl border border-[var(--sb-border)] bg-white px-3 py-2 text-xs text-[var(--sb-secondary-text)]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--sb-blue)]" />
                    <span>Finding the right guide for you…</span>
                  </div>
                )}

                {errorMsg && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                    {errorMsg}
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Voice Status / Error Banner */}
              {(isListening || voiceError) && (
                <div
                  className={`border-t px-3.5 py-1.5 text-[11px] ${
                    isListening
                      ? "border-[var(--sb-blue)]/30 bg-[var(--sb-blue)]/10 text-[var(--sb-blue)]"
                      : "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                  }`}
                >
                  {isListening
                    ? "Listening… Speak your question, then review or press Send."
                    : voiceError}
                </div>
              )}

              {/* Input Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage(inputValue);
                }}
                className="flex items-center gap-1.5 border-t-2 border-[var(--sb-navy)] bg-white p-2.5"
              >
                <button
                  type="button"
                  onClick={handleToggleMic}
                  aria-label={isListening ? "Stop listening" : "Speak your question"}
                  title={isListening ? "Stop listening" : "Voice input"}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                    isListening
                      ? "border-rose-500 bg-rose-500 text-white"
                      : "border-[var(--sb-navy)]/30 bg-[var(--sb-cream)] text-[var(--sb-navy)] hover:border-[var(--sb-blue)] hover:text-[var(--sb-blue)]"
                  }`}
                >
                  {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>

                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Ask about any page or feature…"
                  maxLength={1000}
                  disabled={isLoading}
                  className="h-9 min-w-0 flex-1 rounded-xl border border-[var(--sb-navy)]/30 bg-[var(--sb-cream)]/50 px-3 text-xs text-[var(--sb-navy)] placeholder:text-[var(--sb-secondary-text)] focus:border-[var(--sb-blue)] focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={isLoading || !inputValue.trim()}
                  aria-label="Send message"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--sb-navy)] bg-[var(--sb-blue)] text-white transition-opacity disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </>
  );
}
