"use client";

import { useState, useTransition } from "react";
import { checkCityLinkAction, linkToCityAction, unlinkFromCityAction } from "@/app/(workspace)/settings/city-actions";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { useToast } from "@/components/feedback/toast";
import { TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { cleanLinkCode, ENGINE_NAME_MAX } from "@/lib/domain/city-link";

/** Type the code from your City account, read exactly what will be sent, then say yes. */
export function LinkForm({ where }: { where: string }) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("My computer");
  const ready = cleanLinkCode(code) !== null && name.trim().length > 0;
  return (
    <div className="mt-5 max-w-md space-y-4">
      <TextField id="city-code" label="Code from your City account" value={code} onChange={(e) => setCode(e.target.value)} maxLength={12} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="XXXX-XXXX" className="font-mono uppercase tracking-[0.12em]" hint="In the City: What you share, then Your engine." />
      <TextField id="city-engine-name" label="Name for this engine" value={name} onChange={(e) => setName(e.target.value)} maxLength={ENGINE_NAME_MAX} autoComplete="off" hint="Only you see it, in your City account." />
      <ConfirmDialog
        trigger="Link this engine"
        triggerVariant="primary"
        triggerSize="md"
        triggerDisabled={!ready}
        tone="accent"
        title="Link this engine to your City account?"
        description={<>This sends two things to {where}: the code, and the name “{name.trim()}”. Your posts, thoughts, tasks and files stay on this machine. A linked engine can’t publish anything.</>}
        confirmLabel="Yes, link it"
        pendingLabel="Linking…"
        onConfirm={() => linkToCityAction(code, name)}
      />
    </div>
  );
}

export function LinkedControls() {
  const toast = useToast();
  const [busy, start] = useTransition();
  const check = () =>
    start(async () => {
      const result = await checkCityLinkAction();
      if (result.status === "success") toast.success(result.message);
      else if (result.status === "error") toast.error(result.message);
    });
  return (
    <div className="mt-4 flex flex-wrap gap-3">
      <Button variant="secondary" size="sm" onClick={check} disabled={busy}>{busy ? "Checking…" : "Check the link"}</Button>
      <ConfirmDialog
        trigger="Unlink"
        title="Unlink this engine?"
        description="The link stops working at once, here and in your City account. Nothing you made is deleted. You can link it again with a new code."
        confirmLabel="Unlink"
        pendingLabel="Unlinking…"
        onConfirm={unlinkFromCityAction}
      />
    </div>
  );
}
