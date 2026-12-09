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
    label: "Overview",
    description: "Your workspace at a glance",
    icon: "overview",
  },
  {
    href: "/evolution-lab",
    label: "Evolution Lab",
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
  { id: 4, name: "Accounts & cloud data", summary: "Sign-in, hosted database and multiple workspaces" },
  { id: 5, name: "Sandboxed execution", summary: "Build and test in isolated environments" },
  { id: 6, name: "Deploy & maintain", summary: "Ship to your own destinations with rollback" },
  { id: 7, name: "Graduated autonomy", summary: "Policy-governed autonomy that keeps improving" },
] as const;

export const CURRENT_PHASE = 3;

/** Phase numbers used in copy, kept in one place. */
export const PHASE = {
  intelligence: 2,
  agents: 3,
  accounts: 4,
  execution: 5,
} as const;
