import { CONFIDENCES, type Confidence } from "@/lib/domain/engine";
import { listAgents } from "@/server/services/agents";
import { getEngineState, getKnowledge } from "@/server/services/engine";
import { nextCheckInLabel } from "@/server/services/home";
import { getWorkspaceContext } from "@/server/workspace-context";
import { PAUSED_INDEFINITELY } from "@/lib/domain/engine";
import { CareResources, EngineKnows } from "./trust";

/**
 * Settings → What the engine knows (docs/social/feed.md §D): every source
 * switch, pause-all, the schedule, the owner's rules and every learned item,
 * each editable or deletable. Real data only.
 */

const ORIGIN: Record<string, string> = { inferred: "Inferred by the engine", edited: "Edited by you", stated: "Told by you" };
const SOURCE_WORD: Record<string, string> = { post: "your posts", objective: "your objectives", task: "your tasks", project: "your projects", run: "agent results", insight: "what it knew" };

function originText(origin: string, sourceKind: string, updatedAt: string): string {
  if (sourceKind.startsWith("never:")) return `Your rule: not on its own · ${new Date(updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
  return `${ORIGIN[origin] ?? "Inferred by the engine"} from ${SOURCE_WORD[sourceKind] ?? "your workspace"} · ${new Date(updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
}

const REASON: Record<string, string> = { wrong: "wrong", timing: "bad timing", too_personal: "too personal" };

const VERDICT = { helped: "You said yes", finished: "Finished", not_now: "Not now", not_helpful: "Not helpful", undone: "You took back" } as const;

export async function EngineSettings() {
  const ctx = await getWorkspaceContext();
  const [state, knowledge, agents] = await Promise.all([getEngineState(ctx), getKnowledge(ctx), listAgents(ctx)]);
  const now = new Date();
  const pausedUntilLabel = !state.paused || !state.pausedUntil ? null : state.pausedUntil >= PAUSED_INDEFINITELY ? "until you turn it back on" : `until ${new Date(state.pausedUntil).toLocaleString("en-US", { weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false })}`;
  return (
    <div className="flex flex-col gap-5">
      <EngineKnows
        sources={state.sources}
        paused={state.paused}
        pausedUntilLabel={pausedUntilLabel}
        schedule={{ frequency: state.frequency, quietStart: state.quietStart, quietEnd: state.quietEnd, checkInTimes: state.checkInTimes, reactions: state.reactions, maxCards: state.maxCards }}
        nextCheckIn={nextCheckInLabel(now, state)}
        usage={state.usage}
        insights={knowledge.insights.map((i) => ({
          id: i.id,
          statement: i.statement,
          origin: originText(i.origin, i.sourceKind, i.updatedAt),
          confidence: (CONFIDENCES as readonly string[]).includes(i.confidence) ? (i.confidence as Confidence) : "tentative",
        }))}
        suggestsFirst={knowledge.suggestsFirst}
        feedback={knowledge.lessons.map((f) => ({
          id: f.id,
          text: `${VERDICT[f.verdict]}${f.reason ? ` (${REASON[f.reason] ?? f.reason})` : ""}: “${f.text}”`,
          when: new Date(f.at).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        }))}
        policies={knowledge.policies.map((p) => ({ id: p.id, description: p.description, enabled: p.enabled }))}
        agents={agents.filter((a) => a.status === "active").map((a) => ({ id: a.id, name: a.name }))}
      />
      <section aria-labelledby="support-title" className="dna-surface-raised rounded-dna-card p-5">
        <h3 id="support-title" className="text-dna-md font-semibold text-dna-ivory">
          If things feel heavy
        </h3>
        <p className="mt-1 text-dna-xs text-dna-titanium">
          When a post suggests distress, the engine sets it aside and shows these instead of suggestions. They are free, confidential and open at any hour. Nothing about it leaves this machine.
        </p>
        <CareResources />
      </section>
    </div>
  );
}
