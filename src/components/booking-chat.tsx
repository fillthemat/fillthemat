"use client";

import { useChat } from "@ai-sdk/react";
import { APICallError, DefaultChatTransport } from "ai";
import { useEffect, useMemo, useState } from "react";
import type { AssistantUIMessage } from "@/lib/ai/assistant";
import {
  CHAT_BUSY_NOTICE,
  CHAT_ERRORS,
  CHAT_FAILED_NOTICE,
  CONVERSATION_LIMIT_NOTICE,
} from "@/lib/chat/protocol";
import { BookingFlow, type ProposedTrial } from "./booking-flow";
import { readConversationToken } from "./browser-token";

type Offering = {
  id: string;
  name: string;
  description: string | null;
  minimumAge: number | null;
  maximumAge: number | null;
  active: boolean;
};

function isRefusal(error: Error | undefined, code: string): boolean {
  if (!APICallError.isInstance(error) || error.statusCode !== 429) return false;
  try {
    return JSON.parse(error.responseBody ?? "{}").error === code;
  } catch {
    return false;
  }
}

// The trial offering and slot of the assistant's last Booking Intent, handed
// to Book Trial.
function lastProposedTrial(messages: AssistantUIMessage[]): ProposedTrial | null {
  let proposedTrial: ProposedTrial | null = null;
  for (const message of messages) {
    for (const part of message.parts) {
      if (
        part.type === "tool-prepare_booking" &&
        part.state === "output-available" &&
        part.output.ok
      ) {
        const { offering, slot } = part.output;
        proposedTrial = {
          offeringId: offering.id,
          slotId: slot.slotId,
          offeringName: offering.name,
        };
      }
    }
  }
  return proposedTrial;
}

/** One tap is easier than typing on a phone; these cover what most families ask first. */
const STARTERS = [
  "I'm a complete beginner",
  "Classes for my child",
  "When can I try a class?",
  "What should I bring?",
] as const;

export function BookingChat({
  slug,
  schoolName,
  location,
  offerings,
  welcomeMessage,
  preview = false,
  initialOfferingId,
  linkedTrial = null,
}: {
  slug: string;
  schoolName: string;
  location: string | null;
  offerings: Offering[];
  welcomeMessage: string | null;
  preview?: boolean;
  /** Set when a family tapped Book on a class card: open booking with it chosen. */
  initialOfferingId?: string;
  /** A trial time a booking confirmation link preselected, checked by the server. */
  linkedTrial?: ProposedTrial | null;
}) {
  const [resumeToken, setResumeToken] = useState<string | null>(null);
  const [bookRequested, setBookRequested] = useState(
    Boolean(initialOfferingId) || linkedTrial !== null,
  );

  useEffect(() => {
    setResumeToken(readConversationToken(slug));
  }, [slug]);

  const transport = useMemo(
    () =>
      new DefaultChatTransport<AssistantUIMessage>({
        api: "/api/chat",
        prepareSendMessagesRequest: ({ messages }) => ({
          body: {
            slug,
            preview,
            resumeToken: readConversationToken(slug),
            message: messages.at(-1),
          },
        }),
      }),
    [slug, preview],
  );

  const { messages, sendMessage, status, setMessages, error } = useChat({
    transport,
  });

  useEffect(() => {
    if (!resumeToken) return;
    void (async () => {
      const response = await fetch(
        `/api/chat?slug=${encodeURIComponent(slug)}&resumeToken=${encodeURIComponent(resumeToken)}${preview ? "&preview=1" : ""}`,
      );
      if (!response.ok) return;
      const payload = (await response.json()) as {
        messages: AssistantUIMessage[];
      };
      // History is reloaded from the server on refresh via GET; useChat starts empty
      // and the first send continues the server-canonical transcript.
      // A message sent before the history arrived stays, after the older ones.
      setMessages((current) => {
        const shown = new Set(current.map((message) => message.id));
        return [...payload.messages.filter((message) => !shown.has(message.id)), ...current];
      });
      void payload;
    })();
  }, [resumeToken, slug, preview, setMessages]);

  const messageLimitReached = isRefusal(error, CHAT_ERRORS.messageLimit);
  const busy = isRefusal(error, CHAT_ERRORS.busy);
  const failed = error !== undefined && !messageLimitReached && !busy;
  const proposedTrial = (messageLimitReached ? null : lastProposedTrial(messages)) ?? linkedTrial;
  const showBook = bookRequested || proposedTrial !== null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex min-h-96 flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-2xl shadow-black/40">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <span
            aria-hidden="true"
            className="flex size-9 items-center justify-center rounded-full bg-primary text-sm font-extrabold text-primary-foreground"
          >
            {schoolName.trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">Ask {schoolName}</p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-success" />
              Replies right away
            </p>
          </div>
        </div>
        <div
          aria-live="polite"
          className="flex flex-1 flex-col gap-2.5 overflow-y-auto px-4 py-5 text-[15px] leading-snug"
        >
          {welcomeMessage ? (
            <p className="max-w-[85%] self-start rounded-2xl rounded-bl-md bg-secondary px-4 py-3">
              {welcomeMessage}
            </p>
          ) : null}
          {messages.length === 0 && !messageLimitReached ? (
            <ul aria-label="Suggested questions" className="mt-1 flex flex-wrap gap-2">
              {STARTERS.map((starter) => (
                <li key={starter}>
                  <button
                    type="button"
                    onClick={() => void sendMessage({ text: starter })}
                    className="min-h-10 rounded-full border border-input px-3.5 py-2 text-left text-sm font-semibold hover:border-ring hover:bg-brand-soft focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
                  >
                    {starter}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {messages.map((message) =>
            message.parts.some((part) => part.type === "text") ? (
              <p
                key={message.id}
                className={
                  message.role === "user"
                    ? "max-w-[85%] self-end rounded-2xl rounded-br-md bg-foreground px-4 py-3 text-background"
                    : "max-w-[85%] self-start rounded-2xl rounded-bl-md bg-secondary px-4 py-3"
                }
              >
                {message.parts
                  .filter((part) => part.type === "text")
                  .map((part) => part.text)
                  .join("")}
              </p>
            ) : null,
          )}
          {status === "submitted" || status === "streaming" ? (
            <p className="self-start rounded-2xl bg-secondary px-4 py-3 text-muted-foreground">
              <span className="sr-only">Typing</span>
              <span aria-hidden="true">•••</span>
            </p>
          ) : null}
          {messageLimitReached ? (
            <p role="status" className="rounded-xl bg-secondary p-4 text-muted-foreground">
              {CONVERSATION_LIMIT_NOTICE}
            </p>
          ) : null}
          {busy ? (
            <p role="status" className="rounded-xl bg-secondary p-4 text-muted-foreground">
              {CHAT_BUSY_NOTICE}
            </p>
          ) : null}
          {failed ? (
            <p role="status" className="rounded-xl bg-secondary p-4 text-muted-foreground">
              {CHAT_FAILED_NOTICE}
            </p>
          ) : null}
        </div>
        <form
          className="flex gap-2 border-t border-border p-3"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const input = form.elements.namedItem("message") as HTMLInputElement;
            const text = input.value.trim();
            if (!text) return;
            // The server ended this conversation. Keep its notice visible until
            // the next send, then show only the fresh conversation's messages.
            if (messageLimitReached) setMessages([]);
            void sendMessage({ text });
            input.value = "";
          }}
        >
          <input
            name="message"
            placeholder="Ask about classes or times"
            aria-label="Ask about classes or times"
            className="h-12 min-w-0 flex-1 rounded-full border border-input bg-secondary px-5 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none md:text-sm"
          />
          <button
            type="submit"
            className="h-12 rounded-full bg-foreground px-5 text-sm font-bold text-background hover:bg-foreground/90"
          >
            Send
          </button>
        </form>
      </div>
      <button
        type="button"
        onClick={() => setBookRequested(true)}
        className="h-14 rounded-full bg-primary text-base font-extrabold text-primary-foreground shadow-lg shadow-black/30 hover:bg-primary/90"
      >
        Book a trial class
      </button>
      {showBook ? (
        <div id="book" className="scroll-mt-6">
          <BookingFlow
            slug={slug}
            schoolName={schoolName}
            location={location}
            offerings={offerings}
            proposedTrial={proposedTrial}
            initialOfferingId={initialOfferingId}
            preview={preview}
          />
        </div>
      ) : null}
    </div>
  );
}
