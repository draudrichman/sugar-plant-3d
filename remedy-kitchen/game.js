/* The Remedy Kitchen (demo): cook a drug's side effects into a dish, keep its contraindications
 * off the table. One recipe (Ethambutol), four prep mini-games and a table check.
 * Phaser draws the kitchen; the HTML around it is the HUD, the recipe card and the screens. */
import { RECIPES } from './data.js'
import { loadArt } from './art.js'

const $ = (s) => document.querySelector(s)
const $$ = (s) => [...document.querySelectorAll(s)]
const W = 1280, H = 720
const K = 0.5 // the art is drawn at 2x for crisp edges
const BOWL_Y = 520 // the chopping bowl's middle
// the bowl's opening on its picture (tools/slice.mjs prints it): centre and radii as shares of the picture
const HOLE = { cx: 346 / 696, cy: 126 / 520, rx: 300 / 696, ry: 94 / 520 }
const KNIFE_S = 1.1 // the chopping knife's scale
const KNIFE_DX = -70 // negative: the knife stands this far right of where it cuts (beside the line); a click slices it across
const CX = 470 // the middle of the kitchen (the recipe card takes the right)
const WIN = { x: 0.528, y: 0.641, w: 0.704, h: 0.315 } // the oven's glass window, as shares of the oven picture
const R = RECIPES[0]
const params = new URLSearchParams(location.search)
const fast = params.has('fast') // tests: cards close at once
const info = (k) => R.sides[k] || R.never[k]
const TEX = { ornaments: 'ornament', gravy: 'gravyBoat', glaze: 'glazePot' } // ingredients drawn under another picture's name

/* ---------------- little synth sounds (no files needed) ---------------- */
let ac
const audio = () => (ac ??= new (window.AudioContext || window.webkitAudioContext)())
function tone(f, d = 0.15, type = 'sine', vol = 0.12, slide = 0, at = 0) {
  if (muted) return
  const a = audio(), t = a.currentTime + at, o = a.createOscillator(), g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(f, t)
  if (slide) o.frequency.linearRampToValueAtTime(f + slide, t + d)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + d)
  o.connect(g).connect(a.destination)
  o.start(t)
  o.stop(t + d + 0.02)
}
function noise(d = 0.08, vol = 0.2, freq = 3000) {
  if (muted) return
  const a = audio(), n = Math.floor(a.sampleRate * d), buf = a.createBuffer(1, n, a.sampleRate), ch = buf.getChannelData(0)
  for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n)
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain()
  s.buffer = buf
  f.type = 'lowpass'
  f.frequency.value = freq
  g.gain.value = vol
  s.connect(f).connect(g).connect(a.destination)
  s.start()
}
/* ---------------- real sounds (ElevenLabs takes in audio/), synth as the fallback ---------------- */
const SND = {}
let muted = false
const SND_NAMES = ['chop', 'squish', 'swish', 'plop', 'perfect', 'good', 'miss', 'stamp', 'ready', 'go', 'whoosh', 'scoop', 'tag', 'hoot', 'worry', 'fanfare', 'stir', 'bin', 'splash', 'buzz', 'brush', 'sizzle', 'door', 'ding', 'flare', 'clink', 'crash', 'pour', 'jingle']
SND_NAMES.forEach(async (n) => {
  try {
    const r = await fetch(`audio/${n}.mp3`)
    if (r.ok) SND[n] = await audio().decodeAudioData(await r.arrayBuffer())
  } catch { /* no file: the synth plays instead */ }
})
/** Plays a sound file; a little random pitch keeps repeats from sounding the same. */
function snd(n, vol = 0.8, vary = 0.07, rate = 1) {
  if (muted) return true
  const b = SND[n]
  if (!b) return false
  const a = audio(), s = a.createBufferSource(), g = a.createGain()
  s.buffer = b
  s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary)
  g.gain.value = vol
  s.connect(g).connect(a.destination)
  s.start()
  return true
}
const music = new Audio('audio/music.mp3')
music.loop = true
music.volume = 0.3
function startMusic() { audio().resume(); if (!muted) music.play().catch(() => {}) }
addEventListener('pointerdown', startMusic, { once: true })

const sfx = {
  chop: () => { noise(0.05, 0.35, 2600); tone(180, 0.06, 'triangle', 0.1) },
  pop: () => tone(420, 0.12, 'sine', 0.14, 480),
  ding: () => { tone(880, 0.18, 'sine', 0.1); tone(1320, 0.3, 'sine', 0.08, 0, 0.1) },
  no: () => tone(240, 0.28, 'square', 0.05, -90),
  stir: () => noise(0.07, 0.07, 900),
  brush: () => noise(0.04, 0.04, 1800),
  sizzle: () => noise(0.7, 0.05, 6000),
  pour: () => noise(0.12, 0.05, 700),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, 0, i * 0.12)),
}

/* ---------------- the HTML around the kitchen ---------------- */
const G = { mistakes: 0, si: 0, stars: [] }
function tip(html, kind = '') {
  const el = $('#tip')
  el.innerHTML = html
  el.className = kind
  el.hidden = false
  if (kind === 'no') { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '' }
}
function renderNotepad() {
  $('#npDrug').textContent = `${R.drug}: ${R.dish}`
  const li = ([k, v]) => `<li data-k="${k}">${v.name}</li>`
  $('#npSides').innerHTML = Object.entries(R.sides).map(li).join('')
  $('#npNever').innerHTML = Object.entries(R.never).map(li).join('')
}
function tick(k) {
  const el = document.querySelector(`#notepad li[data-k="${k}"]`)
  if (!el) return
  if (!el.classList.contains('got')) el.insertAdjacentHTML('beforeend', `<small>= ${info(k).means}</small>`)
  el.classList.remove('flash')
  void el.offsetWidth
  el.classList.add('got', 'flash')
}
/** Shows what an ingredient stands for, ticks it on the recipe card; resolves when closed. */
function learn(k, note = '') {
  const never = !!R.never[k], v = info(k), c = $('#card')
  c.className = never ? 'never' : ''
  c.querySelector('.tag').textContent = never ? 'Contraindication: never serve' : 'Side effect'
  c.querySelector('.name').textContent = v.name
  c.querySelector('.means').textContent = v.means
  c.querySelector('.note').textContent = note || 'Tap to keep cooking'
  c.hidden = false
  c.style.animation = 'none'
  void c.offsetWidth
  c.style.animation = ''
  never ? sfx.no() : sfx.ding()
  tick(k)
  return new Promise((resolve) => {
    let t
    const done = () => { clearTimeout(t); c.removeEventListener('pointerdown', done); c.hidden = true; resolve() }
    t = setTimeout(done, fast ? 30 : 3200)
    setTimeout(() => c.addEventListener('pointerdown', done), fast ? 0 : 350)
  })
}
function meter(v, label = '') {
  const m = $('#meter')
  m.hidden = v == null
  if (v == null) return
  m.querySelector('i').style.width = `${Math.min(100, v * 100)}%`
  m.querySelector('span').textContent = label
}

const sleep = (ms) => new Promise((r) => setTimeout(r, fast ? Math.min(ms, 20) : ms))
/** The mini-games take the whole kitchen: the recipe card slides away, a counter stands in for it. */
function wide(on) {
  $('#stage').classList.toggle('wide', on)
  $('#notepad').classList.toggle('away', on)
  $('#rc').hidden = !on
  if (on) $('#rcCount').textContent = `${$$('#npSides li.got').length}/${Object.keys(R.sides).length}`
}
/** A "+ side effect" tag that rises from x, y and flies into the recipe counter. */
async function floaty(text, x, y) {
  const el = document.createElement('div'), rc = $('#rc')
  el.className = 'floaty'
  el.textContent = text
  $('#stage').append(el)
  el.style.left = `${x - el.offsetWidth / 2}px`
  el.style.top = `${y}px`
  const dx = rc.offsetLeft + rc.offsetWidth / 2 - x, dy = rc.offsetTop + rc.offsetHeight / 2 - y - el.offsetHeight / 2
  snd('tag', 0.6)
  await el.animate([
    { transform: 'translate(0, 0) scale(0.4)', opacity: 0 },
    { transform: 'translate(0, -70px) scale(1.12)', opacity: 1, offset: 0.25 },
    { transform: 'translate(0, -78px) scale(1)', opacity: 1, offset: 0.6 },
    { transform: `translate(${dx}px, ${dy}px) scale(0.35)`, opacity: 0.7 },
  ], { duration: fast ? 30 : 1500, easing: 'ease-in-out' }).finished
  el.remove()
  const n = $('#rcCount'), [a, b] = n.textContent.split('/').map(Number)
  n.textContent = `${a + 1}/${b}`
  rc.classList.remove('bump')
  void rc.offsetWidth
  rc.classList.add('bump')
  snd('good', 0.5, 0, 1.3)
}

/* ---------------- Nurse Olive, the mentor in the corner ---------------- */
class Mentor {
  constructor(scene, x, y) {
    this.s = scene
    this.base = K * 1.0
    this.owl = scene.add.image(x, y, 'owl').setScale(this.base).setOrigin(0.5, 0.96).setDepth(20)
    this.y = y
    this.key = 'owl'
    this.bubble = scene.add.container(x + 66, y - 232).setDepth(21).setVisible(false)
    this.bg = scene.add.graphics()
    this.text = scene.add.text(0, 0, '', { fontFamily: 'Fredoka', fontSize: '19px', fontStyle: '600', color: '#4a2a17', align: 'center', lineSpacing: 2 }).setOrigin(0.5).setResolution(2)
    this.bubble.add([this.bg, this.text])
    this.idle = scene.tweens.add({ targets: this.owl, scaleY: this.base * 1.035, duration: 850, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
    this.blinker = scene.time.addEvent({
      delay: 2700, loop: true, callback: () => {
        if (this.key !== 'owl') return
        this.owl.setTexture('owlBlink')
        scene.time.delayedCall(130, () => this.key === 'owl' && this.owl.setTexture('owl'))
      },
    })
  }
  say(text, mood, ms = 2400) {
    this.text.setText(text)
    const w = this.text.width + 40, h = this.text.height + 24
    this.bg.clear()
      .fillStyle(0x4a2a17).fillRoundedRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 22)
      .fillTriangle(-w / 2 + 14, h / 2, -w / 2 + 46, h / 2, -w / 2 + 6, h / 2 + 30)
      .fillStyle(0xfffdf6).fillRoundedRect(-w / 2, -h / 2, w, h, 18)
      .fillTriangle(-w / 2 + 19, h / 2 - 2, -w / 2 + 40, h / 2 - 2, -w / 2 + 12, h / 2 + 22)
    this.bubble.setPosition(this.owl.x - 40 + w / 2, this.y - 250 - h / 2)
    this.s.tweens.killTweensOf(this.bubble)
    this.bubble.setVisible(true).setScale(0.3).setAlpha(1)
    this.s.tweens.add({ targets: this.bubble, scale: 1, duration: 240, ease: 'Back.easeOut' })
    if (mood) this.feel(mood)
    this.hideEvt?.remove()
    this.hideEvt = this.s.time.delayedCall(ms, () => this.s.tweens.add({ targets: this.bubble, alpha: 0, duration: 200, onComplete: () => this.bubble.setVisible(false) }))
  }
  /** happy: hops and hoots; worry: wobbles. */
  feel(mood, ms = 1400, sound = true) {
    this.key = mood === 'happy' ? 'owlHappy' : 'owlWorry'
    this.owl.setTexture(this.key)
    this.s.tweens.getTweensOf(this.owl).filter((tw) => tw !== this.idle).forEach((tw) => tw.remove())
    this.owl.setY(this.y).setAngle(0)
    if (mood === 'happy') {
      this.s.tweens.add({ targets: this.owl, y: this.y - 26, duration: 150, yoyo: true, repeat: 1, ease: 'Quad.easeOut' })
      if (sound) snd('hoot', 0.45)
    } else {
      this.s.tweens.add({ targets: this.owl, angle: { from: -7, to: 7 }, duration: 110, yoyo: true, repeat: 3, onComplete: () => this.owl.setAngle(0) })
      if (sound) snd('worry', 0.45)
    }
    this.moodEvt?.remove()
    this.moodEvt = this.s.time.delayedCall(ms, () => { this.key = 'owl'; this.owl.setTexture('owl') })
  }
  destroy() {
    this.blinker.remove()
    this.hideEvt?.remove()
    this.moodEvt?.remove()
    this.idle.remove()
    this.owl.destroy()
    this.bubble.destroy()
  }
}

/* ---------------- the kitchen ---------------- */
class Kitchen extends Phaser.Scene {
  constructor() { super('kitchen') }

  create() {
    this.objs = []
    this.offs = []
    this.ready = Promise.all([loadArt(this), document.fonts.load('40px "Lilita One"'), document.fonts.load('600 20px Fredoka')]).then(() => {
      this.add.image(W / 2, H / 2, 'bg').setDisplaySize(W, H)
      this.sparks = this.add.particles(0, 0, 'star', {
        speed: { min: 160, max: 380 }, angle: { min: 200, max: 340 }, scale: { start: 0.42, end: 0 },
        lifespan: 850, gravityY: 600, rotate: { min: 0, max: 360 }, emitting: false,
      }).setDepth(30)
      this.drops = this.add.particles(0, 0, 'bit', {
        speed: { min: 120, max: 300 }, angle: { min: 220, max: 320 }, scale: { start: 0.45, end: 0.2 },
        lifespan: 600, gravityY: 900, emitting: false,
      }).setDepth(9)
      this.puffs = this.add.particles(0, 0, 'puff', {
        speedY: { min: -70, max: -30 }, speedX: { min: -20, max: 20 }, scale: { start: 0.35, end: 0.8 },
        alpha: { start: 0.8, end: 0 }, lifespan: 1200, emitting: false,
      }).setDepth(29)
    })
  }

  update(_, dt) { this.onTick?.(dt) }

  /* -- helpers -- */
  put(key, x, y, depth = 1, s = 1) {
    const o = this.add.image(x, y, key).setScale(K * s).setDepth(depth)
    this.objs.push(o)
    return o
  }
  label(x, y, text, size = 17, width = 150) {
    const t = this.add.text(x, y, text, {
      fontFamily: 'Fredoka', fontSize: `${size}px`, fontStyle: '600', color: '#4a2a17',
      stroke: '#fff8e6', strokeThickness: 6, align: 'center', wordWrap: { width },
    }).setOrigin(0.5, 0).setDepth(8).setResolution(2)
    this.objs.push(t)
    return t
  }
  gfx(depth = 2) {
    const g = this.add.graphics().setDepth(depth)
    this.objs.push(g)
    return g
  }
  listen(evt, fn) {
    this.input.on(evt, fn)
    this.offs.push(() => this.input.off(evt, fn))
  }
  tween(cfg) { return new Promise((r) => this.tweens.add({ ...cfg, onComplete: r })) }
  wait(ms) { return new Promise((r) => this.time.delayedCall(ms, r)) }
  burst(x, y, n = 14) { this.sparks.explode(n, x, y) }
  cleanup() {
    this.offs.splice(0).forEach((f) => f())
    this.onTick = null
    this.ringTick = null
    this.hitstop = 0
    this.knifeHold = 0
    this.tweens.timeScale = 1
    this.tweens.killAll()
    this.objs.splice(0).forEach((o) => o.destroy())
    this.input.enabled = true
    this.input.setDefaultCursor('default')
    meter(null)
    $('#action').hidden = true
  }
  /** Puts `o` inside the bowl drawn at x, y, scale s: it only shows through the bowl's opening (the rim is drawn
   *  over it), and it's sized to fill the opening. `drop` moves it down from the opening's middle.
   *  clip false: not cut to the opening, so a heap can pile up above the back rim (the bowl still hides its bottom). */
  inBowl(o, x, y, s, drop = 0, grow = 1.12, clip = true) {
    const src = this.textures.get('chopBowlBack').getSourceImage(), bw = src.width * K * s, bh = src.height * K * s
    const hx = x + (HOLE.cx - 0.5) * bw, hy = y + (HOLE.cy - 0.5) * bh, rx = HOLE.rx * bw
    if (clip) o.setMask(this.put('chopBowlHole', x, y, 0, s).setVisible(false).createBitmapMask())
    o.setPosition(hx, hy + drop).setScale((rx * 2 * grow) / o.width)
    return o.scale
  }
  /** Flies an object to the recipe card and removes it. */
  async toCard(o) {
    await this.tween({ targets: o, x: 1110, y: 300, scale: o.scale * 0.3, alpha: 0, duration: 550, ease: 'Cubic.easeIn' })
    o.setVisible(false)
  }

  /* ================= 1. chopping: line the knife up with each line and click ================= */
  async chop(step) {
    const X = W / 2, BY = 450
    wide(true)
    this.mentor = new Mentor(this, 118, 716)
    this.put('board', X, BY, 1, 1.12)
    this.put('chopBowlBack', 1112, BOWL_Y, 2, 0.75)
    this.heap = this.put('heapGreen', 1112, BOWL_Y, 3).setAlpha(0)
    this.heapS = this.inBowl(this.heap, 1112, BOWL_Y, 0.75, 4, 1.04, false) // the chopped heap piles up over the rim
    this.put('chopBowlRimFront', 1112, BOWL_Y, 6, 0.75) // only the near rim goes over the heap; the far rim stays behind it
    const knife = this.put('knifeCut', X + 300, 640, 12, KNIFE_S).setOrigin(0.44, 0.99).setAngle(180) // turned round: handle at the bottom, blade up
    this.knife = knife
    this.knifeY = 640
    this.input.setDefaultCursor('none') // the knife is the cursor
    let vx = 0
    // the knife hovers over the food and follows the hand left and right
    this.onTick = (dt) => {
      if (this.hitstop > 0) {
        this.hitstop -= dt
        if (this.hitstop <= 0) { this.tweens.timeScale = 1; this.afterStop?.(); this.afterStop = null }
        return
      }
      this.aimTick?.(dt)
      if (this.knifeHold) return // mid-chop: the chop's tween moves the knife
      const p = this.input.activePointer
      if (p.x || p.y) {
        const nx = knife.x + (p.x - KNIFE_DX - knife.x) * Math.min(1, dt * 0.03)
        vx = vx * 0.7 + (nx - knife.x) * 0.3
        knife.x = nx
        knife.y = this.knifeY + Math.sin(this.time.now / 240) * 4
        knife.angle = 180 + Phaser.Math.Clamp(vx * 1.1, -12, 12)
      }
    }
    $('#tip').hidden = true
    await this.banner(G.si + 1, step.title)
    await this.meet(step.items, "Let's chop!")
    const stats = { perfect: 0, great: 0, good: 0, miss: 0, combo: 0, best: 0, cuts: 0 }
    for (const [n, k] of step.items.entries()) await this.chopOne(k, n, stats, X, BY)
    await this.grade({ ...stats, line: `Perfect ${stats.perfect} · Great ${stats.great} · Good ${stats.good} · Off the line ${stats.miss} · Best combo ${stats.best}` })
    this.mentor.destroy()
    wide(false)
    for (const [i, k] of step.items.entries()) setTimeout(() => tick(k), 450 + i * 300)
    await this.wait(fast ? 50 : 900)
  }

  async chopOne(k, n, stats, X, BY) {
    const knife = this.knife
    const s = 1.25
    const src = this.textures.get(k).getSourceImage(), tw = src.width, th = src.height
    const dw = tw * K * s, dh = th * K * s, y0 = BY - 12
    const fr = k === 'stuffing' ? [0.2, 0.4, 0.6, 0.8] : [0.22, 0.41, 0.6, 0.79]
    const tint = k === 'stuffing' ? [0x7fbf4f, 0xb9e07a, 0x5d9a36] : [0xf08fa0, 0xffc7cf, 0xd96a80]
    const inside = k === 'stuffing' ? { fill: 0xd6ee98, fleck: 0x6aa63a } : { fill: 0xffd6de, fleck: 0xf08fa0 }
    const juicy = k === 'stuffing'
    const bits = this.add.particles(0, 0, 'bit', {
      speed: { min: 220, max: 520 }, angle: { min: 205, max: 335 }, scale: { start: 0.55, end: 0.25 },
      lifespan: 750, gravityY: 1100, rotate: { min: 0, max: 360 }, tint, emitting: false,
    }).setDepth(9)
    this.objs.push(bits)
    // the ingredient, made of pieces from the start: each piece is a little container (its picture + its cut faces)
    const c = this.add.container(X, y0 - 440).setDepth(4)
    this.objs.push(c)
    const bounds = [0, ...fr.map((f) => Math.round(f * tw)), tw]
    const pieces = bounds.slice(0, -1).map((b, i) => {
      const w = bounds[i + 1] - b, pk = `${k}-piece${i}`
      if (!this.textures.exists(pk)) {
        const ct = this.textures.createCanvas(pk, w, th)
        ct.context.drawImage(src, b, 0, w, th, 0, 0, w, th)
        ct.refresh()
      }
      const pc = this.add.container(-dw / 2 + ((b + w / 2) / tw) * dw, 0)
      pc.add(this.add.image(0, 0, pk).setScale(K * s))
      pc.halfW = (w / 2) * K * s
      c.add(pc)
      return pc
    })
    // how tall the food is where a line crosses it (for the cut face)
    const spanAt = (f) => {
      const px = Math.min(tw - 1, Math.round(f * tw))
      let top = -1, bot = -1
      for (let y = 0; y < th; y++) if (this.textures.getPixelAlpha(px, y, k) > 140) { if (top < 0) top = y; bot = y }
      return top < 0 ? [-dh / 3, dh / 3] : [(top / th - 0.5) * dh + 6, (bot / th - 0.5) * dh - 6]
    }
    const face = (pc, side, f) => {
      const [t, b] = spanAt(f), g = this.add.graphics(), x = side * pc.halfW
      g.fillStyle(0x4a2a17).fillEllipse(x, (t + b) / 2, 20, b - t + 6)
      g.fillStyle(inside.fill).fillEllipse(x, (t + b) / 2, 13, b - t - 2)
      for (let i = 0; i < 6; i++) g.fillStyle(inside.fleck).fillCircle(x + Phaser.Math.Between(-3, 3), t + 10 + ((b - t - 20) * i) / 5, 2)
      pc.add(g)
    }
    await this.tween({ targets: c, y: y0, duration: fast ? 10 : 380, ease: 'Quad.easeIn' })
    snd('plop', 0.9)
    this.puffs.explode(6, X, y0 + dh / 2 - 6)
    c.setScale(1.14, 0.76).setY(y0 + dh * 0.12)
    await this.tween({ targets: c, scaleX: 1, scaleY: 1, y: y0, duration: 420, ease: 'Back.easeOut' })
    this.knifeY = y0 - dh / 2 - 20 // the knife stands up over the food (tip just above it), beside the line

    if (n === 0) {
      this.mentor.say('Line the knife up with\nthe glowing line, then click!', null, 3800)
      await this.callout('CHOP!', '#ffd23f', 130, 300)
    } else {
      this.mentor.say('Now the knotted stomach!', null, 2200)
      await this.callout('Next!', '#ffd23f', 110, 300)
    }
    snd('go', 0.7)

    const cut = fr.map(() => false)
    const lineX = (i) => X - dw / 2 + fr[i] * dw
    const top = y0 - dh / 2 - 26, bot = y0 + dh / 2 + 18
    const g = this.gfx(8), aim = this.gfx(11)
    const PERFECT = 7, GREAT = 16, GOOD = 30
    let cur = 0, missed = 0, busy = false
    const draw = () => {
      g.clear()
      fr.forEach((_, i) => {
        if (cut[i]) return
        const x = lineX(i), on = i === cur
        // the line to cut: bold dashes with a dark edge so they show on the food and the board; the next one glows
        if (on) g.lineStyle(30, 0xffe14a, 0.35 + 0.25 * Math.sin(this.time.now / 90)).lineBetween(x, top - 8, x, bot + 8)
        for (let y = top; y < bot; y += 20) g.lineStyle(on ? 12 : 8, 0x4a2a17, on ? 0.9 : 0.45).lineBetween(x, y - 2, x, Math.min(bot, y + 14) + 2)
        for (let y = top; y < bot; y += 20) g.lineStyle(on ? 7 : 4, 0xffffff, on ? 1 : 0.75).lineBetween(x, y, x, Math.min(bot, y + 14))
      })
      // where the knife will land: green when it's lined up
      aim.clear()
      // only over the food: no guide line drawn across the bowl or the counter
      if (busy || cur >= fr.length || Math.abs(knife.x + KNIFE_DX - X) > dw / 2 + 20) return
      const d = Math.abs(knife.x + KNIFE_DX - lineX(cur)), col = d < PERFECT ? 0x4fd16a : d < GOOD ? 0xffd23f : 0xffffff
      const ax = knife.x + KNIFE_DX
      for (let y = top + 6; y < bot; y += 14) aim.lineStyle(7, 0x4a2a17, 0.6).lineBetween(ax, y - 1, ax, Math.min(bot, y + 7) + 1)
      for (let y = top + 6; y < bot; y += 14) aim.lineStyle(4, col, d < GOOD ? 1 : 0.7).lineBetween(ax, y, ax, Math.min(bot, y + 7))
    }
    this.aimTick = draw
    await new Promise((resolve) => {
      const effects = (i, grade, x) => {
        this.hitstop = grade === 'perfect' ? 85 : 55
        this.tweens.timeScale = 0
        snd('chop', 1) || sfx.chop()
        if (juicy) snd('squish', 0.55)
        snd(grade === 'perfect' ? 'perfect' : 'good', 0.4, 0.04, 1 + Math.min(stats.combo, 8) * 0.03)
        this.cameras.main.shake(grade === 'perfect' ? 150 : 90, grade === 'perfect' ? 0.008 : 0.004)
        this.afterStop = () => {
          const flash = this.add.rectangle(x, y0, 8, dh + 60, 0xffffff).setDepth(10)
          this.objs.push(flash)
          this.tweens.add({ targets: flash, scaleX: 4, alpha: 0, duration: 220, ease: 'Quad.easeOut' })
          bits.explode(grade === 'perfect' ? 18 : 11, x, y0)
          const sp = this.put('splat', x + Phaser.Math.Between(-26, 26), y0 + dh * 0.36 + Phaser.Math.Between(-8, 14), 2, 0.45 + Math.random() * 0.4)
          sp.setTint(tint[0]).setAlpha(juicy ? 0.6 : 0.4).setAngle(Phaser.Math.Between(0, 360))
          // the two sides fall apart a little and show their insides
          face(pieces[i], 1, fr[i])
          face(pieces[i + 1], -1, fr[i])
          // the uncut part on the right slides along as one block (no turning, so its joins stay hidden);
          // only the slice just cut off tips over a little
          pieces.forEach((pc, j) => this.tweens.add({
            targets: pc, x: pc.x + (j > i ? 16 : -5), angle: j === i ? pc.angle + Phaser.Math.Between(-4, -2) : pc.angle,
            duration: 220, ease: 'Back.easeOut',
          }))
          c.setScale(1.04, 0.94)
          this.tweens.add({ targets: c, scaleX: 1, scaleY: 1, duration: 260, ease: 'Back.easeOut' })
          const word = { perfect: ['PERFECT!', '#ffd23f'], great: ['GREAT!', '#7fe08e'], good: ['GOOD', '#8fc4ff'] }[grade]
          this.pop(x, top - 34, word[0], word[1], grade === 'perfect' ? 50 : 42)
          if (stats.combo >= 3) this.pop(x, top + 14, `Combo x${stats.combo}`, '#fff8e6', 26)
          if (grade === 'perfect') this.burst(x, top - 30, 6)
        }
        if (grade === 'perfect' && stats.perfect === 1) this.mentor.say('Hoo! Right on the line!', 'happy', 1500)
        else if (stats.combo === 5) this.mentor.say('On a roll!', 'happy', 1400)
      }
      const chopAt = (x, forced) => {
        if (busy || cur >= fr.length) return
        const d = forced ? 0 : Math.abs(x - lineX(cur))
        const grade = forced ?? (d < PERFECT ? 'perfect' : d < GREAT ? 'great' : d < GOOD ? 'good' : 'miss')
        busy = true
        stats.cuts++
        this.knifeHold = 1
        knife.setAngle(180)
        const i = cur
        if (grade === 'miss') {
          stats.miss++
          stats.combo = 0
          missed++
        } else {
          stats[grade]++
          stats.best = Math.max(stats.best, ++stats.combo)
          cut[i] = true
          cur++
        }
        // down it comes
        this.tweens.add({
          targets: knife, x, y: this.knifeY + 26, duration: fast ? 10 : 70, ease: 'Quad.easeIn',
          onComplete: () => {
            if (grade === 'miss') {
              snd('miss', 0.7) || sfx.no()
              this.cameras.main.shake(80, 0.003)
              this.pop(x, top - 34, 'Off the line!', '#fff8e6', 34)
              if (missed === 1) this.mentor.say('Watch the guide turn green,\nthen click!', 'worry', 2600)
            } else effects(i, grade, lineX(i))
            this.time.delayedCall(fast ? 10 : 150, () => this.tweens.add({
              targets: knife, x: x - KNIFE_DX, y: this.knifeY, duration: fast ? 10 : 170, ease: 'Quad.easeOut',
              onComplete: () => {
                this.knifeHold = 0
                busy = false
                if (cur >= fr.length) { g.clear(); aim.clear(); this.aimTick = null; resolve() }
              },
            }))
          },
        })
      }
      this.listen('pointerdown', () => chopAt(knife.x + KNIFE_DX))
      this.chopHook = (grade = 'perfect') => { // tests
        const go = () => { if (cur >= fr.length) return; if (busy) return this.time.delayedCall(30, go); chopAt(lineX(cur), grade); this.time.delayedCall(30, go) }
        go()
      }
    })
    await this.wait(fast ? 20 : 420)
    if (!missed) this.mentor.say(n === 0 ? 'Lovely chopping!' : 'Beautiful!', 'happy', 1500)
    // the pieces become chunks that hop into the bowl, then the side effect flies to the recipe card
    snd('scoop', 0.7)
    const chunkKey = `${k}Chunk`
    pieces.forEach((pc, j) => {
      const wx = c.x + pc.x, wy = c.y
      pc.setVisible(false)
      for (let m = 0; m < 2; m++) {
        const o = this.put(chunkKey, wx + (m ? 18 : -18), wy + Phaser.Math.Between(-10, 10), 7, 0.62).setAngle(Phaser.Math.Between(-30, 30))
        const ex = 1112 + Phaser.Math.Between(-60, 60), ey = BOWL_Y - 50 + Phaser.Math.Between(-6, 10), sc = o.scale
        const a0 = o.angle, spin = ((j + m) % 2 ? 1 : -1) * (360 + Phaser.Math.Between(-30, 30))
        this.tweens.addCounter({
          from: 0, to: 1, duration: 480, delay: j * 90 + m * 45, ease: 'Sine.easeInOut',
          onUpdate: (tw) => {
            const v = tw.getValue()
            o.setPosition(wx + (ex - wx) * v, wy + (ey - wy) * v - Math.sin(v * Math.PI) * 180).setScale(sc * (1 - 0.35 * v))
            o.angle = a0 + spin * v
          },
          onComplete: () => { o.setVisible(false); snd('plop', 0.35, 0.15, 1.2) },
        })
      }
    })
    await this.wait(fast ? 50 : pieces.length * 90 + 560)
    // the bowl fills up
    const heap = this.heap
    heap.setTexture(n === 0 ? 'heapGreen' : 'heapMix').setAlpha(1).setScale(this.heapS * 1.1, this.heapS * 0.88)
    this.tweens.add({ targets: heap, scaleX: this.heapS, scaleY: this.heapS, duration: 320, ease: 'Back.easeOut' })
    this.puffs.explode(4, 1112, BOWL_Y - 98)
    await floaty(`+ ${info(k).means}`, 1112, BOWL_Y - 128)
  }

  /* -- shared flash-game pieces -- */
  /** The step's banner sweeping across. */
  async banner(num, title) {
    $('#wipeNum').textContent = `Step ${num}`
    $('#wipeTitle').textContent = title
    const w = $('#wipe'), band = w.querySelector('.band')
    w.hidden = false
    band.style.animation = 'none'
    void band.offsetWidth
    band.style.animation = ''
    snd('whoosh', 0.7)
    await sleep(1500)
    w.hidden = true
  }
  /** Meet the step's ingredients (and what they stand for) before playing. */
  meet(items, go, head = 'Get ready to chop', note = 'Each ingredient is a <b>side effect</b>. Remember what it means!') {
    $('#intro .panel > small').textContent = head
    $('#intro .panel > p').innerHTML = note
    $('#introChips').className = `chips${items.length > 2 ? ' many' : ''}`
    $('#introChips').innerHTML = items.map((k) => {
      const never = !!R.never[k]
      return `<div class="chip${never ? ' never' : ''}">${never ? '<i>Never serve it!</i>' : ''}<img src="${this.textures.get(TEX[k] ?? k).getSourceImage().src}" alt=""><b>${info(k).name}</b><span class="eq">= ${info(k).means}</span></div>`
    }).join('')
    $('#introGo').textContent = go
    $('#intro').hidden = false
    snd('tag', 0.5)
    return new Promise((resolve) => {
      const done = () => { $('#intro').hidden = true; snd('good', 0.6); resolve() }
      $('#introGo').onclick = done
      if (fast) done()
    })
  }
  /** A big word in the middle: Ready… CHOP! */
  async callout(text, color, size, hold) {
    const t = this.add.text(W / 2, 290, text, { fontFamily: 'Lilita One', fontSize: `${size}px`, color, stroke: '#4a2a17', strokeThickness: 16 })
      .setOrigin(0.5).setDepth(26).setScale(0).setAngle(-12).setResolution(2).setShadow(0, 9, '#4a2a17', 0, true, true)
    this.objs.push(t)
    await this.tween({ targets: t, scale: 1, angle: -4, duration: fast ? 10 : 260, ease: 'Back.easeOut' })
    await this.wait(fast ? 10 : hold)
    await this.tween({ targets: t, scale: 1.5, alpha: 0, duration: fast ? 10 : 180, ease: 'Quad.easeIn' })
    t.setVisible(false)
  }
  /** A word that pops up and floats away: PERFECT! */
  pop(x, y, text, color, size) {
    const t = this.add.text(x, y, text, { fontFamily: 'Lilita One', fontSize: `${size}px`, color, stroke: '#4a2a17', strokeThickness: 9 })
      .setOrigin(0.5).setDepth(25).setScale(0.2).setResolution(2)
    this.objs.push(t)
    this.tweens.add({ targets: t, scale: 1, duration: 240, ease: 'Back.easeOut' })
    this.tweens.add({ targets: t, y: y - 56, alpha: 0, delay: 560, duration: 420, ease: 'Quad.easeIn', onComplete: () => t.setVisible(false) })
  }
  /** The step's grade, stamped. */
  async grade(st) {
    const score = st.score ?? (st.perfect * 3 + st.great * 2 + st.good) / (st.cuts * 3)
    const [cls, word, stars] = score >= 0.85 ? ['', 'PERFECT!', 3] : score >= 0.6 ? ['great', 'GREAT!', 2] : score >= 0.3 ? ['good', 'GOOD', 1] : ['oops', 'OOPS…', 0]
    G.mistakes += st.miss
    G.stars[G.si] = stars
    await this.wait(fast ? 10 : 300)
    const el = $('#grade'), stamp = $('#gradeStamp')
    stamp.className = `stamp ${cls}`
    stamp.textContent = word
    $('#gradeStars').innerHTML = [1, 2, 3].map((i) => `<span class="${i <= stars ? 'on' : ''}" style="animation-delay:${0.45 + i * 0.22}s">★</span>`).join('')
    $('#gradeStats').textContent = st.line ?? `Perfect ${st.perfect} · Great ${st.great} · Good ${st.good} · Miss ${st.miss} · Best combo ${st.best}`
    el.hidden = false
    stamp.style.animation = 'none'
    void stamp.offsetWidth
    stamp.style.animation = ''
    await sleep(330)
    snd('stamp', 1) || sfx.chop()
    this.cameras.main.shake(160, 0.006)
    if (stars) this.mentor.feel('happy', 1800, true)
    for (let i = 1; i <= stars; i++) setTimeout(() => snd('good', 0.6, 0, 1 + i * 0.12), (0.45 + i * 0.22) * 1000 - 330)
    await new Promise((resolve) => {
      const done = () => { el.removeEventListener('pointerdown', done); clearTimeout(tm); resolve() }
      const tm = setTimeout(done, fast ? 20 : 2800)
      setTimeout(() => el.addEventListener('pointerdown', done), 600)
    })
    el.hidden = true
  }

  /* ================= 2. mixing: pick the side effects off the belt, bin the contraindication, stir ================= */
  async stuff(step) {
    const D = step.decoy, BX = 640, BOY = 512, BIN = { x: 1104, y: 548 }, BELT = 352, RIDE = BELT - 50
    wide(true)
    $('#tip').hidden = true
    this.mentor = new Mentor(this, 118, 716)
    const back = this.put('chopBowlBack', BX, BOY, 3, 0.9)
    // the rim in two halves: a spoon in the bowl goes in front of the far half and behind the near half
    const rimBack = this.put('chopBowlRimBack', BX, BOY, 6, 0.9)
    const front = this.put('chopBowlRimFront', BX, BOY, 8, 0.9)
    const OPEN = { x: BX, y: BOY - back.displayHeight * 0.31, rx: back.displayWidth * 0.4, ry: back.displayHeight * 0.12 }
    const bin = this.put('bin', BIN.x, BIN.y, 6, 1)
    const binScale = bin.scale
    // the belt: a striped band that runs along the back of the counter
    if (!this.textures.exists('belt')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false })
      g.fillStyle(0xfff3e0).fillRect(0, 0, 48, 26).fillStyle(0xe94f4f).fillPoints([{ x: 0, y: 0 }, { x: 18, y: 0 }, { x: 34, y: 26 }, { x: 16, y: 26 }], true)
      g.fillStyle(0xe94f4f).fillPoints([{ x: 42, y: 0 }, { x: 48, y: 0 }, { x: 48, y: 10 }], true).fillPoints([{ x: 0, y: 16 }, { x: 0, y: 26 }, { x: 6, y: 26 }], true)
      g.generateTexture('belt', 48, 26)
      g.destroy()
    }
    const frame = this.gfx(2)
    frame.fillStyle(0x8c5428).fillRect(0, BELT + 22, W, 22).lineStyle(4, 0x4a2a17).strokeRect(-4, BELT + 22, W + 8, 22)
    for (let x = 30; x < W; x += 80) frame.fillStyle(0xf6c445).fillCircle(x, BELT + 33, 4)
    const belt = this.add.tileSprite(W / 2, BELT + 11, W, 26, 'belt').setDepth(2)
    this.objs.push(belt)
    frame.lineStyle(4, 0x4a2a17).strokeRect(-4, BELT - 2, W + 8, 26)
    // the order ticket: two of each side effect
    const need = Object.fromEntries(step.items.map((k) => [k, 2])), got = Object.fromEntries(step.items.map((k) => [k, 0]))
    const tk = this.gfx(10)
    tk.fillStyle(0x4a2a17).fillRoundedRect(640 - 214, 112, 428, 70, 14).fillStyle(0xfffdf6).fillRoundedRect(640 - 210, 116, 420, 62, 11)
    const slots = {}
    step.items.forEach((k, i) => {
      const sx = 640 + (i - 1) * 140
      this.put(k, sx - 28, 147, 11, 0.36)
      slots[k] = this.add.text(sx + 26, 147, '0/2', { fontFamily: 'Lilita One', fontSize: '30px', color: '#4a2a17' }).setOrigin(0.5).setDepth(11).setResolution(2)
      this.objs.push(slots[k])
    })
    // the batter: a pool inside the bowl that rises with each ingredient and smooths out as it's stirred
    const batter = this.gfx(5), chunks = []
    // the batter fills the bowl's opening, under the rim
    const lumpy = this.put('batterLumpy', OPEN.x, OPEN.y, 4).setAlpha(0), smoothImg = this.put('batterSmooth', OPEN.x, OPEN.y, 4).setAlpha(0)
    const lumpyW = this.inBowl(lumpy, BX, BOY, 0.9, 10) * lumpy.width // keep this width when the picture changes
    this.inBowl(smoothImg, BX, BOY, 0.9, 10)
    this.inBowl(batter, BX, BOY, 0.9)
    batter.setPosition(0, 0).setScale(1)
    const src = this.textures.get('chopBowlBack').getSourceImage()
    const HX = BX + (HOLE.cx - 0.5) * src.width * K * 0.9, HY = BOY + (HOLE.cy - 0.5) * src.height * K * 0.9
    const HRX = HOLE.rx * src.width * K * 0.9, HRY = HOLE.ry * src.height * K * 0.9
    let level = 0, smooth = 0, swirl = 0
    const COLOR = { toes: 0xf0705f, fingers: 0x3f9ff0, nerves: 0xf39a55 }
    const drawBatter = () => {
      batter.clear()
      if (!level) { lumpy.setAlpha(0); smoothImg.setAlpha(0); return }
      // the painted pool rises and widens with each ingredient; stirring fades lumpy into smooth
      // it fills in as the ingredients go in; stirring fades the smooth batter in over the lumpy one
      const fill = Math.min(1, 0.45 + level), sm = smooth, cy = HY, rx = HRX * 0.85, ry = HRY * 0.85, bx = HX
      // the lumpy picture shows just the ingredients that are in so far (batterLumpy has all three)
      const inK = { toes: 'T', fingers: 'F', nerves: 'N' }, have = step.items.filter((k) => got[k] > 0).map((k) => inK[k] ?? '').join('')
      const key = have.length >= 3 || !this.textures.exists(`batter${have}`) ? 'batterLumpy' : `batter${have}`
      if (lumpy.texture.key !== key) lumpy.setTexture(key).setScale(lumpyW / lumpy.width)
      lumpy.setAlpha(fill)
      smoothImg.setAlpha(sm * fill)
      batter.lineStyle(4, 0xfff0d0, 0.12 + sm * 0.25)
      for (let i = 0; i < 3; i++) {
        const a0 = swirl * 1.3 + i * 2.1
        batter.beginPath()
        for (let t = 0; t <= 1.0001; t += 0.1) {
          const a = a0 + t * 2.2, r = 0.25 + t * 0.6
          const x = bx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r
          t ? batter.lineTo(x, y) : batter.moveTo(x, y)
        }
        batter.strokePath()
      }
    }
    const st = { good: 0, caught: 0, bad: 0, missed: 0, wasted: 0, sync: 0, stirT: 0, combo: 0 }

    await this.banner(G.si + 1, step.title)
    await this.meet([...step.items, D], "Let's mix!", 'Get ready to mix',
      'Grab the <b>side effects</b> off the belt and drop them in the bowl. Toss the <b class="no">contraindication</b> in the bin!')

    // ---- part 1: the belt
    let queue = Phaser.Utils.Array.Shuffle([...step.items, ...step.items, D, D, D])
    if (queue[0] === D) queue.push(queue.shift())
    const riding = new Set()
    let speed = 165, spawnT = 600, gapT = 1500, partDone = false
    const spawn = (k) => {
      const o = this.put(k, -100, RIDE, 6, 0.95).setInteractive({ draggable: true, useHandCursor: true })
      o.k = k
      o.ride = true
      o.ph = Math.random() * 6
      o.base = o.scale
      riding.add(o)
    }
    const toBelt = (o) => {
      o.ride = true
      o.setDepth(6)
      this.tweens.add({ targets: o, y: RIDE, scale: o.base, duration: 260, ease: 'Bounce.easeOut' })
    }
    const binIt = (o, then) => {
      this.tweens.addCounter({
        from: 0, to: 1, duration: 380, ease: 'Sine.easeIn',
        onUpdate: (tw) => {
          const v = tw.getValue(), sx = o.sx, sy = o.sy
          o.setPosition(sx + (BIN.x - sx) * v, sy + (BIN.y - 70 - sy) * v - Math.sin(v * Math.PI) * 120).setScale(o.base * (1 - 0.5 * v))
          o.angle += 8
        },
        onComplete: () => {
          o.setVisible(false)
          snd('bin', 0.8) || sfx.pop()
          bin.setScale(binScale * 1.12, binScale * 0.88)
          this.tweens.add({ targets: bin, scaleX: binScale, scaleY: binScale, duration: 320, ease: 'Back.easeOut' })
          then?.()
        },
      })
    }
    const doneCheck = () => { if (step.items.every((k) => got[k] >= need[k])) partDone = true }
    const intoBowl = (o) => {
      riding.delete(o)
      o.disableInteractive()
      if (o.k === D) {
        st.bad++
        st.combo = 0
        snd('buzz', 0.7) || sfx.no()
        this.cameras.main.shake(220, 0.007)
        front.setTint(0xff9a8a)
        rimBack.setTint(0xff9a8a)
        back.setTint(0xff9a8a)
        this.time.delayedCall(320, () => { front.clearTint(); rimBack.clearTint(); back.clearTint() })
        this.pop(OPEN.x, OPEN.y - 100, 'NEVER!', '#ff6b5b', 54)
        if (st.bad === 1) this.mentor.say('That eye is already damaged:\npreexisting optic neuritis!\nNever cook it. Bin it!', 'worry', 4200)
        else this.mentor.feel('worry')
        // it springs back out and into the bin
        o.sx = o.x; o.sy = o.y
        binIt(o)
        return
      }
      if (got[o.k] >= need[o.k]) {
        this.pop(o.x, o.y - 70, 'We have enough!', '#fff8e6', 28)
        riding.add(o)
        o.setInteractive({ draggable: true, useHandCursor: true })
        return toBelt(o)
      }
      got[o.k]++
      st.good++
      st.combo++
      this.tweens.add({
        targets: o, x: OPEN.x + Phaser.Math.Between(-40, 40), y: OPEN.y + 4, scale: o.base * 0.55, duration: 200, ease: 'Quad.easeIn',
        onComplete: () => {
          o.setDepth(5)
          snd('splash', 0.8) || sfx.pop()
          this.tweens.add({ targets: o, y: o.y + 26, alpha: 0, duration: 260 })
          for (let i = 0; i < 3; i++) chunks.push({ a: Math.random() * 6.3, r: 0.2 + Math.random() * 0.65, c: COLOR[o.k] ?? 0xffffff })
          level = Math.min(1, level + 1 / 6)
          drawBatter()
          this.drops.particleTint = COLOR[o.k] ?? 0xffffff
          this.drops.explode(10, OPEN.x, OPEN.y)
          ;[back, rimBack, front].forEach((b) => { b.setScale(b.scale * 1.05, b.scale * 0.93); this.tweens.add({ targets: b, scaleX: 0.9 * K, scaleY: 0.9 * K, duration: 300, ease: 'Back.easeOut' }) })
        },
      })
      const full = got[o.k] === need[o.k]
      slots[o.k].setText(full ? '✓' : `${got[o.k]}/2`).setColor(full ? '#3d8a4d' : '#4a2a17').setScale(1.5)
      this.tweens.add({ targets: slots[o.k], scale: 1, duration: 300, ease: 'Back.easeOut' })
      this.pop(OPEN.x, OPEN.y - 100, st.combo >= 3 ? `Combo x${st.combo}` : '+1', '#7fe08e', 40)
      snd('good', 0.45, 0, 1 + Math.min(st.combo, 8) * 0.04)
      if (full) floaty(`+ ${info(o.k).means}`, OPEN.x, OPEN.y - 150)
      if (st.good === 1) this.mentor.say('Yum! Keep them coming!', 'happy', 1600)
      doneCheck()
    }
    const intoBin = (o) => {
      riding.delete(o)
      o.disableInteractive()
      o.sx = o.x; o.sy = o.y
      binIt(o)
      if (o.k === D) {
        st.caught++
        st.combo++
        this.pop(BIN.x, BIN.y - 170, 'GOOD CATCH!', '#ffd23f', 40)
        this.burst(BIN.x, BIN.y - 120, 10)
        snd('perfect', 0.45)
        if (st.caught === 1) this.mentor.say('Yes! A damaged eye means\nno Ethambutol at all.', 'happy', 3000)
      } else {
        st.wasted++
        st.combo = 0
        queue.push(o.k)
        this.pop(BIN.x, BIN.y - 170, 'We need that!', '#fff8e6', 32)
        if (st.wasted === 1) this.mentor.say('That one is a side effect.\nIt goes in the bowl!', 'worry', 2600)
      }
    }
    this.listen('dragstart', (_, o) => {
      if (!riding.has(o)) return
      o.ride = false
      o.setDepth(14).setAngle(0)
      this.tweens.killTweensOf(o)
      this.tweens.add({ targets: o, scale: o.base * 1.15, duration: 120, ease: 'Back.easeOut' })
      snd('plop', 0.35, 0.1, 1.5)
    })
    this.listen('drag', (_, o, x, y) => {
      if (!riding.has(o)) return
      o.setPosition(x, y)
      const nearBin = Phaser.Math.Distance.Between(x, y, BIN.x, BIN.y - 40) < 120
      bin.setScale(binScale * (nearBin ? 1.12 : 1))
    })
    this.listen('dragend', (_, o) => {
      if (!riding.has(o)) return
      bin.setScale(binScale)
      if (Phaser.Math.Distance.Between(o.x, o.y, OPEN.x, OPEN.y) < OPEN.rx + 40) intoBowl(o)
      else if (Phaser.Math.Distance.Between(o.x, o.y, BIN.x, BIN.y - 40) < 120) intoBin(o)
      else toBelt(o)
    })
    this.onTick = (dt) => {
      belt.tilePositionX -= (speed * dt) / 1000
      if (!partDone) {
        spawnT -= dt
        if (spawnT <= 0) {
          if (!queue.length) queue = Phaser.Utils.Array.Shuffle([...step.items.filter((k) => got[k] < need[k]), D])
          spawn(queue.shift())
          spawnT = gapT
          gapT = Math.max(1050, gapT - 45)
          speed = Math.min(235, speed + 5)
        }
      }
      for (const o of riding) {
        if (!o.ride) continue
        o.x += (speed * dt) / 1000
        o.y = RIDE + Math.sin(this.time.now / 160 + o.ph) * 3
        o.angle = Math.sin(this.time.now / 300 + o.ph) * 4
        if (o.x > W + 100) {
          riding.delete(o)
          o.setVisible(false)
          if (o.k !== D && got[o.k] < need[o.k] && !partDone) {
            st.missed++
            st.combo = 0
            queue.push(o.k)
            if (st.missed === 1) this.mentor.say("Don't worry, it'll\ncome round again!", null, 2200)
          }
        }
      }
    }
    this.mentor.say('Drag the side effects\ninto the bowl!', null, 3000)
    await this.callout('GO!', '#ffd23f', 130, 300)
    snd('go', 0.7)
    await new Promise((resolve) => {
      const wait = () => (partDone ? resolve() : this.time.delayedCall(100, wait))
      wait()
      this.stuffHook = () => { step.items.forEach((k) => { got[k] = need[k]; slots[k].setText('✓').setColor('#3d8a4d') }); st.good = 6; level = 1; drawBatter(); partDone = true } // tests
    })
    // clear the belt
    for (const o of riding) { o.disableInteractive(); this.tweens.add({ targets: o, x: W + 140, duration: 500, ease: 'Quad.easeIn' }) }
    riding.clear()
    this.mentor.say('All in! Now stir it smooth.', 'happy', 1800)
    await this.wait(fast ? 20 : 900)

    // ---- part 2: stir with the star
    const cx = OPEN.x, cy = OPEN.y + 4, rx = OPEN.rx * 0.62, ry = OPEN.ry * 0.7
    const spoon = this.put('spoon', cx + rx, cy, 7, 0.62).setOrigin(0.5, 0.84)
    const star = this.add.image(cx, cy - ry, 'star').setDepth(9).setScale(0.9)
    this.objs.push(star)
    let s = -Math.PI / 2, sa = 0, sync = 0, idle = 0, nextQuarter = s + Math.PI / 2, hinted = false
    this.mentor.say('Stir round with the star!\nKeep your spoon on it.', null, 3200)
    await this.callout('STIR!', '#ffd23f', 120, 300)
    snd('go', 0.7)
    meter(0, 'Mixing')
    await new Promise((resolve) => {
      this.onTick = (dt) => {
        belt.tilePositionX -= (speed * dt) / 2000
        const p = this.input.activePointer
        s += ((Math.PI * 2) / 2600) * dt
        star.setPosition(cx + Math.cos(s) * rx, cy + Math.sin(s) * ry - 6)
        star.angle += dt * 0.25
        if (p.isDown) { sa = Math.atan2((p.y - cy) * 2.4, p.x - cx); idle = 0 } else idle += dt
        spoon.setPosition(cx + Math.cos(sa) * rx, cy + Math.sin(sa) * ry).setAngle(Math.cos(sa) * 16)
        spoon.setDepth(7) // between the rim's far half (6) and near half (8)
        let d = sa - s
        d = Math.atan2(Math.sin(d), Math.cos(d))
        const inSync = p.isDown && Math.abs(d) < 0.7
        st.stirT += dt
        if (inSync) {
          st.sync += dt
          sync = Math.min(1, sync + dt / 4200)
          swirl += dt * 0.0024
          star.setScale(1.15)
          if (Math.random() < dt / 90) this.sparks.emitParticleAt(star.x, star.y, 1)
        } else {
          sync = Math.max(0, sync - dt / 16000)
          star.setScale(0.9)
        }
        if (s >= nextQuarter) { nextQuarter += Math.PI / 2; if (inSync) snd('stir', 0.4) || sfx.stir() }
        smooth = sync
        drawBatter()
        meter(sync, 'Mixing')
        if (idle > 2600 && !hinted && sync < 0.1) { hinted = true; this.mentor.say('Hold and drag the spoon\nround the bowl!', null, 2600) }
        if (sync >= 1) resolve()
      }
      this.stirHook = () => { sync = 1; st.sync = st.stirT = 1; resolve() } // tests
    })
    this.onTick = null
    meter(1, 'Mixing')
    snd('good', 0.7)
    this.burst(cx, cy - 20, 16)
    this.mentor.say('Smooth as fresh snow!', 'happy', 1600)
    await this.wait(fast ? 20 : 700)
    meter(null)

    const partA = Phaser.Math.Clamp((st.good - st.missed * 0.4 - st.wasted * 0.6 - st.bad * 1.5 + st.caught * 0.4) / 6, 0, 1)
    const partB = Phaser.Math.Clamp((st.sync / Math.max(1, st.stirT)) * 1.5, 0, 1)
    await this.grade({
      score: partA * 0.65 + partB * 0.35, miss: st.bad,
      line: `Good catches ${st.caught} · Into the bowl by mistake ${st.bad} · Missed ${st.missed} · Stirring ${Math.round(partB * 100)}%`,
    })
    this.mentor.destroy()
    wide(false)
    for (const [i, k] of [...step.items, D].entries()) setTimeout(() => tick(k), 450 + i * 260)
    await this.wait(fast ? 50 : 1300)
  }

  /* ================= 3. roasting: paint the glaze on, then keep the oven in the green ================= */
  async roast(step) {
    const RX = 640, RY = 476, RS = 1.5, POT = { x: 985, y: 540 }
    wide(true)
    $('#tip').hidden = true
    this.mentor = new Mentor(this, 118, 716)
    const tray = this.put('pan', RX, RY + 66, 2, 1.5)
    const raw = this.put('roastRaw', RX, RY, 3, RS)
    const rw = Math.round(raw.displayWidth), rh = Math.round(raw.displayHeight)
    const maskImg = this.put('roastRaw', RX, RY, 3, RS).setVisible(false)
    const rt = this.add.renderTexture(RX, RY, rw, rh).setDepth(4).setAlpha(0.92)
    this.objs.push(rt)
    rt.setMask(maskImg.createBitmapMask())
    const cooked = this.put('roastCooked', RX, RY, 5, RS).setAlpha(0)
    const burnt = this.put('roastBurnt', RX, RY, 6, RS).setAlpha(0)
    const roastParts = [raw, maskImg, cooked, burnt]
    const pot = this.put('glazePot', POT.x, POT.y, 3, 1.5)
    const brush = this.put('brush', RX + 260, RY - 60, 12, 1.1).setOrigin(0.07, 0.5).setAngle(-28).setVisible(false)
    // the glaze dabs: a few lumpy, uneven blobs of one flat red, picked at random and turned every dab
    const GLAZE = 0xd23a2c
    for (let b = 0; b < 4; b++) {
      if (this.textures.exists(`glazeBlob${b}`)) continue
      const g = this.make.graphics({ x: 0, y: 0, add: false }), pts = [], N = 18
      const ph = [Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3]
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2
        const r = 22 * (0.82 + 0.16 * Math.sin(a * 2 + ph[0]) + 0.12 * Math.sin(a * 3 + ph[1]) + 0.07 * Math.sin(a * 5 + ph[2]))
        pts.push({ x: 36 + Math.cos(a) * r * 1.15, y: 36 + Math.sin(a) * r * 0.9 })
      }
      g.fillStyle(GLAZE).fillPoints(pts, true, true)
      g.generateTexture(`glazeBlob${b}`, 72, 72)
      g.destroy()
    }
    const blobs = [0, 1, 2, 3].map((b) => this.make.image({ key: `glazeBlob${b}`, add: false }))
    const blobAt = () => Phaser.Utils.Array.GetRandom(blobs).setAngle(Phaser.Math.Between(0, 359)).setScale(Phaser.Math.FloatBetween(0.85, 1.2))
    const load = this.gfx(13)
    // the roast's surface as dots (from the picture's own outline): the glaze covers them
    const src = this.textures.get('roastRaw').getSourceImage(), sw = src.width, sh = src.height
    const left = []
    for (let y = 8; y < sh; y += 14) for (let x = 8; x < sw; x += 14) {
      if (this.textures.getPixelAlpha(x, y, 'roastRaw') > 80) left.push([(x / sw) * rw, (y / sh) * rh])
    }
    const total = left.length
    const st = { glazeT: 0, dips: 0, zone: 0, heatT: 0, burnt: 0 }

    await this.banner(G.si + 1, step.title)
    await this.meet(step.items, "Let's roast!", 'Get ready to roast',
      'Paint the <b>side effect</b> all over the roast, then roast it just right!')

    // ---- part 1: paint on the glaze
    let ink = 1, lastP = null, strokeN = 0, painting = false, said = {}
    const drawLoad = () => {
      load.clear()
      const x = brush.x + 34, y = brush.y - 56
      load.fillStyle(0x4a2a17).fillRoundedRect(x - 4, y - 4, 68, 18, 9)
      load.fillStyle(0xfff3e0).fillRoundedRect(x, y, 60, 10, 5)
      if (ink > 0.02) load.fillStyle(ink < 0.25 ? 0xff9a3a : 0xd8352c).fillRoundedRect(x, y, 60 * ink, 10, 5)
    }
    const stampAt = (x, y) => {
      const lx = x - (RX - rw / 2), ly = y - (RY - rh / 2)
      if (lx < -20 || lx > rw + 20 || ly < -20 || ly > rh + 20) return false
      rt.draw(blobAt(), lx, ly)
      ink = Math.max(0, ink - 0.0035)
      for (let i = left.length - 1; i >= 0; i--) if ((left[i][0] - lx) ** 2 + (left[i][1] - ly) ** 2 < 17 * 17) left.splice(i, 1)
      return true
    }
    const dip = () => {
      if (ink > 0.9) return
      ink = 1
      st.dips++
      snd('splash', 0.7) || sfx.pop()
      this.drops.particleTint = 0xd8352c
      this.drops.explode(8, POT.x, POT.y - 40)
      pot.setScale(K * 1.5 * 1.08, K * 1.5 * 0.92)
      this.tweens.add({ targets: pot, scaleX: K * 1.5, scaleY: K * 1.5, duration: 280, ease: 'Back.easeOut' })
    }
    this.mentor.say('Hold and paint the bumpy\nred glaze all over!', null, 3200)
    await this.callout('GLAZE!', '#ff6b5b', 120, 300)
    snd('go', 0.7)
    brush.setVisible(true)
    this.input.setDefaultCursor('none') // the brush is the cursor
    meter(0, 'Glaze')
    await new Promise((resolve) => {
      this.onTick = (dt) => {
        st.glazeT += dt
        const p = this.input.activePointer
        if (p.x || p.y) {
          brush.x += (p.x - brush.x) * 0.6
          brush.y += (p.y - brush.y) * 0.6
        }
        if (Phaser.Math.Distance.Between(brush.x, brush.y, POT.x, POT.y - 36) < 70) dip()
        if (p.isDown && ink > 0.01) {
          const from = lastP ?? { x: brush.x, y: brush.y }
          const dist = Phaser.Math.Distance.Between(from.x, from.y, brush.x, brush.y), n = Math.max(1, Math.ceil(dist / 9))
          let hit = false
          for (let i = 1; i <= n; i++) hit = stampAt(from.x + ((brush.x - from.x) * i) / n, from.y + ((brush.y - from.y) * i) / n) || hit
          lastP = { x: brush.x, y: brush.y }
          if (hit) {
            if (!painting || (strokeN += dist) > 140) { strokeN = 0; snd('brush', 0.45, 0.12) || sfx.brush() }
            painting = true
            brush.angle = -28 + Math.sin(this.time.now / 60) * 6
            if (Math.random() < dt / 120) { this.drops.particleTint = 0xd8352c; this.drops.emitParticleAt(brush.x, brush.y, 1) }
          } else painting = false
        } else {
          lastP = null
          painting = false
          brush.angle = -28
        }
        if (p.isDown && ink <= 0.01 && !said.dry) { said.dry = true; this.mentor.say('Out of glaze!\nDip the brush in the pot.', 'worry', 2600) }
        if (ink > 0.5) said.dry = false
        drawLoad()
        const cover = 1 - left.length / total
        meter(cover / 0.985, 'Glaze')
        if (cover > 0.35 && !said.a) { said.a = true; this.pop(RX - 120, RY - 120, 'Bumpy!', '#ff8a7a', 40); snd('good', 0.4, 0, 1.1) }
        if (cover > 0.7 && !said.b) { said.b = true; this.pop(RX + 120, RY - 120, 'Itchy!', '#ff8a7a', 40); snd('good', 0.4, 0, 1.25) }
        if (cover >= 0.985) resolve() // all of it painted (the last specks fill in)
      }
      this.glazeHook = resolve // tests
    })
    this.onTick = null
    this.input.setDefaultCursor('default')
    load.clear()
    rt.fill(GLAZE) // the coat is even all over (the paint only shows on the roast)
    meter(1, 'Glaze')
    snd('perfect', 0.5)
    this.burst(RX, RY - 50, 18)
    this.tweens.add({ targets: brush, x: RX + 420, y: RY - 200, alpha: 0, angle: 20, duration: 400, ease: 'Quad.easeIn' })
    this.mentor.say('Red bumpy glaze =\nrash and itching!', 'happy', 2600)
    await floaty(`+ ${info('glaze').means}`, RX, RY - 150)
    meter(null)

    // ---- part 2: the oven
    const OX = 590, OY = 380, OS = 1
    const oven = this.put('oven', OX, H + 300, 1, OS)
    const ow = oven.displayWidth, oh = oven.displayHeight
    const win = { x: OX + (WIN.x - 0.5) * ow, y: OY + (WIN.y - 0.5) * oh, w: WIN.w * ow, h: WIN.h * oh }
    await Promise.all([
      this.tween({ targets: pot, x: W + 200, duration: 400, ease: 'Quad.easeIn' }),
      this.tween({ targets: oven, y: OY, duration: 600, ease: 'Back.easeOut' }),
    ])
    snd('plop', 0.6, 0, 0.6)
    // the roast and its tray slide in through the window
    // a bit smaller and higher than the window allows, so the roast and its tray sit well inside the oven
    const f = Math.min((win.w * 0.62) / rw, (win.h * 0.56) / rh)
    const iy = win.y - win.h * 0.06
    await new Promise((r) => this.tweens.addCounter({
      from: 0, to: 1, duration: 650, ease: 'Cubic.easeInOut', onComplete: r,
      onUpdate: (tw) => {
        const v = tw.getValue(), k = 1 + (f - 1) * v, x = RX + (win.x - RX) * v, y = RY + (iy - RY) * v
        roastParts.forEach((o) => o.setPosition(x, y).setScale(K * RS * k))
        rt.setPosition(x, y).setScale(k)
        tray.setPosition(x, y + 66 * k).setScale(K * 1.5 * k)
      },
    }))
    ;[tray, ...roastParts].forEach((o) => o.setDepth(o.depth + 1))
    rt.setDepth(5)
    // the glass: a warm glow that follows the heat, and a couple of reflections
    // (rounded corners, like the oven's window)
    const glow = this.gfx(9).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0)
    glow.fillStyle(0xff8a2a).fillRoundedRect(win.x - win.w / 2, win.y - win.h / 2, win.w, win.h, Math.min(win.w, win.h) * 0.1)
    const glass = this.gfx(10)
    glass.fillStyle(0xffffff, 0.14)
      .fillPoints([{ x: win.x - win.w * 0.42, y: win.y + win.h * 0.42 }, { x: win.x - win.w * 0.2, y: win.y - win.h * 0.42 }, { x: win.x - win.w * 0.08, y: win.y - win.h * 0.42 }, { x: win.x - win.w * 0.3, y: win.y + win.h * 0.42 }], true)
      .fillPoints([{ x: win.x - win.w * 0.24, y: win.y + win.h * 0.42 }, { x: win.x - win.w * 0.02, y: win.y - win.h * 0.42 }, { x: win.x + win.w * 0.03, y: win.y - win.h * 0.42 }, { x: win.x - win.w * 0.19, y: win.y + win.h * 0.42 }], true)
    snd('door', 0.8) || sfx.chop()
    this.cameras.main.shake(140, 0.004)

    // the thermometer: hold to heat, let go to cool, keep the red in the green
    const TX = 935, TT = 168, TH = 380
    const th = this.gfx(12)
    const tlab = this.label(TX, TT + TH + 34, 'HOLD to heat', 19)
    tlab.setDepth(12)
    let temp = 0.15, cook = 0, burn = 0, zc = 0.58, flareT = 4200, sizzleT = 0, hinted = false, hot = 0, heated = false
    const HALF = 0.1
    const drawTh = (inZone) => {
      th.clear()
      th.fillStyle(0x4a2a17).fillRoundedRect(TX - 26, TT - 6, 52, TH + 12, 26).fillCircle(TX, TT + TH + 6, 40)
      th.fillStyle(0xfffdf6).fillRoundedRect(TX - 20, TT, 40, TH, 20)
      const zy = TT + TH * (1 - zc - HALF)
      th.fillStyle(inZone ? 0x7fe08e : 0xbfe8b8).fillRect(TX - 20, zy, 40, TH * HALF * 2)
      th.lineStyle(3, 0x3d8a4d).strokeRect(TX - 20, zy, 40, TH * HALF * 2)
      const hgt = TH * temp
      th.fillStyle(temp > zc + HALF ? 0xff4a2a : 0xe94f4f).fillRoundedRect(TX - 9, TT + TH - hgt, 18, hgt + 10, 9).fillCircle(TX, TT + TH + 6, 30)
      th.fillStyle(0xffffff, 0.5).fillRoundedRect(TX - 6, TT + 10, 5, TH - 30, 3)
    }
    this.mentor.say('Hold anywhere to heat up.\nKeep the red in the green!', null, 3600)
    await this.callout('ROAST!', '#ffb347', 120, 300)
    snd('go', 0.7)
    meter(0, 'Roasting')
    await new Promise((resolve) => {
      this.onTick = (dt) => {
        const p = this.input.activePointer, now = this.time.now
        st.heatT += dt
        temp = Phaser.Math.Clamp(temp + (p.isDown ? dt / 1800 : -dt / 2200), 0, 1)
        zc = 0.56 + Math.sin(now / 1900) * 0.13
        if (p.isDown) heated = true
        if (heated) flareT -= dt // no flare-ups until the player starts heating
        if (flareT <= 0) {
          flareT = Phaser.Math.Between(3600, 5600)
          temp = Math.min(1, temp + 0.2)
          snd('flare', 0.7) || sfx.sizzle()
          this.pop(win.x, win.y - win.h / 2 - 30, 'FLARE UP!', '#ffb347', 38)
          glow.setAlpha(0.35)
          this.cameras.main.shake(120, 0.003)
        }
        const inZone = Math.abs(temp - zc) <= HALF, tooHot = temp > zc + HALF
        if (inZone) { st.zone += dt; cook = Math.min(1, cook + dt / 8500) } else if (!tooHot) cook = Math.min(1, cook + dt / 40000)
        if (tooHot) {
          burn += dt / 3200
          hot += dt
          if (Math.random() < dt / 160) { this.puffs.particleTint = 0x6b5a50; this.puffs.emitParticleAt(win.x + Phaser.Math.Between(-60, 60), win.y - 20) }
          if (hot > 500 && !hinted) { hinted = true; this.mentor.say('Too hot! Let go!', 'worry', 1600) }
        } else { burn = Math.max(0, burn - dt / 7000); hot = 0 }
        if (burn >= 1) {
          st.burnt++
          burn = 0.25
          cook = Math.max(0, cook - 0.2)
          temp = 0.3
          snd('buzz', 0.7) || sfx.no()
          this.pop(win.x, win.y - 40, 'BURNT!', '#ff6b5b', 54)
          this.cameras.main.shake(220, 0.007)
          this.puffs.particleTint = 0x4a3a32
          this.puffs.explode(8, win.x, win.y - 10)
          this.mentor.say('It caught fire!\nKeep it in the green.', 'worry', 2400)
        }
        // what you see: raw → glazed and golden, darkening if it burns
        cooked.setAlpha(cook)
        rt.setAlpha(0.92 * (1 - cook))
        burnt.setAlpha(Math.min(0.85, burn * 0.85))
        const g0 = glow.alpha
        glow.setAlpha(Math.max(temp * 0.2 + Math.sin(now / 90) * 0.012, g0 - dt / 400)) // a soft warm glow, never a glare
        if (inZone && Math.random() < dt / 260) this.sparks.emitParticleAt(win.x + Phaser.Math.Between(-80, 80), win.y - 30, 1)
        sizzleT -= dt
        if (sizzleT <= 0 && temp > 0.25) { sizzleT = 2500; snd('sizzle', 0.15 + temp * 0.35, 0.03) || sfx.sizzle() }
        tlab.setText(p.isDown ? 'Heating…' : 'HOLD to heat')
        drawTh(inZone)
        meter(cook, 'Roasting')
        if (cook >= 1) resolve()
      }
      this.ovenHook = () => { cook = 1; st.zone = st.heatT = 1; resolve() } // tests
    })
    this.onTick = null
    meter(1, 'Roasting')
    cooked.setAlpha(1)
    rt.setVisible(false)
    raw.setVisible(false)
    snd('ding', 0.8) || sfx.ding()
    this.mentor.say('Ding! Golden and glazed!', 'happy', 2000)
    await this.wait(fast ? 20 : 500)
    // out it comes
    th.clear()
    ;[glow, glass, tlab].forEach((o) => o.setVisible(false))
    snd('door', 0.6, 0, 1.2)
    this.tween({ targets: burnt, alpha: 0, duration: 300 })
    await this.tween({ targets: [cooked, burnt], x: RX, y: RY - 20, scale: K * RS * 1.1, duration: 500, ease: 'Back.easeOut' })
    tray.setVisible(false)
    this.burst(RX, RY - 80, 24)
    this.puffs.particleTint = 0xffffff
    for (let i = 0; i < 6; i++) this.puffs.emitParticleAt(RX + Phaser.Math.Between(-120, 120), RY - 110)
    this.pop(RX, RY - 170, 'PERFECTLY ROASTED!', '#ffd23f', 52)
    snd('perfect', 0.6)
    this.tween({ targets: oven, y: H + 320, duration: 500, ease: 'Quad.easeIn' })
    await this.wait(fast ? 20 : 1100)
    meter(null)

    const partA = Phaser.Math.Clamp(1.25 - st.glazeT / 16000, 0, 1)
    const partB = Phaser.Math.Clamp((st.zone / Math.max(1, st.heatT)) * 1.3 - st.burnt * 0.25, 0, 1)
    await this.grade({
      score: partA * 0.4 + partB * 0.6, miss: st.burnt,
      line: `Glazed in ${(st.glazeT / 1000).toFixed(1)} s · In the green ${Math.round(Math.min(1, st.zone / Math.max(1, st.heatT)) * 100)}% · Burnt ${st.burnt}`,
    })
    this.mentor.destroy()
    wide(false)
    for (const [i, k] of step.items.entries()) setTimeout(() => tick(k), 450 + i * 260)
    await this.wait(fast ? 50 : 1100)
  }

  /* ================= 4. plating: catch the plates, drizzle the gravy, drop the ornaments ================= */
  async plate(step) {
    const [kPlates, kGravy, kOrn] = step.items, D = step.decoy
    const PX = 640, PY = 488, RS = 1.35
    wide(true)
    $('#tip').hidden = true
    this.mentor = new Mentor(this, 118, 716)
    const st = { perfect: 0, great: 0, good: 0, crash: 0, cover: 0, spill: 0, pourT: 0, hung: 0, hitQ: 0, bad: 0, skipped: 0, lost: 0 }

    await this.banner(G.si + 1, step.title)
    await this.meet([...step.items, D], "Let's plate!", 'Get ready to plate',
      'Serve up the <b>side effects</b>. Don’t let the <b class="no">contraindication</b> onto the roast!')

    // ---- part 1: catch the plates as they pass through the ring
    const RING = { x: PX, y: 455 }
    const ring = this.gfx(8), stackG = []
    let stack = 0
    const drawRing = (pulse = 0) => {
      ring.clear()
      ring.fillStyle(0xffd23f, 0.18).fillEllipse(RING.x, RING.y, 190 + pulse, 70 + pulse * 0.4)
      ring.lineStyle(12, 0x4a2a17, 0.95).strokeEllipse(RING.x, RING.y, 196 + pulse, 74 + pulse * 0.4)
      ring.lineStyle(7, 0xffd23f).strokeEllipse(RING.x, RING.y, 190 + pulse, 70 + pulse * 0.4)
    }
    drawRing()
    const stackAt = (n) => ({ x: PX, y: 585 - n * 16 })
    this.mentor.say('Tap when a plate flies\nthrough the gold ring!', null, 3200)
    await this.callout('CATCH!', '#ffd23f', 120, 300)
    snd('go', 0.7)
    const throwPlate = () => new Promise((resolve) => {
      const p = this.put('plate', -120, 290, 9, 0.32)
      // a falling throw from the top left that passes the ring at 62% and smashes on the floor if missed
      const T = 1250, tRing = T * 0.62, V = 0.62, sx = -120, ex = sx + (RING.x - sx) / V
      const arcAt = (t) => {
        const v = t / T
        const y = 290 * ((v - V) * (v - 1)) / (V * 1) + RING.y * (v * (v - 1)) / (V * (V - 1)) + 740 * (v * (v - V)) / (1 * (1 - V))
        return { x: sx + (ex - sx) * v, y }
      }
      let t = 0, done = false
      const finish = (r) => { if (done) return; done = true; this.onTick = null; offTap(); resolve(r) }
      const tap = () => {
        if (done) return
        const dtm = Math.abs(t - tRing), grade = dtm < 90 ? 'perfect' : dtm < 180 ? 'great' : dtm < 300 ? 'good' : null
        if (!grade) { this.pop(p.x, p.y - 50, 'Too soon!', '#fff8e6', 30); return }
        st[grade]++
        const to = stackAt(stack++)
        this.tweens.add({ targets: p, x: to.x, y: to.y, angle: 0, scale: K * 0.42, duration: 180, ease: 'Quad.easeOut', onComplete: () => {
          snd('clink', 0.8) || sfx.pop()
          p.setDepth(3 + stack)
          stackG.push(p)
        } })
        this.pop(RING.x, RING.y - 90, grade === 'perfect' ? 'PERFECT!' : grade === 'great' ? 'GREAT!' : 'GOOD', grade === 'perfect' ? '#ffd23f' : grade === 'great' ? '#7fe08e' : '#fff8e6', grade === 'perfect' ? 52 : 42)
        if (grade === 'perfect') { snd('perfect', 0.45); this.burst(RING.x, RING.y, 12) } else snd('good', 0.5)
        drawRing(26)
        this.time.delayedCall(140, () => drawRing())
        finish(true)
      }
      const onDown = () => tap()
      this.input.on('pointerdown', onDown)
      const offTap = () => this.input.off('pointerdown', onDown)
      this.plateTap = () => { t = tRing; tap() } // tests
      this.onTick = (dt) => {
        t += dt
        const a = arcAt(Math.min(t, T))
        p.setPosition(a.x, a.y)
        p.angle += dt * 0.5
        const near = Math.abs(t - tRing) < 300
        ring.alpha = near ? 1 : 0.75
        if (t >= T) {
          st.crash++
          p.setVisible(false)
          snd('crash', 0.7) || sfx.no()
          this.drops.particleTint = 0xffffff
          this.drops.explode(12, p.x, 700)
          this.cameras.main.shake(160, 0.005)
          this.pop(p.x, 600, 'CRASH!', '#ff6b5b', 44)
          if (st.crash === 1) this.mentor.say('Oops! Tap right as it\npasses the gold ring.', 'worry', 2600)
          finish(false)
        }
      }
    })
    while (stack < 3) { await throwPlate(); await this.wait(fast ? 10 : 380) }
    ring.clear()
    this.mentor.say('Empty plates =\nloss of appetite!', 'happy', 2600)
    await floaty(`+ ${info(kPlates).means}`, PX, 470)

    // the stack slides off, the big plate slides in, the roast lands on it
    await this.tween({ targets: stackG, x: `+=${W}`, duration: 380, ease: 'Quad.easeIn' })
    const plate = this.put('plate', -400, PY, 1, 1.3)
    await this.tween({ targets: plate, x: PX, duration: 450, ease: 'Back.easeOut' })
    snd('clink', 0.7, 0, 0.8)
    const RY = PY - 70
    const roast = this.put('roastCooked', PX, -200, 3, RS)
    await this.tween({ targets: roast, y: RY, duration: 450, ease: 'Bounce.easeOut' })
    snd('plop', 0.8, 0, 0.7) || sfx.pop()
    this.cameras.main.shake(120, 0.004)

    // ---- part 2: drizzle the red-green gravy along the dotted line
    const rw = roast.displayWidth, rh = roast.displayHeight
    const path = []
    const zig = [[-0.4, -0.05], [-0.22, -0.3], [-0.05, 0.02], [0.12, -0.32], [0.3, -0.02], [0.42, -0.24]]
    for (let i = 0; i < zig.length - 1; i++) {
      const [ax, ay] = zig[i], [bx, by] = zig[i + 1]
      for (let s = 0; s < 1; s += 0.2) path.push({ x: PX + (ax + (bx - ax) * s) * rw, y: RY + (ay + (by - ay) * s) * rh, on: false })
    }
    path.push({ x: PX + zig[zig.length - 1][0] * rw, y: RY + zig[zig.length - 1][1] * rh, on: false })
    const dots = this.gfx(6)
    const drawDots = () => {
      dots.clear()
      for (const d of path) if (!d.on) dots.fillStyle(0xfff8e6, 0.95).fillCircle(d.x, d.y, 6).lineStyle(3, 0x4a2a17).strokeCircle(d.x, d.y, 6)
    }
    drawDots()
    // the drizzle: one flowing ribbon of flat colour, in long red and green runs, a little see-through like the glaze
    const GRAVY = [0xc8352b, 0x3f9a4a]
    const drip = this.add.renderTexture(0, 0, W, H).setOrigin(0).setDepth(5).setAlpha(0.85)
    this.objs.push(drip)
    // lumpy blobs (white, tinted when drawn), laid closely along the path: a thick drizzle with soft, uneven edges
    for (let b = 0; b < 5; b++) {
      if (this.textures.exists(`gravyBlob${b}`)) continue
      const g = this.make.graphics({ x: 0, y: 0, add: false }), pts = [], N = 20
      const ph = [Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3]
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2, r = 20 * (0.8 + 0.18 * Math.sin(a * 2 + ph[0]) + 0.12 * Math.sin(a * 3 + ph[1]) + 0.08 * Math.sin(a * 5 + ph[2]))
        pts.push({ x: 32 + Math.cos(a) * r, y: 32 + Math.sin(a) * r * 0.85 })
      }
      g.fillStyle(0xffffff).fillPoints(pts, true, true)
      g.generateTexture(`gravyBlob${b}`, 64, 64)
      g.destroy()
    }
    const gblobs = [0, 1, 2, 3, 4].map((b) => this.make.image({ key: `gravyBlob${b}`, add: false }))
    const ribbon = (a, b, color, w) => {
      const dist = Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y), n = Math.max(1, Math.ceil(dist / 6))
      const nx = -(b.y - a.y) / (dist || 1), ny = (b.x - a.x) / (dist || 1)
      for (let i = 1; i <= n; i++) {
        const x = a.x + ((b.x - a.x) * i) / n, y = a.y + ((b.y - a.y) * i) / n
        const s = (w / 36) * Phaser.Math.FloatBetween(0.8, 1.25), o = Phaser.Math.FloatBetween(-0.18, 0.18) * w
        drip.draw(Phaser.Utils.Array.GetRandom(gblobs).setTint(color).setScale(s).setAngle(Phaser.Math.Between(0, 359)), x + nx * o, y + ny * o)
        // now and then a little run of gravy to one side
        if (Math.random() < 0.06) {
          const side = Math.random() < 0.5 ? -1 : 1
          drip.draw(Phaser.Utils.Array.GetRandom(gblobs).setTint(color).setScale(s * 0.45).setAngle(Phaser.Math.Between(0, 359)), x + nx * side * w * 0.55, y + ny * side * w * 0.55)
        }
      }
    }
    // where the gravy will land: a ring on the dish under the spout (a cross when it's off the dish)
    const mark = this.gfx(12)
    const boat = this.put('gravyBoat', PX + 250, RY - 160, 14, 1.25).setOrigin(0.03, 0.24).setVisible(false)
    const stream = this.gfx(13)
    this.mentor.say('Hold to pour. Drizzle the\ngravy along the dots!', null, 3400)
    await this.callout('DRIZZLE!', '#7fe08e', 110, 300)
    snd('go', 0.7)
    boat.setVisible(true)
    this.input.setDefaultCursor('none')
    meter(0, 'Gravy')
    let alt = 0, pourSnd = 0, spillHint = false, lastT = null, offHint = false
    // gravy only pours over the plate (or the roast on it); anywhere else the boat tips back up
    const pw = plate.displayWidth, ph = plate.displayHeight, rsrc = this.textures.get('roastCooked').getSourceImage()
    const overDish = (x, y) => {
      if (((x - PX) / (pw * 0.47)) ** 2 + ((y - PY) / (ph * 0.44)) ** 2 <= 1) return true
      const u = (x - roast.x) / roast.displayWidth + 0.5, v = (y - roast.y) / roast.displayHeight + 0.5
      return u >= 0 && u < 1 && v >= 0 && v < 1 && this.textures.getPixelAlpha(Math.floor(u * rsrc.width), Math.floor(v * rsrc.height), 'roastCooked') > 100
    }
    await new Promise((resolve) => {
      this.onTick = (dt) => {
        const p = this.input.activePointer
        const tx = p.x || PX, ty = p.y || RY - 40
        // the spout pours down onto the point under the hand
        boat.setPosition(boat.x + (tx - 6 - boat.x) * 0.5, boat.y + (ty - 120 - boat.y) * 0.5)
        stream.clear()
        const onDish = overDish(tx, ty)
        if (p.isDown && !onDish && !offHint) { offHint = true; this.mentor.say('Pour it onto\nthe plate!', null, 1800) }
        // the landing sign
        mark.clear()
        if (onDish) {
          const near = path.some((d) => !d.on && Phaser.Math.Distance.Between(d.x, d.y, tx, ty) < 26)
          mark.lineStyle(7, 0x4a2a17, 0.7).strokeEllipse(tx, ty, 40, 18)
          mark.lineStyle(4, near ? 0x7fe08e : 0xfff8e6).strokeEllipse(tx, ty, 40, 18)
          mark.fillStyle(near ? 0x7fe08e : 0xfff8e6).fillCircle(tx, ty, 3)
        } else {
          mark.lineStyle(7, 0x4a2a17, 0.7).lineBetween(tx - 10, ty - 10, tx + 10, ty + 10).lineBetween(tx - 10, ty + 10, tx + 10, ty - 10)
          mark.lineStyle(4, 0xff8a7a).lineBetween(tx - 10, ty - 10, tx + 10, ty + 10).lineBetween(tx - 10, ty + 10, tx + 10, ty - 10)
        }
        if (p.isDown && onDish) {
          st.pourT += dt
          boat.angle += (-32 - boat.angle) * 0.3
          const sx = boat.x + 4, sy = boat.y + 8
          const col = GRAVY[Math.floor(st.pourT / 420) % 2], w = 30 + Math.sin(this.time.now / 110) * 5
          alt = Math.floor(st.pourT / 420) % 2
          stream.lineStyle(14, col, 0.95).lineBetween(sx, sy, tx, ty)
          ribbon(lastT ?? { x: tx, y: ty }, { x: tx, y: ty }, col, w)
          lastT = { x: tx, y: ty }
          let onPath = false
          for (const d of path) if (Phaser.Math.Distance.Between(d.x, d.y, tx, ty) < 26) { onPath = true; if (!d.on) { d.on = true; snd('good', 0.25, 0, 1.4 + path.filter((q) => q.on).length * 0.015) } }
          if (!onPath) {
            st.spill += dt
            if (st.spill > 900 && !spillHint) { spillHint = true; this.mentor.say('Keep the gravy\non the dots!', 'worry', 2200) }
          }
          pourSnd -= dt
          if (pourSnd <= 0) { pourSnd = 1900; snd('pour', 0.45, 0.04) || sfx.pour() }
          if (Math.random() < dt / 140) { this.drops.particleTint = alt % 2 ? 0x3f8f4a : 0xc8322b; this.drops.emitParticleAt(tx, ty, 1) }
        } else {
          lastT = null
          boat.angle += (0 - boat.angle) * 0.3
        }
        drawDots()
        const cover = path.filter((d) => d.on).length / path.length
        meter(cover / 0.9, 'Gravy')
        if (cover >= 0.9) resolve()
      }
      this.gravyHook = () => { path.forEach((d) => (d.on = true)); resolve() } // tests
    })
    this.onTick = null
    stream.clear()
    dots.clear()
    mark.clear()
    this.input.setDefaultCursor('default')
    st.cover = 1
    // finish the zigzag along the dots, in the same red and green runs
    path.forEach((d, i) => { if (i) ribbon(path[i - 1], d, GRAVY[Math.floor(i / 3) % 2], 28) })
    meter(1, 'Gravy')
    snd('perfect', 0.5)
    this.burst(PX, RY - 40, 16)
    this.tweens.add({ targets: boat, x: W + 200, y: RY - 260, angle: 20, duration: 450, ease: 'Quad.easeIn' })
    this.mentor.say('Red and green look the same?\nColor vision impairment!', 'happy', 3000)
    await floaty(`+ ${info(kGravy).means}`, PX, RY - 160)
    meter(null)

    // ---- part 3: drop the swinging ornaments onto the glowing spots; let the present swing past
    const spots = [[-0.27, -0.2], [0, -0.36], [0.27, -0.2]].map(([fx, fy]) => ({ x: PX + fx * rw, y: RY + fy * rh, full: false }))
    const spotImg = spots.map((s) => this.put('spot', s.x, s.y, 7).setVisible(false))
    const PIV = { x: PX, y: 70 }, LEN = 250
    const rope = this.gfx(12)
    const queue = [kOrn, kOrn, D, kOrn]
    this.mentor.say('Tap to drop each ornament\nonto the glowing spot!', null, 3200)
    await this.callout('DROP!', '#ffd23f', 120, 300)
    snd('go', 0.7)
    let swingAmp = 0.5
    while (spots.some((s) => !s.full)) {
      if (!queue.length) queue.push(kOrn)
      const k = queue.shift(), decoy = k === D
      const target = spots.find((s) => !s.full), ti = spots.indexOf(target)
      spotImg.forEach((im, i) => im.setVisible(i === ti))
      this.tweens.killTweensOf(spotImg[ti])
      spotImg[ti].setScale(K)
      this.tweens.add({ targets: spotImg[ti], scale: K * 1.2, duration: 500, yoyo: true, repeat: -1 })
      // hung by its loop (top middle), so it swings round the end of the rope
      const o = this.put(decoy ? 'present' : 'ornament', PIV.x, PIV.y + LEN, 13, decoy ? 0.8 : 1).setOrigin(decoy ? 0.5 : 0.523, 0.02)
      const R0 = { x: PIV.x, y: PIV.y - 80 }, ROPE = LEN + 10
      const res = await new Promise((resolve) => {
        let t = -400, swings = 0, lastSide = 0, done = false
        const period = 1900
        const finish = (r) => { if (done) return; done = true; this.onTick = null; this.input.off('pointerdown', onDown); resolve(r) }
        const onDown = () => finish('drop')
        this.input.on('pointerdown', onDown)
        this.ornHook = () => { if (decoy) finish('skip'); else { o.x = target.x; finish('drop') } } // tests
        this.onTick = (dt) => {
          t += dt
          const a = Math.sin((t / period) * Math.PI * 2) * swingAmp
          // the rope and the ornament swing about the same point, so the rope always meets the loop in line
          o.setPosition(R0.x + Math.sin(a) * ROPE, R0.y + Math.cos(a) * ROPE).setAngle(Phaser.Math.RadToDeg(-a))
          rope.clear().lineStyle(4, 0x4a2a17).lineBetween(R0.x, R0.y, o.x, o.y)
          const side = Math.sign(a)
          if (side && side !== lastSide) { if (lastSide) swings++; lastSide = side }
          if (swings >= 4) finish('skip')
        }
      })
      rope.clear()
      // let go of the loop: turn about its middle again, without it jumping
      {
        const th = Phaser.Math.DegToRad(o.angle), hx = o.displayWidth * (0.5 - o.originX), hy = o.displayHeight * (0.5 - o.originY)
        o.setOrigin(0.5).setPosition(o.x + Math.cos(th) * hx - Math.sin(th) * hy, o.y + Math.sin(th) * hx + Math.cos(th) * hy)
      }
      if (res === 'skip') {
        await this.tween({ targets: o, y: -160, duration: 380, ease: 'Quad.easeIn' })
        o.setVisible(false)
        if (decoy) {
          st.skipped++
          this.pop(PX, 200, 'GOOD SKIP!', '#ffd23f', 44)
          snd('perfect', 0.45)
          this.mentor.say('Right! An allergy to Ethambutol\nmeans never serve it.', 'happy', 3000)
        } else { st.lost++; queue.push(kOrn); this.pop(PX, 200, 'Missed it!', '#fff8e6', 32) }
        continue
      }
      // it falls straight down
      const fx = o.x, landY = decoy ? target.y : target.y + 6
      await this.tween({ targets: o, y: landY, angle: 0, duration: 260, ease: 'Quad.easeIn' })
      if (decoy) {
        st.bad++
        snd('buzz', 0.7) || sfx.no()
        this.cameras.main.shake(220, 0.007)
        roast.setTint(0xff9a8a)
        this.time.delayedCall(320, () => roast.clearTint())
        this.pop(fx, landY - 90, 'NEVER!', '#ff6b5b', 54)
        this.mentor.say('That’s the allergy present:\nEthambutol hypersensitivity!\nNever serve it.', 'worry', 4000)
        await this.tween({ targets: o, x: fx + 500, y: -160, angle: 300, duration: 600, ease: 'Quad.easeIn' })
        o.setVisible(false)
        continue
      }
      const off = Math.abs(fx - target.x)
      if (off > 52) {
        st.lost++
        queue.push(kOrn)
        snd('miss', 0.6) || sfx.no()
        this.pop(fx, landY - 80, 'Missed!', '#fff8e6', 34)
        await this.tween({ targets: o, x: fx + (fx < target.x ? -220 : 220), y: H + 120, angle: 200, duration: 600, ease: 'Quad.easeIn' })
        o.setVisible(false)
        continue
      }
      target.full = true
      st.hung++
      st.hitQ += off < 18 ? 1 : off < 34 ? 0.75 : 0.5
      spotImg[ti].setVisible(false)
      this.tweens.add({ targets: o, x: target.x, duration: 120 })
      this.tweens.add({ targets: o, angle: { from: -16, to: 0 }, duration: 700, ease: 'Elastic.easeOut' })
      snd('jingle', 0.8) || sfx.pop()
      this.burst(target.x, target.y, 10)
      this.pop(target.x, target.y - 90, off < 18 ? 'PERFECT!' : off < 34 ? 'GREAT!' : 'GOOD', off < 18 ? '#ffd23f' : '#7fe08e', off < 18 ? 50 : 42)
      if (st.hung === 1) {
        this.mentor.say('Cloudy eyes =\nblurred vision!', 'happy', 2400)
        floaty(`+ ${info(kOrn).means}`, target.x, target.y - 120)
      }
      swingAmp = Math.min(0.75, swingAmp + 0.08)
      await this.wait(fast ? 10 : 350)
    }
    spotImg.forEach((im) => im.setVisible(false))
    this.burst(PX, RY - 80, 26)
    snd('perfect', 0.6)
    this.pop(PX, RY - 190, 'BEAUTIFUL!', '#ffd23f', 56)
    this.mentor.feel('happy')
    await this.wait(fast ? 20 : 1100)

    const catches = st.perfect + st.great + st.good
    const partA = Phaser.Math.Clamp((st.perfect * 3 + st.great * 2 + st.good) / (Math.max(1, catches + st.crash) * 3), 0, 1)
    const partB = Phaser.Math.Clamp(1.15 - st.spill / Math.max(1, st.pourT) * 1.5, 0, 1)
    const partC = Phaser.Math.Clamp((st.hitQ - st.lost * 0.3 - st.bad + st.skipped * 0.3) / 3, 0, 1)
    await this.grade({
      score: partA * 0.3 + partB * 0.3 + partC * 0.4, miss: st.crash + st.bad,
      line: `Plates caught ${catches} · Crashed ${st.crash} · Gravy on the dots ${Math.round(Math.max(0, 1 - st.spill / Math.max(1, st.pourT)) * 100)}% · Allergy present ${st.bad ? 'served!' : 'kept off'}`,
    })
    this.mentor.destroy()
    wide(false)
    for (const [i, k] of [...step.items, D].entries()) setTimeout(() => tick(k), 450 + i * 260)
    await this.wait(fast ? 50 : 1400)
  }

  /* ================= 5. the table check: quick-fire sort, side effects to watch vs never serve ================= */
  async check(step) {
    const BK = { x: 350, y: 528 }, CR = { x: 930, y: 528 }, MID = { x: 640, y: 440 }
    wide(true)
    $('#tip').hidden = true
    this.mentor = new Mentor(this, 118, 716)
    const basket = this.put('basket', BK.x, BK.y, 3, 1.25)
    const crate = this.put('crate', CR.x, CR.y, 3, 1.25)
    const bScale = basket.scale, cScale = crate.scale
    const head = (x, y, a, b, color) => {
      this.label(x, y, a, 26, 300).setColor(color).setDepth(4).setFontFamily('Lilita One').setFontStyle('normal')
      this.label(x, y + 34, b, 16, 300).setDepth(4)
    }
    head(BK.x, 356, 'Watch for', 'side effects', '#2f6e3c')
    head(CR.x, 356, 'Never serve', 'contraindications', '#b8322f')
    const tray = this.put('cloche', MID.x, MID.y + 40, 2, 1)
    const domeY = tray.y
    const items = Phaser.Utils.Array.Shuffle([...Object.keys(R.sides), ...Object.keys(R.never)])
    // never two contraindications at the start
    if (R.never[items[0]]) items.push(items.shift())
    const st = { right: 0, wrong: 0, slow: 0, combo: 0, best: 0, score: 0 }

    await this.banner(G.si + 1, step.title)
    await this.meet(Object.keys(R.never), "Let's check!", 'The last check',
      'Lift the lid and sort fast: <b>side effects</b> go in the basket to watch for, <b class="no">contraindications</b> in the crate: never serve!')
    this.mentor.say('Drag left or right,\nor use the arrow keys!', null, 3200)
    await this.callout('SORT!', '#ffd23f', 120, 300)
    snd('go', 0.7)

    const ring = this.gfx(9)
    const keyL = this.input.keyboard?.addKey('LEFT'), keyR = this.input.keyboard?.addKey('RIGHT')
    for (const [i, k] of items.entries()) {
      const never = !!R.never[k], T = Math.max(3200, 5600 - i * 200)
      // the lid lifts
      snd('swish', 0.6, 0.1, 0.9) || sfx.pop()
      await this.tween({ targets: tray, y: domeY - 150, alpha: 0, duration: fast ? 10 : 220, ease: 'Quad.easeOut' })
      const o = this.put(TEX[k] ?? k, MID.x, MID.y, 8, 0).setInteractive({ draggable: true, useHandCursor: true })
      const fit = Math.min(1.2, 175 / (o.width * K), 150 / (o.height * K))
      this.tweens.add({ targets: o, scale: K * fit, duration: 260, ease: 'Back.easeOut' })
      const name = this.label(MID.x, MID.y + 92, info(k).name, 20, 320).setDepth(8)
      const res = await new Promise((resolve) => {
        let t = 0, done = false
        const finish = (side) => { if (done) return; done = true; this.onTick = null; resolve(side) }
        const pick = (side) => finish(side)
        o.on('drag', (_, x, y) => { o.setPosition(x, y); name.setVisible(false) })
        o.on('dragend', () => {
          if (o.x < MID.x - 150) pick('watch')
          else if (o.x > MID.x + 150) pick('never')
          else { this.tweens.add({ targets: o, x: MID.x, y: MID.y, duration: 200, ease: 'Back.easeOut' }); name.setVisible(true) }
        })
        basket.setInteractive({ useHandCursor: true }).once('pointerdown', () => pick('watch'))
        crate.setInteractive({ useHandCursor: true }).once('pointerdown', () => pick('never'))
        this.checkHook = (side) => pick(side ?? (never ? 'never' : 'watch')) // tests
        this.onTick = (dt) => {
          t += dt
          if (keyL?.isDown) pick('watch')
          if (keyR?.isDown) pick('never')
          const left = Math.max(0, 1 - t / T)
          ring.clear().lineStyle(10, 0x4a2a17).beginPath().arc(MID.x, MID.y, 96, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left).strokePath()
          ring.lineStyle(6, left < 0.3 ? 0xff6b5b : 0xffd23f).beginPath().arc(MID.x, MID.y, 96, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left).strokePath()
          if (t >= T) finish('slow')
        }
      })
      ring.clear()
      o.disableInteractive().removeAllListeners()
      basket.disableInteractive().removeAllListeners()
      crate.disableInteractive().removeAllListeners()
      name.setVisible(false)
      const right = res === (never ? 'never' : 'watch')
      const dest = never ? CR : BK, box = never ? crate : basket, boxScale = never ? cScale : bScale
      if (right) {
        st.right++
        st.combo++
        st.best = Math.max(st.best, st.combo)
        st.score += 1
        this.pop(dest.x, dest.y - 170, never ? 'NEVER SERVE!' : `= ${info(k).means}`, never ? '#ff8a7a' : '#7fe08e', never ? 40 : 30)
        if (st.combo >= 3) this.pop(MID.x, MID.y - 140, `Combo x${st.combo}`, '#ffd23f', 44)
        snd(never ? 'bin' : 'good', 0.7, 0, never ? 1 : 1 + Math.min(st.combo, 8) * 0.05) || sfx.pop()
        if (st.combo % 4 === 0) { snd('perfect', 0.5); this.burst(MID.x, MID.y - 60, 14) }
      } else {
        st.combo = 0
        if (res === 'slow') st.slow++
        else st.wrong++
        snd('buzz', 0.7) || sfx.no()
        this.cameras.main.shake(200, 0.006)
        this.pop(MID.x, MID.y - 140, res === 'slow' ? 'Too slow!' : 'Oops!', '#ff6b5b', 46)
        this.mentor.say(never ? `${info(k).name} =\n${info(k).means}.\nNever serve the roast!` : `That's a side effect:\n${info(k).means}.\nWatch for it!`, 'worry', 3400)
      }
      // into its box
      await this.tween({ targets: o, x: dest.x, y: dest.y - 40, scale: o.scale * 0.6, angle: never ? 20 : -20, duration: right ? 260 : 600, ease: 'Quad.easeIn' })
      o.setVisible(false)
      box.setScale(boxScale * 1.1, boxScale * 0.9)
      this.tweens.add({ targets: box, scaleX: boxScale, scaleY: boxScale, duration: 300, ease: 'Back.easeOut' })
      if (never) tick(k)
      if (!right) await this.wait(fast ? 10 : 900)
      // the lid comes back down
      await this.tween({ targets: tray, y: domeY, alpha: 1, duration: fast ? 10 : 200, ease: 'Bounce.easeOut' })
    }
    this.mentor.say(st.wrong + st.slow ? 'All checked! Remember the\nones that tripped you up.' : 'Flawless! You know\nEthambutol inside out!', 'happy', 2600)
    this.burst(MID.x, MID.y - 60, 24)
    await this.wait(fast ? 20 : 900)
    await this.grade({
      score: (st.right - st.wrong * 0.5) / items.length, miss: st.wrong + st.slow,
      line: `Right ${st.right} of ${items.length} · Best combo ${st.best} · Wrong ${st.wrong} · Too slow ${st.slow}`,
    })
    this.mentor.destroy()
    wide(false)
    await this.wait(fast ? 20 : 400)
  }
}

/* ---------------- running it ---------------- */
const game = new Phaser.Game({
  type: Phaser.AUTO, parent: 'canvas', width: W, height: H, backgroundColor: '#fbe7c4',
  scale: { mode: Phaser.Scale.NONE }, scene: [Kitchen], banner: false,
})
function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H)
  $('#stage').style.transform = `translate(-50%, -50%) scale(${s})`
  game.scale.refresh()
}
addEventListener('resize', fit)
fit()

function setStep(i) {
  G.si = i
  $('#hudStep').textContent = R.steps[i].title
  $$('#dots li').forEach((li, j) => { li.className = j < i ? 'done' : j === i ? 'on' : '' })
}

async function play(from = 0) {
  let scene
  while (!(scene = game.scene.getScene('kitchen'))?.ready) await new Promise((r) => setTimeout(r, 30))
  await scene.ready
  G.mistakes = 0
  G.stars = []
  renderNotepad()
  $('#hudDrug').textContent = R.drug
  $('#hudDish').textContent = R.dish
  $('#dots').innerHTML = R.steps.map(() => '<li></li>').join('')
  $('#hud').hidden = false
  $('#notepad').hidden = false
  // jumping ahead (tests): what earlier steps would have ticked
  R.steps.slice(0, from).forEach((s) => [...(s.items || []), s.decoy].filter(Boolean).forEach(tick))
  for (let i = from; i < R.steps.length; i++) {
    setStep(i)
    await scene[R.steps[i].kind](R.steps[i])
    scene.cleanup()
  }
  finish(scene)
}
function finish(scene) {
  $$('#dots li').forEach((li) => (li.className = 'done'))
  $('#tip').hidden = true
  snd('fanfare', 0.8) || sfx.win()
  // the dish's stars: the average of the steps' stars
  const got = R.steps.map((_, i) => G.stars[i] ?? 0), total = got.reduce((a, b) => a + b, 0)
  const stars = Math.max(1, Math.round(total / R.steps.length))
  $('#stars').innerHTML = [1, 2, 3].map((n) => `<span class="${n <= stars ? 'on' : ''}" style="animation-delay:${0.5 + n * 0.25}s">★</span>`).join('')
  $('#doneSteps').innerHTML = R.steps.map((s, i) => `<li><b>${s.title}</b><i>${'★'.repeat(got[i])}<s>${'★'.repeat(3 - got[i])}</s></i></li>`).join('')
  $('#doneTotal').textContent = `${total} of ${R.steps.length * 3} stars`
  $('#doneImg').src = scene.textures.get('roastCooked').getSourceImage().src
  $('#doneDish').textContent = `${R.drug}: ${R.dish}`
  const li = (v) => `<li><b>${v.name}</b> = ${v.means}</li>`
  $('#doneSides').innerHTML = Object.values(R.sides).map(li).join('')
  $('#doneNever').innerHTML = Object.values(R.never).map(li).join('')
  $('#done').hidden = false
  for (let i = 0; i < 8; i++) setTimeout(() => scene.burst(120 + i * 150, 120 + (i % 2) * 60, 26), i * 140)
}

$('#titleDish').textContent = R.dish
$('#titleDrug').textContent = R.drug
$('#titleBlurb').textContent = R.blurb
$('#start').onclick = () => { startMusic(); $('#title').hidden = true; play() }
$('#mute').onclick = (e) => {
  e.stopPropagation()
  muted = !muted
  $('#mute').classList.toggle('off', muted)
  muted ? music.pause() : startMusic()
}
$('#again').onclick = () => { $('#done').hidden = true; play() }

// the recipe counter opens the recipe card to read; the game waits until it's closed
function peekCard(open) {
  const np = $('#notepad'), on = np.classList.contains('peek')
  if (open === on) return
  np.classList.toggle('peek', open)
  $('#peekShade').hidden = !open
  const kitchen = game.scene.getScene('kitchen')
  if (kitchen) open ? game.scene.pause('kitchen') : game.scene.resume('kitchen')
  snd(open ? 'tag' : 'good', 0.5)
}
$('#rc').onclick = (e) => { e.stopPropagation(); peekCard(true) }
for (const el of [$('#peekShade'), $('#notepad')]) el.addEventListener('pointerdown', (e) => { if ($('#notepad').classList.contains('peek')) { e.stopPropagation(); peekCard(false) } })
addEventListener('keydown', (e) => { if (e.key === 'Escape') peekCard(false) })

// tests: ?step=n starts at that step; window.__pk drives it by hand (the preview pane throttles frames)
window.__pk = {
  game, G,
  get scene() { return game.scene.getScene('kitchen') },
  play,
  step(sec = 1) {
    let t = game.loop.now || performance.now()
    for (let i = 0; i < Math.round(sec * 60); i++) { t += 1000 / 60; game.step(t, 1000 / 60) }
  },
}
if (params.has('step')) { $('#title').hidden = true; play(Number(params.get('step'))) }
