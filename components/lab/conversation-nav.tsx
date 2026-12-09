"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

export type ConversationLink = {
  id: string;
  title: string;
  projectName: string | null;
  messageCount: number;
};

/**
 * Conversation history. On small screens it shows on the Lab's start page
 * only; inside a conversation the page's "All conversations" link replaces it.
 */
export function ConversationNav({ conversations }: { conversations: ConversationLink[] }) {
  const pathname = usePathname();
  const onIndex = pathname === "/evolution-lab";

  return (
    <>
      <nav
        aria-label="Conversations"
        className={cn(
          "rounded-2xl bg-surface p-3 shadow-card ring-1 ring-inset ring-line",
          !onIndex && "hidden lg:block",
        )}
      >
        <Link
          href="/evolution-lab"
          className={buttonStyles(onIndex ? "secondary" : "primary", "sm", "w-full")}
          aria-current={onIndex ? "page" : undefined}
        >
          <Icon name="plus" className="size-4" />
          New conversation
        </Link>

        <h2 className="mt-4 mb-2 px-2 text-xs font-semibold uppercase tracking-[0.18em] text-ink-subtle">
          History
        </h2>
        {conversations.length === 0 ? (
          <p className="px-2 pb-2 text-xs leading-relaxed text-ink-subtle">
            Conversations you start are saved here.
          </p>
        ) : (
          <ul className="max-h-[60vh] space-y-0.5 overflow-y-auto">
            {conversations.map((conversation) => {
              const active = pathname === `/evolution-lab/${conversation.id}`;
              return (
                <li key={conversation.id}>
                  <Link
                    href={`/evolution-lab/${conversation.id}`}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "block rounded-xl px-3 py-2 text-sm transition-colors",
                      active ? "bg-accent-soft text-accent-strong" : "text-ink-muted hover:bg-surface-tint hover:text-ink",
                    )}
                  >
                    <span className={cn("block truncate", active && "font-semibold")}>{conversation.title}</span>
                    <span className="block truncate text-xs text-ink-subtle">
                      {conversation.projectName ? `${conversation.projectName} · ` : ""}
                      {conversation.messageCount} message{conversation.messageCount === 1 ? "" : "s"}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </nav>
    </>
  );
}

export function ConversationNavFallback() {
  return (
    <div className="hidden h-64 animate-pulse rounded-2xl bg-surface ring-1 ring-inset ring-line lg:block" />
  );
}
