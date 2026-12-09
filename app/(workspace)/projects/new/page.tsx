import type { Metadata } from "next";
import { ProjectForm } from "@/components/projects/project-form";
import { BackLink } from "@/components/ui/back-link";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { createProjectAction } from "../actions";

export const metadata: Metadata = {
  title: "New project",
};

export default function NewProjectPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <BackLink href="/projects">All projects</BackLink>
      <PageHeader
        title="New project"
        description="Give your project a clear name. You can add objectives right after."
      />
      <Card>
        <ProjectForm
          action={createProjectAction}
          submitLabel="Create project"
          pendingLabel="Creating…"
          cancelHref="/projects"
        />
      </Card>
    </div>
  );
}
