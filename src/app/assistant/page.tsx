"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Button, Card } from "@/components/ui";
import { RequireProfile, useAppState } from "@/components/shell";
import { buildContext } from "@/lib/engine/context";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  source?: "ai-server" | "ai-user" | "fallback";
}

interface AssistantResponse {
  reply: string;
  source: "ai-server" | "ai-user" | "fallback";
}

const SUGGESTIONS = [
  "What should I do today?",
  "Is it safe for my child to play outside?",
  "Do I need a purifier for my bedroom?",
  "What is the single best change I can make?",
  "Why is the air worse in winter?",
] as const;

const MAX_CHARS = 800;

export default function AssistantPage() {
  return (
    <RequireProfile>
      <AssistantContent />
    </RequireProfile>
  );
}

function AssistantContent() {
  const {
    effectiveProfile,
    reading,
    forecast,
    risk,
    windows,
    callAiApi,
    announce,
  } = useAppState();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [lastFailedMessages, setLastFailedMessages] = useState<
    ChatMessage[] | null
  >(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inputId = useId();
  const helperId = `${inputId}-helper`;

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const sendMessages = async (nextConversation: ChatMessage[]) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setWaiting(true);
    setErrorMsg(null);
    setLastFailedMessages(null);

    const activeReading = reading ?? {
      aqi: risk.aqi,
      category: "moderate" as const,
      time: new Date().toISOString(),
      source: "scenario" as const,
    };

    const ctx = buildContext(
      effectiveProfile,
      activeReading,
      risk,
      windows,
      forecast,
    );

    const payloadMessages = nextConversation.slice(-12).map((m) => ({
      role: m.role,
      content: m.content.slice(0, MAX_CHARS),
    }));

    const res = await callAiApi<AssistantResponse>(
      "/api/assistant",
      { messages: payloadMessages, context: ctx },
      controller.signal,
    );

    if (controller.signal.aborted) return;
    setWaiting(false);

    if (!res.ok) {
      setErrorMsg(res.error);
      setLastFailedMessages(nextConversation);
      composerRef.current?.focus();
      return;
    }

    const assistantMsg: ChatMessage = {
      id: `a-${Date.now()}`,
      role: "assistant",
      content: res.data.reply,
      source: res.data.source,
    };

    setMessages([...nextConversation, assistantMsg]);
    announce(`Assistant replied: ${res.data.reply.slice(0, 140)}`);
    composerRef.current?.focus();
  };

  const handleSendText = (rawText: string) => {
    const trimmed = rawText.trim().slice(0, MAX_CHARS);
    if (!trimmed || waiting) return;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
    };
    const next = [...messages, userMsg];
    setMessages(next);
    setInput("");
    void sendMessages(next);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendText(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendText(input);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-ink">Air quality assistant</h1>
        <p className="prose-width text-secondary">
          Ask questions grounded in your saved household profile and
          today&apos;s air conditions. Conversation stays in this tab only and
          is not saved.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* Left: Suggestion buttons */}
        <Card
          as="aside"
          aria-label="Suggested questions"
          className="space-y-3 md:col-span-1"
        >
          <h2 className="text-lg font-semibold text-ink">Try asking</h2>
          <div className="flex flex-col gap-2">
            {SUGGESTIONS.map((q) => (
              <Button
                key={q}
                variant="secondary"
                size="sm"
                className="justify-start text-left"
                disabled={waiting}
                onClick={() => handleSendText(q)}
              >
                {q}
              </Button>
            ))}
          </div>
        </Card>

        {/* Right: Ordered conversation & composer */}
        <Card as="section" className="space-y-4 md:col-span-2">
          <h2 className="text-lg font-semibold text-ink">Conversation</h2>

          {messages.length === 0 ? (
            <p className="rounded-lg border border-rule bg-ground p-4 text-sm text-secondary">
              No messages yet. Pick a question on the left or type your own
              question below.
            </p>
          ) : (
            <ol className="space-y-3" aria-label="Conversation history">
              {messages.map((msg) => (
                <li
                  key={msg.id}
                  className={`rounded-lg border p-4 ${
                    msg.role === "user"
                      ? "border-primary/40 bg-ground"
                      : "border-rule bg-surface"
                  }`}
                >
                  <p className="text-xs font-bold uppercase tracking-wide text-secondary">
                    {msg.role === "user" ? "You" : "Assistant"}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-base text-ink">
                    {msg.content}
                  </p>
                  {msg.role === "assistant" && (
                    <p className="mt-2 text-xs font-medium text-primary">
                      {msg.source === "fallback"
                        ? "Answered from your profile with built-in rules (AI is off)"
                        : "Answered by AI"}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-aqi-unhealthy-border bg-aqi-unhealthy-bg p-3 text-sm text-aqi-unhealthy-text"
            >
              <span>{errorMsg}</span>
              {lastFailedMessages && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void sendMessages(lastFailedMessages)}
                >
                  Retry
                </Button>
              )}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="space-y-3 border-t border-rule pt-4"
          >
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor={inputId} className="font-medium text-ink">
                Ask a question
              </label>
              <span className="text-xs text-secondary" aria-live="off">
                {input.length}/{MAX_CHARS}
              </span>
            </div>
            <textarea
              ref={composerRef}
              id={inputId}
              rows={3}
              maxLength={MAX_CHARS}
              disabled={waiting}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              aria-describedby={helperId}
              placeholder="e.g. Should I open bedroom windows this afternoon?"
              className="w-full rounded-lg border border-rule bg-surface p-3 text-base text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-60"
            />
            <p id={helperId} className="text-xs text-secondary">
              Press Enter to send, or Shift+Enter for a new line. Max{" "}
              {MAX_CHARS} characters.
            </p>
            <Button
              type="submit"
              variant="primary"
              disabled={waiting || input.trim().length === 0}
            >
              {waiting ? "Sending…" : "Send"}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
