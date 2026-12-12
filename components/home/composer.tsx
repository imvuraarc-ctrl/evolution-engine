"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { useToast } from "@/components/feedback/toast";
import { Icon, type IconName } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { MEDIA_ACCEPT, POST_BODY_MAX } from "@/lib/domain/feed";
import { PrivateChip } from "./parts";

/**
 * "Share anything" (docs/social/feed.md §B). Every post is private: it stays
 * on this machine. "Never analyse" keeps a post away from the engine. Files
 * are checked on the server by their real contents, not their names.
 */

type Choice = "thought" | "diary" | "photos" | "music" | "video" | "project";

const CHOICES: { id: Choice; label: string; icon: IconName }[] = [
  { id: "thought", label: "Thought", icon: "edit" },
  { id: "diary", label: "Diary", icon: "calendar" },
  { id: "photos", label: "Photos", icon: "palette" },
  { id: "music", label: "Music", icon: "play" },
  { id: "video", label: "Video", icon: "play" },
  { id: "project", label: "Project", icon: "projects" },
];

const FILES: Partial<Record<Choice, { accept: string; multiple: boolean; label: string }>> = {
  photos: { accept: MEDIA_ACCEPT.image, multiple: true, label: "Choose photos (one, or 2–12 for an album)" },
  music: { accept: MEDIA_ACCEPT.audio, multiple: false, label: "Choose a music file" },
  video: { accept: MEDIA_ACCEPT.video, multiple: false, label: "Choose a video file" },
};

export function Composer({ projects }: { projects: { id: string; name: string }[] }) {
  const [choice, setChoice] = useState<Choice>("thought");
  const [body, setBody] = useState("");
  const [fileCount, setFileCount] = useState(0);
  const [projectId, setProjectId] = useState("");
  const [neverAnalyse, setNeverAnalyse] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const files = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const toast = useToast();
  const id = useId();
  const fileSpec = FILES[choice];

  const canPost = !pending && (fileSpec ? fileCount > 0 : body.trim().length > 0) && (choice !== "project" || projectId !== "");

  function reset() {
    setBody("");
    setFileCount(0);
    setNeverAnalyse(false);
    if (files.current) files.current.value = "";
  }

  return (
    <form
      aria-labelledby={`${id}-label`}
      className="dna-surface-raised rounded-dna-card p-4 md:p-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!canPost) return;
        const data = new FormData();
        const picked = files.current?.files ? [...files.current.files] : [];
        data.set("kind", choice === "photos" ? (picked.length > 1 ? "album" : "photo") : choice);
        data.set("body", body);
        data.set("projectId", choice === "project" ? projectId : "");
        data.set("analysable", neverAnalyse ? "0" : "1");
        if (fileSpec) for (const file of picked) data.append("files", file);
        setError(null);
        start(async () => {
          try {
            const response = await fetch("/api/posts", { method: "POST", body: data });
            const result = (await response.json()) as { ok: boolean; error?: string; careFlag?: boolean };
            if (!result.ok) {
              setError(result.error ?? "That didn't post. Please try again.");
              return;
            }
            reset();
            toast.success(result.careFlag ? "Posted, and kept out of the engine's work." : "Posted. It stays on this machine.");
            router.refresh();
          } catch {
            setError("That didn't post. Please try again.");
          }
        });
      }}
    >
      <label id={`${id}-label`} htmlFor={`${id}-text`} className="font-dna-serif text-dna-lg text-dna-ivory">
        Share anything
      </label>
      <textarea
        id={`${id}-text`}
        name="body"
        value={body}
        maxLength={POST_BODY_MAX}
        onChange={(event) => {
          setBody(event.target.value);
          setError(null);
        }}
        rows={2}
        placeholder={fileSpec ? "Add a caption (optional)" : "A thought, a diary entry, photos, music, a video, something you finished…"}
        aria-describedby={`${id}-note`}
        className="mt-3 w-full resize-y rounded-dna-control bg-dna-base/60 p-3 text-dna-sm text-dna-ivory ring-1 ring-dna-line-strong ring-inset placeholder:text-dna-titanium-dim focus:outline-none focus-visible:ring-2 focus-visible:ring-dna-ivory"
      />

      {fileSpec ? (
        <div className="mt-3">
          <label htmlFor={`${id}-files`} className="text-dna-xs text-dna-titanium">
            {fileSpec.label}
          </label>
          <input
            ref={files}
            id={`${id}-files`}
            type="file"
            accept={fileSpec.accept}
            multiple={fileSpec.multiple}
            onChange={(event) => {
              setFileCount(event.target.files?.length ?? 0);
              setError(null);
            }}
            className="mt-1.5 block w-full text-dna-xs text-dna-titanium file:mr-3 file:rounded-dna-control file:border-0 file:bg-dna-overlay file:px-3 file:py-2 file:text-dna-ivory file:ring-1 file:ring-dna-line-strong file:ring-inset"
          />
        </div>
      ) : null}

      {choice === "project" ? (
        <div className="mt-3">
          <label htmlFor={`${id}-project`} className="text-dna-xs text-dna-titanium">
            Which project is this about?
          </label>
          <select
            id={`${id}-project`}
            value={projectId}
            onChange={(event) => setProjectId(event.target.value)}
            className="mt-1.5 block w-full rounded-dna-control bg-dna-base/60 px-3 py-2 text-dna-sm text-dna-ivory ring-1 ring-dna-line-strong ring-inset focus:outline-none focus-visible:ring-2 focus-visible:ring-dna-ivory"
          >
            <option value="">{projects.length === 0 ? "No projects yet" : "Choose a project"}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <fieldset className="flex flex-wrap gap-1">
          <legend className="sr-only">Kind of post</legend>
          {CHOICES.map((k) => (
            <label
              key={k.id}
              className={cn(
                "flex cursor-pointer items-center gap-1.5 rounded-dna-control px-2.5 py-1.5 text-dna-xs has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-dna-ivory",
                choice === k.id ? "bg-dna-overlay text-dna-ivory ring-1 ring-dna-line-strong ring-inset" : "text-dna-titanium hover:text-dna-ivory",
              )}
            >
              <input
                type="radio"
                name={`${id}-kind`}
                value={k.id}
                checked={choice === k.id}
                onChange={() => {
                  setChoice(k.id);
                  setFileCount(0);
                  setError(null);
                  if (files.current) files.current.value = "";
                }}
                className="sr-only"
              />
              <Icon name={k.icon} className="size-3.5" />
              {k.label}
            </label>
          ))}
        </fieldset>
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <label className="flex cursor-pointer items-center gap-1.5 text-dna-xs text-dna-titanium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-dna-ivory">
            <input type="checkbox" checked={neverAnalyse} onChange={(event) => setNeverAnalyse(event.target.checked)} className="size-3.5 accent-[var(--color-dna-ivory)]" />
            Never analyse
          </label>
          <PrivateChip />
          <button type="submit" disabled={!canPost} aria-busy={pending} className="dna-btn dna-btn-secondary px-3.5 py-2 text-dna-sm disabled:opacity-55">
            {pending ? "Posting…" : "Post"}
          </button>
        </span>
      </div>
      <p id={`${id}-note`} className={cn("mt-2 text-dna-xs", error ? "font-medium text-dna-oxide" : "text-dna-titanium")} role={error ? "alert" : undefined} aria-live="polite">
        {error ??
          (neverAnalyse
            ? "The engine will never read this post. It stays on this machine."
            : "Every post stays on this machine. Publishing to the City will be a separate choice on each post, once the City exists.")}
      </p>
    </form>
  );
}
