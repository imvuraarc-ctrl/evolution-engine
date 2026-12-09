"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type RefObject } from "react";
import type { ActionState } from "@/lib/action-state";
import { useToast } from "./toast";

/**
 * Turns a Server Action result into user feedback: a toast, then either a
 * navigation (`redirectTo`) or focus on the first invalid field.
 */
export function useActionFeedback(
  state: ActionState<string>,
  formRef?: RefObject<HTMLFormElement | null>,
) {
  const toast = useToast();
  const router = useRouter();
  const handled = useRef<number | null>(null);

  useEffect(() => {
    if (state.status === "idle" || handled.current === state.nonce) return;
    handled.current = state.nonce;

    if (state.status === "success") {
      toast.success(state.message);
      if (state.redirectTo) router.push(state.redirectTo);
      return;
    }

    toast.error(state.message);
    formRef?.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
  }, [state, toast, router, formRef]);
}
