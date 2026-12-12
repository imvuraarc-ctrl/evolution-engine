/**
 * Home: the owner's posts and their media (docs/social/feed.md §B, §E).
 * Pure rules shared by the server and the UI: kinds, limits, validation,
 * and the file checks that keep anything executable out of the media folder.
 */

export const POST_KINDS = ["thought", "diary", "photo", "album", "music", "video", "project"] as const;
export type PostKind = (typeof POST_KINDS)[number];

export const POST_KIND_LABELS: Record<PostKind, string> = {
  thought: "Thought",
  diary: "Diary",
  photo: "Photo",
  album: "Album",
  music: "Music",
  video: "Video",
  project: "Project update",
};

/** Kinds whose words are the most private: analysed only on this machine, never sent to a cloud provider. */
export const PRIVATE_KINDS: readonly PostKind[] = ["thought", "diary"];

export const POST_BODY_MAX = 5_000;

export type MediaKind = "image" | "audio" | "video";

/** What each post kind may carry. Text-only kinds carry nothing. */
export const MEDIA_FOR_KIND: Record<PostKind, { kind: MediaKind; min: number; max: number } | null> = {
  thought: null,
  diary: null,
  project: null,
  photo: { kind: "image", min: 1, max: 1 },
  album: { kind: "image", min: 2, max: 12 },
  music: { kind: "audio", min: 1, max: 1 },
  video: { kind: "video", min: 1, max: 1 },
};

/** Allowed types, their extensions and size limits. Nothing else is accepted. */
export const MEDIA_TYPES: Record<string, { kind: MediaKind; ext: string; maxBytes: number }> = {
  "image/jpeg": { kind: "image", ext: "jpg", maxBytes: 10 * 1024 * 1024 },
  "image/png": { kind: "image", ext: "png", maxBytes: 10 * 1024 * 1024 },
  "image/webp": { kind: "image", ext: "webp", maxBytes: 10 * 1024 * 1024 },
  "image/gif": { kind: "image", ext: "gif", maxBytes: 10 * 1024 * 1024 },
  "audio/mpeg": { kind: "audio", ext: "mp3", maxBytes: 25 * 1024 * 1024 },
  "audio/mp4": { kind: "audio", ext: "m4a", maxBytes: 25 * 1024 * 1024 },
  "audio/ogg": { kind: "audio", ext: "ogg", maxBytes: 25 * 1024 * 1024 },
  "audio/wav": { kind: "audio", ext: "wav", maxBytes: 25 * 1024 * 1024 },
  "video/mp4": { kind: "video", ext: "mp4", maxBytes: 200 * 1024 * 1024 },
  "video/webm": { kind: "video", ext: "webm", maxBytes: 200 * 1024 * 1024 },
};

export const MEDIA_ACCEPT: Record<MediaKind, string> = {
  image: "image/jpeg,image/png,image/webp,image/gif",
  audio: "audio/mpeg,audio/mp4,audio/ogg,audio/wav",
  video: "video/mp4,video/webm",
};

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  return signature.every((value, index) => bytes[offset + index] === value);
}

const ascii = (text: string) => [...text].map((c) => c.charCodeAt(0));

/**
 * The type a file really is, from its first bytes, or null when it is none of
 * the allowed types. The browser's claimed type and the file name are never
 * trusted: an executable renamed to .jpg is refused here.
 */
export function sniffMediaType(bytes: Uint8Array): string | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(bytes, ascii("GIF87a")) || startsWith(bytes, ascii("GIF89a"))) return "image/gif";
  if (startsWith(bytes, ascii("RIFF")) && startsWith(bytes, ascii("WEBP"), 8)) return "image/webp";
  if (startsWith(bytes, ascii("RIFF")) && startsWith(bytes, ascii("WAVE"), 8)) return "audio/wav";
  if (startsWith(bytes, ascii("OggS"))) return "audio/ogg";
  if (startsWith(bytes, ascii("ID3")) || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)) return "audio/mpeg";
  if (startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3])) return "video/webm";
  if (startsWith(bytes, ascii("ftyp"), 4)) {
    const brand = String.fromCharCode(...bytes.slice(8, 12));
    return brand.startsWith("M4A") ? "audio/mp4" : "video/mp4";
  }
  return null;
}

export type MediaCheck = { ok: true; mime: string; kind: MediaKind; ext: string } | { ok: false; reason: string };

/** Checks one uploaded file against what the post kind allows. */
export function checkMediaFile(postKind: PostKind, name: string, size: number, head: Uint8Array): MediaCheck {
  const allowed = MEDIA_FOR_KIND[postKind];
  if (!allowed) return { ok: false, reason: `A ${POST_KIND_LABELS[postKind].toLowerCase()} post has no files.` };
  if (size === 0) return { ok: false, reason: `“${name}” is empty.` };
  const mime = sniffMediaType(head);
  const type = mime ? MEDIA_TYPES[mime] : undefined;
  if (!mime || !type || type.kind !== allowed.kind) {
    return { ok: false, reason: `“${name}” isn’t an allowed ${allowed.kind} file (${MEDIA_ACCEPT[allowed.kind].replaceAll(",", ", ")}).` };
  }
  if (size > type.maxBytes) {
    return { ok: false, reason: `“${name}” is larger than ${Math.round(type.maxBytes / 1024 / 1024)} MB.` };
  }
  return { ok: true, mime, kind: type.kind, ext: type.ext };
}

export type PostInput = { kind: PostKind; body: string; projectId: string | null; analysable: boolean; fileCount: number };

/** Validates a new post. Returns the first problem in plain words, or null. */
export function validatePost(input: PostInput): string | null {
  if (!POST_KINDS.includes(input.kind)) return "Choose what kind of post this is.";
  const body = input.body.trim();
  if (body.length > POST_BODY_MAX) return `Keep it under ${POST_BODY_MAX.toLocaleString("en")} characters.`;
  const media = MEDIA_FOR_KIND[input.kind];
  if (!media && body.length === 0) return "Write something to share.";
  if (input.kind === "project" && !input.projectId) return "Choose the project this update is about.";
  if (media) {
    if (input.fileCount < media.min) {
      return media.min === 1 ? `Add a ${media.kind} file.` : `An album needs at least ${media.min} photos.`;
    }
    if (input.fileCount > media.max) return media.max === 1 ? `Add just one ${media.kind} file.` : `An album holds up to ${media.max} photos.`;
  }
  return null;
}
