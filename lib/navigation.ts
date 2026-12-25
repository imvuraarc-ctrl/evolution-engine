import type { IconName } from "@/components/ui/icon";

export type NavItem = {
  href: "/" | "/evolution-lab" | "/agents" | "/projects" | "/objectives" | "/activity" | "/settings";
  label: string;
  description: string;
  icon: IconName;
};

/**
 * Single source of truth for workspace navigation. The sidebar, mobile
 * drawer and any future command palette all read from this list.
 */
export const workspaceNav: readonly NavItem[] = [
  {
    href: "/",
    label: "Home",
    description: "Your posts and what the engine noticed",
    icon: "overview",
  },
  {
    href: "/evolution-lab",
    label: "Evo Lab",
    description: "Ask about your work and propose plans",
    icon: "lab",
  },
  {
    href: "/agents",
    label: "Agents",
    description: "Your AI workforce, tasks and coordination",
    icon: "agents",
  },
  {
    href: "/projects",
    label: "Projects",
    description: "Group objectives and their outcomes",
    icon: "projects",
  },
  {
    href: "/objectives",
    label: "Objectives",
    description: "Everything you are working towards",
    icon: "target",
  },
  {
    href: "/activity",
    label: "Activity",
    description: "A transparent record of every action",
    icon: "activity",
  },
  {
    href: "/settings",
    label: "Settings",
    description: "Account, autonomy and integrations",
    icon: "settings",
  },
];

/** True when `pathname` is `href` or nested beneath it (Overview matches only `/`). */
export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * The delivery phases from the engineering roadmap. Feature badges refer to
 * these (via `phaseLabel`) so the UI stays honest about what exists today.
 */
export const roadmapPhases = [
  { id: 0, name: "Foundation", summary: "Workspace shell, navigation and design system" },
  { id: 1, name: "Persistent workspace", summary: "Projects, objectives and an activity log, saved locally" },
  { id: 2, name: "Intelligence foundation", summary: "AI conversations with workspace context and plan proposals" },
  { id: 3, name: "Agent workforce", summary: "Configurable agents, task queue, runtime and supervised coordination" },
  { id: 4, name: "Home & the engine's voice", summary: "Top navigation, Home as your feed, and an engine that works for you in three tiers: on its own with Undo, by your rules, or only with your yes" },
  { id: 5, name: "Accounts & cloud data", summary: "Sign-in, the hosted City service and multiple workspaces; browser sign-up and a Room for people with no engine installed" },
  { id: 6, name: "Social: Rooms & the City", summary: "Personal Rooms, uploads placed in districts, the City and its list view, guestbooks, safety tools, and text-only routes: “Take this route” adapts someone’s method to your goal" },
  { id: 7, name: "Sandboxed execution", summary: "Build and test in isolated environments" },
  { id: 8, name: "Social: Executable routes & Waystations", summary: "Routes with tools or code, run in the sandbox under your own permissions, with lineage; communities" },
  { id: 9, name: "Social: Frequency & Encounters", summary: "Opt-in tuning to your objectives and two-sided introductions" },
  { id: 10, name: "Social: Joint rooms", summary: "Shared objectives where both people approve every step" },
  { id: 11, name: "Deploy & maintain", summary: "Ship to your own destinations with rollback; later, a hosted carpet as a paid tier" },
  { id: 12, name: "Graduated autonomy", summary: "Policy-governed autonomy that keeps improving" },
  { id: 13, name: "Federation (optional)", summary: "Communities can run their own City" },
] as const;

export const CURRENT_PHASE = 4;

/** Phase numbers used in copy, kept in one place. */
export const PHASE = {
  intelligence: 2,
  agents: 3,
  feed: 4,
  accounts: 5,
  execution: 7,
} as const;
