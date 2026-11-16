/* The potion shop's sounds: one-shots, and under them the shop's room (shop.mp3) and a music loop
   (music.mp3), with a remembered mute. Web Audio, started on the first tap. Missing files are silent. */

const KEY = 'nt-dosage-mute';

export function createSound(base = 'audio/') {
  let ctx = null, master = null, bedGain = null, bedSrc = null, musicGain = null, musicSrc = null;
  // the beds' levels, and how far they drop while a card is read
  const ROOM = [0.55, 0.3], MUSIC = [0.34, 0.16];
  let ducked = false;
  const buffers = new Map();
  let muted = false;
  try {
    muted = localStorage.getItem(KEY) === '1';
  } catch {
    /* private window */
  }

  const load = (name) => {
    if (!buffers.has(name))
      buffers.set(
        name,
        fetch(`${base}${name}.mp3`)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
          .then((b) => ctx.decodeAudioData(b))
          .catch(() => null),
      );
    return buffers.get(name);
  };

  function start() {
    if (closed) return;
    if (ctx) return ctx.state === 'suspended' && ctx.resume();
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(ctx.destination);
    bedGain = ctx.createGain();
    bedGain.gain.value = 0;
    bedGain.connect(master);
    // the shelf's room, faded in
    load('shop').then((b) => {
      if (!b || bedSrc) return;
      bedSrc = ctx.createBufferSource();
      bedSrc.buffer = b;
      bedSrc.loop = true;
      bedSrc.connect(bedGain);
      bedSrc.start();
      bedGain.gain.setTargetAtTime(ROOM[+ducked], ctx.currentTime, 1.5);
    });
    // the lullaby, fading in slowly after it (it is the biggest file, so it comes last)
    musicGain = ctx.createGain();
    musicGain.gain.value = 0;
    musicGain.connect(master);
    load('music').then((b) => {
      if (!b || musicSrc || closed) return;
      musicSrc = ctx.createBufferSource();
      musicSrc.buffer = b;
      musicSrc.loop = true;
      musicSrc.connect(musicGain);
      musicSrc.start();
      musicGain.gain.setTargetAtTime(MUSIC[+ducked], ctx.currentTime, 2.5);
    });
    // the common ones ready before they are needed
    for (const n of ['tick', 'key', 'pour', 'coin', 'sparkle', 'nope', 'fizzle', 'door', 'paper', 'glug', 'bell', 'splash', 'fanfare',
      ...['frog', 'goblin', 'dragon'].flatMap((k) => [`${k}-hello`, `${k}-yay`, `${k}-boo`])]) load(n);
  }
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, start, { capture: true });
  let closed = false;

  /** Plays a sound now (or after `delay` seconds); `vary` detunes it a little so repeats differ. */
  function play(name, { vol = 1, delay = 0, rate = 1, vary = 0.04 } = {}) {
    if (!ctx) return;
    load(name).then((b) => {
      if (!b) return;
      const src = ctx.createBufferSource();
      src.buffer = b;
      src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary);
      const g = ctx.createGain();
      g.gain.value = vol;
      src.connect(g).connect(master);
      src.start(ctx.currentTime + delay);
    });
  }
  /** Loads a creature's voice clips ahead of its hatching. */
  const prepare = (names) => ctx && names.forEach(load);

  return {
    play,
    prepare,
    /** Hushes the room and the music under something (a card being read), or brings them back. */
    duck(on) {
      ducked = !!on;
      if (bedGain) bedGain.gain.setTargetAtTime(ROOM[+ducked], ctx.currentTime, 0.6);
      if (musicSrc) musicGain.gain.setTargetAtTime(MUSIC[+ducked], ctx.currentTime, 0.8);
    },
    get muted() {
      return muted;
    },
    setMuted(m) {
      muted = m;
      try {
        localStorage.setItem(KEY, m ? '1' : '0');
      } catch {
        /* private window */
      }
      if (master) master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.05);
    },
    /** Stops everything (the page is going away). */
    dispose() {
      closed = true;
      for (const ev of ['pointerdown', 'keydown']) removeEventListener(ev, start, { capture: true });
      ctx?.close().catch(() => null);
    },
  };
}
