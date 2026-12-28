"use client";

import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, type KeyboardEvent, type PointerEvent, type Ref } from "react";
import { NIGHT_COLORS } from "@/lib/design/tokens";
import { cn } from "@/lib/cn";
import { between, cameraFor, projector, RINGS, windowsOf, within, type Building, type Camera, type Place, type Point, type Screen } from "./city-map";

/**
 * The City from the air, drawn on one canvas. It is drawn only when something changes (a glide, a descent, the
 * dial), never in the background. It is a picture of the list beside it: everything here can be reached there too.
 */

const DESCENT_MS = 500;
const INK = { ground: "#0f1115", block: "#191b20", roof: "#2b2e35", side: "#0c0d10", dark: "#262930", line: NIGHT_COLORS.titaniumDim };
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

/** Low, dark blocks around the districts, so they sit in a larger city. Scenery only: nobody lives there. */
const SCENERY = (() => {
  const out: { x: number; z: number; w: number; d: number; h: number }[] = [];
  let n = 5;
  const districts = [[-330, -165], [0, -290], [330, -165], [330, 165], [0, 290], [-330, 165]];
  for (let x = -912; x <= 912; x += 48)
    for (let z = -912; z <= 624; z += 48) {
      n = (n * 37 + 11) % 101;
      const reach = Math.hypot(x, z);
      const inDistrict = districts.some(([a, b]) => Math.abs(x - a) < 146 && Math.abs(z - b) < 112);
      // Room for the square in the middle, the ring roads and the two avenues.
      if (inDistrict || reach < 70 || n % 9 === 0 || Math.abs(x) < 20 || Math.abs(z) < 20 || RINGS.some((r) => Math.abs(reach - r) < 21)) continue;
      out.push({ x, z, w: 26 + (n % 3) * 5, d: 26 + (n % 4) * 4, h: 7 + (n % 7) * 4 });
    }
  return out;
})();

export type Marker = { id: string; label: string; detail?: string; at: Point; dim: boolean; go: () => void };
export type FlyoverHandle = { glide: (dx: number, dz: number) => void; zoom: (factor: number) => void };

export function Flyover({ place, buildings, litDistricts, markers, label, ref }: { place: Place; buildings: Building[]; litDistricts: ReadonlySet<string>; markers: Marker[]; label: string; ref?: Ref<FlyoverHandle> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  const camera = useRef<Camera | null>(null);
  const frame = useRef(0);
  const drag = useRef<{ x: number; y: number; moved: boolean; vx: number; vy: number; at: number } | null>(null);
  const goal = useMemo(() => cameraFor(place, buildings), [place, buildings]);

  const draw = useCallback(() => {
    const el = canvas.current;
    const context = el?.getContext("2d");
    if (!el || !context || !camera.current) return;
    const { width, height } = el.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (el.width !== Math.round(width * ratio) || el.height !== Math.round(height * ratio)) {
      el.width = Math.round(width * ratio);
      el.height = Math.round(height * ratio);
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    paint(context, width, height, camera.current, buildings, litDistricts, place);
    const project = projector(camera.current, width, height);
    markers.forEach((marker, i) => {
      const tag = tags.current?.children[i] as HTMLElement | undefined;
      const at = project(marker.at);
      if (!tag) return;
      const shown = at !== null && at.x > 0 && at.x < width && at.y > 0 && at.y < height;
      tag.style.visibility = shown ? "visible" : "hidden";
      if (at) tag.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, 0)`;
    });
  }, [buildings, litDistricts, markers, place]);
  const redraw = useRef(draw);
  useEffect(() => {
    redraw.current = draw;
    draw();
  }, [draw]);

  /** Moves the camera to a place, or jumps there when the person asks for less motion. */
  const travel = useCallback((to: Camera, ms: number) => {
    cancelAnimationFrame(frame.current);
    const from = camera.current;
    if (!from || ms === 0 || still()) {
      camera.current = to;
      redraw.current();
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      camera.current = between(from, to, ease(t));
      redraw.current();
      if (t < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, []);

  useEffect(() => travel(goal, DESCENT_MS), [goal, travel]);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const observer = new ResizeObserver(() => redraw.current());
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
    };
  }, []);

  const glide = useCallback((dx: number, dz: number) => {
    const c = camera.current;
    if (c) travel(within({ ...c, x: c.x + dx * c.reach, z: c.z + dz * c.reach }), 320);
  }, [travel]);
  const zoom = useCallback((factor: number) => {
    const c = camera.current;
    if (c) travel(within({ ...c, reach: c.reach * factor }), 320);
  }, [travel]);
  useImperativeHandle(ref, () => ({ glide, zoom }), [glide, zoom]);

  const pan = (dx: number, dy: number) => {
    const c = camera.current;
    const width = canvas.current?.clientWidth ?? 0;
    if (!c || !width) return;
    const scale = (c.reach * 2) / width;
    camera.current = within({ ...c, x: c.x - dx * scale, z: c.z - (dy * scale) / Math.max(0.35, Math.sin((c.pitch * Math.PI) / 180)) });
    redraw.current();
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    cancelAnimationFrame(frame.current);
    drag.current = { x: e.clientX, y: e.clientY, moved: false, vx: 0, vy: 0, at: e.timeStamp };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
    const ms = Math.max(1, e.timeStamp - d.at);
    drag.current = { x: e.clientX, y: e.clientY, moved: true, vx: dx / ms, vy: dy / ms, at: e.timeStamp };
    pan(dx, dy);
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    // Let go while moving and the City keeps gliding a little.
    if (!d?.moved || e.timeStamp - d.at > 80 || still()) return;
    let [vx, vy] = [d.vx * 16, d.vy * 16];
    const coast = () => {
      pan(vx, vy);
      vx *= 0.92;
      vy *= 0.92;
      if (Math.hypot(vx, vy) > 0.4) frame.current = requestAnimationFrame(coast);
    };
    frame.current = requestAnimationFrame(coast);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const moves: Record<string, () => void> = { ArrowLeft: () => glide(-0.4, 0), ArrowRight: () => glide(0.4, 0), ArrowUp: () => glide(0, -0.4), ArrowDown: () => glide(0, 0.4), "+": () => zoom(0.75), "=": () => zoom(0.75), "-": () => zoom(1.33) };
    if (!moves[e.key] || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    moves[e.key]();
  };

  return (
    <div
      role="group"
      tabIndex={0}
      aria-label={label}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (drag.current = null)}
      data-flyover
      className="dna-night relative h-96 sm:h-[min(34rem,70dvh)] cursor-grab touch-pan-y overflow-hidden rounded-dna-card ring-1 ring-dna-line-faint select-none active:cursor-grabbing"
    >
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />
      {/* Name tags over the picture, for a pointer. A keyboard or screen reader uses the same places in the list beside it. */}
      <div ref={tags} aria-hidden="true">
        {markers.map((marker) => (
          <button
            key={marker.id}
            type="button"
            tabIndex={-1}
            onClick={marker.go}
            data-marker={marker.id}
            style={{ visibility: "hidden" }}
            className={cn("absolute top-0 left-0 max-w-40 cursor-pointer rounded-dna-tag bg-dna-base px-2 py-1 text-center text-dna-xs leading-tight ring-1 ring-dna-line-strong ring-inset hover:ring-dna-ink", marker.dim ? "text-dna-titanium" : "text-dna-ink")}
          >
            <span className="block font-medium">{marker.label}</span>
            {marker.detail ? <span className="hidden font-dna-mono text-dna-titanium tabular-nums sm:block">{marker.detail}</span> : null}
          </button>
        ))}
      </div>
    </div>
  );
}

type Box = { x: number; z: number; w: number; d: number; h: number };

function paint(context: CanvasRenderingContext2D, width: number, height: number, camera: Camera, buildings: Building[], lit: ReadonlySet<string>, place: Place) {
  const project = projector(camera, width, height);
  const shape = (points: Point[]) => {
    const at = points.map(project);
    if (at.some((p) => p === null)) return false;
    context.beginPath();
    (at as Screen[]).forEach((p, i) => (i ? context.lineTo(p.x, p.y) : context.moveTo(p.x, p.y)));
    return true;
  };
  const fill = (points: Point[], colour: string) => {
    if (!shape(points)) return;
    context.closePath();
    context.fillStyle = colour;
    context.fill();
  };

  // Dusk: the only light in the sky comes low from the top-left.
  context.globalAlpha = 1;
  context.fillStyle = INK.ground;
  context.fillRect(0, 0, width, height);
  const dusk = context.createRadialGradient(0, 0, 0, 0, 0, Math.max(width, height) * 1.1);
  for (const [stop, alpha] of [[0, 0.14], [0.25, 0.085], [0.5, 0.04], [0.75, 0.012], [1, 0]]) dusk.addColorStop(stop, `rgb(235 229 216 / ${alpha})`);
  context.fillStyle = dusk;
  context.fillRect(0, 0, width, height);

  // The ground: the Meridian as ring roads, its axes, and its node at the top-left.
  context.lineWidth = 1;
  context.strokeStyle = INK.line;
  const line = (points: Point[], alpha: number, thick = 1) => {
    context.globalAlpha = alpha;
    context.lineWidth = thick;
    let open = false;
    context.beginPath();
    for (const p of points.map(project)) {
      if (!p) open = false;
      else if (open) context.lineTo(p.x, p.y);
      else {
        context.moveTo(p.x, p.y);
        open = true;
      }
    }
    context.stroke();
  };
  const ring = (r: number, cx = 0, cz = 0) => Array.from({ length: 73 }, (_, i) => ({ x: cx + r * Math.cos((i * Math.PI) / 36), y: 0, z: cz + r * Math.sin((i * Math.PI) / 36) }));
  const near = Math.min(1, camera.reach / 300);
  RINGS.forEach((r, i) => line(ring(r), (i === 2 ? 0.6 : 0.32) * (0.35 + 0.65 * near), i === 2 ? 1.6 : 1));
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI) / 24;
    const long = i % 12 === 0 ? 26 : i % 4 === 0 ? 15 : 8;
    line([330 - long, 330 + long].map((r) => ({ x: r * Math.cos(a), y: 0, z: r * Math.sin(a) })), 0.4 * near);
  }
  line([{ x: -760, y: 0, z: 0 }, { x: 760, y: 0, z: 0 }], 0.3 * near);
  line([{ x: 0, y: 0, z: -760 }, { x: 0, y: 0, z: 700 }], 0.3 * near);
  line(ring(9), 0.9 * near, 1.4);
  line(ring(14, -156, -156), 0.9 * near, 1.4);

  // Streets: a pavement in front of every row of Rooms.
  const rows = new Map<string, Building[]>();
  for (const b of buildings) rows.set(`${b.district}/${b.street}`, [...(rows.get(`${b.district}/${b.street}`) ?? []), b]);
  for (const row of rows.values()) {
    const from = row[0].x - 30;
    const to = row[0].x + 204;
    const z = row[0].z + 19;
    context.globalAlpha = 1;
    fill([{ x: from, y: 0, z }, { x: to, y: 0, z }, { x: to, y: 0, z: z + 22 }, { x: from, y: 0, z: z + 22 }], "#17191e");
    line([{ x: from, y: 0, z: z + 22 }, { x: to, y: 0, z: z + 22 }], 0.5);
  }

  // Everything standing, far to near.
  const standing = [...SCENERY.map((box) => ({ box: box as Box, home: null as Building | null })), ...buildings.map((b) => ({ box: b as Box, home: b as Building | null }))].sort((a, b) => a.box.z - b.box.z || Math.abs(b.box.x - camera.x) - Math.abs(a.box.x - camera.x));
  for (const { box, home } of standing) {
    const { x, z, w, d, h } = box;
    // Near the ground, whatever stands between you and the street steps aside.
    const inFront = z - camera.z > 20 ? 1 - camera.clear : 1;
    const tuned = home ? (lit.has(home.district) ? 1 : 0.38) : 0.75;
    const away = home && place.room && place.room.id !== home.room.id && camera.reach < 90 ? 0.55 : 1;
    if (inFront < 0.04) continue;
    const centre = project({ x, y: h / 2, z });
    if (!centre) continue;
    const size = (width * w) / (camera.reach * 2);
    if (centre.x < -size * 4 || centre.x > width + size * 4 || centre.y < -size * 5 || centre.y > height + size * 5) continue;
    // Far blocks sink into the dusk.
    const haze = home ? 1 : Math.max(0, Math.min(1, 1.9 - (centre.depth / project({ x: camera.x, y: 0, z: camera.z })!.depth) * 0.75));
    if (haze < 0.05) continue;
    const [l, r, f, b] = [x - w / 2, x + w / 2, z + d / 2, z - d / 2];
    context.globalAlpha = inFront * haze;
    const side = camera.x < l ? l : camera.x > r ? r : null;
    if (side !== null) fill([{ x: side, y: 0, z: f }, { x: side, y: 0, z: b }, { x: side, y: h, z: b }, { x: side, y: h, z: f }], side === l ? "#202329" : INK.side);
    fill([{ x: l, y: 0, z: f }, { x: r, y: 0, z: f }, { x: r, y: h, z: f }, { x: l, y: h, z: f }], home ? INK.block : "#14161a");
    fill([{ x: l, y: h, z: f }, { x: r, y: h, z: f }, { x: r, y: h, z: b }, { x: l, y: h, z: b }], home ? INK.roof : "#1e2025");
    if (!home) continue;
    // A thin lit edge on the side the light comes from.
    context.strokeStyle = NIGHT_COLORS.ink;
    line([{ x: l, y: 0, z: f }, { x: l, y: h, z: f }, { x: l, y: h, z: b }], 0.3 * inFront * tuned * away);
    context.strokeStyle = INK.line;
    line([{ x: l, y: h, z: f }, { x: r, y: h, z: f }, { x: r, y: 0, z: f }], 0.5 * inFront * away);
    // A parapet, once you are near enough to see one.
    if (camera.reach < 330) line([[l + 3, f - 3], [r - 3, f - 3], [r - 3, b + 3], [l + 3, b + 3], [l + 3, f - 3]].map(([px, pz]) => ({ x: px, y: h, z: pz })), 0.35 * inFront * away);
    // From high up a window is under a pixel, so it is drawn a little larger there.
    const grow = Math.min(1.9, Math.max(1, camera.reach / 260));
    for (const pane of windowsOf(home)) {
      if (pane.tone === "dark" && camera.reach > 330) continue;
      const [pw, ph] = pane.tone === "dark" ? [pane.w, pane.h] : [pane.w * grow, pane.h * grow];
      const px = pane.x - (pw - pane.w) / 2;
      const py = pane.y + (ph - pane.h) / 2;
      context.globalAlpha = inFront * away * (pane.tone === "dark" ? 1 : tuned);
      fill([{ x: px, y: py, z: f }, { x: px + pw, y: py, z: f }, { x: px + pw, y: py - ph, z: f }, { x: px, y: py - ph, z: f }], pane.tone === "gold" ? NIGHT_COLORS.gold : pane.tone === "sapphire" ? NIGHT_COLORS.sapphire : INK.dark);
    }
    // The front door.
    context.globalAlpha = inFront * away;
    fill([{ x: x - 4, y: 0, z: f }, { x: x + 4, y: 0, z: f }, { x: x + 4, y: 11, z: f }, { x: x - 4, y: 11, z: f }], "#0a0b0d");
    context.strokeStyle = home.yours ? NIGHT_COLORS.gold : NIGHT_COLORS.ink;
    line([{ x: x - 4, y: 0, z: f }, { x: x - 4, y: 11, z: f }, { x: x + 4, y: 11, z: f }, { x: x + 4, y: 0, z: f }], 0.7 * inFront * tuned * away, home.yours ? 1.6 : 1);
    context.strokeStyle = INK.line;
  }
  context.globalAlpha = 1;
}
