"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useId, useRef, useState, useTransition } from "react";
import { retryReplyAction, sendMessageAction, type ChatActionState } from "@/app/(workspace)/evolution-lab/actions";
import { useToast } from "@/components/feedback/toast";
import { BudgetDetails } from "@/components/ui/budget-details";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/cn";
import type { ComposerMode, Message } from "@/lib/domain/conversations";
import type { PlanProposal } from "@/lib/domain/plans";
import { formatDateTime } from "@/lib/format";
import { PlanProposalCard, type ProjectOption } from "./plan-proposal";

type ChatPanelProps = {
  conversationId: string | null;
  messages: Message[];
  proposals: PlanProposal[];
  projects: ProjectOption[];
  /** Project the conversation is focused on (fixed once the conversation exists). */
  focusProjectId: string | null;
  maxLength: number;
  /** False when no provider is configured: history stays readable, sending is off. */
  canSend: boolean;
  suggestions?: string[];
};

const idle: ChatActionState = { status: "idle" };

const modes: { id: ComposerMode; label: string; hint: string }[] = [
  { id: "ask", label: "Ask", hint: "Questions and advice about your workspace" },
  { id: "plan", label: "Plan", hint: "Turn a request into proposed objectives and tasks" },
];

/**
 * The mode the person last picked. Sending the first message of a new
 * conversation moves to that conversation's page, which mounts a new panel;
 * this keeps their choice instead of falling back to "Ask". It lasts until
 * the page is reloaded (a full load always starts in "Ask").
 */
let rememberedMode: ComposerMode = "ask";
const rememberMode = (mode: ComposerMode) => {
  rememberedMode = mode;
};

export function ChatPanel({
  conversationId,
  messages,
  proposals,
  projects,
  focusProjectId,
  maxLength,
  canSend,
  suggestions = [],
}: ChatPanelProps) {
  const router = useRouter();
  const toast = useToast();
  const ids = useId();
  const [draft, setDraft] = useState("");
  const [sentDraft, setSentDraft] = useState<{ text: string; mode: ComposerMode } | null>(null);
  const [mode, setModeState] = useState<ComposerMode>(() => rememberedMode);
  const setMode = (next: ComposerMode) => {
    rememberMode(next);
    setModeState(next);
  };
  const [projectId, setProjectId] = useState(focusProjectId ?? "");
  const [retrying, startRetry] = useTransition();
  const handled = useRef<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [state, formAction, sending] = useActionState(async (previous: ChatActionState, formData: FormData) => {
    const result = await sendMessageAction(conversationId, previous, formData);
    if (result.status === "sent") setDraft("");
    return result;
  }, idle);

  useEffect(() => {
    if (state.status === "idle" || handled.current === state.nonce) return;
    handled.current = state.nonce;
    if (state.status === "sent") {
      if (state.replyError) toast.error(state.replyError);
      if (state.conversationId !== conversationId) router.push(`/evolution-lab/${state.conversationId}`);
    } else {
      toast.error(state.message);
      textareaRef.current?.focus();
    }
  }, [state, toast, router, conversationId]);

  // Keep the newest message in view.
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, sending]);

  const proposalByMessage = new Map(proposals.map((p) => [p.messageId, p]));
  const last = messages.at(-1);
  const canRetry = canSend && last?.role === "assistant" && last.status === "error" && conversationId;
  const busy = sending || retrying;
  const contentError = state.status === "error" ? state.fieldErrors?.content : undefined;

  const retry = () =>
    startRetry(async () => {
      if (!conversationId) return;
      const result = await retryReplyAction(conversationId);
      if (result.status === "error") toast.error(result.message);
      else if (result.status === "sent" && result.replyError) toast.error(result.replyError);
    });

  return (
    <div className="flex flex-col gap-5">
      {messages.length > 0 || sending ? (
        <ol aria-label="Messages" className="flex flex-col gap-4">
          {messages.map((message) => {
            const proposal = proposalByMessage.get(message.id);
            return (
              <li key={message.id}>
                {proposal ? (
                  <PlanProposalCard proposal={proposal} message={message} projects={projects} />
                ) : (
                  <MessageBubble message={message} />
                )}
              </li>
            );
          })}
          {sending && sentDraft ? (
            <>
              <li>
                <PendingUserBubble text={sentDraft.text} mode={sentDraft.mode} />
              </li>
              <li>
                <ThinkingBubble mode={sentDraft.mode} />
              </li>
            </>
          ) : null}
          {retrying ? (
            <li>
              <ThinkingBubble mode={last?.kind === "plan" ? "plan" : "ask"} />
            </li>
          ) : null}
        </ol>
      ) : suggestions.length && canSend ? (
        <div>
          <h2 className="text-sm font-semibold">Try asking</h2>
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {suggestions.map((suggestion) => (
              <li key={suggestion}>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(suggestion);
                    textareaRef.current?.focus();
                  }}
                  className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-ink-muted ring-1 ring-inset ring-line transition-colors hover:bg-surface-tint hover:text-ink"
                >
                  <Icon name="arrowRight" className="mt-0.5 size-4 shrink-0 text-ink-subtle" />
                  {suggestion}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {canRetry ? (
        <div className="flex justify-start">
          <Button variant="secondary" size="sm" onClick={retry} disabled={busy}>
            {retrying ? <Spinner /> : <Icon name="arrowRight" className="size-4 -rotate-90" />}
            {retrying ? "Retrying…" : "Retry last reply"}
          </Button>
        </div>
      ) : null}

      <form
        onSubmit={(event) => {
          // Submitted manually (not via `action`) so React does not reset the
          // form: on failure the draft stays in place to retry.
          event.preventDefault();
          if (busy || !draft.trim()) return;
          const formData = new FormData(event.currentTarget);
          setSentDraft({ text: draft.trim(), mode });
          startTransition(() => formAction(formData));
        }}
        aria-busy={busy}
        className="sticky bottom-3 rounded-card bg-surface p-3 shadow-raised ring-1 ring-inset ring-line"
      >
        <input type="hidden" name="mode" value={mode} />
        {conversationId ? null : <input type="hidden" name="projectId" value={projectId} />}

        <label htmlFor={`${ids}-content`} className="sr-only">
          {mode === "plan" ? "Describe what you want to plan" : "Message"}
        </label>
        <textarea
          ref={textareaRef}
          id={`${ids}-content`}
          name="content"
          rows={2}
          value={draft}
          maxLength={maxLength}
          disabled={!canSend}
          required
          aria-invalid={contentError ? true : undefined}
          aria-describedby={`${ids}-status`}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              if (draft.trim() && !busy) event.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={
            !canSend
              ? "Configure an AI provider to send messages."
              : mode === "plan"
                ? "Describe an outcome to plan, e.g. “Launch a newsletter by March”…"
                : "Ask about your projects and objectives…"
          }
          className="w-full resize-none rounded-xl bg-transparent p-2 text-sm sm:min-h-20 leading-relaxed text-ink placeholder:text-ink-subtle focus:outline-none disabled:cursor-not-allowed"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <fieldset className="inline-flex rounded-xl bg-surface-tint p-1 ring-1 ring-inset ring-line" disabled={!canSend}>
              <legend className="sr-only">Mode</legend>
              {modes.map((option) => (
                <label
                  key={option.id}
                  title={option.hint}
                  className={cn(
                    "cursor-pointer rounded-lg px-3 py-1 text-xs font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent",
                    mode === option.id ? "bg-surface text-accent-strong shadow-card" : "text-ink-muted hover:text-ink",
                  )}
                >
                  <input
                    type="radio"
                    name={`${ids}-mode`}
                    value={option.id}
                    checked={mode === option.id}
                    onChange={() => setMode(option.id)}
                    className="sr-only"
                  />
                  {option.label}
                </label>
              ))}
            </fieldset>

            {conversationId ? null : (
              <>
                <label htmlFor={`${ids}-project`} className="sr-only">
                  Focus project
                </label>
                <select
                  id={`${ids}-project`}
                  value={projectId}
                  disabled={!canSend}
                  onChange={(event) => setProjectId(event.target.value)}
                  className="h-8 max-w-[14rem] rounded-lg bg-surface px-2 text-xs text-ink-muted ring-1 ring-inset ring-line-strong focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  <option value="">Whole workspace</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      Focus: {project.name}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>

          <div className="ml-auto flex items-center justify-end gap-3">
            <p id={`${ids}-status`} className="text-xs text-ink-subtle tabular-nums" aria-live="polite">
              {contentError ? (
                <span className="font-medium text-danger">{contentError}</span>
              ) : busy ? (
                mode === "plan" ? "Drafting a plan…" : "Waiting for the reply…"
              ) : draft.length > maxLength * 0.8 ? (
                `${draft.length.toLocaleString("en")} / ${maxLength.toLocaleString("en")}`
              ) : (
                <span className="hidden xl:inline">Enter to send · Shift+Enter for a new line</span>
              )}
            </p>
            <Button type="submit" variant="secondary" size="sm" className="shrink-0 whitespace-nowrap" disabled={!canSend || busy || !draft.trim()}>
              {sending ? <Spinner /> : <Icon name="send" className="size-4" />}
              {mode === "plan" ? "Propose plan" : "Send"}
            </Button>
          </div>
        </div>
      </form>
      {/* After the sticky composer, so scrolling here keeps the newest message above it. */}
      <div ref={endRef} />
    </div>
  );
}

function ModelMeta({ message }: { message: Message }) {
  const tokens =
    message.inputTokens != null || message.outputTokens != null
      ? `${(message.inputTokens ?? 0) + (message.outputTokens ?? 0)} tokens`
      : null;
  return (
    <p className="mt-1.5 flex flex-wrap items-center gap-x-2 px-1 text-[0.7rem] text-ink-subtle">
      {message.model ? <span className="font-mono">{message.model}</span> : null}
      {tokens ? <span>· {tokens}</span> : null}
      <time dateTime={message.createdAt}>· {formatDateTime(message.createdAt)}</time>
    </p>
  );
}

/**
 * The owner's messages: the same graphite material as the replies, marked as
 * human by a champagne-gold hairline on their trailing edge (globals.css,
 * [data-ui="owner-message"]) and by the word "You" beneath, never a filled bubble.
 */
const ownerMessage =
  "max-w-[min(100%,36rem)] rounded-card rounded-br-sm bg-surface px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words text-ink ring-1 ring-inset ring-line";

export function MessageBubble({ message }: { message: Message }) {
  if (message.role === "user") {
    return (
      <div className="flex flex-col items-end">
        <div data-ui="owner-message" className={ownerMessage}>
          {message.kind === "plan" ? (
            <span className="mb-1 block text-[0.7rem] font-semibold tracking-wide text-ink-muted uppercase">Plan request</span>
          ) : null}
          {message.content}
        </div>
        <p className="mt-1.5 px-1 text-[0.7rem] text-ink-subtle">
          You · <time dateTime={message.createdAt}>{formatDateTime(message.createdAt)}</time>
        </p>
      </div>
    );
  }

  if (message.status === "error") {
    return (
      <div className="flex flex-col items-start">
        <div
          role="note"
          className="flex max-w-[min(100%,40rem)] items-start gap-3 rounded-card rounded-bl-sm bg-danger-soft px-4 py-2.5 text-sm leading-relaxed text-danger ring-1 ring-inset ring-danger/20"
        >
          <Icon name="alert" className="mt-0.5 size-4 shrink-0" />
          <span>
            <span className="font-semibold">No reply. </span>
            {message.content}
          </span>
        </div>
        <ModelMeta message={message} />
        <MessageBudget message={message} />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start">
      <div className="max-w-[min(100%,40rem)] rounded-card rounded-bl-sm bg-surface px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words text-ink shadow-card ring-1 ring-inset ring-line">
        {message.content}
      </div>
      <ModelMeta message={message} />
      <MessageBudget message={message} />
    </div>
  );
}

/** Context-window diagnostics for an assistant reply (chat or plan), collapsed. */
function MessageBudget({ message, className }: { message: Message; className?: string }) {
  return (
    <BudgetDetails
      budget={message.budget}
      inputTokens={message.inputTokens}
      errorCode={message.errorCode}
      className={className ?? "mt-1 px-1"}
    />
  );
}

function PendingUserBubble({ text, mode }: { text: string; mode: ComposerMode }) {
  return (
    <div className="flex flex-col items-end">
      <div data-ui="owner-message" className={ownerMessage}>
        {mode === "plan" ? (
          <span className="mb-1 block text-[0.7rem] font-semibold tracking-wide text-ink-muted uppercase">Plan request</span>
        ) : null}
        {text}
      </div>
      <span className="mt-1.5 px-1 text-[0.7rem] text-ink-subtle">You · Sending…</span>
    </div>
  );
}

function ThinkingBubble({ mode }: { mode: ComposerMode }) {
  return (
    <div className="flex items-center gap-3 rounded-card rounded-bl-sm bg-surface px-4 py-3 text-sm text-ink-muted shadow-card ring-1 ring-inset ring-line w-fit">
      <Spinner />
      {mode === "plan" ? "Drafting a plan proposal…" : "Thinking…"}
    </div>
  );
}
