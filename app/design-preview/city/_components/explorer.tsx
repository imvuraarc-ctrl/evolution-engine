"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { FrequencyDial } from "../../social/_components/city";
import { THRESHOLD, type Tuning } from "../../social/_components/sample";
import { above, buildCity, pathOf, placeFrom, postsIn, type Place } from "./city-map";
import { Flyover, type FlyoverHandle, type Marker } from "./flyover";
import { postCount } from "./sample";

const secondary = "dna-btn dna-btn-secondary";
const count = (n: number) => `${n} ${n === 1 ? "post" : "posts"}`;

// Flyover or List: the person's choice is remembered in this browser. Without one, a phone starts with the list.
type View = "flyover" | "list";
const VIEW_KEY = "evolution-engine:city-view";
const viewListeners = new Set<() => void>();
let chosen: View | null = null;
function readView(): View {
  if (chosen) return chosen;
  try {
    const saved = window.localStorage.getItem(VIEW_KEY);
    if (saved === "flyover" || saved === "list") return saved;
  } catch {
    // storage may be blocked: the default still works
  }
  return window.matchMedia("(max-width: 40rem)").matches ? "list" : "flyover";
}
function chooseView(view: View) {
  chosen = view;
  try {
    window.localStorage.setItem(VIEW_KEY, view);
  } catch {
    // remembered for this visit only
  }
  viewListeners.forEach((l) => l());
}
const watchView = (listener: () => void) => {
  viewListeners.add(listener);
  return () => void viewListeners.delete(listener);
};

export function CityExplorer() {
  const params = useSearchParams();
  const at = params.get("at") ?? "";
  const view = useSyncExternalStore(watchView, readView, () => "list" as const);
  const [tuning, setTuning] = useState<Tuning>("off");
  const [yours, setYours] = useState<string | null>(null);
  const [route, setRoute] = useState<string | null>(null);
  const dialName = useId();
  const flight = useRef<FlyoverHandle>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  const { districts, buildings } = useMemo(() => buildCity(yours), [yours]);
  const place = useMemo(() => placeFrom(at, districts), [at, districts]);
  const lit = useMemo(() => new Set(districts.filter((d) => d.relevance >= THRESHOLD[tuning]).map((d) => d.id)), [districts, tuning]);

  /** Every place has its own address, so Back, Forward and a copied link all work. */
  const go = useCallback((to: Place) => {
    const path = pathOf(to);
    moved.current = true;
    setRoute(null);
    window.history.pushState(null, "", path ? `?at=${path}` : window.location.pathname);
  }, []);
  useEffect(() => {
    if (moved.current) heading.current?.focus({ preventScroll: true });
  }, [at]);

  const markers = useMemo<Marker[]>(() => {
    const { district, street, room } = place;
    if (room) return [];
    if (street && district)
      return buildings
        .filter((b) => b.district === district.id && b.street === street.id)
        .map((b) => ({ id: b.room.id, label: b.room.name, detail: count(b.room.posts.length), at: { x: b.x, y: 0, z: b.z + 30 }, dim: false, go: () => go({ district, street, room: b.room, inside: false }) }));
    if (district)
      return district.streets.map((s) => {
        const first = buildings.find((b) => b.district === district.id && b.street === s.id)!;
        return { id: s.id, label: s.name, detail: count(postCount(s.rooms)), at: { x: first.x + 87, y: 0, z: first.z + 28 }, dim: false, go: () => go({ district, street: s, inside: false }) };
      });
    return districts.map((d) => {
      const homes = buildings.filter((b) => b.district === d.id);
      return { id: d.id, label: d.name, detail: count(postsIn(d)), at: { x: homes[0].x + 87, y: 0, z: homes[0].z + 122 }, dim: !lit.has(d.id), go: () => go({ district: d, inside: false }) };
    });
  }, [buildings, districts, go, lit, place]);

  const { district, street, room, inside } = place;
  const up = above(place);
  const trail: { label: string; to: Place }[] = [
    { label: "City", to: { inside: false } },
    ...(district ? [{ label: district.name, to: { district, inside: false } }] : []),
    ...(district && street ? [{ label: street.name, to: { district, street, inside: false } }] : []),
    ...(district && street && room ? [{ label: room.name, to: { district, street, room, inside: false } }] : []),
  ];
  const title = room?.name ?? street?.name ?? district?.name ?? "The whole city";
  const list = view === "list";

  const publish = (id: string) => {
    setYours(id);
    const next = buildCity(id).districts.find((d) => d.id === id)!;
    const home = next.streets[1];
    go({ district: next, street: home, inside: false });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Where you are">
          <ol className="flex flex-wrap items-center gap-x-1 text-dna-sm">
            {trail.map(({ label, to }, i) => (
              <li key={label} className="flex items-center gap-x-1">
                {i ? <span aria-hidden="true" className="text-dna-titanium">›</span> : null}
                <button type="button" onClick={() => go(to)} aria-current={i === trail.length - 1 && !inside ? "location" : undefined} className={cn("min-h-10 cursor-pointer rounded-dna-control px-2 underline-offset-4 hover:underline", i === trail.length - 1 ? "font-medium text-dna-ivory" : "text-dna-titanium")}>
                  {label}
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <div role="radiogroup" aria-label="How to see the City" className="flex rounded-dna-control ring-1 ring-dna-line-strong ring-inset">
          {(["flyover", "list"] as const).map((v) => (
            <label key={v} className={cn("flex min-h-10 cursor-pointer items-center rounded-dna-control px-4 text-dna-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2", v === view ? "bg-dna-overlay font-semibold text-dna-ivory ring-1 ring-dna-ivory/60 ring-inset" : "text-dna-titanium hover:text-dna-ivory")}>
              <input type="radio" name={`${dialName}-view`} checked={v === view} onChange={() => chooseView(v)} className="sr-only" />
              {v === "flyover" ? "Flyover" : "List"}
            </label>
          ))}
        </div>
      </div>

      <div className={cn("grid items-start gap-5", list ? "lg:grid-cols-[minmax(0,1fr)_19rem]" : "lg:grid-cols-[minmax(0,1fr)_21rem]")}>
        {list ? null : (
          <div className="flex min-w-0 flex-col gap-3">
            <Flyover ref={flight} place={place} buildings={buildings} litDistricts={lit} markers={markers} label={`${title}, seen from the air. Arrow keys glide, plus and minus change the height. The same places are in the list beside it.`} />
            <div className="flex flex-wrap items-center gap-2">
              <FlightButton label="Glide left" onClick={() => flight.current?.glide(-0.4, 0)} turn="rotate-180" />
              <FlightButton label="Glide away" onClick={() => flight.current?.glide(0, -0.4)} turn="-rotate-90" />
              <FlightButton label="Glide back" onClick={() => flight.current?.glide(0, 0.4)} turn="rotate-90" />
              <FlightButton label="Glide right" onClick={() => flight.current?.glide(0.4, 0)} turn="" />
              <button type="button" onClick={() => flight.current?.zoom(0.75)} className={secondary}>Lower</button>
              <button type="button" onClick={() => flight.current?.zoom(1.33)} className={secondary}>Higher</button>
              {up ? <button type="button" onClick={() => go(up)} className={secondary}>Go up a level</button> : null}
            </div>
            <Legend />
          </div>
        )}

        <section aria-labelledby="here" className="dna-surface-raised min-w-0 rounded-dna-card p-5">
          <h2 id="here" ref={heading} tabIndex={-1} className="font-dna-serif text-dna-xl font-medium break-words text-dna-ivory outline-none">{title}</h2>
          {room ? (
            <>
              <p className="text-dna-sm break-all text-dna-titanium">@{room.handle}</p>
              <p className="mt-3 text-dna-sm text-dna-ivory">{room.about}</p>
              {room.live ? <p className="mt-3 text-dna-xs text-dna-titanium">Blue window: their engine is at work right now, and they chose to show it (sample).</p> : null}
              <h3 className="mt-5 text-dna-sm font-semibold text-dna-ivory">{inside ? "Posts" : "Lit windows"}</h3>
              <ul className="mt-2 flex flex-col gap-3">
                {room.posts.map((post) => (
                  <li key={post.title} className="rounded-dna-control border-r-[1.5px] border-r-dna-gold bg-dna-base p-3">
                    <p className="text-dna-sm text-dna-ivory">{post.title}</p>
                    {inside && post.route ? (
                      <>
                        <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5 text-dna-sm text-dna-titanium">{post.route.map((s) => <li key={s}>{s}</li>)}</ol>
                        <button type="button" onClick={() => setRoute(post.title)} className="dna-btn dna-btn-primary mt-3">Take this route</button>
                        <p role="status" className="mt-2 text-dna-sm text-dna-ivory">{route === post.title ? "In the real City, these steps would arrive in your engine as a draft for you to change. Nothing would run by itself." : ""}</p>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
              {inside ? (
                <button type="button" onClick={() => go({ ...place, inside: false })} className={cn(secondary, "mt-5")}>Step back outside</button>
              ) : (
                <button type="button" onClick={() => go({ ...place, inside: true })} className="dna-btn dna-btn-primary mt-5">Go inside</button>
              )}
            </>
          ) : street && district ? (
            <Places items={street.rooms.map((r) => ({ id: r.id, name: r.name, detail: `${count(r.posts.length)} · ${r.about}`, go: () => go({ district, street, room: r, inside: false }) }))} intro="Each building is one person’s Room. The newest posts light its windows." />
          ) : district ? (
            <Places items={district.streets.map((s) => ({ id: s.id, name: s.name, detail: `${s.rooms.length} Rooms · ${count(postCount(s.rooms))}`, go: () => go({ district, street: s, inside: false }) }))} intro={tuning === "off" ? "Choose a street." : `Why it is ${lit.has(district.id) ? "lit" : "dim"}: ${district.why}.`} />
          ) : (
            <Places items={districts.map((d) => ({ id: d.id, name: d.name, detail: `${count(postsIn(d))}${tuning === "off" ? "" : lit.has(d.id) ? ` · ${d.why}` : " · dimmed by your dial"}`, dim: !lit.has(d.id), go: () => go({ district: d, inside: false }) }))} intro="Choose a district: a craft or an industry." />
          )}
          {list && up && !room ? <button type="button" onClick={() => go(up)} className={cn(secondary, "mt-5")}>Go up a level</button> : null}
        </section>

        {list ? <FrequencyDial tuning={tuning} onTune={setTuning} name={dialName} /> : null}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="light" className="dna-surface-raised rounded-dna-card p-5">
          <h2 id="light" className="text-dna-md font-semibold text-dna-ivory">Light a window</h2>
          <p className="mt-1 text-dna-sm text-dna-titanium">
            Publishing a post lights a window in the district that fits it. Try it with a sample post, <span className="text-dna-ivory">“Issue 1 is out”</span>. Your engine would suggest Publishing; you decide.
          </p>
          <form
            className="mt-4 flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              publish(String(new FormData(e.currentTarget).get("district")));
            }}
          >
            <div>
              <label htmlFor="district" className="mb-1.5 block text-dna-sm font-medium text-dna-ivory">District</label>
              <select id="district" name="district" defaultValue="publishing" className="h-11 rounded-dna-control bg-dna-base px-3 text-dna-sm text-dna-ivory ring-1 ring-dna-line-strong ring-inset">
                {districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <button type="submit" className={secondary}>{yours ? "Move it here" : "Light it"}</button>
            {yours ? <button type="button" onClick={() => { setYours(null); go({ inside: false }); }} className="dna-btn dna-btn-quiet">Take it back</button> : null}
          </form>
          <p role="status" className="mt-3 min-h-6 text-dna-sm text-dna-ivory">{yours ? `Your window is lit in ${districts.find((d) => d.id === yours)?.name}. Its door is outlined in gold.` : ""}</p>
        </section>
        {list ? null : <FrequencyDial tuning={tuning} onTune={setTuning} name={dialName} />}
      </div>
    </div>
  );
}

function Places({ items, intro }: { items: { id: string; name: string; detail: string; dim?: boolean; go: () => void }[]; intro: string }) {
  return (
    <>
      <p className="mt-1 text-dna-sm text-dna-titanium">{intro}</p>
      <ul className="mt-3 divide-y divide-dna-line-strong/40">
        {items.map((item) => (
          <li key={item.id}>
            <button type="button" onClick={item.go} data-place={item.id} data-lit={item.dim ? "no" : "yes"} className="group flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 py-2.5 text-left">
              <span className="min-w-0">
                <span className={cn("block text-dna-sm underline-offset-4 group-hover:underline", item.dim ? "text-dna-titanium" : "font-medium text-dna-ivory")}>{item.name}</span>
                <span className="block text-dna-xs text-dna-titanium">{item.detail}</span>
              </span>
              <Icon name="arrowRight" className="size-4 shrink-0 text-dna-titanium" />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function FlightButton({ label, onClick, turn }: { label: string; onClick: () => void; turn: string }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={cn(secondary, "w-11 px-0")}>
      <Icon name="arrowRight" className={cn("size-4", turn)} />
    </button>
  );
}

function Legend() {
  const row = (swatch: string, text: ReactNode) => (
    <li className="flex items-center gap-2">
      <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-[2px]", swatch)} />
      {text}
    </li>
  );
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-dna-xs text-dna-titanium">
      {row("bg-dna-gold", "Gold: one post by a person")}
      {row("bg-dna-sapphire", "Blue: an engine at work in public")}
      {row("bg-[#262930] ring-1 ring-dna-line-strong", "Dark: nothing new")}
      <li>A building’s height means nothing.</li>
    </ul>
  );
}
