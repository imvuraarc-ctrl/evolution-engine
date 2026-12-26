// The City flyover's plan and camera (/design-preview/city): the picture shows exactly what the list holds,
// every place can be reached and shared, and nobody can get lost.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { above, between, buildCity, cameraFor, EDGE, heightOf, pathOf, placeFrom, postsIn, projector, windowsOf, within, type Place } from "@/app/design-preview/city/_components/city-map";

const { districts, buildings } = buildCity(null);
const everyPlace: Place[] = [
  { inside: false },
  ...districts.flatMap((district) => [
    { district, inside: false },
    ...district.streets.flatMap((street) => [{ district, street, inside: false }, ...street.rooms.flatMap((room) => [{ district, street, room, inside: false }, { district, street, room, inside: true }])]),
  ]),
];

describe("the City's plan", () => {
  it("lights one gold window for each post, one blue for an engine at work, and no more", () => {
    for (const b of buildings) {
      const tones = windowsOf(b).map((w) => w.tone);
      assert.equal(tones.filter((t) => t === "gold").length, b.room.posts.length, b.room.id);
      assert.equal(tones.filter((t) => t === "sapphire").length, b.room.live ? 1 : 0, b.room.id);
    }
    assert.equal(districts.reduce((n, d) => n + postsIn(d), 0), buildings.reduce((n, b) => n + b.room.posts.length, 0));
  });
  it("gives a building its height from its name, never from how much is posted there", () => {
    for (const b of buildings) assert.equal(b.h, heightOf(b.room.id));
  });
  it("gives every Room its own plot and its own address", () => {
    assert.equal(new Set(buildings.map((b) => `${b.x},${b.z}`)).size, buildings.length);
    assert.equal(new Set(buildings.map((b) => b.room.id)).size, buildings.length);
  });
  it("adds your window only where you put it, on a free plot", () => {
    const mine = buildCity("music").buildings;
    assert.equal(mine.length, buildings.length + 1);
    const yours = mine.filter((b) => b.yours);
    assert.deepEqual(yours.map((b) => b.district), ["music"]);
    assert.ok(!buildings.some((b) => b.x === yours[0].x && b.z === yours[0].z));
  });
});

describe("finding your way", () => {
  it("every place has an address that leads back to it, and a way up to the City", () => {
    for (const place of everyPlace) {
      assert.deepEqual(placeFrom(pathOf(place), districts), { street: undefined, room: undefined, district: undefined, ...place });
      let steps = 0;
      for (let p: Place | null = place; p; p = above(p)) steps++;
      assert.ok(steps <= 5);
    }
  });
  it("an old or invented address stops at the last real place", () => {
    assert.equal(pathOf(placeFrom("publishing/press-lane/nobody/inside", districts)), "publishing/press-lane");
    assert.equal(pathOf(placeFrom("atlantis/press-lane", districts)), "");
    assert.equal(pathOf(placeFrom("publishing/kiln-row", districts)), "publishing");
  });
});

describe("the camera", () => {
  const screens = [[860, 544], [350, 384], [1200, 500]] as const;
  it("shows the whole of what it came to see, on a wide screen and on a phone", () => {
    for (const [width, height] of screens)
      for (const place of everyPlace) {
        const project = projector(cameraFor(place, buildings), width, height);
        const seen = buildings.filter((b) => (!place.district || b.district === place.district.id) && (!place.street || b.street === place.street.id) && (!place.room || b.room.id === place.room.id));
        for (const b of seen)
          for (const y of [0, b.h]) {
            const at = project({ x: b.x, y, z: b.z + b.d / 2 });
            assert.ok(at && at.x > 0 && at.x < width && at.y > 0 && at.y < height, `${pathOf(place) || "city"} ${b.room.id} on ${width}x${height}`);
          }
      }
  });
  it("comes lower and closer at every step down", () => {
    const [district] = districts;
    const [street] = district.streets;
    const steps = [{ inside: false }, { district, inside: false }, { district, street, inside: false }, { district, street, room: street.rooms[0], inside: false }].map((p) => cameraFor(p, buildings));
    for (let i = 1; i < steps.length; i++) assert.ok(steps[i].reach < steps[i - 1].reach && steps[i].pitch < steps[i - 1].pitch);
  });
  it("starts and ends a glide exactly, and never leaves the City", () => {
    const [a, b] = [cameraFor(everyPlace[0], buildings), cameraFor(everyPlace[1], buildings)];
    assert.deepEqual(between(a, b, 0), a);
    assert.ok(Math.abs(between(a, b, 1).reach - b.reach) < 1e-9);
    const lost = within({ ...a, x: 9_999, z: -9_999, reach: 0.001 });
    assert.deepEqual([lost.x, lost.z, lost.reach], [EDGE, -EDGE, 50]);
  });
});
