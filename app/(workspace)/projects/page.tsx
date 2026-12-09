import type { Metadata } from "next";
import Link from "next/link";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon, type IconName } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";

export const metadata: Metadata = {
  title: "Projects",
  description: "Group objectives, connected apps and agent work into projects.",
};

const anatomy: { title: string; description: string; icon: IconName }[] = [
  {
    title: "Objectives",
    description: "What the project should achieve, written in your words.",
    icon: "sparkle",
  },
  {
    title: "Agent team",
    description: "The agents assigned to the work and what each is allowed to do.",
    icon: "user",
  },
  {
    title: "Connected apps",
    description: "The third-party services the project can read from or act on.",
    icon: "plug",
  },
  {
    title: "Outcomes & history",
    description: "Versioned results, evaluations and a full change history.",
    icon: "activity",
  },
];

export default function ProjectsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title="Projects"
        description="Projects bring together objectives, the agents working on them, the apps they connect to and the results they produce."
        actions={
          <Button disabled aria-describedby="new-project-note">
            <Icon name="plus" className="size-4" />
            New project
          </Button>
        }
      />
      <p id="new-project-note" className="sr-only">
        Creating projects requires accounts, which arrive in Phase 1.
      </p>

      <EmptyState
        icon="projects"
        title="No projects yet"
        description="Creating and saving projects requires accounts and storage, which arrive in Phase 1. Nothing is stored yet."
      >
        <StatusBadge status="planned" label="Arrives in Phase 1" />
        <Link href="/evolution-lab" className={buttonStyles("secondary", "sm")}>
          Preview the Evolution Lab
        </Link>
      </EmptyState>

      <Card className="mt-6" aria-labelledby="anatomy-title">
        <CardHeader
          id="anatomy-title"
          title="Anatomy of a project"
          description="What every project will contain."
        />
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {anatomy.map((item) => (
            <li key={item.title} className="flex gap-4 rounded-xl bg-surface-tint p-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Icon name={item.icon} />
              </span>
              <div>
                <p className="text-sm font-semibold">{item.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">{item.description}</p>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
