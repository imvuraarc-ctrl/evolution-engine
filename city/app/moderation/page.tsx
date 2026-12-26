import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cancelInvite, decide } from "@city/app/room-actions";
import { ActionForm, ItemButton } from "@city/components/action-form";
import { Frame } from "@city/components/frame";
import { InviteForm } from "@city/components/invite";
import { control, Field, Lead, PageTitle, SectionTitle, When, Words } from "@city/components/parts";
import { pool } from "@city/server/db";
import { listInvitations } from "@city/server/joining";
import { listReports, REPORT_CATEGORIES } from "@city/server/safety";
import { member, viewer } from "@city/server/viewer";

export const metadata: Metadata = { title: "Review" };

const STATE = { waiting: "Not used yet", used: "Joined", cancelled: "Cancelled", expired: "Ran out" };

/** For the owner only: reports to decide, and invitations. To anybody else this page doesn’t exist. */
export default async function ModerationPage() {
  const me = await member();
  if (!me.owner) notFound();
  const [reports, invitations] = await Promise.all([listReports(pool()), listInvitations(pool())]);
  return (
    <Frame viewer={await viewer()}>
      <PageTitle>Review</PageTitle>
      <Lead>{reports.length ? "Reports waiting for you, the most serious first." : "No reports are waiting."}</Lead>
      <ul className="mt-6 flex flex-col gap-4">
        {reports.map((r) => (
          <li key={r.id} className="dna-surface-raised rounded-dna-card p-5">
            <p className="text-dna-sm font-semibold text-dna-amber">! {REPORT_CATEGORIES[r.category]}</p>
            <p className="mt-1 text-dna-xs text-dna-titanium">A {r.kind} by {r.targetHandle ? `@${r.targetHandle}` : "somebody who has left"}, reported by {r.reporterHandle ? `@${r.reporterHandle}` : "somebody who has left"} · <When date={r.createdAt} /></p>
            <div className="mt-3 rounded-dna-control bg-dna-base p-4"><Words>{r.text}</Words></div>
            {r.details ? <div className="mt-3"><p className="text-dna-xs text-dna-titanium">They added</p><Words>{r.details}</Words></div> : null}
            <ActionForm action={decide} submit="Decide" pending="Saving…" look="secondary" keep className="mt-4">
              <input type="hidden" name="id" value={r.id} />
              <div>
                <label htmlFor={`action-${r.id}`} className="mb-1.5 block text-dna-sm font-medium text-dna-ivory">What to do</label>
                <select id={`action-${r.id}`} name="action" defaultValue="" className={`${control} h-11`}>
                  <option value="" disabled>Choose one</option>
                  <option value="dismiss">Nothing wrong: dismiss</option>
                  <option value="remove">{r.kind === "room" ? "Clear the Room’s name and story" : `Remove this ${r.kind}`}</option>
                  <option value="suspend">Suspend the account and sign it out</option>
                </select>
              </div>
              <Field id={`reason-${r.id}`} name="reason" label="Reason" hint="Kept with the record." maxLength={500} autoComplete="off" required />
            </ActionForm>
          </li>
        ))}
      </ul>

      <section className="mt-10 border-t border-dna-line-strong/40 pt-8">
        <SectionTitle>Invitations</SectionTitle>
        <p className="mt-2 mb-4 text-dna-sm text-dna-titanium">Each link works for one person, for 14 days.</p>
        <InviteForm />
        <ul className="mt-6 divide-y divide-dna-line-strong/40">
          {invitations.map((i) => (
            <li key={i.id} className="flex min-h-14 items-center justify-between gap-3 py-2">
              <span className="min-w-0"><span className="block text-dna-sm break-words text-dna-ivory">{i.label}</span><span className="block text-dna-xs text-dna-titanium">{STATE[i.state]} · <When date={i.createdAt} /></span></span>
              {i.state === "waiting" ? <ItemButton action={cancelInvite} values={{ id: i.id }} label="Cancel invitation" about={i.label} sure="Cancel it?" /> : null}
            </li>
          ))}
        </ul>
      </section>
    </Frame>
  );
}
