"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useTransition, type ReactNode } from "react";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Spinner } from "@/components/ui/spinner";
import type { ActionState } from "@/lib/action-state";
import { useToast } from "./toast";

type ConfirmDialogProps = {
  /** Visible trigger button content. */
  trigger: ReactNode;
  triggerVariant?: ButtonVariant;
  triggerSize?: ButtonSize;
  /** Accessible name for icon-only triggers. */
  triggerLabel?: string;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  pendingLabel: string;
  onConfirm: () => Promise<ActionState>;
};

/**
 * Confirmation step for destructive actions. Uses the native <dialog>
 * (focus trap, Escape to cancel); focus starts on "Cancel" so a stray
 * Enter press never deletes anything.
 */
export function ConfirmDialog({
  trigger,
  triggerVariant = "secondary",
  triggerSize = "sm",
  triggerLabel,
  title,
  description,
  confirmLabel,
  pendingLabel,
  onConfirm,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [pending, startTransition] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const titleId = useId();
  const descriptionId = useId();

  const confirm = () => {
    startTransition(async () => {
      const result = await onConfirm();
      if (result.status === "success") {
        dialogRef.current?.close();
        toast.success(result.message);
        if (result.redirectTo) router.push(result.redirectTo);
      } else if (result.status === "error") {
        toast.error(result.message);
      }
    });
  };

  return (
    <>
      <Button
        variant={triggerVariant}
        size={triggerSize}
        aria-label={triggerLabel}
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
      >
        {trigger}
      </Button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-surface p-0 text-ink shadow-raised backdrop:bg-night/40 backdrop:backdrop-blur-[2px]"
      >
        <div className="p-6">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-danger-soft text-danger">
            <Icon name="alert" className="size-5" />
          </span>
          <h2 id={titleId} className="mt-4 text-lg font-semibold tracking-tight">
            {title}
          </h2>
          <div id={descriptionId} className="mt-2 text-sm leading-relaxed text-ink-muted">
            {description}
          </div>
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              autoFocus
              disabled={pending}
              onClick={() => dialogRef.current?.close()}
            >
              Cancel
            </Button>
            <Button
              onClick={confirm}
              disabled={pending}
              className="bg-danger hover:bg-danger/90 active:bg-danger disabled:hover:bg-danger"
            >
              {pending ? <Spinner /> : <Icon name="trash" className="size-4" />}
              {pending ? pendingLabel : confirmLabel}
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
