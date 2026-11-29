'use strict';
// The close-up camera: the world is drawn CFG.ZOOM times bigger, boss arenas
// and two-kitten play pull back, and the zoom glides between them. Gameplay
// must not depend on the zoom: "who's on screen" (residents, bubble targets)
// follows an unzoomed shadow camera.   node tools/test-camera-zoom.js
const assert = require('node:assert/strict');
const { bootGame } = require('./test-neighbourhood');
const g = bootGame(null, { seed: 3 }), B = g.BB, P = B.Play, Cam = B.Camera, C = B.CFG;
B.Save.data = B.Save.fresh(); B.Save.data.introDone = 1;
Object.keys(B.Save.data.abilities).forEach(k => { B.Save.data.abilities[k] = true; });
B.Main.set('play', { cat: 'phoebe' });
const solid = (x, y) => B.Physics.solidSide(B.World.tile(x, y));
const standSpot = (r, x0 = 1) => {
  for (let y = r.h - 1; y > 0; y--) for (let x = x0; x < r.w - 1; x++)
    if (solid(r.x + x, r.y + y) && !solid(r.x + x, r.y + y - 1) && !solid(r.x + x, r.y + y - 2)) return { x, y };
  return null;
};

assert.ok(C.ZOOM > 1, 'the world is drawn close up');
assert.equal(Cam.active.zoom, 1, 'the shadow camera never zooms');

// Every room: the right zoom, the kitten inside the zoomed view, and the
// shadow camera showing a full unzoomed screen of the same room.
let rooms = 0, arenas = 0;
for (const r of B.World.rooms) {
  if (r.def.maze) continue;
  const spot = standSpot(r, Math.floor(r.w / 2)) || standSpot(r);
  if (!spot) continue;
  g.place(r.id, spot.x, spot.y);
  g.tick(30);
  if (P.room !== r) continue;
  const b = P.pl.body, want = r.def.arena ? C.ARENA_ZOOM : C.ZOOM;
  assert.equal(Cam.zoom, want, r.id + ' zoom');
  assert.equal(Cam.viewW(), C.VIEW_W / want);
  const sx = (b.x + b.w / 2 - Cam.x) * Cam.zoom, sy = (b.y + b.h / 2 - Cam.y) * Cam.zoom;
  assert.ok(sx > 0 && sx < C.VIEW_W && sy > 0 && sy < C.VIEW_H, `${r.id}: kitten on screen (${Math.round(sx)},${Math.round(sy)})`);
  const a = Cam.activeRect();
  assert.deepEqual([a.w, a.h], [C.VIEW_W, C.VIEW_H], 'the adventure runs in a full unzoomed screen');
  assert.ok(P.roomsOnScreen().includes(r));
  rooms++; if (r.def.arena) arenas++;
}
assert.ok(rooms > 80 && arenas === 12, `checked ${rooms} rooms and ${arenas} arenas`);

// Walking into a boss arena: the zoom eases out with the glide, never back.
const arena = B.World.byId.g6, side = B.World.roomAtPx(arena.px - 48, arena.py + arena.ph - 80);
assert.ok(side && side !== arena);
const s = standSpot(side, side.w - 3);
g.place(side.id, s.x, s.y);
g.tick(30);
assert.equal(Cam.zoom, C.ZOOM);
const zs = [];
P.pl.body.x = arena.px + 24; // (step through the seam: the arena door may be shut)
for (let i = 0; i < 60; i++) { g.tick(1); zs.push(Cam.zoom); }
assert.equal(P.room, arena, 'crossed into the arena');
assert.equal(Cam.zoom, C.ARENA_ZOOM, 'the arena is shown whole');
assert.ok(zs.every((z, i) => !i || z <= zs[i - 1] + 1e-9), 'the zoom eases out smoothly');
assert.ok(new Set(zs.map(z => z.toFixed(3))).size > 5, 'over several ticks, not in one jump');

// Two kittens: the camera pulls back so both have room to roam, then returns.
const g2 = B.World.byId.g2, sp = standSpot(g2, 10);
g.place('g2', sp.x, sp.y); g.tick(30);
assert.equal(Cam.zoom, C.ZOOM);
P.joinP2(); g.tick(150);
assert.equal(Cam.zoom, C.COOP_ZOOM, 'two kittens: the wider view');
assert.ok(P.pl2 && !P.pl2.ride, 'the friend is not bubbled back for being "off screen"');
P.leaveP2(); g.tick(150);
assert.equal(Cam.zoom, C.ZOOM, 'back to the close-up');

console.log(`Close-up camera: ${rooms} rooms at ×${C.ZOOM} with the kitten in view, ${arenas} arenas shown whole, smooth zoom glides, two-kitten pull-back; the adventure keeps running in an unzoomed screen.`);
