"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

type ToastTone = "success" | "error";
type Toast = { id: number; tone: ToastTone; message: string };

type ToastApi = {
  success: (message: string) => void;
  error: (message: string) => void;
};

type ToastState = { toast: Toast | null; dismiss: () => void };

const ToastContext = createContext<ToastApi | null>(null);
const ToastStateContext = createContext<ToastState | null>(null);

export const TOAST_DURATION_MS = 4500;

/**
 * App-wide success/error notifications. Lives in the workspace layout, so
 * a notice survives the navigation that often follows a successful save.
 *
 * Only one notice shows at a time: a newer one replaces the older one and
 * restarts the timer. It is drawn by <ToastOutlet> inside the top bar, so it
 * never covers page content.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const nextId = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  const dismiss = useCallback(() => {
    window.clearTimeout(timer.current);
    setToast(null);
  }, []);

  const push = useCallback(
    (tone: ToastTone, message: string) => {
      window.clearTimeout(timer.current);
      setToast({ id: ++nextId.current, tone, message });
      timer.current = window.setTimeout(() => setToast(null), TOAST_DURATION_MS);
    },
    [],
  );

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const api = useMemo<ToastApi>(
    () => ({
      success: (message) => push("success", message),
      error: (message) => push("error", message),
    }),
    [push],
  );
  const state = useMemo<ToastState>(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      <ToastStateContext.Provider value={state}>{children}</ToastStateContext.Provider>
    </ToastContext.Provider>
  );
}

/**
 * Where the current notice appears: over the top bar's own row (chrome, not
 * content), so nothing on the page is hidden and nothing shifts.
 */
export function ToastOutlet() {
  const state = useContext(ToastStateContext);
  const toast = state?.toast ?? null;

  return (
    <div aria-live="polite" aria-atomic="true" className="pointer-events-none absolute inset-0 z-10">
      {toast ? (
        <div
          key={toast.id}
          data-notice={toast.tone}
          role={toast.tone === "error" ? "alert" : "status"}
          className="pointer-events-auto flex h-full items-center justify-center bg-canvas px-4 sm:px-6 md:px-10"
        >
          <div
            className={cn(
              "flex w-full max-w-xl items-center gap-3 rounded-2xl bg-surface px-3 py-2 text-sm shadow-raised ring-1 ring-inset",
              toast.tone === "success" ? "ring-success/25" : "ring-danger/25",
            )}
          >
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full",
                toast.tone === "success" ? "bg-success-soft text-success" : "bg-danger-soft text-danger",
              )}
            >
              <Icon name={toast.tone === "success" ? "check" : "alert"} className="size-4" />
            </span>
            <p className="line-clamp-2 flex-1 text-ink" title={toast.message}>
              {toast.message}
            </p>
            <button
              type="button"
              onClick={state?.dismiss}
              className="rounded-lg p-1 text-ink-subtle transition-colors hover:text-ink"
            >
              <Icon name="close" className="size-4" />
              <span className="sr-only">Dismiss notification</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast must be used inside <ToastProvider>");
  return api;
}
