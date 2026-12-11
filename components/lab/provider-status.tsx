import { Icon } from "@/components/ui/icon";
import { Tag } from "@/components/ui/tag";
import type { AIConfiguration, ProviderStatus } from "@/lib/domain/ai";

/** Compact "which model answers" indicator. Never shows secrets. */
export function ProviderBadge({ active }: { active: ProviderStatus | null }) {
  if (!active) {
    return (
      <span className="inline-flex items-center gap-2 rounded-tag bg-warning-soft px-3 py-1.5 text-xs font-medium text-warning ring-1 ring-inset ring-warning/25">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-warning" />
        AI not configured
      </span>
    );
  }
  return (
    <span className="inline-flex max-w-full items-center gap-2 rounded-tag bg-success-soft px-3 py-1.5 text-xs font-medium text-success ring-1 ring-inset ring-success/20">
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-success" />
      <span className="truncate">
        {active.label} · <span className="font-mono">{active.model}</span>
      </span>
    </span>
  );
}

/** Per-provider configuration state, listing only variable *names*. */
export function ProviderList({ configuration }: { configuration: AIConfiguration }) {
  return (
    <ul className="divide-y divide-line">
      {configuration.providers.map((provider) => {
        const selected = configuration.selected === provider.id;
        return (
          <li key={provider.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                {provider.label}
                <code className="rounded bg-surface-tint px-1.5 py-0.5 font-mono text-[0.7rem] font-normal text-ink-muted">
                  {provider.id}
                </code>
              </p>
              <p className="mt-0.5 text-xs text-ink-subtle">{provider.hint}</p>
              {provider.missing.length ? (
                <p className="mt-1 text-xs text-ink-muted">
                  Needs:{" "}
                  {provider.missing.map((name, i) => (
                    <span key={name}>
                      {i > 0 ? ", " : ""}
                      <code className="font-mono">{name}</code>
                    </span>
                  ))}
                </p>
              ) : null}
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              {selected ? <Tag tone="accent">Selected</Tag> : null}
              {provider.configured ? <Tag tone="success">Ready</Tag> : <Tag>Not configured</Tag>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Shown in the Lab when no provider is usable. Explains setup without simulating anything. */
export function ProviderSetup({ configuration }: { configuration: AIConfiguration }) {
  return (
    <section
      aria-labelledby="ai-setup-title"
      className="rounded-card bg-surface p-6 shadow-card ring-1 ring-inset ring-line md:p-7"
    >
      <div className="flex items-start gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-card bg-warning-soft text-warning">
          <Icon name="plug" className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 id="ai-setup-title" className="text-base font-semibold tracking-tight">
            Connect an AI provider to start
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-muted">
            The Evolution Lab needs an API key for a model provider. Nothing here is simulated: until a
            provider is configured, no replies are generated.
          </p>
          {configuration.issue ? (
            <p className="mt-2 text-sm font-medium text-warning">{configuration.issue}</p>
          ) : null}
        </div>
      </div>

      <ol className="mt-6 space-y-3 text-sm text-ink-muted">
        <li className="flex gap-3">
          <span className="font-semibold text-accent tabular-nums">1</span>
          <span>
            In the project folder, copy <code className="font-mono text-ink">.env.example</code> to{" "}
            <code className="font-mono text-ink">.env.local</code>. This file stays on your machine and is
            never committed.
          </span>
        </li>
        <li className="flex gap-3">
          <span className="font-semibold text-accent tabular-nums">2</span>
          <span>
            Set <code className="font-mono text-ink">EVOLUTION_AI_PROVIDER</code> to{" "}
            <code className="font-mono">anthropic</code>, <code className="font-mono">openai</code>,{" "}
            <code className="font-mono">gemini</code> or <code className="font-mono">local</code>, and fill in
            that provider’s settings below.
          </span>
        </li>
        <li className="flex gap-3">
          <span className="font-semibold text-accent tabular-nums">3</span>
          <span>Restart the server so it reads the new settings.</span>
        </li>
      </ol>

      <div className="mt-6 rounded-xl bg-surface-tint p-4 ring-1 ring-inset ring-line">
        <ProviderList configuration={configuration} />
      </div>
      <p className="mt-4 text-xs text-ink-subtle">
        Keys are read only on the server and are never sent to your browser.
      </p>
    </section>
  );
}
