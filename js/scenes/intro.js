// ════════════════════════════════════════════════════════════════
//  INTRO — the opening story, told in moving pictures before a brand-new
//  adventure (and again any time from the title's story button).
//
//    1  the Rainbow Kingdom on a sunny day, the Cat House on its hill
//    2  both kittens playing in the garden with their two big families
//    3  one sleepy kitten curls up indoors for a nap
//    4  a big gloom cloud drifts over and everybody's colour drains away
//    5  the family wanders off, one to each of the twelve lands
//    6  a snore bubble floats off and cheers up a gloomy ladybug
//    7  the ladybug flutters over to wake the kitten… and the game begins
//       (with the kitten asleep in that same bed)
//
//  Everything is drawn with the game's own kittens, family and critters.
//  The pictures carry the story; the caption is for grown-ups reading
//  along, and the game's storyteller reads each one aloud (the recordings
//  intro_1 … intro_7, in the same narrator voice as the rest of the game);
//  every picture stays up long enough for its line to finish. Any button or tap shows the skip button; pressing again
//  (or tapping the button) skips.
// ════════════════════════════════════════════════════════════════
(function (BB) {
  'use strict';
  const G = () => BB.G;
  const S = () => BB.Audio.sfx;
  const PT = () => BB.Particles;
  const TAU = Math.PI * 2;
  const W = BB.CFG.VIEW_W, H = BB.CFG.VIEW_H;
  const clamp = BB.clamp, lerp = BB.lerp;
  const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const quad = (a, b, d, k) => (1 - k) * (1 - k) * a + 2 * (1 - k) * k * b + k * k * d;
  const FADE = 24;

  // soft: carries straight on from the shot before (same place, no fade)
  const SHOTS = [
    { id: 'kingdom', len: 400, text: 'In the Rainbow Kingdom, every day was a happy day.' },
    { id: 'family', len: 450, text: 'Two little kittens lived there with their big, cuddly families.' },
    { id: 'nap', len: 440, text: 'After all that playing, one sleepy kitten curled up for a nap…' },
    { id: 'gloom', len: 460, text: 'But a big gloom cloud drifted in, and everybody felt sad.' },
    { id: 'wander', len: 450, soft: true, text: 'One by one, the family wandered far, far away.' },
    { id: 'hope', len: 450, text: 'Only a friendship bubble can chase the gloom away!' },
    { id: 'wake', len: 360, soft: true, text: 'Wake up, little kitten. Your family needs you!' },
  ];
  let TOTAL = 0;
  for (const s of SHOTS) { s.at = TOTAL; TOTAL += s.len; }
  const shotAt = t => {
    let i = SHOTS.length - 1;
    while (i > 0 && t < SHOTS[i].at) i--;
    return { i, shot: SHOTS[i], st: t - SHOTS[i].at };
  };
  const SKIP = { x: W - 46, y: 46, r: 25 };

  // ──── colour ────
  const HAPPY_SKY = ['#63bdfb', '#b9e6ff', '#fff0cf'];
  const GLOOM_SKY = ['#727992', '#9fa5b9', '#c6c8d2'];
  const mix3 = (a, b, k) => (k <= 0 ? a : k >= 1 ? b : a.map((v, i) => BB.mix(v, b[i], k)));
  // the gloom drains colour: every painter takes a `tone` for its palette
  const toneCache = new Map();
  const plain = hex => hex;
  function toner(k) {
    const q = Math.round(clamp(k, 0, 1) * 20);
    if (!q) return plain;
    return hex => {
      const key = hex + q;
      let v = toneCache.get(key);
      if (!v) { v = BB.mix(BB.mix(hex, '#9a9db0', q / 20 * 0.68), '#4f5470', q / 20 * 0.14); toneCache.set(key, v); }
      return v;
    };
  }

  // ──── sky, light and weather ────
  function sky(c, cols) {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, cols[0]); g.addColorStop(0.55, cols[1]); g.addColorStop(1, cols[2]);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  function sun(c, x, y, a, t) {
    if (a <= 0.01) return;
    c.save(); c.globalAlpha = a;
    G().drawGlow(x, y, 260, '#fff4c2', 0.8, c);
    c.globalAlpha = a * 0.12; c.fillStyle = '#ffffff';
    for (let i = 0; i < 10; i++) {
      const an = i / 10 * TAU + t * 0.0022;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(an) * 900, y + Math.sin(an) * 900); c.lineTo(x + Math.cos(an + 0.13) * 900, y + Math.sin(an + 0.13) * 900); c.fill();
    }
    c.globalAlpha = a;
    c.fillStyle = '#fff3c0'; G().circle(x, y, 40, c); c.fill();
    c.fillStyle = '#fffbe8'; G().circle(x, y, 33, c); c.fill();
    c.restore();
  }
  function puffCloud(c, x, y, s, a, tone = plain) {
    if (a <= 0.01) return;
    c.save(); c.globalAlpha *= a;
    BB.Backdrops.cloud(c, x, y + 7 * s, s, tone('#cfe2f6'));
    BB.Backdrops.cloud(c, x, y, s, tone('#ffffff'));
    c.restore();
  }
  function driftClouds(c, t, a, tone, y0 = 54) {
    for (let i = 0; i < 4; i++) {
      const x = ((i * 310 + t * (0.16 + i * 0.03)) % (W + 320)) - 200;
      puffCloud(c, x, y0 + (i * 53) % 110, 0.7 + (i % 3) * 0.28, a * (0.75 + (i % 2) * 0.2), tone);
    }
  }
  function rainbowArc(c, cx, cy, r, w, a, sweep = 1) {
    if (a <= 0.01 || sweep <= 0) return;
    c.save(); c.globalAlpha *= a; c.lineCap = 'butt';
    c.lineWidth = w * 7 + 10; c.strokeStyle = 'rgba(255,255,255,0.22)';
    c.beginPath(); c.arc(cx, cy, r - w * 3, Math.PI, Math.PI + Math.PI * sweep); c.stroke();
    c.lineWidth = w + 0.7;
    BB.RAINBOW.forEach((col, i) => { c.strokeStyle = col; c.beginPath(); c.arc(cx, cy, r - i * w, Math.PI, Math.PI + Math.PI * sweep); c.stroke(); });
    c.restore();
  }
  function rain(c, x0, x1, y0, y1, t, a, n = 44) {
    if (a <= 0.01 || x1 <= x0) return;
    c.save(); c.strokeStyle = `rgba(165,198,255,${0.72 * a})`; c.lineWidth = 2; c.lineCap = 'round';
    c.beginPath();
    const span = y1 - y0;
    for (let i = 0; i < n; i++) {
      const x = x0 + BB.hash(i, 3, 11) * (x1 - x0);
      const y = y0 + ((t * (5 + BB.hash(i, 7, 5) * 3) + BB.hash(i, 9, 2) * span) % span);
      c.moveTo(x, y); c.lineTo(x - 3, y + 12);
    }
    c.stroke(); c.restore();
  }
  // The gloom cloud: big, grey and very sorry for itself (never scary).
  const PUFFS = [[-250, 12, 72], [-168, -30, 92], [-66, -52, 106], [44, -56, 110], [152, -34, 96], [242, 8, 76], [-120, 32, 82], [0, 38, 92], [122, 34, 84]];
  function gloomCloud(c, x, y, s, t) {
    c.save(); c.translate(x, y + Math.sin(t * 0.02) * 4); c.scale(s, s);
    const layer = (col, dx, dy, k, n = PUFFS.length) => {
      c.fillStyle = col; c.beginPath();
      for (let i = 0; i < n; i++) { const [px, py, r] = PUFFS[i]; c.moveTo(px + dx + r * k, py + dy); c.arc(px + dx, py + dy, r * k, 0, TAU); }
      c.fill();
    };
    layer('#545876', 0, 16, 1);
    layer('#6f7390', 0, 0, 1);
    layer('#888ca8', -8, -12, 0.8, 6);
    // droopy eyes, worried brows, a wobbly frown and one big tear
    c.strokeStyle = '#3b3e58'; c.lineWidth = 7; c.lineCap = 'round';
    for (const d of [-1, 1]) {
      c.beginPath(); c.arc(d * 50, -6, 17, 0.12 * Math.PI, 0.88 * Math.PI); c.stroke();
      c.beginPath(); c.moveTo(d * 76, -34); c.lineTo(d * 36, -46); c.stroke();
    }
    c.beginPath(); c.arc(0, 52, 17, 1.18 * Math.PI, 1.82 * Math.PI); c.stroke();
    const tear = (t * 0.012) % 1;
    c.fillStyle = `rgba(170,205,255,${0.95 - tear * 0.7})`;
    G().ellipse(66, 14 + tear * 46, 6, 9, 0, c); c.fill();
    c.restore();
  }

  // ──── scenery ────
  const ridgeY = (x, y, amp, f, p, ox = 0) => y - Math.sin((x + ox) * f + p) * amp - Math.sin((x + ox) * f * 2.3 + p * 1.7) * amp * 0.35;
  function ridge(c, y, amp, f, p, col, ox = 0) {
    c.fillStyle = col; c.beginPath(); c.moveTo(-80, H + 80);
    for (let x = -80; x <= W + 80; x += 16) c.lineTo(x, ridgeY(x, y, amp, f, p, ox));
    c.lineTo(W + 80, H + 80); c.closePath(); c.fill();
  }

  // The Cat House from outside: a cosy cottage whose roof is a cat's head.
  // (x, y) is the middle of its doorstep; 156 wide and 142 tall at s = 1.
  function house(c, x, y, s, tone, lit) {
    c.save(); c.translate(x, y); c.scale(s, s);
    const line = tone('#7a4a3a');
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.fillStyle = 'rgba(40,60,40,0.18)'; G().ellipse(0, 3, 88, 9, 0, c); c.fill();
    // walls
    c.lineWidth = 3; c.strokeStyle = line;
    c.fillStyle = tone('#fff1d8'); G().rrect(-62, -76, 124, 78, 10, c); c.fill(); c.stroke();
    c.fillStyle = 'rgba(150,100,80,0.13)'; c.fillRect(-60, -62, 120, 10);
    // roof and ears
    c.fillStyle = tone('#f2708f');
    c.beginPath(); c.moveTo(-80, -64); c.quadraticCurveTo(-76, -96, -58, -108);
    c.lineTo(-50, -142); c.lineTo(-24, -117); c.quadraticCurveTo(0, -125, 24, -117); c.lineTo(50, -142); c.lineTo(58, -108);
    c.quadraticCurveTo(76, -96, 80, -64); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = tone('#ffc2d2');
    for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 48, -131); c.lineTo(d * 32, -115); c.lineTo(d * 54, -110); c.closePath(); c.fill(); }
    c.strokeStyle = tone('#d9567a'); c.lineWidth = 2;
    for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-45 + i * 18, -96, 9, 0.1, Math.PI - 0.1); c.stroke(); }
    for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(-54 + i * 18, -82, 9, 0.1, Math.PI - 0.1); c.stroke(); }
    c.strokeStyle = line; c.lineWidth = 3;
    c.fillStyle = tone('#ff9db4'); G().rrect(-84, -72, 168, 11, 5.5, c); c.fill(); c.stroke();
    // round windows with flower boxes
    for (const d of [-1, 1]) {
      if (lit) G().drawGlow(d * 38, -38, 34, '#ffe9a0', 0.55, c);
      c.fillStyle = tone('#8a5a3c'); G().circle(d * 38, -38, 16, c); c.fill();
      c.fillStyle = lit ? '#ffeaa6' : tone('#b9c6dc'); G().circle(d * 38, -38, 12.5, c); c.fill();
      c.strokeStyle = tone('#8a5a3c'); c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(d * 38 - 12, -38); c.lineTo(d * 38 + 12, -38); c.moveTo(d * 38, -50); c.lineTo(d * 38, -26); c.stroke();
      c.strokeStyle = line; c.lineWidth = 2;
      c.fillStyle = tone('#c98a5a'); G().rrect(d * 38 - 17, -21, 34, 8, 3, c); c.fill(); c.stroke();
      ['#ff9ec7', '#ffe066', '#c9a6ff'].forEach((col, i) => { c.fillStyle = tone(col); G().circle(d * 38 - 10 + i * 10, -23, 4, c); c.fill(); });
    }
    // the front door, with a heart to peep through
    c.strokeStyle = line; c.lineWidth = 3;
    c.fillStyle = tone('#dcc6a2'); G().rrect(-24, -1, 48, 7, 3, c); c.fill(); c.stroke();
    c.fillStyle = tone('#b46c3e');
    c.beginPath(); c.moveTo(-16, 0); c.lineTo(-16, -30); c.arc(0, -30, 16, Math.PI, 0); c.lineTo(16, 0); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = lit ? '#ffe89a' : tone('#cfd8e8'); G().heart(0, -27, 8, c); c.fill();
    c.fillStyle = tone('#ffd34d'); G().circle(10, -14, 2.2, c); c.fill();
    c.restore();
  }

  function mushroom(c, x, y, s, cap, tone) {
    c.fillStyle = tone('#f6ead2'); G().rrect(x - 5 * s, y - 20 * s, 10 * s, 24 * s, 4 * s, c); c.fill();
    c.fillStyle = tone(cap); c.beginPath(); c.ellipse(x, y - 19 * s, 17 * s, 13 * s, 0, Math.PI, 0); c.closePath(); c.fill();
    c.fillStyle = tone('#ffffff');
    for (const d of [-8, 0, 8]) { G().circle(x + d * s, y - 25 * s + Math.abs(d) * 0.25 * s, 2.3 * s, c); c.fill(); }
  }
  function cloudCastle(c, x, y, tone) {
    puffCloud(c, x - 74, y + 22, 1.15, 1, tone);
    puffCloud(c, x - 6, y + 28, 0.9, 1, tone);
    for (const [dx, w, h] of [[-36, 22, 48], [30, 22, 56], [-4, 30, 82]]) {
      c.fillStyle = tone('#efe6ff'); c.fillRect(x + dx - w / 2, y - h + 14, w, h);
      c.fillStyle = tone('#b99cff');
      c.beginPath(); c.moveTo(x + dx - w / 2 - 4, y - h + 14); c.lineTo(x + dx, y - h - 14); c.lineTo(x + dx + w / 2 + 4, y - h + 14); c.closePath(); c.fill();
      c.fillStyle = tone('#ff9ec7'); c.fillRect(x + dx - 1, y - h - 26, 2, 13);
      c.beginPath(); c.moveTo(x + dx + 1, y - h - 26); c.lineTo(x + dx + 12, y - h - 21); c.lineTo(x + dx + 1, y - h - 16); c.closePath(); c.fill();
    }
    c.fillStyle = tone('#8f7fd0'); G().rrect(x - 9, y - 22, 10, 16, 5, c); c.fill();
    puffCloud(c, x - 50, y + 34, 0.62, 1, tone);
  }

  // The whole kingdom from far away: snowy peaks, a castle in the clouds,
  // the mushroom glen, the golden hive, and home on its hill.
  function land(c, t, tone, lit) {
    const A = BB.Backdrops.art;
    A.mountain(c, 120, 334, 150, 196, tone('#b3c1ec'), tone('#ffffff'));
    A.mountain(c, 262, 334, 172, 250, tone('#a2b3e6'), tone('#ffffff'));
    A.mountain(c, 392, 334, 128, 156, tone('#bac7ee'), tone('#ffffff'));
    cloudCastle(c, 806, 176 + Math.sin(t * 0.012) * 4, tone);
    // far hills, with the hive tower and the autumn woods
    for (const [x, r] of [[52, 20], [92, 25], [134, 18]]) A.roundTree(c, x, ridgeY(x, 330, 24, 0.0062, 0.8) - 4, r, tone(x === 92 ? '#f0934a' : '#f6b25a'), tone('#8a5a3a'), 10);
    c.fillStyle = tone('#f7c948');
    for (let i = 0; i < 4; i++) { G().ellipse(700, 316 - i * 15, 28 - i * 5.5, 11, 0, c); c.fill(); }
    c.fillStyle = tone('#a8661a'); G().ellipse(700, 322, 6, 8, 0, c); c.fill();
    ridge(c, 330, 24, 0.0062, 0.8, tone('#a9dfc6'));
    // nearer hills, with the mushroom glen and round trees
    for (const [x, s, cap] of [[196, 1.5, '#c46ad8'], [232, 2.1, '#e08ad0'], [272, 1.3, '#8f7fe0']]) mushroom(c, x, ridgeY(x, 372, 26, 0.0078, 2.4) + 3, s, cap, tone);
    for (const x of [34, 330, 612, 668, 884, 930]) A.roundTree(c, x, ridgeY(x, 372, 26, 0.0078, 2.4) - 5, 20 + (x % 7), tone('#58ad78'), tone('#7a5a3a'), 12);
    ridge(c, 372, 26, 0.0078, 2.4, tone('#7fca97'));
    // home hill, its winding path and the Cat House on top
    c.fillStyle = tone('#a4e36b'); G().ellipse(480, 642, 480, 292, 0, c); c.fill();
    c.fillStyle = tone('#6cc24a'); G().ellipse(480, 652, 474, 292, 0, c); c.fill();
    c.fillStyle = tone('#f6e3b4');
    c.beginPath(); c.moveTo(470, 354); c.bezierCurveTo(432, 398, 524, 440, 396, 560); c.lineTo(530, 560); c.bezierCurveTo(604, 432, 472, 402, 490, 354); c.closePath(); c.fill();
    for (const [x, y, r] of [[330, 408, 20], [356, 414, 14], [640, 404, 22], [612, 412, 13], [200, 470, 24], [770, 462, 26]]) {
      c.fillStyle = tone('#4fa84a'); G().circle(x, y, r, c); c.fill();
      c.fillStyle = tone('#7fd060'); G().circle(x - r * 0.25, y - r * 0.3, r * 0.55, c); c.fill();
    }
    house(c, 480, 356, 0.92, tone, lit);
    const cols = ['#ff9ec7', '#ffe066', '#ffffff', '#c9a6ff'];
    for (let i = 0; i < 34; i++) {
      const x = 70 + BB.hash(i, 4, 21) * 820, top = 652 - 292 * Math.sqrt(Math.max(0, 1 - Math.pow((x - 480) / 474, 2)));
      const y = top + 16 + BB.hash(i, 5, 22) * 110;
      if (Math.abs(x - 470) < 70 && y < 470) continue; // (keep the path and doorstep clear)
      BB.Tiles.flower(c, x, y, tone(cols[i % 4]), 1.25 + BB.hash(i, 6, 23) * 0.6);
    }
    ridge(c, 524, 9, 0.013, 1.3, tone('#3f8f35'));
  }

  // The garden by the front door, close up. (Everything on the ground
  // sits LIFT higher than it was first sketched, clear of the caption.)
  const LIFT = -58;
  function garden(c, t, k, camX) {
    const tone = toner(k), A = BB.Backdrops.art;
    sky(c, mix3(HAPPY_SKY, GLOOM_SKY, k));
    sun(c, 806, 84, 1 - k, t);
    rainbowArc(c, 650 - camX * 0.15, 410, 372, 13, 0.85 * (1 - k));
    driftClouds(c, t, 1 - k * 0.6, tone);
    c.save(); c.translate(0, LIFT);
    for (const x of [420, 560, 872]) A.roundTree(c, x - camX * 0.2, ridgeY(x, 306, 22, 0.006, 0.4) - 4, 22, tone('#8fd2b0'), tone('#9a8a70'), 10);
    ridge(c, 306, 22, 0.006, 0.4, tone('#a9dfc6'), camX * 0.2);
    for (const x of [340, 470, 700, 780, 930]) A.roundTree(c, x - camX * 0.4, ridgeY(x, 350, 18, 0.008, 2) - 5, 26 + (x % 9), tone('#58ad78'), tone('#7a5a3a'), 14);
    ridge(c, 350, 18, 0.008, 2, tone('#7fca97'), camX * 0.4);
    // lawn, picket fence, house and path
    ridge(c, 388, 5, 0.005, 1, tone('#a4e36b'), camX);
    c.fillStyle = tone('#fff7ea'); c.strokeStyle = tone('#d8c8b4'); c.lineWidth = 1.5;
    for (let x = 286 - (camX % 24); x < W + 24; x += 24) {
      c.beginPath(); c.moveTo(x - 6, 398); c.lineTo(x - 6, 372); c.lineTo(x, 364); c.lineTo(x + 6, 372); c.lineTo(x + 6, 398); c.closePath(); c.fill(); c.stroke();
    }
    c.fillRect(270, 378, W, 5);
    ridge(c, 395, 5, 0.005, 1, tone('#6cc24a'), camX);
    const g = c.createLinearGradient(0, 400, 0, H);
    g.addColorStop(0, 'rgba(30,110,60,0)'); g.addColorStop(1, 'rgba(30,110,60,0.3)');
    c.fillStyle = g; c.fillRect(0, 396, W, H - 396 - LIFT);
    c.fillStyle = tone('#f6e3b4');
    c.beginPath(); c.moveTo(128 - camX, 404); c.bezierCurveTo(110 - camX, 440, 190 - camX, 470, 120 - camX, 560); c.lineTo(300 - camX, 560); c.bezierCurveTo(300 - camX, 460, 186 - camX, 440, 176 - camX, 404); c.closePath(); c.fill();
    house(c, 152 - camX, 404, 1.72, tone, k < 0.5);
    const cols = ['#ff9ec7', '#ffe066', '#ffffff', '#c9a6ff'];
    for (let i = 0; i < 30; i++) {
      const x = 20 + BB.hash(i, 2, 31) * 920 - camX, y = 414 + BB.hash(i, 3, 32) * 150;
      if (x > 60 && x < 300) continue;
      BB.Tiles.flower(c, x, y, tone(cols[i % 4]), 1.5 + BB.hash(i, 4, 33) * 0.8);
    }
    c.restore();
  }
  // (tall grass and flowers right at the front, after the cats)
  function gardenFront(c, k, camX) {
    const tone = toner(k);
    ridge(c, 528, 7, 0.02, 0.6, tone('#3f8f35'), camX * 1.3);
    c.fillStyle = tone('#4fa33e');
    for (let i = 0; i < 26; i++) {
      const x = ((i * 41 + BB.hash(i, 1, 41) * 30 - camX * 1.3) % (W + 60) + W + 60) % (W + 60) - 30, h = 18 + BB.hash(i, 2, 42) * 22, lean = (BB.hash(i, 3, 43) - 0.5) * 14;
      c.beginPath(); c.moveTo(x - 5, H + 4); c.quadraticCurveTo(x + lean * 0.4, H - h * 0.6, x + lean, H - h); c.quadraticCurveTo(x + lean * 0.4 + 3, H - h * 0.5, x + 5, H + 4); c.fill();
    }
  }

  // ──── the cast ────
  const BACK = ['grandpaSeal', 'grannyLilac', 'papaBirman', 'mamaMallow', 'mamaTortie', 'papaGinger', 'grannyGrey', 'grandpaStripes'];
  const FRONT = [['bigSisterCocoa', 112, -1], ['babySnowflake', 214, -1], ['babyPatches', 806, 1], ['bigBrotherTiger', 902, 1]];
  const BACK_Y = 432 + LIFT, FRONT_Y = 492 + LIFT, POP = { x: 536, y: 398 + LIFT };
  const backX = i => 306 + i * 83;
  function shadow(c, x, y, r) { c.fillStyle = 'rgba(30,60,40,0.17)'; G().ellipse(x, y + 1, r, r * 0.2, 0, c); c.fill(); }
  function cat(c, id, pose, x, y, u, face) {
    const m = BB.CATS[id] || BB.CATS.marshmallow, s = u * (m.size || 1.2);
    shadow(c, x, y, 13 * s);
    BB.Kittens.draw(c, id, pose, x, y, s, face);
  }
  // how tall a sitting cat's ears reach (for hearts and little rain clouds)
  const tall = (id, u) => 34 * u * ((BB.CATS[id] || {}).size || 1.2);

  function familyHappy(c, st, hero, other, camX) {
    BACK.forEach((id, i) => {
      const wave = (i === 3 || i === 4) ? clamp(Math.sin((st - 50 - i * 60) * 0.025) * 3, 0, 1) : 0;
      cat(c, id, { mode: 'sit', t: st + i * 37, happy: ((st + i * 53) % 190) > 118, blink: ((st + i * 31) % 210) < 8 ? 1 : 0, wave }, backX(i) - camX, BACK_Y, 1.3, i < 4 ? 1 : -1);
    });
    for (const [id, x, dir] of FRONT) {
      const baby = id.startsWith('baby'), a = (st + x) * 0.085;
      const hop = baby ? Math.abs(Math.sin(a)) : 0;
      const pose = baby ? { mode: hop > 0.12 ? 'air' : 'stand', vy: Math.sin(a) * Math.cos(a) > 0 ? -2 : 2, t: st, happy: true }
        : { mode: 'sit', t: st + x, happy: ((st + x) % 170) > 110, wave: id === 'bigSisterCocoa' ? clamp(Math.sin((st - 120) * 0.02) * 3, 0, 1) : 0 };
      const s = 1.42 * (BB.CATS[id].size || 1.2);
      shadow(c, x - camX, FRONT_Y, 13 * s * (1 - hop * 0.3));
      BB.Kittens.draw(c, id, pose, x - camX, FRONT_Y - hop * 16, s, -dir);
    }
    // the two kittens chase a bubble, and one of them pops it
    const settle = smooth(236, 292, st), wv = d => 525 + Math.sin((st - d) * 0.018) * 170;
    const dirOf = d => (Math.cos((st - d) * 0.018) >= 0 ? 1 : -1);
    const bx = lerp(wv(0), POP.x, settle), by = POP.y + Math.sin(st * 0.05) * 14 * (1 - settle);
    const xo = lerp(wv(58), 606, settle), xh = lerp(wv(26), 496, settle);
    const moving = settle < 0.96;
    const yawn = Math.sin(clamp((st - 352) / 84, 0, 1) * Math.PI);
    const jump = st >= 298 && st < 332 ? Math.sin((st - 298) / 34 * Math.PI) : 0;
    const kit = (id, x, dir, d, heroic) => {
      const pose = jump > 0 && heroic ? { mode: 'air', vy: st < 315 ? -3 : 3, t: st, happy: true }
        : moving ? { mode: 'run', phase: (st - d) * 0.36, t: st, happy: true }
          : { mode: 'sit', t: st, happy: heroic ? yawn < 0.1 && st < 352 : (st % 150) > 90, yawn: heroic ? yawn : 0, blink: heroic && st > 436 ? 1 : 0, wave: heroic ? 0 : clamp(Math.sin((st - 340) * 0.03) * 3, 0, 1) };
      shadow(c, x - camX, FRONT_Y, 28 * (heroic ? 1 - jump * 0.3 : 1));
      BB.Kittens.draw(c, id, pose, x - camX, FRONT_Y - (heroic ? jump * 52 : 0), 2.15, moving ? dir : heroic ? 1 : -1);
    };
    kit(other, xo, dirOf(58), 58, false);
    kit(hero, xh, dirOf(26), 26, true);
    if (st < 315) G().bubble(bx - camX, by, 21, BB.CATS[hero].bubbleTint, 0.95, c);
  }

  // The same garden as the gloom cloud passes over: each cat's colour
  // drains as its shadow reaches them, and then they trudge away.
  const cloudX = u => lerp(-430, 500, BB.easeInOut(clamp((u - 24) / 290, 0, 1))) + Math.max(0, u - 314) * 0.16;
  const SAD = [...BACK.map((id, i) => ({ id, x: backX(i), y: BACK_Y, u: 1.3, dir: i < 4 ? -1 : 1, n: i })),
    ...FRONT.map(([id, x, dir], i) => ({ id, x, y: FRONT_Y, u: 1.42, dir, n: 8 + i }))];
  function familyGloom(c, u, camX) {
    const front = cloudX(u) + 290;
    for (const m of SAD) {
      const k = clamp((front - m.x) / 150, 0, 1);
      const go = Math.max(0, u - 478 - BB.hash(m.n, 5, 61) * 60);
      const speed = 1.5 + BB.hash(m.n, 6, 62) * 0.8;
      const x = m.x + m.dir * go * speed - camX;
      const baby = m.id.startsWith('baby'), a = (u + m.x) * 0.085;
      const hop = baby && k < 0.15 ? Math.abs(Math.sin(a)) : 0;
      const id = BB.Kittens.fadedId(m.id, k * 0.8);
      const pose = k < 0.05 ? { mode: baby ? (hop > 0.12 ? 'air' : 'stand') : 'sit', vy: -2, t: u + m.n * 37, happy: ((u + m.n * 53) % 190) > 118 }
        : { mode: go > 0 ? 'run' : baby ? 'stand' : 'sit', phase: go * 0.17 + m.n, t: u + m.n * 37, sad: k, surprised: k < 0.35, look: k < 0.35 ? -m.dir : 0 };
      const s = m.u * (BB.CATS[m.id].size || 1.2);
      shadow(c, x, m.y, 13 * s);
      BB.Kittens.draw(c, id, pose, x, m.y - hop * 16, s, go > 0 ? m.dir : -m.dir);
      const pop = BB.easeOutBack(clamp((k - 0.45) / 0.3, 0, 1));
      if (pop > 0.02) BB.Critters.moodCloud(c, x, m.y - tall(m.id, m.u) - 12, 0.9, u + m.n * 20, 1.5 * pop);
    }
  }

  // ──── indoors ────
  const WIN = { x: 572, y: 96, w: 256, h: 196 };
  const BED = { x: 330, y: 408 };
  const NOSE = { x: 414, y: 366 };
  const LADY = { x: 662, y: 270 }; // the ladybug's spot on the windowsill
  function room(c, t, k, view) {
    const tone = toner(k);
    const wall = c.createLinearGradient(0, 0, 0, 410);
    wall.addColorStop(0, tone('#f9e7cd')); wall.addColorStop(1, tone('#f2d4ae'));
    c.fillStyle = wall; c.fillRect(-80, -80, W + 160, 500);
    c.fillStyle = tone('#f3c9a8');
    for (let r = 0; r < 6; r++) for (let i = 0; i < 17; i++) { G().heart(i * 62 + (r % 2) * 31 - 20, 26 + r * 56, 5, c); c.fill(); }
    // wainscot and floorboards
    c.fillStyle = tone('#e8c59a'); c.fillRect(-80, 336, W + 160, 80);
    c.fillStyle = tone('#d2a676'); c.fillRect(-80, 330, W + 160, 8);
    c.strokeStyle = tone('#d9b488'); c.lineWidth = 2; c.beginPath();
    for (let x = -60; x < W + 80; x += 48) { c.moveTo(x, 342); c.lineTo(x, 404); }
    c.stroke();
    const floor = c.createLinearGradient(0, 410, 0, H);
    floor.addColorStop(0, tone('#c08a56')); floor.addColorStop(1, tone('#a06e42'));
    c.fillStyle = floor; c.fillRect(-80, 410, W + 160, 220);
    c.fillStyle = tone('#b47f4c'); c.fillRect(-80, 404, W + 160, 9);
    c.strokeStyle = tone('#8f5f38'); c.lineWidth = 1.5; c.globalAlpha = 0.6; c.beginPath();
    [446, 486, 530].forEach((y, r) => { c.moveTo(-80, y); c.lineTo(W + 80, y); for (let x = -40 + r * 70; x < W + 80; x += 210) { c.moveTo(x, y); c.lineTo(x - 6, y + 44); } });
    c.stroke(); c.globalAlpha = 1;
    // the window, its sill and curtains
    const { x, y, w, h } = WIN, wood = tone('#8a5a34');
    c.fillStyle = wood; G().rrect(x - 12, y - 12, w + 24, h + 24, 16, c); c.fill();
    c.save(); G().rrect(x, y, w, h, 8, c); c.clip(); view(c, x, y, w, h); c.restore();
    c.strokeStyle = wood; c.lineWidth = 7;
    c.beginPath(); c.moveTo(x + w / 2, y); c.lineTo(x + w / 2, y + h); c.moveTo(x, y + h / 2); c.lineTo(x + w, y + h / 2); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.16)';
    c.beginPath(); c.moveTo(x + 18, y + h * 0.46); c.lineTo(x + 70, y + 6); c.lineTo(x + 96, y + 6); c.lineTo(x + 18, y + h * 0.46 + 42); c.closePath(); c.fill();
    c.fillStyle = tone('#a8703f'); G().rrect(x - 28, y + h + 8, w + 56, 16, 6, c); c.fill();
    c.fillStyle = tone('#c48a56'); G().rrect(x - 28, y + h + 8, w + 56, 6, 3, c); c.fill();
    c.strokeStyle = tone('#7a4e2c'); c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 44, y - 26); c.lineTo(x + w + 44, y - 26); c.stroke();
    for (const d of [-1, 1]) {
      const ex = d < 0 ? x - 30 : x + w + 30, ix = ex + d * -62;
      c.fillStyle = tone('#ff9ec0');
      c.beginPath(); c.moveTo(ex, y - 26); c.lineTo(ix, y - 26); c.quadraticCurveTo(ix + d * 6, y + 70, ex + d * -12, y + 124);
      c.quadraticCurveTo(ex + d * -34, y + 176, ex + d * -40, y + h + 4); c.lineTo(ex + d * 4, y + h + 4); c.closePath(); c.fill();
      c.fillStyle = tone('#ffc4d8');
      c.beginPath(); c.moveTo(ex + d * -8, y - 26); c.quadraticCurveTo(ex + d * -18, y + 60, ex + d * -6, y + 122); c.lineTo(ex + d * -2, y + 122); c.quadraticCurveTo(ex + d * -8, y + 50, ex, y - 26); c.closePath(); c.fill();
      c.fillStyle = tone('#ffd34d'); G().rrect(ex + d * -18 - 9, y + 118, 22, 9, 4, c); c.fill();
    }
    // family pictures
    const fam = BB.Home.familyOrder();
    [[150, 132, 0], [258, 186, 1], [396, 118, 6], [480, 204, 7]].forEach(([fx, fy, n], i) => {
      c.save(); c.translate(fx, fy); c.rotate((i % 2 ? 1 : -1) * 0.04);
      c.fillStyle = tone('#c98a5a'); G().rrect(-34, -34, 68, 68, 8, c); c.fill();
      c.fillStyle = tone('#fff6e4'); G().rrect(-26, -26, 52, 52, 4, c); c.fill();
      if (fam[n]) BB.Home.faceOf(c, fam[n], 0, 4, 2.5, true);
      c.restore();
    });
    // rug, yarn ball and the big squashy bed
    c.fillStyle = tone('#f6b3c6'); G().ellipse(BED.x, 456, 262, 40, 0, c); c.fill();
    c.fillStyle = tone('#fbd3de'); G().ellipse(BED.x, 456, 214, 29, 0, c); c.fill();
    c.fillStyle = tone('#ff8fb8'); G().circle(112, 448, 21, c); c.fill();
    c.strokeStyle = tone('#e0608e'); c.lineWidth = 2;
    for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(112 + (i - 1.5) * 9, 448, 21, -0.9 + i * 0.2, 0.9 + i * 0.2); c.stroke(); }
    c.beginPath(); c.moveTo(130, 460); c.bezierCurveTo(160, 480, 150, 500, 190, 496); c.stroke();
    c.fillStyle = 'rgba(60,30,40,0.18)'; G().ellipse(BED.x, 438, 176, 22, 0, c); c.fill();
    c.fillStyle = tone('#7d55b8'); G().ellipse(BED.x, 428, 170, 30, 0, c); c.fill();
    c.fillStyle = tone('#9a70d6'); G().ellipse(BED.x, 416, 162, 29, 0, c); c.fill();
    c.fillStyle = tone('#b692ec'); G().ellipse(BED.x - 34, 408, 96, 11, 0, c); c.fill();
  }
  function viewOut(c, x, y, w, h, t, k, hope) {
    const tone = toner(k);
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, BB.mix(HAPPY_SKY[0], GLOOM_SKY[0], k)); g.addColorStop(1, BB.mix(HAPPY_SKY[2], GLOOM_SKY[2], k));
    c.fillStyle = g; c.fillRect(x, y, w, h);
    if (k < 1) { c.save(); c.globalAlpha = 1 - k; G().drawGlow(x + 196, y + 52, 80, '#fff4c2', 0.9, c); c.fillStyle = '#fffbe6'; G().circle(x + 196, y + 52, 20, c); c.fill(); c.restore(); }
    rainbowArc(c, x + 96, y + h + 4, 132, 6, 0.85 * (1 - k));
    puffCloud(c, x + ((t * 0.12) % (w + 120)) - 80, y + 44, 0.42, 1 - k * 0.5, tone);
    if (k > 0.3) {
      // the gloom cloud is still out there, raining
      c.fillStyle = '#6f7390';
      c.beginPath(); for (let i = 0; i < 7; i++) { const cx = x - 20 + i * 50; c.moveTo(cx + 44, y + 8); c.arc(cx, y + 8 + (i % 2) * 10, 44, 0, TAU); } c.fill();
      rain(c, x, x + w, y + 30, y + h, t, k, 30);
    }
    if (hope > 0) G().drawGlow(x + 60, y + h - 10, 190 * hope, '#fff4c2', 0.85 * hope, c);
    c.fillStyle = tone('#a9dfc6'); G().ellipse(x + w * 0.28, y + h + 28, w * 0.5, 84, 0, c); c.fill();
    c.fillStyle = tone('#7fca97'); G().ellipse(x + w * 0.8, y + h + 34, w * 0.48, 76, 0, c); c.fill();
  }
  function zzz(c, x, y, t, a) {
    for (let i = 0; i < 3; i++) {
      const k = ((t * 0.008 + i / 3) % 1);
      c.save(); c.globalAlpha = a * Math.sin(k * Math.PI);
      G().text('z', x + k * 44 + Math.sin(k * 7 + i) * 6, y - k * 74, 20 + k * 20, '#ffffff', 'rgba(90,60,150,0.75)', 'center', c);
      c.restore();
    }
  }

  // ──── the map of where everybody went ────
  const SPOTS = [[634, 300], [584, 392], [454, 410], [612, 196], [722, 132], [822, 86], [134, 396], [230, 316], [144, 224], [242, 136], [370, 78], [532, 68]];
  const HOME = { x: 430, y: 268 };
  function trailPoint(z, k) {
    const [tx, ty] = SPOTS[z], mx = (HOME.x + tx) / 2 + (ty - HOME.y) * 0.22, my = (HOME.y + ty) / 2 - (tx - HOME.x) * 0.22;
    return { x: quad(HOME.x, mx, tx, k), y: quad(HOME.y - 20, my, ty, k) };
  }
  function map(c, sb, t, a) {
    if (a <= 0.01) return;
    const fam = BB.Home.familyOrder();
    c.save(); c.globalAlpha = a;
    const pop = 0.9 + 0.1 * BB.easeOutBack(clamp(sb / 26, 0, 1));
    c.translate(453, 236); c.scale(pop, pop); c.translate(-453, -236);
    c.fillStyle = 'rgba(40,24,70,0.28)'; G().rrect(36, 28, 846, 428, 34, c); c.fill();
    c.fillStyle = '#fbf0d8'; c.strokeStyle = '#c9a777'; c.lineWidth = 5;
    G().rrect(30, 18, 846, 428, 34, c); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(201,167,119,0.45)'; c.lineWidth = 2; G().rrect(42, 30, 822, 404, 26, c); c.stroke();
    // paw-print trails out of the front door
    for (let z = 0; z < 12; z++) {
      const k = clamp((sb - 24 - z * 13) / 62, 0, 1);
      if (k <= 0) continue;
      for (let i = 1; i <= 9; i++) {
        const q = i / 10;
        if (q > k) break;
        const p = trailPoint(z, q);
        c.globalAlpha = a * 0.6; BB.UI.paw(c, p.x + (i % 2 ? 4 : -4), p.y, 0.3, 0);
      }
    }
    c.globalAlpha = a;
    house(c, HOME.x, HOME.y + 22, 0.52, plain, false);
    for (let z = 0; z < 12; z++) {
      const [x, y] = SPOTS[z], k = clamp((sb - 24 - z * 13) / 62, 0, 1);
      c.fillStyle = '#fffaf0'; c.strokeStyle = k >= 1 ? '#9a8ab8' : '#d8c4a0'; c.lineWidth = 3.5;
      G().circle(x, y, 31, c); c.fill(); c.stroke();
      BB.HUD.zoneIcon(c, z, x, y - 1, 1.25);
      if (k > 0 && fam[z]) {
        // each cat pads out to its land and sits there under a little cloud
        const p = k < 1 ? trailPoint(z, BB.easeInOut(k)) : { x: x + 26, y: y + 22 };
        BB.Home.faceOf(c, fam[z], p.x, p.y, k < 1 ? 1.9 : 1.6, true);
        if (k >= 1) BB.Critters.moodCloud(c, p.x, p.y - 22, 0.9, t + z * 30, 0.95);
      }
    }
    c.restore();
  }

  BB.Intro = {
    t: 0, cat: 'marshmallow', other: 'phoebe', replay: false, ended: false, skipHint: 0,
    SHOTS, TOTAL, SKIP,
    // (the title screen paints its picture of the kingdom with these)
    art: { sky, sun, driftClouds, rainbowArc, land, house, HAPPY_SKY },

    // opts: { cat } → carries on into a new adventure; { replay } → back to the title
    enter(opts) {
      this.cat = opts.cat === 'phoebe' ? 'phoebe' : 'marshmallow';
      this.other = this.cat === 'phoebe' ? 'marshmallow' : 'phoebe';
      this.replay = !!opts.replay;
      this.t = 0; this.ended = false; this.skipHint = 0;
      // (the map and the pictures on the wall need to know who lives where)
      if (!BB.World.rooms.length) BB.World.build();
      PT().clear();
      BB.Music.play('lullaby');
    },

    finish(skipped) {
      if (this.ended) return;
      this.ended = true;
      if (skipped) S().confirm();
      BB.Input.clearAll();
      if (this.replay) BB.Main.go('title'); else BB.Main.go('play', { cat: this.cat });
    },

    // sounds, music changes and little bursts, on the tick they happen
    cue(id, st) {
      const s = S(), cat = this.cat;
      if (st === 1) BB.Voice.play('intro_' + (SHOTS.findIndex(x => x.id === id) + 1), 300);
      if (id === 'kingdom') {
        if (st === 30) s.birdSong();
        if (st === 62) s.unlock();
        if (st === 230) s.birdSong();
      } else if (id === 'family') {
        if (st === 40) s.meow(this.other);
        if (st === 150) s.meow(cat);
        if (st % 46 === 20 && st < 420) { const i = (st / 46 | 0) % 8; PT().heart(backX(i), BACK_Y - tall(BACK[i], 1.3) - 6); }
        if (st === 315) {
          s.pop(); s.sparkle();
          PT().burst('spark', POP.x, POP.y, 14, { speed: 3, life: 34, color: BB.CATS[cat].bubbleTint });
          PT().ring(POP.x, POP.y, '#ffffff', 22);
        }
        if (st === 356) s.mrrow(cat);
      } else if (id === 'nap') {
        if (st === 126) s.purr();
        if (st === 230) BB.Music.play('gloom');
      } else if (id === 'gloom') {
        if (st === 1) BB.Music.play('gloom');
        if (st === 70) s.bossGrumble();
        if (st === 150 || st === 215 || st === 290) s.squeakSad(st === 215 ? 1.3 : 0.9);
        if (st === 350) s.bossSniffle();
      } else if (id === 'wander') {
        const n = (st - 200 - 24 - 62) / 13;
        if (st >= 200 && Number.isInteger(n) && n >= 0 && n < 12) s.note([76, 74, 72, 69, 67, 64, 72, 69, 67, 64, 62, 60][n]);
      } else if (id === 'hope') {
        if (st === 1) BB.Music.play('gloom');
        if (st === 124) s.bubble(cat);
        if (st === 170) BB.Music.play('lullaby');
        if (st === 250) {
          s.pop(); s.befriend();
          PT().burst('spark', LADY.x - 10, LADY.y - 12, 20, { speed: 3.6, life: 42, color: '#fff4c2', size: 4 });
          PT().burst('star', LADY.x - 10, LADY.y - 12, 9, { speed: 2.6, life: 48, color: '#ffd84a', g: 0.03, size: 4 });
          PT().ring(LADY.x - 10, LADY.y - 12, '#ffffff', 34);
        }
        if (st === 300) s.squeakHappy(1.5);
        if (st > 250 && st < 420 && st % 24 === 0) PT().heart(LADY.x + (Math.random() - 0.5) * 50, LADY.y - 40);
      } else if (id === 'wake') {
        if (st === 1) BB.Music.play('lullaby');
        if (st === 30) s.peep();
        if (st === 138) s.squeakHappy(1.6);
        if (st === 160 || st === 204) s.note(st === 160 ? 79 : 84);
        if (st === 236) s.sparkle();
      }
    },

    update() {
      G().t++;
      const I = BB.Input, taps = I.takePointers();
      if (this.ended) return;
      this.t++;
      PT().update();
      if (this.skipHint > 0) this.skipHint--;
      if (this.t > 30) {
        for (const p of taps) {
          if (Math.hypot(p.x - SKIP.x, p.y - SKIP.y) < SKIP.r + 20) { this.finish(true); return; }
          this.skipHint = 220;
        }
        if (I.pressed.jump || I.pressed.confirm || I.pressed.bubble || I.pressed.pause || I.pressed.back) {
          if (this.skipHint > 0) { this.finish(true); return; }
          this.skipHint = 220; S().select();
        }
      }
      if (this.t >= TOTAL) { this.finish(false); return; }
      const { shot, st } = shotAt(this.t);
      if (st === 0 && !shot.soft) PT().clear();
      this.cue(shot.id, st);
    },

    // ──── the seven pictures ────
    kingdom(c, st) {
      sky(c, HAPPY_SKY);
      sun(c, 800, 90, 1, st);
      driftClouds(c, st, 1, plain, 40);
      const z = 1 + st / 400 * 0.1;
      c.save(); c.translate(480, 350); c.scale(z, z); c.translate(-480, -350);
      rainbowArc(c, 470, 404, 404, 13, 0.9, smooth(46, 200, st));
      land(c, st, plain, true);
      // bubbles drifting up from the garden, and a couple of butterflies
      for (let i = 0; i < 9; i++) {
        const k = ((st * 0.0035 + i / 9) % 1);
        G().bubble(480 + Math.sin(i * 2.1 + st * 0.012) * (60 + i * 16), 370 - k * 330, 4 + (i % 4) * 2.4, ['#d8b8ff', '#ffc6e6', '#ffd27a', '#a8f0c8'][i % 4], Math.sin(k * Math.PI) * 0.9, c);
      }
      for (let i = 0; i < 3; i++) {
        const bx = 250 + i * 200 + Math.sin(st * 0.013 + i * 2) * 70, by = 432 + Math.sin(st * 0.021 + i) * 26 - i * 14, f = Math.abs(Math.sin(st * 0.3 + i));
        c.fillStyle = ['#ff9ec8', '#ffd66b', '#c8a8ff'][i];
        for (const d of [-1, 1]) { G().ellipse(bx + d * 4 * f, by, 5 * f + 0.6, 6, d * 0.4, c); c.fill(); }
      }
      c.restore();
    },

    family(c, st) {
      const camX = lerp(-14, 14, st / 450);
      garden(c, st, 0, camX);
      familyHappy(c, st, this.cat, this.other, camX);
      gardenFront(c, 0, camX);
    },

    nap(c, st) {
      const z = 1 + smooth(0, 330, st) * 0.14;
      c.save(); c.translate(370, 384); c.scale(z, z); c.translate(-370, -384);
      room(c, st, 0, (cc, x, y, w, h) => viewOut(cc, x, y, w, h, st, 0, 0));
      // sunlight slanting in across the floor
      c.fillStyle = 'rgba(255,244,200,0.2)';
      c.beginPath(); c.moveTo(WIN.x, WIN.y + WIN.h); c.lineTo(WIN.x + WIN.w, WIN.y + WIN.h); c.lineTo(520, 560); c.lineTo(150, 560); c.closePath(); c.fill();
      const asleep = st >= 126;
      const yawn = Math.sin(clamp((st - 24) / 86, 0, 1) * Math.PI);
      const sq = asleep ? 1 + Math.max(0, 1 - (st - 126) / 12) * 0.12 : 1;
      const pose = asleep ? { mode: 'sleep', t: st, squash: sq } : { mode: 'sit', t: st, yawn, blink: st > 104 ? 1 : (st % 90) < 8 ? 1 : 0 };
      BB.Kittens.draw(c, this.cat, pose, BED.x - (asleep ? 0 : 12), BED.y, 5, 1);
      if (st > 170) zzz(c, NOSE.x + 6, NOSE.y - 62, st, smooth(170, 200, st));
      c.restore();
      // the afternoon grows golden and sleepy
      c.fillStyle = `rgba(255,170,90,${0.12 * smooth(120, 320, st)})`; c.fillRect(0, 0, W, H);
    },

    // (the gloom shot and the walking-away half of the next one)
    gloomGarden(c, u) {
      const k = smooth(86, 310, u), camX = lerp(14, -6, clamp(u / 660, 0, 1)), cx = cloudX(u);
      garden(c, u, k, camX);
      gloomCloud(c, cx, 118, 1.06, u);
      rain(c, cx - 300, cx + 300, 176, 520, u, smooth(60, 200, u));
      familyGloom(c, u, camX);
      gardenFront(c, k, camX);
      rain(c, cx - 320, cx + 320, 150, 540, u + 500, smooth(60, 200, u) * 0.5, 22);
    },
    gloom(c, st) { this.gloomGarden(c, st); },
    wander(c, st) {
      const m = smooth(184, 212, st);
      if (m < 1) this.gloomGarden(c, 460 + st);
      else { sky(c, GLOOM_SKY); rain(c, 0, W, -20, H, st, 0.6, 50); }
      if (m > 0) { c.fillStyle = `rgba(60,62,92,${0.45 * m})`; c.fillRect(0, 0, W, H); map(c, st - 200, st, m); }
    },

    // (the snore-bubble shot and the waking shot after it)
    bedroom(c, u) {
      const cat = this.cat, hope = smooth(250, 340, u);
      const k = lerp(0.82, 0.5, hope);
      const z = 1 + smooth(470, 740, u) * 0.26;
      c.save(); c.translate(404, 352); c.scale(z, z); c.translate(-404, -352);
      room(c, u, k, (cc, x, y, w, h) => viewOut(cc, x, y, w, h, u, 1, hope * 0.7));
      // a sunbeam finds its way in once the ladybug is happy
      if (hope > 0) {
        const beam = c.createLinearGradient(WIN.x + 60, WIN.y + 60, 330, 470);
        beam.addColorStop(0, `rgba(255,240,170,${0.34 * hope})`); beam.addColorStop(1, 'rgba(255,240,170,0)');
        c.fillStyle = beam;
        c.beginPath(); c.moveTo(WIN.x + 8, WIN.y + 30); c.lineTo(WIN.x + 170, WIN.y + WIN.h); c.lineTo(500, 490); c.lineTo(170, 490); c.closePath(); c.fill();
      }
      const ear = u >= 620 && u < 634 ? (u - 620) / 14 : u >= 664 && u < 678 ? (u - 664) / 14 : 0;
      BB.Kittens.draw(c, cat, { mode: 'sleep', t: u, ear }, BED.x, BED.y, 5, 1);
      if (u < 600) zzz(c, NOSE.x + 6, NOSE.y - 62, u, 1 - smooth(560, 600, u));
      // the ladybug: gloomy on the sill, then happy, then off to wake the kitten
      const fly = smooth(490, 598, u), mood = 1 - smooth(250, 300, u);
      const hop = u > 254 && u < 470 ? Math.abs(Math.sin((u - 254) * 0.11)) * 15 * (1 - smooth(400, 470, u)) : 0;
      const lx = quad(LADY.x, 530, 392, fly), ly = quad(LADY.y, 110, 300, fly) - hop + (fly > 0 && fly < 1 ? Math.sin(u * 0.5) * 3 : 0);
      const ls = lerp(3, 1.9, fly), landed = fly >= 1;
      if (fly > 0 && !landed) {
        c.fillStyle = 'rgba(255,255,255,0.75)';
        for (const d of [-1, 1]) { G().ellipse(lx + d * 12, ly - 22 - Math.abs(Math.sin(u * 0.9)) * 6, 14, 7, d * (0.5 + Math.sin(u * 0.9) * 0.4), c); c.fill(); }
      }
      BB.Critters.drawBug(c, 'ladybug', lx, ly + (landed ? Math.abs(Math.sin((u - 598) * 0.14)) * -5 * (1 - smooth(600, 700, u)) : 0),
        { mood, t: u, scale: ls, facing: -1, walk: 0, noShadow: fly > 0, rainbow: fly > 0 ? 0 : smooth(262, 300, u) });
      // the snore bubble: it grows, lets go and floats to the windowsill
      if (u > 44 && u < 250) {
        const grow = smooth(44, 124, u), go = smooth(124, 250, u);
        const r = 3 + 27 * grow + (go ? 0 : Math.sin(u * 0.16) * 1.8 * grow);
        const bx = go ? quad(NOSE.x + 24, 500, LADY.x - 22, go) : NOSE.x + r * 0.8;
        const by = go ? quad(NOSE.y - 6, 160, LADY.y - 14, go) + Math.sin(u * 0.1) * 4 : NOSE.y - r * 0.2;
        G().drawGlow(bx, by, r * 2.4, '#ffffff', 0.45, c);
        G().bubble(bx, by, r, BB.CATS[cat].bubbleTint, 1, c);
        c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 2; G().circle(bx, by, r, c); c.stroke();
      }
      c.restore();
      // the last moments brighten towards morning
      const dawn = smooth(650, 740, u);
      if (dawn > 0) { c.fillStyle = `rgba(255,246,214,${0.5 * dawn})`; c.fillRect(0, 0, W, H); }
    },
    hope(c, st) { this.bedroom(c, st); },
    wake(c, st) { this.bedroom(c, 450 + st); },

    draw(c) {
      const t = Math.min(this.t, TOTAL - 0.01);
      const { i, shot, st } = shotAt(t);
      c.save();
      this[shot.id](c, st);
      PT().draw(c, { x: 0, y: 0 });
      // a soft storybook edge
      const v = c.createRadialGradient(W / 2, H / 2, H * 0.5, W / 2, H / 2, H * 1.05);
      v.addColorStop(0, 'rgba(40,24,70,0)'); v.addColorStop(1, 'rgba(40,24,70,0.34)');
      c.fillStyle = v; c.fillRect(0, 0, W, H);
      // one picture fades into the next
      const next = SHOTS[i + 1];
      let f = 0;
      if (i > 0 && !shot.soft) f = 1 - st / FADE;
      if (next && !next.soft) f = Math.max(f, (st - (shot.len - FADE)) / FADE);
      if (f > 0) { c.fillStyle = `rgba(40,24,70,${clamp(f, 0, 1)})`; c.fillRect(0, 0, W, H); }
      this.caption(c, shot.text, clamp(Math.min((st - 18) / 22, (shot.len - 12 - st) / 22), 0, 1));
      for (let n = 0; n < SHOTS.length; n++) {
        c.fillStyle = n === i ? '#ffe9a0' : n < i ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.4)';
        c.strokeStyle = 'rgba(40,24,70,0.5)'; c.lineWidth = 1.5;
        G().circle(26 + n * 17, 26, n === i ? 6 : 4.2, c); c.fill(); c.stroke();
      }
      this.skipButton(c, this.t);
      c.restore();
    },

    // Words for a grown-up to read aloud; the pictures never rely on them.
    caption(c, text, a) {
      if (a <= 0) return;
      c.save(); c.globalAlpha = a;
      c.font = `800 23px ${G().FONT}`;
      const lines = [];
      let cur = '';
      for (const word of text.split(' ')) {
        const tryLine = cur ? cur + ' ' + word : word;
        if (cur && c.measureText(tryLine).width > 690) { lines.push(cur); cur = word; } else cur = tryLine;
      }
      lines.push(cur);
      const wide = Math.max(...lines.map(l => c.measureText(l).width));
      const lh = 30, bh = lines.length * lh + 20, bw = wide + 60, by = H - 22 - bh + (1 - a) * 8;
      c.fillStyle = 'rgba(38,24,66,0.62)'; c.strokeStyle = 'rgba(255,255,255,0.32)'; c.lineWidth = 2;
      G().rrect(W / 2 - bw / 2, by, bw, bh, 22, c); c.fill(); c.stroke();
      lines.forEach((l, n) => G().text(l, W / 2, by + 10 + lh / 2 + n * lh, 23, '#fff8e8', 'rgba(40,20,60,0.85)', 'center', c));
      c.restore();
    },

    skipButton(c, t) {
      const on = this.skipHint > 0 && !this.ended, { x, y, r } = SKIP;
      c.save();
      c.globalAlpha = on ? 1 : 0.62;
      c.translate(x, y);
      const k = on ? 1.14 + Math.sin(t * 0.14) * 0.05 : 1;
      c.scale(k, k);
      if (on) G().drawGlow(0, 0, 56, '#fff4c2', 0.75, c);
      c.fillStyle = on ? '#5fd48a' : 'rgba(40,26,70,0.6)'; c.strokeStyle = '#ffffff'; c.lineWidth = 3.5;
      G().circle(0, 0, r, c); c.fill(); c.stroke();
      c.fillStyle = '#ffffff';
      c.beginPath(); c.moveTo(-12, -9); c.lineTo(-1, 0); c.lineTo(-12, 9); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(-1, -9); c.lineTo(10, 0); c.lineTo(-1, 9); c.closePath(); c.fill();
      G().rrect(10, -9, 3.6, 18, 1.5, c); c.fill();
      c.restore();
      if (on) BB.UI.selectionPaw(c, x - 30, y + 30, 1.15);
    },
  };
})(window.BB);
