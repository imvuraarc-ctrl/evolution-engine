"use client";

import { deleteConversationAction } from "@/app/(workspace)/evolution-lab/actions";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { Icon } from "@/components/ui/icon";

export function DeleteConversationButton({ conversationId, title }: { conversationId: string; title: string }) {
  return (
    <ConfirmDialog
      trigger={
        <>
          <Icon name="trash" className="size-4" />
          Delete
        </>
      }
      title="Delete this conversation?"
      description={
        <p>
          “{title}” and all of its messages and plan proposals will be permanently deleted. Objectives you already
          added to projects are kept.
        </p>
      }
      confirmLabel="Delete conversation"
      pendingLabel="Deleting…"
      onConfirm={() => deleteConversationAction(conversationId)}
    />
  );
}
