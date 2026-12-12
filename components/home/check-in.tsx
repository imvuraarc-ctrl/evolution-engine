"use client";

import { checkInNowAction } from "@/app/(workspace)/engine-actions";
import { ActionButton } from "@/components/agents/action-button";

/** "Check in now": one run on request, through the same permission checks as the schedule. */
export function CheckInNow({ disabled, title }: { disabled?: boolean; title?: string }) {
  return (
    <ActionButton action={checkInNowAction} pendingLabel="Checking in…" variant="ghost" disabled={disabled} title={title} className="mt-3">
      Check in now
    </ActionButton>
  );
}
