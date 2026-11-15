#!/usr/bin/env node
// The opening story: a new kitten's adventure starts with it, it plays to
// the end by itself and hands over to the wake-up scene at home, one stray
// press can never skip it, and the title's storybook button plays it again
// without touching the saved adventure.
'use strict';
const assert = require('assert/strict');
const { bootGame } = require('./test-neighbourhood');

const KEY = 'bubblebug_kingdom_v2';
const tap = (g, b) => { g.BB.Input.pointers.push({ x: b.x, y: b.y }); g.tick(); };
// title → New Game → pick the kitten on that side → the story begins
function newGame(g, key) {
  g.BB.Main.set('title'); g.tick(20);
  g.tick(1, ['Enter']); g.tick(30);
  assert.equal(g.BB.Main.name, 'select');
  g.tick(1, [key]); g.tick(); g.tick(1, ['Enter']); g.tick(90);
  assert.equal(g.BB.Main.name, 'intro');
  // (a button still held from choosing the kitten is ignored for a moment)
  assert.ok(g.BB.Intro.t < 30); assert.equal(g.BB.Intro.skipHint, 0);
  g.tick(40);
}

// Left alone, the story runs its seven pictures and then the game begins
// with the chosen kitten asleep in bed.
{
  const g = bootGame(), B = g.BB, I = B.Intro;
  newGame(g, 'ArrowRight');
  assert.equal(I.cat, 'phoebe'); assert.equal(I.other, 'marshmallow'); assert.equal(I.replay, false);
  assert.equal(I.SHOTS.length, 7);
  assert.equal(I.SHOTS.reduce((n, s) => n + s.len, 0), I.TOTAL);
  assert.ok(I.TOTAL > 60 * 30 && I.TOTAL < 60 * 60, 'the story lasts between half a minute and a minute');
  assert.ok(I.SHOTS.every(s => s.text && s.len >= 240), 'every picture stays long enough to take in');
  assert.equal(B.Music.wanted, 'lullaby');
  // every picture is narrated by the game's own storyteller, and stays up
  // until its line has finished (the clip starts 0.3 s into the picture)
  const fs = require('fs'), path = require('path');
  const narrator = B.VOICE_CLIPS.story_welcome.voice;
  I.SHOTS.forEach((s, i) => {
    const clip = B.VOICE_CLIPS['intro_' + (i + 1)];
    assert.ok(clip, 'a recording for picture ' + (i + 1));
    assert.equal(clip.voice, narrator); assert.equal(clip.speaker, 'narrator');
    assert.equal(clip.text.replace(/…$/, '.'), s.text.replace(/…$/, '.'));
    const wav = fs.readFileSync(path.join(__dirname, '..', clip.file));
    const seconds = (wav.length - 44) / wav.readUInt32LE(28);
    assert.ok(0.3 + seconds + 0.4 <= s.len / 60, `picture ${i + 1} outlasts its line (${seconds.toFixed(2)} s)`);
  });
  const songs = new Set();
  for (let i = 0; i < I.TOTAL + 5 && B.Main.name === 'intro' && !B.Main.next; i++) { g.tick(); songs.add(B.Music.wanted); }
  assert.ok(I.ended && I.t >= I.TOTAL - 1, 'it plays right to the end');
  assert.deepEqual([...songs], ['lullaby', 'gloom'], 'the rainy tune comes in for the gloom cloud and goes again');
  assert.equal(B.Music.wanted, 'lullaby');
  assert.ok(B.Music.SONGS.gloom, 'the gloom tune exists');
  g.tick(40);
  assert.equal(B.Main.name, 'play'); assert.equal(B.Play.pl.cat, 'phoebe'); assert.equal(B.Play.room.id, 'hm');
  assert.ok(B.Play.intro, 'the kitten wakes up in bed straight after the story');
  assert.equal(B.Play.save.introDone, 0);
}

// One press only brings up the skip button; a second press skips. Arrow
// keys and a press long after the button has gone do nothing.
{
  const g = bootGame(), B = g.BB, I = B.Intro;
  newGame(g, 'ArrowLeft');
  assert.equal(I.cat, 'marshmallow');
  g.tick(1, ['ArrowRight']); g.tick(1, ['ArrowLeft']); g.tick(1, ['ArrowDown']); g.tick();
  assert.equal(I.skipHint, 0); assert.equal(I.ended, false);
  g.tick(1, ['Space']); g.tick();
  assert.ok(I.skipHint > 0, 'the first press shows the skip button'); assert.equal(I.ended, false);
  g.tick(260);
  assert.equal(I.skipHint, 0, 'the skip button goes away again'); assert.equal(B.Main.name, 'intro');
  g.tick(1, ['Space']); g.tick();
  assert.equal(I.ended, false, 'a press much later starts over');
  g.tick(1, ['KeyX']); g.tick(40);
  assert.equal(B.Main.name, 'play'); assert.equal(B.Play.pl.cat, 'marshmallow'); assert.ok(B.Play.intro);
}

// Touch: a tap anywhere shows the button, a tap on the button skips.
{
  const g = bootGame(), B = g.BB, I = B.Intro;
  newGame(g, 'ArrowRight');
  tap(g, { x: 400, y: 300 }); tap(g, { x: 200, y: 420 });
  assert.ok(I.skipHint > 0); assert.equal(I.ended, false);
  tap(g, I.SKIP); g.tick(40);
  assert.equal(B.Main.name, 'play');
}

// The storybook button on the title: reachable by keyboard and by touch,
// stars the saved kitten, returns to the title and never changes the save.
{
  const g = bootGame(), B = g.BB, T = B.Title, I = B.Intro;
  B.Save.data = B.Save.fresh(); B.Save.data.cat = 'phoebe'; B.Save.data.introDone = 1;
  B.Main.set('play', {}); B.Play.writeSave();
  const saved = g.storage.get(KEY);
  assert.ok(saved, 'an adventure is saved');
  B.Main.set('title'); g.tick(20);
  assert.equal(T.focus, 0);
  g.tick(1, ['ArrowLeft']); g.tick();
  assert.equal(T.focus, 3, '◀ from Continue reaches the storybook');
  g.tick(1, ['ArrowRight']); g.tick();
  assert.equal(T.focus, 0);
  g.tick(1, ['ArrowRight']); g.tick(); g.tick(1, ['ArrowLeft']); g.tick();
  assert.equal(T.focus, 0, '◀ from New Game still stops at Continue');
  g.tick(1, ['ArrowLeft']); g.tick(); g.tick(1, ['Enter']); g.tick(30);
  assert.equal(B.Main.name, 'intro'); assert.equal(I.replay, true); assert.equal(I.cat, 'phoebe');
  g.tick(40); g.tick(1, ['Enter']); g.tick(); g.tick(1, ['Enter']); g.tick(40);
  assert.equal(B.Main.name, 'title', 'the story hands back to the title');
  assert.equal(g.storage.get(KEY), saved, 'watching it leaves the adventure alone');
  assert.equal(T.hasSave, true);
  tap(g, T.sbtn()); g.tick(30);
  assert.equal(B.Main.name, 'intro'); assert.equal(I.replay, true);
  for (let i = 0; i < I.TOTAL + 60 && B.Main.name === 'intro'; i++) g.tick();
  assert.equal(B.Main.name, 'title', 'and so does watching it to the end');
  assert.equal(g.storage.get(KEY), saved);
}

// With a real canvas: both kittens' stories and the title draw at every
// moment without an error or a leaked drawing state.
let drew = '';
try {
  const { createCanvas } = require('@napi-rs/canvas');
  for (const cat of ['marshmallow', 'phoebe']) {
    const g = bootGame(createCanvas), B = g.BB;
    B.Main.set('intro', { cat, replay: true });
    for (let t = 0; t < B.Intro.TOTAL; t += 7) { B.Intro.t = t; B.Main.draw(); }
    B.Main.set('title');
    for (let t = 0; t < 400; t += 9) { g.tick(9); B.Main.draw(); }
  }
  drew = '; every moment draws for both kittens';
} catch (e) {
  if (e.code !== 'MODULE_NOT_FOUND') throw e;
}
console.log('✓ the opening story plays, hands over to the wake-up scene, needs two presses to skip and replays from the title' + drew);
