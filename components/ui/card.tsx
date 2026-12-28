import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

type CardProps = HTMLAttributes<HTMLElement> & {
  as?: "section" | "article" | "div";
  tone?: "default" | "tint" | "night";
};

const tones = {
  default: "bg-surface ring-1 ring-inset ring-line shadow-card",
  tint: "bg-surface-tint ring-1 ring-inset ring-line",
  night: "bg-night text-ink ring-1 ring-inset ring-line",
} as const;

export function Card({ as: Tag = "section", tone = "default", className, ...props }: CardProps) {
  return <Tag data-ui="card" data-tone={tone} className={cn("rounded-card p-6 md:p-7", tones[tone], className)} {...props} />;
}

type CardHeaderProps = {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  /** Heading level keeps the document outline correct for each page. */
  level?: 2 | 3;
  id?: string;
};

export function CardHeader({ title, description, action, level = 2, id }: CardHeaderProps) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <Heading id={id} className="text-base font-semibold tracking-tight">
          {title}
        </Heading>
        {description ? <p className="mt-1 text-sm text-ink-subtle">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
