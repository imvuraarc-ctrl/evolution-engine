import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

/** Shown inside the workspace shell when a project or objective doesn't exist. */
export default function WorkspaceNotFound() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center rounded-2xl bg-surface px-6 py-14 text-center shadow-card ring-1 ring-inset ring-line">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
        <Icon name="target" className="size-6" />
      </span>
      <h1 className="mt-5 text-xl font-semibold tracking-tight">Not found</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
        This item doesn’t exist in your workspace. It may have been deleted.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/projects" className={buttonStyles("primary")}>
          View projects
        </Link>
        <Link href="/objectives" className={buttonStyles("secondary")}>
          View objectives
        </Link>
      </div>
    </div>
  );
}
