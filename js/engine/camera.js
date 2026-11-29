// ════════════════════════════════════════════════════════════════
//  CAMERA — smooth follow with look-ahead, framed to the current room.
//  When the kitten crosses into another room the camera glides across
//  (Celeste-style) while the action pauses for a heartbeat.
//
//  The camera is zoomed in on the world (CFG.ZOOM), so it sees a
//  VIEW_W/zoom × VIEW_H/zoom window of world pixels. Boss arenas use
//  CFG.ARENA_ZOOM, and the zoom glides along with each room slide.
// ════════════════════════════════════════════════════════════════
(function (BB) {
  'use strict';
  const C = BB.CFG;

  const Cam = BB.Camera = {
    x: 0, y: 0, lookX: 0, lookY: 0,
    zoom: C.ZOOM,
    slide: null, // { from:{x,y,z}, to:{x,y,z}, t, dur }

    zoomFor(room) {
      if (room.def.zoom) return room.def.zoom;
      return room.def.arena ? C.ARENA_ZOOM : C.ZOOM;
    },
    // size of the camera's window onto the world, in world px
    viewW(z = this.zoom) { return C.VIEW_W / z; },
    viewH(z = this.zoom) { return C.VIEW_H / z; },

    clampTo(room, x, y, z = this.zoom) {
      const w = this.viewW(z), h = this.viewH(z);
      return {
        x: room.pw <= w ? room.px + (room.pw - w) / 2 : BB.clamp(x, room.px, room.px + room.pw - w),
        y: room.ph <= h ? room.py + (room.ph - h) / 2 : BB.clamp(y, room.py, room.py + room.ph - h),
      };
    },

    targetFor(room, p, z = this.zoom) {
      const w = this.viewW(z), h = this.viewH(z);
      const want = {
        x: p.x + p.w / 2 - w / 2 + this.lookX,
        // on touchscreens frame the kitten a little higher, clear of the thumb buttons
        y: p.y + p.h / 2 - h * (BB.Input.touchEnabled ? 0.5 : 0.55) + this.lookY,
      };
      return this.clampTo(room, want.x, want.y, z);
    },

    snap(room, p) {
      this.lookX = p.facing * 50; this.lookY = 0;
      this.zoom = this.zoomFor(room);
      const t = this.targetFor(room, p);
      this.x = t.x; this.y = t.y;
      this.slide = null;
    },

    startSlide(room, p) {
      const z = this.zoomFor(room);
      const to = this.targetFor(room, p, z);
      this.slide = { from: { x: this.x, y: this.y, z: this.zoom }, to: { x: to.x, y: to.y, z }, t: 0, dur: C.ROOM_SLIDE };
    },

    get sliding() { return !!this.slide; },

    update(room, p) {
      if (this.slide) {
        const s = this.slide, f = s.from, to = s.to;
        s.t++;
        const k = BB.easeInOut(Math.min(1, s.t / s.dur));
        // glide the centre of the view (not its corner) so a zoom change stays steady
        const z = BB.lerp(f.z, to.z, k);
        const cx = BB.lerp(f.x + this.viewW(f.z) / 2, to.x + this.viewW(to.z) / 2, k);
        const cy = BB.lerp(f.y + this.viewH(f.z) / 2, to.y + this.viewH(to.z) / 2, k);
        this.zoom = z;
        this.x = cx - this.viewW(z) / 2;
        this.y = cy - this.viewH(z) / 2;
        if (s.t >= s.dur) { this.slide = null; this.zoom = to.z; this.x = to.x; this.y = to.y; }
        return;
      }
      // a room's zoom normally arrives with the slide; ease there otherwise
      const zt = this.zoomFor(room);
      if (Math.abs(this.zoom - zt) > 0.001) {
        const cx = this.x + this.viewW() / 2, cy = this.y + this.viewH() / 2;
        this.zoom = BB.lerp(this.zoom, zt, 0.08);
        if (Math.abs(this.zoom - zt) < 0.002) this.zoom = zt;
        this.x = cx - this.viewW() / 2; this.y = cy - this.viewH() / 2;
      }
      // gentle look-ahead in the facing direction; peek down while falling fast
      this.lookX = BB.lerp(this.lookX, p.facing * 50 + p.vx * 8, 0.04);
      this.lookY = BB.lerp(this.lookY, p.vy > 6 ? 70 : 0, 0.05);
      const t = this.targetFor(room, p);
      this.x = BB.lerp(this.x, t.x, 0.14);
      this.y = BB.lerp(this.y, t.y, p.grounded ? 0.12 : 0.09);
      const c = this.clampTo(room, this.x, this.y);
      this.x = c.x; this.y = c.y;
    },
  };
})(window.BB);
