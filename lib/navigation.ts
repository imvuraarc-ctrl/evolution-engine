import type { IconName } from "@/components/ui/icon";

export type NavItem = {
  href: "/" | "/evolution-lab" | "/projects" | "/activity" | "/settings";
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
    description: "Describe objectives in conversation",
    icon: "lab",
  },
  {
    href: "/projects",
    label: "Projects",
    description: "Objectives, systems and their outcomes",
    icon: "projects",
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
 * these so the UI is honest about what exists today.
 */
export const roadmapPhases = [
  { id: 0, name: "Foundation", summary: "Workspace shell, navigation and design system" },
  { id: 1, name: "Accounts & workspaces", summary: "Sign-in, workspaces, projects and an audit log" },
  { id: 2, name: "Conversational creation", summary: "Describe objectives and receive structured plans" },
  { id: 3, name: "Agent runs", summary: "Durable, approvable agent work with versioned results" },
  { id: 4, name: "Sandboxed execution", summary: "Build and test in isolated environments" },
  { id: 5, name: "Deploy & maintain", summary: "Ship to your own destinations with rollback" },
  { id: 6, name: "Graduated autonomy", summary: "Policy-governed autonomy that keeps improving" },
] as const;

export const CURRENT_PHASE = 0;
