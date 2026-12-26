"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { checkCityLink, linkToCity, unlinkFromCity, type LinkOutcome } from "@/server/services/city-link";
import { getWorkspaceContext } from "@/server/workspace-context";

/* Settings → Your City account. Public endpoints: the service checks every input and who is acting. */

async function run(work: () => Promise<LinkOutcome>): Promise<ActionState> {
  try {
    const { ok, message } = await work();
    revalidatePath("/settings");
    return { status: ok ? "success" : "error", message, nonce: Date.now() };
  } catch (error) {
    console.error("City link failed", error instanceof Error ? error.name : "unknown");
    return { status: "error", message: "Something went wrong. Please try again.", nonce: Date.now() };
  }
}

/** Called only by the confirmation dialog, after the owner has read what is sent and said yes. */
export async function linkToCityAction(code: string, name: string): Promise<ActionState> {
  return run(async () => linkToCity(await getWorkspaceContext(), { code: String(code), name: String(name) }, true));
}
export async function checkCityLinkAction(): Promise<ActionState> {
  return run(async () => checkCityLink(await getWorkspaceContext()));
}
export async function unlinkFromCityAction(): Promise<ActionState> {
  return run(async () => unlinkFromCity(await getWorkspaceContext()));
}
