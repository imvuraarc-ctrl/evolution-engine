import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Meridian } from "@/components/console/meridian";
import { AboutYou, Arrive, CheckEmail, ChooseName, LinkEngine, MyRoom, Sharing } from "./_components/screens";

export const metadata: Metadata = { title: "Joining from a browser · concept preview" };

/**
 * /design-preview/join: the Phase 5 proposal (docs/social/phase-5-plan.md) for
 * the owner's review. Joining from a browser with no engine, a first Room, the
 * sharing controls, and linking an engine. Labelled sample data; nothing is
 * saved or sent; not in the navigation; the real app is unchanged.
 */

const SCREENS: { id: string; title: string; about: string; kept: string; screen: ReactNode }[] = [
  {
    id: "arrive",
    title: "Arrive",
    about: "One clear thing to do. Nothing to install, and no password to invent.",
    kept: "Nothing yet.",
    screen: <Arrive />,
  },
  {
    id: "about-you",
    title: "Check we can open an account",
    about: "Asked in plain words, with no hint about which answer is right. Try different details to see both results.",
    kept: "That you passed, and when. The date of birth and state are checked, then dropped.",
    screen: <AboutYou />,
  },
  {
    id: "email",
    title: "Confirm your email",
    about: "A link and a code, so it works when the email opens on another device. Afterwards a passkey (fingerprint, face or device PIN) replaces the email step.",
    kept: "The email address, never shown to anyone. The link and code stop working after 10 minutes.",
    screen: <CheckEmail />,
  },
  {
    id: "name",
    title: "Choose your name here",
    about: "The handle is checked as you type, and the card shows exactly what others will see.",
    kept: "The handle and Room name. No real name is asked for.",
    screen: <ChooseName />,
  },
  {
    id: "room",
    title: "Your Room",
    about: "A home that works with no engine: a story, written posts and notes on the door. During testing only invited people can open it.",
    kept: "Only what you publish here.",
    screen: <MyRoom />,
  },
  {
    id: "sharing",
    title: "Everything you share, in one place",
    about: "Every shared item is listed with a way to take it back. Download or delete the whole account at any time.",
    kept: "Deleting removes the account and everything in it, except what the law requires us to keep.",
    screen: <Sharing />,
  },
  {
    id: "engine",
    title: "Link an engine, if you have one",
    about: "Optional. The code is typed into the engine on your own computer, and linking needs your yes there too.",
    kept: "The engine’s name and when it was last seen. Its posts, thoughts and tasks stay on your computer.",
    screen: <LinkEngine />,
  },
];

export default function JoinPreviewPage() {
  return (
    <div className="dna-ceramic-body min-h-dvh bg-dna-ceramic pb-10">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-dna-control focus:bg-dna-ivory focus:px-3 focus:py-2 focus:text-dna-base">
        Skip to main content
      </a>
      <header className="dna-frame-bar sticky top-0 z-30">
        <div className="mx-auto flex h-16 max-w-[80rem] items-center justify-between gap-3 px-4 md:px-6">
          <span className="flex items-center gap-2.5">
            <Meridian size={28} ringTone="graphite" node="graphite" tickTone="steel" />
            <span className="flex flex-col leading-tight">
              <span className="text-dna-sm font-semibold tracking-tight text-dna-on-ceramic">Evo</span>
              <span className="text-[0.6rem] font-semibold tracking-[0.3em] text-dna-titanium-on-ceramic">ENGINE</span>
            </span>
          </span>
          <a href="#email" className="dna-btn dna-btn-ceramic text-dna-sm">Sign in</a>
        </div>
      </header>
      <main id="main" className="mx-auto flex max-w-[80rem] flex-col gap-6 px-3 pt-4 md:px-6 md:pt-6">
        <p className="w-fit rounded-dna-tag bg-dna-base px-2.5 py-1 text-dna-xs font-medium text-dna-ivory ring-1 ring-dna-line-strong ring-inset">
          Concept preview · sample data · nothing here is saved or sent
        </p>
        <header className="px-2 py-2 md:px-4">
          <h1 className="font-dna-serif text-dna-2xl font-medium text-dna-on-ceramic md:text-dna-3xl">Joining from a browser</h1>
          <p className="mt-2 max-w-2xl text-dna-sm text-dna-titanium-on-ceramic">
            Seven screens, from a first visit to a Room of your own. Beside each one is what we would keep.
          </p>
        </header>
        {SCREENS.map(({ id, title, about, kept, screen }, index) => (
          <section key={id} id={id} aria-labelledby={`${id}-title`} className="dna-display scroll-mt-24 p-5 md:p-8">
            <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-10">
              <div>
                <p className="font-dna-mono text-dna-xs text-dna-titanium tabular-nums">
                  {index + 1} of {SCREENS.length}
                </p>
                <h2 id={`${id}-title`} className="mt-2 font-dna-serif text-dna-xl font-medium text-dna-ivory">{title}</h2>
                <p className="mt-3 text-dna-sm text-dna-titanium">{about}</p>
                <h3 className="mt-5 border-t border-dna-line-faint pt-4 text-dna-sm font-semibold text-dna-ivory">What we keep</h3>
                <p className="mt-1 text-dna-sm text-dna-titanium">{kept}</p>
              </div>
              <div className="dna-surface-raised min-w-0 rounded-dna-card p-5 md:p-8">{screen}</div>
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
