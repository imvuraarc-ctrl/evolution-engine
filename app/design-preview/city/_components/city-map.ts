/**
 * The City's plan and camera, as plain functions (no drawing here, so they can be tested).
 *
 * The plan is the Meridian laid on the ground: ring roads around one centre, six districts on the outer ring.
 * x runs left to right, z towards the viewer, y up. Every building is one Room and faces the viewer.
 */
import { DISTRICTS, postCount, YOUR_POST, type District, type Room, type Street } from "./sample";

export type Point = { x: number; y: number; z: number };
export type Camera = { x: number; z: number; /** Half the width of ground in view. */ reach: number; /** Degrees below the horizon. */ pitch: number; /** 0 to 1: how far buildings in front step aside. */ clear: number };
export type Building = { room: Room; street: string; district: string; x: number; z: number; w: number; d: number; h: number; yours: boolean };

export const RINGS = [110, 220, 330, 440, 560];
export const EDGE = 470;
const SPOT: Record<string, [number, number]> = { ceramics: [-330, -165], publishing: [0, -290], music: [330, -165], software: [330, 165], food: [0, 290], film: [-330, 165] };
const STREET_GAP = 92;
const PLOT = 58;
export const PLOTS = 4; // three Rooms and one free plot in every street

/** A number from 0 to 1 that is always the same for the same name. */
function steady(name: string): number {
  let n = 7;
  for (const c of name) n = (n * 31 + c.charCodeAt(0)) % 9973;
  return n / 9973;
}

/** Height comes from the name alone: a tall building says nothing about the person in it. */
export const heightOf = (id: string) => 34 + Math.round(steady(id) * 5) * 8;

export const YOUR_ROOM: Room = { id: "your-room", name: "Your Room", handle: "you", about: "This is where your Room would stand.", posts: [YOUR_POST] };

export function buildCity(yourDistrict: string | null): { districts: District[]; buildings: Building[] } {
  const districts = DISTRICTS.map((district) =>
    district.id !== yourDistrict ? district : { ...district, streets: district.streets.map((street, i) => (i === 1 ? { ...street, rooms: [...street.rooms, YOUR_ROOM] } : street)) },
  );
  const buildings = districts.flatMap((district) =>
    district.streets.flatMap((street, row) =>
      street.rooms.map((room, col) => ({
        room,
        street: street.id,
        district: district.id,
        x: SPOT[district.id][0] + (col - (PLOTS - 1) / 2) * PLOT,
        z: SPOT[district.id][1] + (row - 0.5) * STREET_GAP,
        w: 40,
        d: 34,
        h: heightOf(room.id),
        yours: room.id === YOUR_ROOM.id,
      })),
    ),
  );
  return { districts, buildings };
}

// ---------------------------------------------------------------------------
// Where you are: City, district, street, front door, or inside a Room.

export type Place = { district?: District; street?: Street; room?: Room; inside: boolean };

/** Reads a place from its address ("publishing/press-lane/print-room/inside"). An unknown part stops at the last real one. */
export function placeFrom(path: string, districts: District[]): Place {
  const [d, s, r, last] = path.split("/");
  const district = districts.find((x) => x.id === d);
  const street = district?.streets.find((x) => x.id === s);
  const room = street?.rooms.find((x) => x.id === r);
  return { district, street, room, inside: room !== undefined && last === "inside" };
}

export const pathOf = (place: Place) => [place.district?.id, place.street?.id, place.room?.id, place.inside ? "inside" : undefined].filter(Boolean).join("/");

/** One level up; null in the City itself. */
export function above(place: Place): Place | null {
  if (place.inside) return { ...place, inside: false };
  if (place.room) return { ...place, room: undefined };
  if (place.street) return { ...place, street: undefined };
  return place.district ? { inside: false } : null;
}

/** The camera for a place: high and wide over the City, low and close at a front door. */
export function cameraFor(place: Place, buildings: Building[]): Camera {
  if (!place.district) return { x: 0, z: 40, reach: 575, pitch: 47, clear: 0 };
  const [x, z] = SPOT[place.district.id];
  if (!place.street) return { x, z: z + 6, reach: 175, pitch: 44, clear: 0 };
  const here = buildings.filter((b) => b.district === place.district?.id && b.street === place.street?.id);
  if (!place.room) return { x, z: here[0].z, reach: 135, pitch: 24, clear: 1 };
  const home = here.find((b) => b.room.id === place.room?.id) ?? here[0];
  return { x: home.x, z: home.z, reach: 84, pitch: 11, clear: 1 };
}

export const between = (a: Camera, b: Camera, t: number): Camera => {
  const mix = (from: number, to: number) => from + (to - from) * t;
  // The reach shrinks by the same share each moment, so a descent feels even.
  return { x: mix(a.x, b.x), z: mix(a.z, b.z), reach: a.reach * Math.pow(b.reach / a.reach, t), pitch: mix(a.pitch, b.pitch), clear: mix(a.clear, b.clear) };
};

/** Keeps the camera over the City however far somebody glides. */
export const within = (c: Camera): Camera => ({ ...c, x: Math.max(-EDGE, Math.min(EDGE, c.x)), z: Math.max(-EDGE, Math.min(EDGE, c.z)), reach: Math.max(50, Math.min(760, c.reach)) });

export type Screen = { x: number; y: number; depth: number };
/** From the ground to the screen; null for anything behind the camera. */
export function projector(camera: Camera, width: number, height: number): (p: Point) => Screen | null {
  const focal = Math.max(width, height) * 1.05;
  // Far enough back that the ground in view fits, on a wide screen and on a tall one.
  const distance = Math.max((camera.reach * focal) / (width / 2), (camera.reach * 0.62 * focal) / (height / 2));
  const angle = (camera.pitch * Math.PI) / 180;
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  // Close to the ground the camera looks at the middle of a building, not its feet.
  const lift = 26 * camera.clear;
  return ({ x, y, z }) => {
    const [dx, dy, dz] = [x - camera.x, y - lift - distance * sin, z - camera.z - distance * cos];
    const depth = -dy * sin - dz * cos;
    if (depth < 12) return null;
    return { x: width / 2 + (focal * dx) / depth, y: height * 0.52 - (focal * (dy * cos - dz * sin)) / depth, depth };
  };
}

/** Windows on a building's front, in rows from the top. The first ones are lit: one for each post, then one if an engine is at work. */
export function windowsOf(building: Building): { x: number; y: number; w: number; h: number; tone: "gold" | "sapphire" | "dark" }[] {
  const lit = building.room.posts.length;
  const rows = Math.floor((building.h - 18) / 10);
  const out: ReturnType<typeof windowsOf> = [];
  for (let row = 0; row < rows; row++) for (let col = 0; col < 4; col++) out.push({ x: building.x - 15.5 + col * 9, y: building.h - 5 - row * 10, w: 4.5, h: 6, tone: "dark" });
  // Spread over the front by a fixed step that visits every window once.
  const step = [7, 5, 3].find((n) => out.length % n !== 0) ?? 1;
  const start = Math.floor(steady(building.room.id) * out.length);
  for (let i = 0; i < lit + (building.room.live ? 1 : 0); i++) out[(start + i * step) % out.length].tone = i < lit ? "gold" : "sapphire";
  return out;
}

export const postsIn = (district: District) => district.streets.reduce((n, s) => n + postCount(s.rooms), 0);
