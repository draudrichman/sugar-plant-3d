/* The Potion Counter: the Dosage Calc demo.
   Phaser draws the shop (the townsfolk, the measuring cup, the flask, sparkles, coins);
   the order scroll, the stock bottle's label, the recipe and the keypad are HTML on top,
   both on the same 1280×720 stage, which is scaled to fit the window.
   Art comes from art/ (made by tools/slice.mjs from ChatGPT's images); anything missing is
   drawn as a stand-in, so the game always runs. */
import { SETS, steps, tidy } from './data.js';
import { createSound } from './sound.js';

const W = 1280, H = 720;
const COUNTER_TOP = 452; // the counter's back edge in bg-shop: townsfolk are hidden below it
const DOOR = { x: 186, y: 446 }; // where townsfolk come in (feet)
const SPOT = { x: 540, y: 462 }; // where a customer stands at the counter (feet)
const FOLK_H = 310; // a customer's height on screen
const CUP = { x: 612, y: 580 }; // the measuring cup's foot, on the counter
const FLASK = { x: 728, y: 580 };
// the measuring cup and flask pictures: their size on screen and where the liquid goes inside
// (in their own space: origin at the foot, y up is negative), measured from art/cup.png, flask.png
const CUP_ART = { height: 156, inner: { y0: -23, y1: -114, w0: 48, w1: 65 } };
const FLASK_ART = { height: 130, bulb: { cx: 0, cy: -38, r: 36 }, corkCut: 74 }; // corkCut: the cork's bottom, in flask.png px
// the tipped cup: where it goes to pour (its lip over the flask's neck), and that lip
const TIP = { x: 575, y: 470, angle: 40, lip: { x: FLASK.x - 2, y: 408 } };
const CUP_MAX = 30; // mL, a standard medicine cup
const PATIENCE_S = 75; // seconds a customer waits in rush hour

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

/* ---------- the stage, scaled to fit ---------- */
const stage = $('#stage');
let scale = 1;
function fit() {
  scale = Math.min(innerWidth / W, innerHeight / H);
  stage.style.transform = `translate(${(innerWidth - W * scale) / 2}px, ${(innerHeight - H * scale) / 2}px) scale(${scale})`;
}
addEventListener('resize', fit);
fit();

/* ---------- townsfolk ---------- */
const FOLK = [
  {
    key: 'frog', name: 'Sir Croakley', color: 0x6bbf59,
    hello: ['*sniff* Evening, potion-master!', 'Achoo! Pardon me!', 'Ribbit… I feel dreadful.'],
    yay: 'Ribbit! Much better!', boo: 'That’s not right… *sniff*',
  },
  {
    key: 'goblin', name: 'Granny Grubwort', color: 0x8fbf6a,
    hello: ['Hello, dearie!', 'My old bones need this, sweetie.', 'Measure carefully, dear!'],
    yay: 'Thank you, dearie!', boo: 'Hmm, check again, dear.',
  },
  {
    key: 'dragon', name: 'Little Ember', color: 0x3fb8a8,
    hello: ['Rawr! (that means please)', '*puff* My head hurts!', 'Mama says I need medicine!'],
    yay: 'Rawr-some! Thank you!', boo: 'Grr! That’s the wrong one!',
  },
];

/* ---------- state ---------- */
const S = {
  mode: 'calm', set: SETS[0], idx: 0, coins: 0, perfect: 0, served: 0, left: 0,
  order: null, folk: null, slots: {}, typed: '', tries: 0, patience: 1, busy: true, sel: null,
};
let manifest = {};
let scene = null;
const sound = createSound('audio/');

/* ================= Phaser: the shop ================= */
class Shop extends Phaser.Scene {
  constructor() { super('shop'); }

  preload() {
    const art = (k) => manifest[k];
    if (art('bg-shop')) this.load.image('bg', 'art/bg-shop.png');
    for (const f of FOLK) {
      const m = art('customer-' + f.key);
      if (m) this.load.spritesheet(f.key, `art/customer-${f.key}.png`, { frameWidth: m.fw, frameHeight: m.fh });
    }
    const c = art('cauldron');
    if (c) this.load.spritesheet('cauldron', 'art/cauldron.png', { frameWidth: c.fw, frameHeight: c.fh });
    for (const k of ['cup', 'flask', 'coin']) if (art(k)) this.load.image(k, `art/${k}.png`);
  }

  create() {
    scene = this;
    this.makeStandIns();

    // the shop
    if (this.textures.exists('bg')) {
      const bg = this.add.image(W / 2, H, 'bg').setOrigin(0.5, 1);
      bg.setScale(Math.max(W / bg.width, H / bg.height));
    } else this.add.image(0, 0, 'bg-standin').setOrigin(0);

    // the cauldron, bubbling away on the right of the counter (behind the bench)
    if (this.textures.exists('cauldron')) {
      this.anims.create({ key: 'bubble', frames: this.anims.generateFrameNumbers('cauldron', {}), frameRate: 6, repeat: -1 });
      this.cauldron = null; // bg-shop has its own cauldron; this loop is spare for now
    }

    // townsfolk stand behind the counter: everything below its edge is hidden
    this.folkLayer = this.add.container(0, 0);
    const m = this.make.graphics({ add: false });
    m.fillRect(0, 0, W, COUNTER_TOP);
    this.folkLayer.setMask(m.createGeometryMask());
    for (const f of FOLK) {
      if (!manifest['customer-' + f.key]) continue;
      const a = (k, from, to, rate, repeat) =>
        this.anims.create({ key: `${f.key}-${k}`, frames: this.anims.generateFrameNumbers(f.key, { start: from, end: to }), frameRate: rate, repeat, yoyo: k === 'idle' });
      a('idle', 0, 3, 5, -1);
      a('happy', 4, 7, 9, -1);
      a('upset', 8, 11, 7, -1);
    }

    this.buildCup();
    this.buildFlask();

    // sparkles
    this.sparks = this.add.particles(0, 0, 'spark', {
      speed: { min: 80, max: 320 }, lifespan: { min: 500, max: 1000 }, scale: { start: 0.9, end: 0 },
      rotate: { min: 0, max: 360 }, gravityY: 260, tint: [0xffe17a, 0xffffff, 0xb98bff, 0x7af0d8], emitting: false,
    }).setDepth(20);
    this.smoke = this.add.particles(0, 0, 'puff', {
      speed: { min: 20, max: 90 }, angle: { min: 230, max: 310 }, lifespan: 1400, scale: { start: 0.5, end: 1.6 },
      alpha: { start: 0.75, end: 0 }, tint: [0x7a9a5a, 0x9a7ab0, 0x6a6a6a], emitting: false,
    }).setDepth(20);

    window.__dc.ready = true;
  }

  update(_, dt) {
    if (S.mode === 'rush' && !S.busy && S.order) {
      S.patience = Math.max(0, S.patience - dt / 1000 / PATIENCE_S);
      $('#patience .bar i').style.width = `${S.patience * 100}%`;
      if (S.patience === 0) walkOut();
    }
  }

  /* stand-in textures for art that isn't made yet */
  makeStandIns() {
    const g = this.make.graphics({ add: false });
    // the shop
    g.fillGradientStyle(0x3b1f52, 0x3b1f52, 0x23123a, 0x23123a, 1).fillRect(0, 0, W, COUNTER_TOP);
    g.fillStyle(0x4a2a66).fillRect(60, 120, 180, 300).fillStyle(0x6ee0f0, 0.5).fillRoundedRect(85, 150, 130, 270, { tl: 65, tr: 65, bl: 0, br: 0 });
    for (let i = 0; i < 3; i++) {
      g.fillStyle(0x5a3418).fillRect(520, 150 + i * 100, 260, 12);
      for (let j = 0; j < 6; j++) g.fillStyle([0x6ee07a, 0x39c6b0, 0xb98bff][(i + j) % 3]).fillCircle(545 + j * 42, 132 + i * 100, 14);
    }
    g.fillStyle(0x7a4a25).fillRect(0, COUNTER_TOP, W, H - COUNTER_TOP);
    g.fillStyle(0xf2c24f).fillRect(0, COUNTER_TOP, W, 8);
    g.generateTexture('bg-standin', W, H).clear();
    // townsfolk
    for (const f of FOLK) {
      if (this.textures.exists(f.key)) continue;
      g.fillStyle(f.color).fillEllipse(130, 230, 220, 300);
      g.fillStyle(0xffffff).fillCircle(95, 150, 26).fillCircle(165, 150, 26);
      g.fillStyle(0x2a1838).fillCircle(98, 154, 12).fillCircle(162, 154, 12);
      g.lineStyle(6, 0x2a1838).beginPath().arc(130, 200, 34, 0.2, Math.PI - 0.2).strokePath();
      g.generateTexture(f.key, 260, 400).clear();
    }
    // a 4-point star and a smoke puff
    g.fillStyle(0xffffff).fillPoints([{ x: 16, y: 0 }, { x: 20, y: 12 }, { x: 32, y: 16 }, { x: 20, y: 20 }, { x: 16, y: 32 }, { x: 12, y: 20 }, { x: 0, y: 16 }, { x: 12, y: 12 }], true);
    g.generateTexture('spark', 32, 32).clear();
    g.fillStyle(0xffffff, 0.8).fillCircle(32, 32, 30);
    g.generateTexture('puff', 64, 64).clear();
    if (!this.textures.exists('coin')) {
      g.fillStyle(0xb9822a).fillCircle(24, 24, 24).fillStyle(0xf2c24f).fillCircle(24, 24, 19).fillStyle(0xfff2b0).fillCircle(18, 17, 6);
      g.generateTexture('coin', 48, 48).clear();
    }
    g.destroy();
  }

  /* the measuring cup: liquid (drawn) behind the glass, the mL marks (drawn) in front */
  buildCup() {
    const c = (this.cup = this.add.container(CUP.x, CUP.y));
    // the inside of the cup, in the container's space: bottom and top of the inside, half widths
    const art = !!manifest.cup;
    const G = (this.cupG = art ? CUP_ART.inner : { y0: -14, y1: -150, w0: 40, w1: 54 });
    this.cupLiquid = this.add.graphics();
    if (art) {
      const img = this.add.image(0, 0, 'cup').setOrigin(0.5, 1);
      img.setScale(CUP_ART.height / img.height);
      c.add(img);
      c.add(this.cupLiquid); // the glass is opaque in the picture: the liquid goes over it
    } else {
      c.add(this.cupLiquid);
      const g = this.add.graphics();
      g.fillStyle(0xdff6ff, 0.25).fillPoints([{ x: -G.w0 - 6, y: 0 }, { x: G.w0 + 6, y: 0 }, { x: G.w1 + 8, y: G.y1 - 6 }, { x: -G.w1 - 8, y: G.y1 - 6 }], true);
      g.lineStyle(4, 0xffffff, 0.85).strokePoints([{ x: -G.w1 - 8, y: G.y1 - 6 }, { x: -G.w0 - 6, y: 0 }, { x: G.w0 + 6, y: 0 }, { x: G.w1 + 8, y: G.y1 - 6 }]);
      c.add(g);
    }
    // the marks: every 5 mL, a short tick at every 2.5
    const marks = this.add.graphics();
    for (let ml = 2.5; ml <= CUP_MAX; ml += 2.5) {
      const y = G.y0 + (G.y1 - G.y0) * (ml / CUP_MAX);
      const hw = G.w0 + (G.w1 - G.w0) * (ml / CUP_MAX);
      const big = ml % 5 === 0;
      marks.lineStyle(big ? 3 : 2, 0x1d0f2c, 0.85).lineBetween(-hw + 4, y, -hw + (big ? 26 : 14), y);
      if (big) c.add(this.add.text(-hw + 30, y, String(ml), { fontFamily: 'Fredoka', fontSize: '15px', fontStyle: '700', color: '#1d0f2c' }).setOrigin(0, 0.5).setResolution(2));
    }
    c.addAt(marks, 2);
    this.cupLevel = 0;
    this.cupColor = 0x9a5ae0;
    this.drawCup();
  }

  drawCup() {
    const G = this.cupG, l = Math.min(1.08, this.cupLevel), g = this.cupLiquid;
    g.clear();
    if (l <= 0) return;
    const y = G.y0 + (G.y1 - G.y0) * Math.min(1, l), hw = G.w0 + (G.w1 - G.w0) * Math.min(1, l);
    g.fillStyle(this.cupColor, 0.85).fillPoints([{ x: -G.w0, y: G.y0 }, { x: G.w0, y: G.y0 }, { x: hw, y }, { x: -hw, y }], true);
    g.fillStyle(0xffffff, 0.35).fillEllipse(0, y, hw * 2, 8);
  }

  /** Fills (or empties) the cup to `ml` over `ms`. */
  fillCup(ml, ms = 1100) {
    return tween({ targets: this, cupLevel: ml / CUP_MAX, duration: ms, ease: 'Sine.easeInOut', onUpdate: () => this.drawCup() });
  }

  /** A ribbon of potion falling from the tipped cup's lip into the flask's neck for `ms`. */
  pourStream(ms) {
    const g = this.add.graphics().setDepth(5), t = { a: 0 };
    this.tweens.add({
      targets: t, a: 1, duration: ms, ease: 'Linear',
      onUpdate: () => {
        const w = 8 * Math.sin(Math.PI * t.a) + 2, bottom = FLASK.y - 50;
        g.clear().fillStyle(this.cupColor, 0.9);
        g.fillRoundedRect(TIP.lip.x - w / 2, TIP.lip.y, w, bottom - TIP.lip.y, w / 2);
      },
      onComplete: () => g.destroy(),
    });
  }

  /* the flask the dose is poured into and handed over */
  buildFlask() {
    const f = (this.flask = this.add.container(FLASK.x, FLASK.y).setAlpha(0));
    const art = !!manifest.flask;
    const G = (this.flaskG = art ? FLASK_ART.bulb : { cx: 0, cy: -46, r: 40 });
    this.flaskLiquid = this.add.graphics();
    const m = this.make.graphics({ add: false });
    this.flaskMask = m;
    this.flaskLiquid.setMask(m.createGeometryMask());
    if (art) {
      const img = this.add.image(0, 0, 'flask').setOrigin(0.5, 1);
      const k = FLASK_ART.height / img.height, cut = FLASK_ART.corkCut;
      img.setScale(k).setCrop(0, cut, img.width, img.height - cut);
      const cork = (this.flaskCork = this.add.image(0, 0, 'flask').setOrigin(0.5, 1).setScale(k));
      cork.setCrop(0, 0, img.width, cut + 4);
      f.add([img, this.flaskLiquid, cork]);
    } else {
      f.add(this.flaskLiquid);
      const g = this.add.graphics();
      g.fillStyle(0xdff6ff, 0.2).fillCircle(G.cx, G.cy, G.r + 5).fillRect(-12, G.cy - G.r - 50, 24, 56);
      g.lineStyle(4, 0xffffff, 0.85).strokeCircle(G.cx, G.cy, G.r + 5);
      g.fillStyle(0xa0703a).fillRect(-14, G.cy - G.r - 64, 28, 18);
      f.add(g);
    }
    this.flaskLevel = 0;
  }

  drawFlask() {
    const G = this.flaskG;
    this.flaskLiquid.clear().fillStyle(this.cupColor, 0.8).fillCircle(G.cx, G.cy, G.r);
    this.flaskLiquid.fillStyle(0xffffff, 0.3).fillEllipse(G.cx - G.r * 0.35, G.cy - G.r * 0.3, G.r * 0.5, G.r * 0.3);
    const s = this.flask.scale, top = G.cy + G.r - 2 * G.r * this.flaskLevel;
    // the mask is in world space: follow the flask
    this.flaskMask.clear().fillStyle(0xffffff).fillRect(this.flask.x - (G.r + 4) * s, this.flask.y + top * s, (2 * G.r + 8) * s, (2 * G.r + 10) * s);
  }
}

/* ---------- small helpers ---------- */
const tween = (cfg) => new Promise((r) => scene.tweens.add({ ...cfg, onComplete: r }));
const wait = (ms) => new Promise((r) => scene.time.delayedCall(ms, r));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
/** A DOM element's centre in stage space. */
function stagePoint(el) {
  const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect();
  return { x: (r.left + r.width / 2 - s.left) / scale, y: (r.top + r.height / 2 - s.top) / scale };
}
function toast(text, sub = '', no = false) {
  const t = $('#toast');
  t.hidden = true;
  void t.offsetWidth;
  t.innerHTML = text + (sub ? `<small>${sub}</small>` : '');
  t.classList.toggle('no', no);
  t.hidden = false;
}
function say(text) {
  const b = $('#bubble');
  b.hidden = true;
  void b.offsetWidth;
  b.textContent = text;
  b.hidden = !text;
}
function hint(html, kind = '') {
  const h = $('#hint');
  h.innerHTML = html;
  h.className = 'hint ' + kind;
}
const fmt = ([v, u]) => `${tidy(v)} ${u}`;

/* ================= the page transition ================= */
// A gold-rimmed iris closes over the stage, her NurseTown logo stamps in with a shine and
// sparkles, `swap` changes the screen underneath, then the iris opens again.
const WIPE_R = 760; // px: enough to cover the 1280x720 stage from its centre
const RIM = 16; // px: the gold edge of the iris
const iris = (r) => `circle(${r}px at 50% 50%)`;
let wiping = null;

function anim(sel, frames, opts) {
  return $(sel).animate(frames, { fill: 'forwards', ...opts }).finished;
}

// drop the finished animations of the last transition so they don't pile up
const wipeClear = () => $$('#wipe *').forEach((el) => el.getAnimations().forEach((a) => a.cancel()));

function wipeCover() {
  wipeClear();
  $('#wipe').classList.add('on');
  const ease = 'cubic-bezier(.65,0,.35,1)';
  const sparks = $('.wipe-sparks');
  sparks.innerHTML = '';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.random() * 0.4, d = 210 + Math.random() * 70;
    const el = document.createElement('i');
    sparks.append(el);
    const x = Math.cos(a) * d, y = Math.sin(a) * d * 0.62, s = 0.5 + Math.random() * 0.7;
    el.animate(
      [
        { opacity: 0, transform: `translate(${x * 0.55}px,${y * 0.55}px) scale(0) rotate(0deg)` },
        { opacity: 1, transform: `translate(${x * 0.9}px,${y * 0.9}px) scale(${s}) rotate(90deg)`, offset: 0.4 },
        { opacity: 0, transform: `translate(${x}px,${y}px) scale(0) rotate(180deg)` },
      ],
      { duration: 900, delay: 360 + i * 35, easing: 'ease-out', fill: 'forwards' },
    );
  }
  anim('.wipe-shine', [{ backgroundPosition: '150% 0' }, { backgroundPosition: '-50% 0' }], { duration: 750, delay: 560, easing: 'ease-in-out' });
  anim('.wipe-logo', [
    { opacity: 0, transform: 'scale(.4) rotate(-8deg)' },
    { opacity: 1, transform: 'scale(1.08) rotate(2deg)', offset: 0.65 },
    { opacity: 1, transform: 'scale(1) rotate(0deg)' },
  ], { duration: 520, delay: 260, easing: 'ease-out', fill: 'both' });
  return Promise.all([
    anim('.wipe-ring', [{ clipPath: iris(RIM) }, { clipPath: iris(WIPE_R + RIM) }], { duration: 520, easing: ease }),
    anim('.wipe-disc', [{ clipPath: iris(0) }, { clipPath: iris(WIPE_R) }], { duration: 520, easing: ease }),
  ]);
}

async function wipeReveal() {
  const ease = 'cubic-bezier(.55,0,.75,.2)';
  anim('.wipe-logo', [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.3)' }], { duration: 280, easing: 'ease-in' });
  await Promise.all([
    anim('.wipe-disc', [{ clipPath: iris(WIPE_R) }, { clipPath: iris(0) }], { duration: 520, delay: 120, easing: ease }),
    anim('.wipe-ring', [{ clipPath: iris(WIPE_R + RIM) }, { clipPath: iris(RIM) }], { duration: 520, delay: 120, easing: ease }),
  ]);
  $('#wipe').classList.remove('on', 'intro');
  wipeClear();
}

/** Close the iris, run `swap` under the logo, hold a beat, open it again. */
function wipe(swap, hold = 520) {
  if (wiping) return wiping;
  sound.play('sparkle', { vol: 0.7, delay: 0.3 });
  wiping = (async () => {
    await wipeCover();
    await swap?.();
    await new Promise((r) => setTimeout(r, hold));
    await wipeReveal();
    wiping = null;
  })();
  return wiping;
}

/* ================= the shift ================= */
async function startShift(mode) {
  if (wiping) return;
  S.mode = mode;
  S.idx = 0; S.coins = 0; S.perfect = 0; S.served = 0; S.left = 0;
  await wipe(() => {
    $('#hudCoins').textContent = '0';
    $('#title').hidden = true;
    $('#done').hidden = true;
    $('#hud').hidden = false;
    $('#hudSet').textContent = `Set ${S.set.n} · ${S.set.name}`;
    if (scene.cauldron) scene.cauldron.setVisible(true);
  });
  sound.play('bell');
  nextOrder();
}

async function nextOrder() {
  if (S.idx >= S.set.orders.length) return closeShop();
  const o = (S.order = S.set.orders[S.idx]);
  S.folk = FOLK[S.idx % FOLK.length];
  S.slots = {}; S.typed = ''; S.tries = 0; S.patience = 1; S.busy = true; S.sel = null;
  $('#hudOrder').textContent = `Order ${S.idx + 1} of ${S.set.orders.length}`;

  // the counter: her order and the stock bottle
  $('#rxDrug').textContent = o.drug;
  $('#labelDrug').textContent = o.drug;
  $('#chipWant').textContent = fmt(o.want);
  $('#chipHave').textContent = fmt(o.have);
  $('#chipVol').textContent = `${o.vol} mL`;
  $$('.chip').forEach((c) => c.classList.remove('used', 'sel'));
  $$('.slot').forEach((s) => { s.classList.remove('filled', 'target', 'bad'); s.querySelector('b').textContent = ''; });
  showTyped();
  hint('A customer is coming in…');
  $('#bench').hidden = false;

  // in they come
  sound.play('door');
  const f = S.folk;
  const sp = scene.add.sprite(DOOR.x, DOOR.y, f.key).setOrigin(0.5, 1);
  const full = FOLK_H / sp.height;
  sp.setScale(full * 0.8).setAlpha(0);
  S.sprite = sp;
  scene.folkLayer.add(sp);
  if (scene.anims.exists(`${f.key}-idle`)) sp.play(`${f.key}-idle`);
  await tween({ targets: sp, alpha: 1, duration: 300 });
  // a little walk from the door: a hop each step, growing as they come closer
  const hop = { t: 0 };
  await tween({
    targets: hop, t: 1, duration: 1500, ease: 'Sine.easeInOut',
    onUpdate: () => {
      sp.x = DOOR.x + (SPOT.x - DOOR.x) * hop.t;
      sp.y = DOOR.y + (SPOT.y - DOOR.y) * hop.t - Math.abs(Math.sin(hop.t * Math.PI * 5)) * 12;
      sp.setScale(full * (0.8 + 0.2 * hop.t));
    },
  });
  sp.y = SPOT.y;
  scene.tweens.add({ targets: sp, scaleY: sp.scaleY * 1.02, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

  say(`${pick(f.hello)} The healer ordered ${o.drug} for me.`);
  sound.play(`${f.key}-hello`, { vary: 0 });
  $('#counter').hidden = false;
  for (const el of [$('#rx'), $('#bottle')]) el.animate([{ transform: 'translateY(40px) scale(0.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.3,1.5,.6,1)' });
  sound.play('paper');
  $('#patience').hidden = S.mode !== 'rush';
  $('#patience .bar i').style.width = '100%';
  hint('Set up the recipe: tap or drag the <b>glowing numbers</b> on the order and the bottle into the right boxes.');
  S.busy = false;
  refresh();
}

/* ---------- chips → slots ---------- */
const NEED = {
  want: '<b>Want</b> is the dose the healer ordered. It’s on the order scroll.',
  have: '<b>Have</b> is the dose in the bottle. Read the bottle’s label.',
  vol: '<b>Volume</b> is how many mL hold that dose. It’s on the label too.',
};
function place(kind, slot) {
  const el = $(`.slot[data-slot="${slot}"]`);
  clearSel();
  if (kind !== slot) {
    el.classList.remove('bad');
    void el.offsetWidth;
    el.classList.add('bad');
    sound.play('nope');
    hint(`Not that box. ${NEED[slot]}`, 'no');
    return;
  }
  const o = S.order;
  S.slots[slot] = true;
  el.querySelector('b').textContent = slot === 'want' ? fmt(o.want) : slot === 'have' ? fmt(o.have) : `${o.vol} mL`;
  el.classList.remove('bad');
  el.classList.add('filled');
  $(`.chip[data-kind="${kind}"]`).classList.add('used');
  sound.play('tick');
  if (Object.keys(S.slots).length === 3) hint(`Recipe set! Now work it out and type how many <b>mL</b> to pour.`, 'ok');
  else hint('Good! Keep going.', 'ok');
  refresh();
}
function clearSel() {
  S.sel = null;
  $$('.chip').forEach((c) => c.classList.remove('sel'));
  $$('.slot').forEach((s) => s.classList.remove('target'));
}

function setupChips() {
  for (const chip of $$('.chip')) {
    chip.addEventListener('pointerdown', (e) => {
      if (S.busy || chip.classList.contains('used')) return;
      e.preventDefault();
      const kind = chip.dataset.kind;
      const start = { x: e.clientX, y: e.clientY };
      let ghost = null, over = null;
      const move = (ev) => {
        if (!ghost && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) > 8) {
          ghost = chip.cloneNode(true);
          ghost.classList.add('ghost');
          ghost.style.fontSize = `${19 * scale}px`;
          document.body.append(ghost);
        }
        if (!ghost) return;
        ghost.style.left = `${ev.clientX}px`;
        ghost.style.top = `${ev.clientY}px`;
        const hit = document.elementsFromPoint(ev.clientX, ev.clientY).find((n) => n.classList?.contains('slot'));
        if (hit !== over) { over?.classList.remove('target'); over = hit; over?.classList.add('target'); }
      };
      const up = () => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
        if (ghost) {
          ghost.remove();
          over?.classList.remove('target');
          if (over && !over.classList.contains('filled')) place(kind, over.dataset.slot);
        } else {
          // a tap: pick it up, then tap a box
          const was = S.sel === kind;
          clearSel();
          if (!was) {
            S.sel = kind;
            chip.classList.add('sel');
            $$('.slot:not(.filled)').forEach((s) => s.classList.add('target'));
            sound.play('tick', { rate: 1.3, vol: 0.5 });
          }
        }
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
    });
  }
  for (const slot of $$('.slot'))
    slot.addEventListener('click', () => {
      if (S.busy) return;
      if (S.sel && !slot.classList.contains('filled')) place(S.sel, slot.dataset.slot);
      else if (!S.sel && !slot.classList.contains('filled')) hint(`Tap a glowing number first. ${NEED[slot.dataset.slot]}`);
    });
}

/* ---------- the keypad ---------- */
function key(k) {
  if (S.busy) return;
  if (k === 'del') S.typed = S.typed.slice(0, -1);
  else if (k === '.') { if (!S.typed.includes('.') && S.typed.length < 5) S.typed = (S.typed || '0') + '.'; }
  else if (S.typed.length < 5) S.typed = S.typed === '0' ? k : S.typed + k;
  sound.play('key', { vol: 0.6 });
  showTyped();
  refresh();
}
function showTyped() {
  $('#answer b').textContent = S.typed;
  $('#answer').classList.toggle('typing', !S.busy && S.typed.length > 0);
}
function refresh() {
  const ready = Object.keys(S.slots).length === 3 && S.typed && S.typed !== '.' && !S.busy;
  $('#pour').disabled = !ready;
  $$('#keypad button').forEach((b) => (b.disabled = S.busy));
}

/* ---------- pouring ---------- */
async function pour() {
  if ($('#pour').disabled) return;
  S.busy = true;
  refresh();
  showTyped();
  const o = S.order, f = S.folk, sp = S.sprite;
  const v = parseFloat(S.typed);
  const right = Math.abs(v - o.answer) < 1e-6;
  hint('Pouring…');
  scene.cupColor = 0x9a5ae0;
  sound.play('pour');
  await scene.fillCup(Math.min(v, CUP_MAX * 1.1), 600 + 600 * Math.min(1, v / CUP_MAX));
  if (v > CUP_MAX) { scene.sparks.explode(10, CUP.x, CUP.y - 160); sound.play('splash'); }

  if (right) {
    // into the flask, sparkle, hand it over
    const fl = scene.flask;
    fl.setPosition(FLASK.x, FLASK.y).setAlpha(0).setScale(0.6);
    scene.flaskLevel = 0;
    scene.drawFlask();
    await tween({ targets: fl, alpha: 1, scale: 1, duration: 250, ease: 'Back.easeOut' });
    sound.play('glug');
    const cork = scene.flaskCork;
    if (cork) cork.setAlpha(0);
    scene.tweens.add({ targets: scene.cup, angle: TIP.angle, x: TIP.x, y: TIP.y, duration: 420, yoyo: true, hold: 650, ease: 'Sine.easeInOut' });
    await wait(380);
    scene.pourStream(700);
    await Promise.all([
      scene.fillCup(0, 650),
      tween({ targets: scene, flaskLevel: 0.85, duration: 650, onUpdate: () => scene.drawFlask() }),
    ]);
    if (cork) {
      cork.setAlpha(1).y = -40;
      await tween({ targets: cork, y: 0, duration: 260, ease: 'Bounce.easeOut' });
    }
    sound.play('sparkle');
    scene.sparks.explode(26, fl.x, fl.y - 50);
    await wait(450);
    const reward = S.tries === 0 ? 10 + (S.mode === 'rush' ? Math.ceil(S.patience * 10) : 5) : 3;
    hint(`${steps(o).join(' ')}`, 'ok');
    toast(S.tries === 0 ? 'Perfect dose!' : 'Served!', `${tidy(o.answer)} mL of ${o.drug} · +${reward} coins`);
    await tween({ targets: fl, x: sp.x + 50, y: SPOT.y - 90, scale: 0.7, duration: 600, ease: 'Sine.easeInOut', onUpdate: () => scene.drawFlask() });
    fl.setAlpha(0);
    if (scene.anims.exists(`${f.key}-happy`)) sp.play(`${f.key}-happy`);
    else scene.tweens.add({ targets: sp, y: SPOT.y - 40, duration: 180, yoyo: true, repeat: 2 });
    sound.play(`${f.key}-yay`, { vary: 0 });
    say(f.yay);
    await coins(reward, sp.x, SPOT.y - 200);
    S.served++;
    if (S.tries === 0) S.perfect++;
    await wait(700);
    await leave();
    S.idx++;
    nextOrder();
    return;
  }

  // wrong: it fizzles, they frown, a nudge (and after two misses, the worked answer)
  S.tries++;
  scene.cupColor = 0x6d6a5a;
  scene.drawCup();
  sound.play('fizzle');
  scene.smoke.explode(14, CUP.x, CUP.y - 90);
  if (scene.anims.exists(`${f.key}-upset`)) sp.play(`${f.key}-upset`);
  else scene.tweens.add({ targets: sp, angle: { from: -4, to: 4 }, duration: 90, yoyo: true, repeat: 3, onComplete: () => (sp.angle = 0) });
  say(f.boo);
  sound.play(`${f.key}-boo`, { vary: 0, delay: 0.3 });
  toast('Not quite!', `${tidy(v)} mL isn’t the dose`, true);
  if (S.mode === 'rush') S.patience = Math.max(0.05, S.patience - 0.2);
  await wait(900);
  await scene.fillCup(0, 500);
  if (scene.anims.exists(`${f.key}-idle`)) sp.play(`${f.key}-idle`);
  S.typed = '';
  showTyped();
  if (S.tries >= 2) {
    const ol = $('#workedSteps');
    ol.innerHTML = steps(o).map((s) => `<li>${s}</li>`).join('');
    $('#worked').hidden = false;
    hint(`Type <b>${tidy(o.answer)}</b> and pour it.`);
    return;
  }
  const ratio = o.want[0] / o.have[0];
  if (Math.abs(v - ratio) < 1e-6) hint(`Close! That’s Want ÷ Have. Don’t forget <b>× ${o.vol} mL</b>.`, 'no');
  else if (Math.abs(v - (o.have[0] / o.want[0]) * o.vol) < 1e-6) hint('Upside down! <b>Want</b> goes on top, <b>Have</b> underneath.', 'no');
  else hint(`Check the maths: <b>${tidy(o.want[0])} ÷ ${tidy(o.have[0])} × ${o.vol}</b>`, 'no');
  S.busy = false;
  showTyped();
  refresh();
}

/** Coins fly from (x, y) into the purse. */
async function coins(n, x, y) {
  const to = stagePoint($('.hud-coins .coin'));
  const k = Math.min(8, Math.ceil(n / 2));
  for (let i = 0; i < k; i++) {
    const c = scene.add.image(x + (Math.random() - 0.5) * 60, y, 'coin').setDepth(30);
    c.setScale(36 / c.width);
    scene.tweens.add({
      targets: c, x: to.x, y: to.y, duration: 650, delay: i * 70, ease: 'Cubic.easeIn',
      onComplete: () => {
        c.destroy();
        sound.play('coin', { vol: 0.7 });
        S.coins += i === k - 1 ? n - Math.floor(n / k) * (k - 1) : Math.floor(n / k);
        $('#hudCoins').textContent = S.coins;
        const p = $('.hud-coins');
        p.classList.remove('bump');
        void p.offsetWidth;
        p.classList.add('bump');
      },
    });
  }
  await wait(650 + k * 70);
}

async function leave() {
  const sp = S.sprite, f = S.folk;
  say('');
  $('#counter').hidden = true;
  $('#patience').hidden = true;
  if (scene.anims.exists(`${f.key}-idle`)) sp.play(`${f.key}-idle`);
  scene.tweens.killTweensOf(sp);
  const full = FOLK_H / sp.frame.height, hop = { t: 0 };
  await tween({
    targets: hop, t: 1, duration: 1300, ease: 'Sine.easeIn',
    onUpdate: () => {
      sp.x = SPOT.x + (DOOR.x - SPOT.x) * hop.t;
      sp.y = SPOT.y + (DOOR.y - SPOT.y) * hop.t - Math.abs(Math.sin(hop.t * Math.PI * 4)) * 12;
      sp.setScale(full * (1 - 0.2 * hop.t));
    },
  });
  await tween({ targets: sp, alpha: 0, duration: 250 });
  sp.destroy();
}

/* rush hour: out of patience */
async function walkOut() {
  S.busy = true;
  refresh();
  const f = S.folk;
  if (scene.anims.exists(`${f.key}-upset`)) S.sprite.play(`${f.key}-upset`);
  say('Hmph! I’ll come back later!');
  toast('Out of patience!', 'Faster next time', true);
  sound.play(`${f.key}-boo`, { vary: 0 });
  S.left++;
  await wait(1400);
  await leave();
  S.idx++;
  nextOrder();
}

async function closeShop() {
  await wipe(() => fillDone());
  sound.play('fanfare');
}

function fillDone() {
  $('#bench').hidden = true;
  $('#hud').hidden = true;
  $('#done').hidden = false;
  const n = S.set.orders.length;
  const stars = S.perfect >= n - 1 ? 3 : S.perfect >= n * 0.6 ? 2 : 1;
  $('#doneSet').textContent = `Set ${S.set.n} · ${S.set.name}`;
  $('#doneStars').innerHTML = [0, 1, 2].map((i) => `<span class="${i < stars ? 'on' : ''}">★</span>`).join('');
  $('#doneLine').textContent =
    `You served ${S.served} of ${n} customers and earned ${S.coins} coins. ` +
    `${S.perfect} perfect dose${S.perfect === 1 ? '' : 's'} on the first try.` +
    (S.left ? ` ${S.left} ran out of patience.` : '');
}

/* ================= boot ================= */
function setupUi() {
  $('#stations').innerHTML = SETS.map(
    (s) => `<li class="${s.soon ? 'soon' : 'open'}"><b>${s.n}. ${s.name}</b>${s.topic}<span>${s.soon ? 'Coming soon' : 'Open'}</span></li>`,
  ).join('');
  for (const b of $$('[data-mode]')) b.addEventListener('click', () => startShift(b.dataset.mode));
  $('#again').addEventListener('click', () => wipe(() => { $('#done').hidden = true; $('#title').hidden = false; }));
  $$('#keypad button').forEach((b) => b.addEventListener('click', () => key(b.dataset.k || b.textContent)));
  $('#pour').addEventListener('click', pour);
  $('#workedOk').addEventListener('click', () => {
    $('#worked').hidden = true;
    S.busy = false;
    showTyped();
    refresh();
  });
  addEventListener('keydown', (e) => {
    if (!$('#worked').hidden && (e.key === 'Enter' || e.key === 'Escape')) return $('#workedOk').click();
    if (/^[0-9.]$/.test(e.key)) key(e.key);
    else if (e.key === 'Backspace') key('del');
    else if (e.key === 'Enter') pour();
  });
  const mute = $('#mute');
  mute.classList.toggle('off', sound.muted);
  mute.addEventListener('click', () => { sound.setMuted(!sound.muted); mute.classList.toggle('off', sound.muted); });
  setupChips();
  // art that isn't made yet: CSS stand-ins
  if (!manifest.scroll) $('#rx').classList.add('fallback');
  if (!manifest.coin) $$('.coin').forEach((c) => c.classList.add('fallback'));
  if (!manifest.bottle) $('#bottle img').src = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 172 272"><path d="M66 20h40v40c30 14 50 40 50 80v112c0 10-8 16-18 16H34c-10 0-18-6-18-16V140c0-40 20-66 50-80z" fill="#7a4a25" stroke="#2a1838" stroke-width="6"/><rect x="60" y="4" width="52" height="26" rx="6" fill="#c89a5a" stroke="#2a1838" stroke-width="6"/><rect x="26" y="134" width="120" height="96" rx="10" fill="#f6e7c4" stroke="#2a1838" stroke-width="4"/></svg>');
}

window.__dc = {
  S, SETS,
  get scene() { return scene; },
  /** Runs the game by hand `sec` seconds (the preview pane throttles animation frames). */
  step(sec = 1) {
    const g = window.__dc.game;
    let t = g.loop.now || performance.now();
    // tweens keep their own clock (Date.now): give them a frame per step instead
    const tm = scene.tweens, own = tm.getDelta;
    tm.getDelta = () => 1000 / 60;
    for (let i = 0; i < Math.round(sec * 60); i++) { t += 1000 / 60; g.step(t, 1000 / 60); }
    tm.getDelta = own;
  },
  /** Sets the recipe and types `answer` (default: the right one). */
  solve(answer) {
    for (const k of ['want', 'have', 'vol']) if (!S.slots[k]) place(k, k);
    S.typed = String(answer ?? S.order.answer);
    showTyped();
    refresh();
  },
  pour,
  start: startShift,
  close: closeShop,
};

manifest = await fetch('art/manifest.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
await document.fonts.load('600 16px Fredoka').catch(() => null);
setupUi();
window.__dc.game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'canvas',
  width: W,
  height: H,
  transparent: false,
  backgroundColor: '#1d0f2c',
  scale: { mode: Phaser.Scale.NONE },
  scene: [Shop],
});

// the intro: the logo on the closed iris while the shop loads, then the iris opens on the title
wiping = (async () => {
  while (!window.__dc.ready) await new Promise((r) => setTimeout(r, 50));
  anim('.wipe-shine', [{ backgroundPosition: '150% 0' }, { backgroundPosition: '-50% 0' }], { duration: 750, easing: 'ease-in-out' });
  await new Promise((r) => setTimeout(r, 900));
  await wipeReveal();
  wiping = null;
})();
