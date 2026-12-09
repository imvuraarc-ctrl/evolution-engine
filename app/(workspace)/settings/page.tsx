import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon, type IconName } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge, type FeatureStatus } from "@/components/ui/status-badge";
import { PHASE } from "@/lib/navigation";

export const metadata: Metadata = {
  title: "Settings",
  description: "Account, workspace, autonomy, budgets and integration settings.",
};

const autonomyLevels = [
  { name: "Observe", description: "Agents may read and report. They never act." },
  { name: "Suggest", description: "Agents propose actions; you carry them out." },
  { name: "Act with approval", description: "Agents act after you approve each step." },
  {
    name: "Act within limits",
    description: "Agents act on their own inside your policies and budgets; anything outside asks first.",
  },
];

const sections: {
  title: string;
  description: string;
  icon: IconName;
  status: FeatureStatus;
  statusLabel: string;
}[] = [
  {
    title: "Profile & account",
    description: "Your name, sign-in methods and security keys.",
    icon: "user",
    status: "planned",
    statusLabel: `Phase ${PHASE.accounts}`,
  },
  {
    title: "Workspace",
    description: "Workspace name, members and roles. Today there is one personal workspace.",
    icon: "overview",
    status: "planned",
    statusLabel: `Phase ${PHASE.accounts}`,
  },
  {
    title: "Budgets",
    description: "Hard spending limits per workspace, project and agent run.",
    icon: "wallet",
    status: "planned",
    statusLabel: `Phase ${PHASE.agentRuns}`,
  },
  {
    title: "Integrations",
    description: "Connect third-party apps with scoped, revocable permissions.",
    icon: "plug",
    status: "planned",
    statusLabel: "Planned",
  },
];

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Control"
        title="Settings"
        description="You stay in control. These settings will define who can use your workspace, what agents may do, how much they may spend and which apps they can reach."
      />

      <Card aria-labelledby="autonomy-title">
        <CardHeader
          id="autonomy-title"
          title="Autonomy & approvals"
          description="Choose how much agents may do without asking. Your choice applies per workspace and can be narrowed per project."
          action={<StatusBadge status="planned" label="Arrives with agent runs" />}
        />
        <fieldset disabled aria-describedby="autonomy-note">
          <legend className="sr-only">Default autonomy level</legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {autonomyLevels.map((level, index) => (
              <label
                key={level.name}
                className="flex cursor-not-allowed flex-col rounded-xl bg-surface-tint p-4 ring-1 ring-inset ring-line has-[:checked]:bg-accent-soft has-[:checked]:ring-accent/30"
              >
                <span className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="autonomy"
                    value={level.name}
                    defaultChecked={index === 1}
                    className="size-4 accent-accent"
                  />
                  <span className="text-sm font-semibold">{level.name}</span>
                </span>
                <span className="mt-2 text-xs leading-relaxed text-ink-muted">
                  {level.description}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <p id="autonomy-note" className="mt-4 text-xs text-ink-subtle">
          Shown for review only and not saved. The planned default is “Suggest”.
        </p>
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
        {sections.map((section) => (
          <Card key={section.title} aria-label={section.title}>
            <div className="flex items-start justify-between gap-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Icon name={section.icon} />
              </span>
              <StatusBadge status={section.status} label={section.statusLabel} />
            </div>
            <h2 className="mt-4 text-base font-semibold tracking-tight">{section.title}</h2>
            <p className="mt-1 text-sm text-ink-muted">{section.description}</p>
          </Card>
        ))}

        <Card aria-label="Data & storage" className="md:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Icon name="shield" />
              </span>
              <div>
                <h2 className="text-base font-semibold tracking-tight">Data & storage</h2>
                <p className="mt-1 max-w-2xl text-sm text-ink-muted">
                  Projects, objectives and activity are saved in a local database on the machine
                  running Evolution Engine. Nothing is sent to an external service. Cloud storage
                  and sign-in arrive in Phase {PHASE.accounts}.
                </p>
              </div>
            </div>
            <StatusBadge status="available" label="Stored locally" />
          </div>
        </Card>

        <Card aria-label="Appearance" className="md:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Icon name="palette" />
              </span>
              <div>
                <h2 className="text-base font-semibold tracking-tight">Appearance</h2>
                <p className="mt-1 text-sm text-ink-muted">
                  Light theme with violet accent. Additional themes may follow.
                </p>
              </div>
            </div>
            <StatusBadge status="available" label="Light theme active" />
          </div>
        </Card>
      </div>
    </>
  );
}
