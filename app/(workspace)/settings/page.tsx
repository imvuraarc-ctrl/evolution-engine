import type { Metadata } from "next";
import { Suspense } from "react";
import { ProviderBadge, ProviderList } from "@/components/lab/provider-status";
import { TranslucencySwitch } from "@/components/console/translucency-switch";
import { EngineSettings } from "@/components/home/engine-settings";
import { Skeleton } from "@/components/ui/skeleton";
import { ACTIONS, PERMISSION_TIERS, tierInfo } from "@/lib/domain/permissions";
import { getAIConfiguration, getPolicySummary } from "@/server/services/intelligence";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon, type IconName } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { LinkedControls, LinkForm } from "@/components/settings/city-link";
import { StatusBadge, type FeatureStatus } from "@/components/ui/status-badge";
import { formatDate } from "@/lib/format";
import { cityAddress, getCityLink } from "@/server/services/city-link";
import { getWorkspaceContext } from "@/server/workspace-context";
import { PHASE } from "@/lib/navigation";

export const metadata: Metadata = {
  title: "Settings",
  description: "Account, workspace, budgets and integration settings.",
};

const sections: {
  title: string;
  description: string;
  icon: IconName;
  status: FeatureStatus;
  statusLabel: string;
}[] = [
  {
    title: "Workspace",
    description: "Workspace name, members and roles. Today there is one personal workspace.",
    icon: "overview",
    status: "planned",
    statusLabel: `Phase ${PHASE.accounts}`,
  },
  {
    title: "Budgets",
    description: "Money spending limits per project and agent. Today only a daily AI token budget applies (see Permission policy).",
    icon: "wallet",
    status: "planned",
    statusLabel: "Planned",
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

      <section id="engine" aria-labelledby="engine-title" className="mb-6 scroll-mt-24">
        <h2 id="engine-title" className="text-lg font-semibold tracking-tight">
          What the engine knows
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-ink-muted">
          The engine works inside your workspace on its own, with Undo, and asks before anything leaves this machine. Here is everything it may read, when it checks in, your rules, and everything it has learned.
        </p>
        <div className="mt-4">
          <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
            <EngineSettings />
          </Suspense>
        </div>
      </section>

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card aria-labelledby="ai-providers-title">
          <Suspense fallback={<Skeleton className="h-48 w-full rounded-xl" />}>
            <AIProvidersCard />
          </Suspense>
        </Card>
        <Card aria-labelledby="permissions-title">
          <Suspense fallback={<Skeleton className="h-48 w-full rounded-xl" />}>
            <PermissionPolicyCard />
          </Suspense>
        </Card>
      </div>


      <Card aria-labelledby="city-title">
        <Suspense fallback={<Skeleton className="h-40 w-full rounded-xl" />}>
          <CityAccountCard />
        </Suspense>
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
        {sections.map((section, index) => (
          <Card key={section.title} aria-label={section.title} className={index === sections.length - 1 && sections.length % 2 === 1 ? "md:col-span-2" : undefined}>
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
                  Posts and their files, projects, objectives, activity and conversations are saved on the machine
                  running Evo Engine (files in a media folder beside the database). Evo Lab requests go
                  to the AI provider you configure, with a snapshot of your workspace as context. The engine sends
                  nothing to a cloud AI without your yes for each request, and never sends thoughts or diary entries.
                  Linking a City account sends only a code and this engine’s name.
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
                  The new console look is rolling out screen by screen; screens not yet moved over keep the light theme.
                </p>
              </div>
            </div>
            <StatusBadge status="preview" label="Rolling out" />
          </div>
          <div className="mt-5 rounded-xl bg-surface-tint p-4 ring-1 ring-inset ring-line">
            <TranslucencySwitch legend="Translucency" />
            <p className="mt-3 text-xs text-ink-muted">
              How much of the background shows through the console’s frame and displays. Strong is the standard; the
              choice is saved in this browser only.
            </p>
          </div>
        </Card>
      </div>
    </>
  );
}

async function CityAccountCard() {
  const link = await getCityLink(await getWorkspaceContext());
  const address = cityAddress();
  const trial = address?.startsWith("http://") ?? false;
  return (
    <>
      <CardHeader
        id="city-title"
        title="Your City account"
        description="Optional. Shows the City that this engine is yours. Everything in the engine works without it."
        action={<StatusBadge status={link ? "available" : "preview"} label={link ? "Linked" : "Not linked"} />}
      />
      {link ? (
        <>
          <p className="text-sm">
            <span className="font-medium">@{link.handle}</span>
            <span className="text-ink-muted"> · this engine is called “{link.engineName}”</span>
          </p>
          <p className="mt-1 text-xs text-ink-subtle">
            Linked {formatDate(link.linkedAt)}, last checked {formatDate(link.lastCheckedAt)}. It can’t publish anything.
          </p>
          <LinkedControls />
        </>
      ) : address ? (
        <>
          <p className="max-w-2xl text-sm text-ink-muted">
            {trial ? "The City isn’t online yet. This links to the trial City running on this computer." : `The City is at ${new URL(address).host}.`}
          </p>
          <LinkForm where={trial ? "the trial City on this computer" : new URL(address).host} />
        </>
      ) : (
        <p className="text-sm text-warning">The City’s address must start with https://. Check EVO_CITY_URL.</p>
      )}
    </>
  );
}

async function AIProvidersCard() {
  const configuration = await getAIConfiguration();
  return (
    <>
      <CardHeader
        id="ai-providers-title"
        title="AI providers"
        description="Set on the server with environment variables. Keys are never shown or sent to the browser."
        action={<ProviderBadge active={configuration.active} />}
      />
      {configuration.issue ? <p className="mb-4 text-sm text-warning">{configuration.issue}</p> : null}
      <ProviderList configuration={configuration} />
      <p className="mt-4 text-xs text-ink-subtle">
        Choose one with <code className="font-mono">EVOLUTION_AI_PROVIDER</code> in <code className="font-mono">.env.local</code>{" "}
        (see <code className="font-mono">.env.example</code>), then restart the server.
      </p>
    </>
  );
}

async function PermissionPolicyCard() {
  const { limits, usage, requests } = await getPolicySummary();
  const actions = Object.values(ACTIONS);
  return (
    <>
      <CardHeader
        id="permissions-title"
        title="Permission policy"
        description="Enforced on the server for every AI request. AI output can never trigger an action on its own."
        action={<StatusBadge status="available" label="Enforced" />}
      />
      <div className="space-y-4">
        {PERMISSION_TIERS.map((tier) => (
          <div key={tier}>
            <h3 className="text-sm font-semibold">{tierInfo[tier].label}</h3>
            <p className="text-xs text-ink-subtle">{tierInfo[tier].description}</p>
            <ul className="mt-2 space-y-1">
              {actions
                .filter((action) => action.tier === tier)
                .map((action) => (
                  <li key={action.label} className="flex items-start justify-between gap-3 text-sm text-ink-muted">
                    <span>{action.label}</span>
                    {action.enabled ? null : <span className="shrink-0 text-xs text-ink-subtle">Disabled</span>}
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-surface-tint p-4 text-xs ring-1 ring-inset ring-line">
        <div>
          <dt className="text-ink-subtle">Requests per minute</dt>
          <dd className="mt-0.5 font-semibold text-ink tabular-nums">{limits.requestsPerMinute}</dd>
        </div>
        <div>
          <dt className="text-ink-subtle">Requests this minute</dt>
          <dd className="mt-0.5 font-semibold text-ink tabular-nums">
            {requests.used} / {requests.limit}
          </dd>
        </div>
        <div>
          <dt className="text-ink-subtle">Tokens used today</dt>
          <dd className="mt-0.5 font-semibold text-ink tabular-nums">
            {usage.tokens.toLocaleString("en")} / {limits.dailyTokenLimit.toLocaleString("en")}
          </dd>
        </div>
        <div>
          <dt className="text-ink-subtle">Max message length</dt>
          <dd className="mt-0.5 font-semibold text-ink tabular-nums">{limits.maxMessageLength.toLocaleString("en")} chars</dd>
        </div>
        <div>
          <dt className="text-ink-subtle">Max reply / plan size</dt>
          <dd className="mt-0.5 font-semibold text-ink tabular-nums">
            {limits.maxReplyTokens.toLocaleString("en")} / {limits.maxPlanTokens.toLocaleString("en")} tokens
          </dd>
        </div>
      </dl>
    </>
  );
}
