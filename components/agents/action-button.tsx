"use client";

import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { useToast } from "@/components/feedback/toast";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { ActionState } from "@/lib/action-state";

type ActionButtonProps = {
  /** A Server Action (usually bound to an id) that reports its own outcome. */
  action: () => Promise<ActionState>;
  children: ReactNode;
  pendingLabel: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  /** Explains why the button is disabled, or what it does. */
  title?: string;
  className?: string;
};

/** Runs a Server Action on click, with pending state and toast feedback. */
export function ActionButton({
  action,
  children,
  pendingLabel,
  variant = "secondary",
  size = "sm",
  disabled,
  title,
  className,
}: ActionButtonProps) {
  const [pending, startTransition] = useTransition();
  const toast = useToast();
  const router = useRouter();

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      disabled={disabled || pending}
      title={title}
      aria-busy={pending}
      className={className}
      onClick={() =>
        startTransition(async () => {
          const result = await action();
          if (result.status === "success") {
            toast.success(result.message);
            if (result.redirectTo) router.push(result.redirectTo);
          } else if (result.status === "error") {
            toast.error(result.message);
          }
        })
      }
    >
      {pending ? (
        <>
          <Spinner />
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </Button>
  );
}
