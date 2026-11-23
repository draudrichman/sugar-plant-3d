/* The demo's art, drawn as SVG (cozy cartoon: chunky brown outlines, warm colours).
 * Each entry is [width, height, inner svg]. They become Phaser textures at boot, so any of them
 * can later be swapped for a painted PNG with the same key. */

const O = '#4a2a17' // the outline colour
const L = `stroke="${O}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`
const l = (w) => `stroke="${O}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`

const snow = Array.from({ length: 26 }, (_, i) => {
  const x = 70 + ((i * 53) % 250), y = 70 + ((i * 37) % 220), r = 2 + (i % 3)
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="0.85"/>`
}).join('')
const bulbs = ['#e94f4f', '#f6c445', '#4fb36b', '#4f8fe9', '#e94f4f', '#f6c445', '#4fb36b', '#4f8fe9', '#e94f4f', '#f6c445', '#4fb36b']
const garland = bulbs.map((c, i) => {
  const x = 60 + i * 118, y = 58 + Math.sin(i * 1.3) * 6
  return `<circle cx="${x}" cy="${y + 16}" r="11" fill="${c}" ${l(3)}/><rect x="${x - 5}" y="${y}" width="10" height="8" rx="2" fill="#c9a65a" ${l(2)}/>`
}).join('')
const tiles = Array.from({ length: 11 }, (_, i) => `<line x1="${i * 128}" y1="250" x2="${i * 128}" y2="470" stroke="#e9c992" stroke-width="3"/>`).join('') +
  [310, 370, 430].map((y) => `<line x1="0" y1="${y}" x2="1280" y2="${y}" stroke="#e9c992" stroke-width="3"/>`).join('')
const planks = [520, 580, 640, 700].map((y) => `<line x1="0" y1="${y}" x2="1280" y2="${y}" stroke="#a8692f" stroke-width="3" opacity="0.6"/>`).join('') +
  [[180, 520, 580], [520, 580, 640], [860, 520, 580], [330, 640, 700], [1030, 580, 640], [700, 640, 700]].map(([x, a, b]) => `<line x1="${x}" y1="${a}" x2="${x}" y2="${b}" stroke="#a8692f" stroke-width="3" opacity="0.6"/>`).join('')

export const ART = {
  bg: [1280, 720, `
    <rect width="1280" height="720" fill="#fbe7c4"/>
    <rect y="250" width="1280" height="220" fill="#f8dcaa"/>${tiles}
    <rect x="40" y="40" width="330" height="290" rx="20" fill="#2c3f73" ${l(8)}/>
    <rect x="40" y="250" width="330" height="80" fill="#dfeaf7"/>
    <path d="M40 260 Q120 236 200 258 T370 252 V330 H40Z" fill="#fff"/>${snow}
    <line x1="205" y1="40" x2="205" y2="330" ${l(8)}/><line x1="40" y1="185" x2="370" y2="185" ${l(8)}/>
    <rect x="40" y="40" width="330" height="290" rx="20" fill="none" ${l(8)}/>
    <rect x="22" y="322" width="366" height="26" rx="8" fill="#d79a5a" ${L}/>
    <path d="M0 40 Q320 92 640 46 T1280 44" fill="none" stroke="#3d8a4d" stroke-width="22" stroke-linecap="round"/>
    <path d="M0 40 Q320 92 640 46 T1280 44" fill="none" stroke="#2f6e3c" stroke-width="22" stroke-dasharray="4 18" stroke-linecap="round"/>${garland}
    <rect x="900" y="150" width="330" height="22" rx="6" fill="#c98a4b" ${L}/>
    <rect x="925" y="92" width="58" height="58" rx="10" fill="#f1f6fb" ${L}/><rect x="925" y="80" width="58" height="18" rx="6" fill="#e94f4f" ${L}/>
    <rect x="1005" y="76" width="60" height="74" rx="12" fill="#b7e0c0" ${L}/><rect x="1015" y="96" width="40" height="22" rx="4" fill="#fff8e6" ${l(3)}/>
    <path d="M1090 150 V112 Q1090 90 1115 90 Q1140 90 1140 112 V150Z" fill="#f6c445" ${L}/>
    <circle cx="1185" cy="125" r="24" fill="#e94f4f" ${L}/><path d="M1185 100 q8 -14 20 -10" fill="none" ${l(4)}/>
    <rect y="470" width="1280" height="250" fill="#d4934f"/>${planks}
    <rect y="462" width="1280" height="20" fill="#e8ad6b" ${l(5)}/>
  `],
  board: [560, 300, `
    <rect x="12" y="22" width="536" height="266" rx="40" fill="#8c5428" ${L}/>
    <rect x="12" y="10" width="536" height="266" rx="40" fill="#e7b277" ${L}/>
    <rect x="40" y="34" width="480" height="218" rx="28" fill="#efc28c"/>
    <rect x="462" y="120" width="56" height="34" rx="17" fill="#8c5428" ${L}/>
    <path d="M70 70 q60 -10 120 4 M80 220 q80 10 160 -6 M300 60 q50 6 90 -4" fill="none" stroke="#d99f63" stroke-width="4" stroke-linecap="round"/>
  `],
  knife: [320, 84, `
    <path d="M10 46 Q60 8 196 18 L206 58 Q90 66 10 46Z" fill="#e8eef5" ${L}/>
    <path d="M24 44 Q70 22 190 26" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
    <rect x="196" y="22" width="18" height="40" rx="4" fill="#9aa6b4" ${L}/>
    <rect x="212" y="26" width="100" height="32" rx="14" fill="#c8453f" ${L}/>
    <circle cx="240" cy="42" r="4" fill="#ffd9a0"/><circle cx="282" cy="42" r="4" fill="#ffd9a0"/>
  `],
  stuffing: [380, 170, `
    <path d="M30 110 Q20 60 70 46 Q90 18 140 30 Q180 10 220 30 Q270 14 300 42 Q356 52 350 104 Q356 150 300 152 L80 154 Q24 152 30 110Z" fill="#7fbf4f" ${L}/>
    <path d="M60 120 Q120 140 200 130 Q270 136 330 116" fill="none" stroke="#5d9a36" stroke-width="5" stroke-linecap="round"/>
    ${[[90, 70], [150, 56], [215, 66], [280, 72], [120, 100], [190, 96], [260, 104], [310, 96], [80, 96]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#b9e07a"/><circle cx="${x + 16}" cy="${y + 14}" r="4" fill="#3f7a26"/>`).join('')}
    <path d="M150 34 q14 -22 30 -6" fill="none" stroke="#3f7a26" stroke-width="5" stroke-linecap="round"/>
  `],
  knot: [380, 160, `
    <path d="M40 104 C90 30 150 30 170 80 C186 120 130 136 120 100 C108 56 200 30 240 70 C270 100 230 132 214 104 C196 70 290 40 340 80" fill="none" stroke="${O}" stroke-width="44" stroke-linecap="round"/>
    <path d="M40 104 C90 30 150 30 170 80 C186 120 130 136 120 100 C108 56 200 30 240 70 C270 100 230 132 214 104 C196 70 290 40 340 80" fill="none" stroke="#f08fa0" stroke-width="34" stroke-linecap="round"/>
    <path d="M52 96 C96 40 140 42 158 72 M220 62 C250 70 300 52 330 76" fill="none" stroke="#ffc7cf" stroke-width="8" stroke-linecap="round"/>
  `],
  bowlBack: [380, 120, `<ellipse cx="190" cy="60" rx="176" ry="48" fill="#a8d6e8" ${L}/><ellipse cx="190" cy="66" rx="156" ry="36" fill="#6aaecd"/>`],
  bowlFront: [380, 200, `
    <path d="M14 40 Q24 180 190 192 Q356 180 366 40 Q300 86 190 86 Q80 86 14 40Z" fill="#8cc8e0" ${L}/>
    <path d="M44 70 Q70 150 160 168" fill="none" stroke="#c8ecf8" stroke-width="10" stroke-linecap="round"/>
    <path d="M60 118 h260" stroke="#fff" stroke-width="10" stroke-dasharray="2 22" stroke-linecap="round" opacity="0.8"/>
  `],
  mix: [320, 80, `<ellipse cx="160" cy="40" rx="150" ry="34" fill="#8a6a3e"/>${[[60, 36, '#e5604f'], [110, 30, '#62c7ff'], [170, 44, '#c8453f'], [220, 30, '#e5604f'], [260, 42, '#62c7ff'], [140, 52, '#c8453f']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="12" fill="${c}" ${l(3)}/>`).join('')}`],
  spoon: [70, 250, `<ellipse cx="35" cy="200" rx="28" ry="42" fill="#d9a05e" ${L}/><ellipse cx="35" cy="196" rx="16" ry="26" fill="#c08546"/><rect x="27" y="8" width="16" height="160" rx="8" fill="#d9a05e" ${L}/>`],
  toes: [160, 120, `
    ${[[34, 70, 26], [76, 60, 30], [122, 70, 26]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r + 12}" fill="#f2735f" ${L}/><ellipse cx="${x}" cy="${y - r + 2}" rx="${r * 0.55}" ry="${r * 0.4}" fill="#ffd9cf" ${l(3)}/>`).join('')}
    <path d="M20 104 q60 14 120 0" fill="none" stroke="#c9493a" stroke-width="5" stroke-linecap="round"/>
    <path d="M6 30 l10 8 M150 28 l-10 8 M78 6 v12" ${l(4)}/>
  `],
  fingers: [160, 120, `
    ${[[30, 0.25], [62, 0.08], [96, -0.08], [128, -0.25]].map(([x, a]) => `<rect x="${x - 14}" y="22" width="28" height="84" rx="14" fill="#3fa9f5" ${L} transform="rotate(${a * 57} ${x} 106)"/>`).join('')}
    <path d="M20 14 l12 12 -8 2 12 12 M140 10 l-10 12 8 2 -10 12" fill="none" stroke="#ffe14a" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
  `],
  nerves: [160, 120, `
    <path d="M20 96 C50 20 80 110 110 40 S150 60 142 96" fill="none" stroke="${O}" stroke-width="20" stroke-linecap="round"/>
    <path d="M20 96 C50 20 80 110 110 40 S150 60 142 96" fill="none" stroke="#e5604f" stroke-width="12" stroke-linecap="round"/>
    <path d="M30 104 C60 50 90 120 130 70" fill="none" stroke="${O}" stroke-width="16" stroke-linecap="round"/>
    <path d="M30 104 C60 50 90 120 130 70" fill="none" stroke="#f79a6a" stroke-width="8" stroke-linecap="round"/>
    <circle cx="112" cy="32" r="20" fill="#fff" ${L}/><circle cx="116" cy="32" r="9" fill="#d23c2e"/><circle cx="118" cy="30" r="3" fill="#fff"/>
  `],
  eyeStuffing: [160, 120, `
    <path d="M14 100 Q10 60 48 54 Q66 30 100 40 Q140 40 146 76 Q156 104 130 110 L32 112 Q14 110 14 100Z" fill="#a9c768" ${L}/>
    <circle cx="82" cy="60" r="30" fill="#fff" ${L}/><circle cx="88" cy="62" r="13" fill="#7a5bd1"/><circle cx="90" cy="60" r="5" fill="#2a1c3a"/>
    <path d="M60 44 l12 12 -6 6 10 12 M104 40 l-8 14 8 4" fill="none" ${l(4)}/>
  `],
  roastRaw: [400, 270, roast('#f5c1a8', '#e9a487', false)],
  roastCooked: [400, 270, roast('#c9772f', '#a65a1f', true)],
  roastBurnt: [400, 270, roast('#4a2e22', '#2e1c14', true)],
  roastMask: [400, 270, `<ellipse cx="200" cy="160" rx="150" ry="90" fill="#000"/>`],
  pan: [560, 170, `
    <path d="M30 30 L530 30 L500 150 L60 150Z" fill="#5d6773" ${L}/>
    <path d="M60 52 L500 52" stroke="#8a95a2" stroke-width="8" stroke-linecap="round"/>
    <rect x="0" y="22" width="60" height="26" rx="12" fill="#7d8894" ${L}/><rect x="500" y="22" width="60" height="26" rx="12" fill="#7d8894" ${L}/>
  `],
  brush: [230, 70, `
    <rect x="80" y="26" width="140" height="20" rx="10" fill="#d9a05e" ${L}/>
    <rect x="58" y="18" width="30" height="36" rx="6" fill="#c0c7cf" ${L}/>
    <path d="M60 20 L14 10 Q4 36 14 62 L60 52Z" fill="#c8453f" ${L}/>
  `],
  glazePot: [150, 140, `
    <path d="M20 40 L130 40 L120 128 Q75 138 30 128Z" fill="#fff1dc" ${L}/>
    <ellipse cx="75" cy="40" rx="56" ry="16" fill="#d8352c" ${L}/>
    ${[[50, 38], [76, 34], [100, 40], [64, 44], [90, 46]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#ff7b6b"/>`).join('')}
    <rect x="34" y="70" width="82" height="36" rx="6" fill="#e94f4f" ${l(3)}/>
    <text x="75" y="94" font-family="Fredoka, sans-serif" font-weight="700" font-size="17" fill="#fff" text-anchor="middle">GLAZE</text>
  `],
  glaze: [64, 64, `<circle cx="32" cy="32" r="22" fill="#d8352c"/>${[[20, 22], [40, 20], [44, 40], [24, 44], [32, 32]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="#ff6f5e"/>`).join('')}`],
  oven: [600, 400, `
    <rect x="10" y="10" width="580" height="380" rx="30" fill="#ecdcc2" ${l(6)}/>
    <rect x="10" y="10" width="580" height="64" rx="30" fill="#d9c3a0" ${l(6)}/>
    ${[90, 170, 250].map((x) => `<circle cx="${x}" cy="42" r="16" fill="#fff8ec" ${L}/><line x1="${x}" y1="42" x2="${x}" y2="30" ${l(4)}/>`).join('')}
    <rect x="60" y="100" width="480" height="250" rx="24" fill="#2b1d16" ${l(6)}/>
    <rect x="80" y="118" width="440" height="214" rx="16" fill="#5a2f1a"/>
    <rect x="80" y="118" width="440" height="214" rx="16" fill="url(#glow)"/>
    <rect x="140" y="360" width="320" height="18" rx="9" fill="#b9a382" ${L}/>
    <defs><radialGradient id="glow" cx="50%" cy="65%" r="60%"><stop offset="0" stop-color="#ffb347" stop-opacity="0.75"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient></defs>
  `],
  plate: [560, 220, `
    <ellipse cx="280" cy="120" rx="266" ry="94" fill="#c9d3dc"/>
    <ellipse cx="280" cy="110" rx="266" ry="94" fill="#fff" ${L}/>
    <ellipse cx="280" cy="110" rx="196" ry="64" fill="#f4f6f8" ${l(3)}/>
    ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      const a = (i / 8) * Math.PI * 2, x = 280 + Math.cos(a) * 232, y = 110 + Math.sin(a) * 80
      return `<path d="M${x - 12} ${y} q12 -12 24 0 q-12 12 -24 0Z" fill="#3d8a4d" ${l(2)}/><circle cx="${x}" cy="${y - 6}" r="5" fill="#e94f4f"/>`
    }).join('')}
  `],
  gravyBoat: [240, 150, `
    <path d="M30 60 Q20 130 110 132 Q200 130 196 70 L230 40 Q180 46 160 56 L30 60Z" fill="#fff8ec" ${L}/>
    <path d="M40 66 Q60 120 120 122" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round"/>
    <path d="M26 74 Q-6 80 6 104 Q16 120 40 112" fill="none" ${l(6)}/>
    <ellipse cx="100" cy="60" rx="70" ry="12" fill="#7a5a2a"/><path d="M50 58 q30 10 40 0 q20 -10 50 2" fill="none" stroke="#d8352c" stroke-width="6" stroke-linecap="round"/><path d="M70 64 q20 6 40 -2" fill="none" stroke="#4fb36b" stroke-width="6" stroke-linecap="round"/>
  `],
  ornament: [80, 100, `
    <path d="M40 4 q10 0 10 10" fill="none" ${l(3)}/>
    <rect x="28" y="12" width="24" height="16" rx="4" fill="#d9b25a" ${L}/>
    <circle cx="40" cy="62" r="32" fill="#f2f4f7" ${L}/>
    <circle cx="44" cy="60" r="14" fill="#9fb4c8"/><circle cx="46" cy="58" r="6" fill="#5b6e82"/>
    <ellipse cx="40" cy="62" rx="30" ry="30" fill="#ffffff" opacity="0.45"/>
    <path d="M18 50 q6 -16 22 -18" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
  `],
  present: [150, 150, `
    <rect x="16" y="56" width="118" height="84" rx="8" fill="#e94f4f" ${L}/>
    <rect x="8" y="36" width="134" height="30" rx="8" fill="#f2665f" ${L}/>
    <rect x="66" y="36" width="18" height="104" fill="#4fb36b" ${l(3)}/>
    <path d="M75 36 Q40 0 36 26 Q36 40 75 36 Q110 0 114 26 Q114 40 75 36Z" fill="#4fb36b" ${L}/>
    <rect x="94" y="82" width="46" height="34" rx="6" fill="#fff8e6" ${l(3)} transform="rotate(12 117 99)"/>
    <text x="117" y="108" font-family="Fredoka, sans-serif" font-weight="700" font-size="24" fill="#d8352c" text-anchor="middle" transform="rotate(12 117 99)">!</text>
  `],
  pudding: [160, 140, `
    <path d="M14 96 Q14 26 80 24 Q146 26 146 96 Q146 128 80 130 Q14 128 14 96Z" fill="#6b3b22" ${L}/>
    <path d="M24 60 Q40 34 80 34 Q120 34 136 60 Q130 74 116 64 Q104 80 90 66 Q78 82 64 66 Q50 80 40 64 Q28 74 24 60Z" fill="#fff8ec" ${L}/>
    ${[[40, 100], [70, 110], [110, 104], [124, 86], [50, 82]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#3a1f12"/>`).join('')}
    <circle cx="80" cy="84" r="20" fill="#fff" ${L}/>
    <path d="M18 78 Q80 66 142 78 L140 96 Q80 84 20 96Z" fill="#2c3f73" ${L}/>
    <path d="M70 20 q-10 -16 -24 -10 q10 10 24 10 q10 -16 24 -10 q-10 10 -24 10Z" fill="#3d8a4d" ${l(3)}/><circle cx="70" cy="22" r="7" fill="#e94f4f" ${l(3)}/>
  `],
  star: [44, 44, `<path d="M22 2 L27 16 L42 17 L30 26 L34 41 L22 32 L10 41 L14 26 L2 17 L17 16Z" fill="#ffe14a" stroke="#c99a1a" stroke-width="2" stroke-linejoin="round"/>`],
  puff: [70, 50, `<path d="M14 40 Q0 40 4 28 Q2 14 18 14 Q22 2 36 6 Q48 0 54 12 Q68 12 66 26 Q70 40 56 40Z" fill="#fff" opacity="0.9"/>`],
  owl: [200, 224, owl('idle')],
  owlBlink: [200, 224, owl('blink')],
  owlHappy: [200, 224, owl('happy')],
  owlWorry: [200, 224, owl('worry')],
  bin: [150, 160, `<path d="M22 40 L128 40 L116 150 L34 150Z" fill="#3d8a4d" ${L}/><path d="M50 56 V136 M75 56 V136 M100 56 V136" stroke="#2f6e3c" stroke-width="5" stroke-linecap="round"/><path d="M14 26 Q75 0 136 26 L132 40 L18 40Z" fill="#4fb36b" ${L}/>`],
  bit: [28, 24, `<path d="M4 14 Q2 4 12 3 Q24 1 25 11 Q27 21 15 21 Q5 22 4 14Z" fill="#fff" ${l(3)}/>`],
  splat: [96, 72, `<path d="M18 38 Q6 22 24 18 Q30 2 46 12 Q62 0 68 16 Q90 14 82 32 Q96 46 78 52 Q74 70 56 60 Q42 72 34 58 Q12 62 18 46Z" fill="#fff"/><circle cx="88" cy="16" r="5" fill="#fff"/><circle cx="8" cy="60" r="4" fill="#fff"/>`],
  spot: [70, 70,`<circle cx="35" cy="35" r="26" fill="#fff6b0" opacity="0.55"/><circle cx="35" cy="35" r="26" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="8 7"/>`],
}

/** The mentor: Nurse Olive, an owl in a nurse's cap. mood: idle, blink, happy, worry. */
function owl(mood) {
  const eyes = {
    idle: `<circle cx="76" cy="98" r="11" fill="${O}"/><circle cx="124" cy="98" r="11" fill="${O}"/><circle cx="80" cy="93" r="4" fill="#fff"/><circle cx="128" cy="93" r="4" fill="#fff"/>`,
    blink: `<path d="M54 98 Q74 108 94 98 M106 98 Q126 108 146 98" fill="none" ${l(6)}/>`,
    happy: `<path d="M54 102 Q74 78 94 102 M106 102 Q126 78 146 102" fill="none" ${l(7)}/>`,
    worry: `<circle cx="74" cy="100" r="6" fill="${O}"/><circle cx="126" cy="100" r="6" fill="${O}"/><path d="M52 68 L88 60 M112 60 L148 68" fill="none" ${l(6)}/>`,
  }[mood]
  const lids = mood === 'blink' || mood === 'happy' ? 'fill="#e9c79a"' : 'fill="#fff"'
  const wings = mood === 'happy'
    ? `<path d="M34 112 Q4 82 18 50 Q46 78 54 108Z" fill="#7f4f2e" ${L}/><path d="M166 112 Q196 82 182 50 Q154 78 146 108Z" fill="#7f4f2e" ${L}/>`
    : `<path d="M30 110 Q12 150 40 186 Q54 150 50 112Z" fill="#7f4f2e" ${L}/><path d="M170 110 Q188 150 160 186 Q146 150 150 112Z" fill="#7f4f2e" ${L}/>`
  const beak = mood === 'happy'
    ? `<path d="M88 116 L112 116 L100 128Z" fill="#f6a53c" ${l(4)}/><path d="M92 128 L108 128 Q100 142 92 128Z" fill="#e0603c" ${l(4)}/>`
    : mood === 'worry'
      ? `<path d="M90 118 L110 118 L100 134Z" fill="#f6a53c" ${l(4)}/><path d="M86 144 q7 -6 14 0 q7 6 14 0" fill="none" ${l(4)}/>`
      : `<path d="M90 116 L110 116 L100 134Z" fill="#f6a53c" ${l(4)}/>`
  return `
    <ellipse cx="100" cy="214" rx="70" ry="8" fill="#000" opacity="0.15"/>
    <path d="M50 58 L36 20 L76 42Z" fill="#8a5a3a" ${L}/><path d="M150 58 L164 20 L124 42Z" fill="#8a5a3a" ${L}/>
    <ellipse cx="100" cy="124" rx="76" ry="86" fill="#a0683f" ${L}/>
    <ellipse cx="100" cy="156" rx="50" ry="50" fill="#f3dcb5"/>
    <path d="M72 150 q8 8 16 0 q8 8 16 0 q8 8 16 0 M80 172 q8 8 16 0 q8 8 16 0" fill="none" stroke="#d9b98a" stroke-width="4" stroke-linecap="round"/>
    ${wings}
    <path d="M100 76 Q86 62 70 64 Q44 66 44 98 Q44 128 72 128 Q90 128 100 116 Q110 128 128 128 Q156 128 156 98 Q156 66 130 64 Q114 62 100 76Z" fill="#e9c79a" ${l(4)}/>
    <circle cx="74" cy="98" r="22" ${lids} ${l(4)}/><circle cx="126" cy="98" r="22" ${lids} ${l(4)}/>
    ${eyes}${beak}
    ${mood === 'happy' ? '<ellipse cx="54" cy="122" rx="10" ry="6" fill="#f08fa0" opacity="0.7"/><ellipse cx="146" cy="122" rx="10" ry="6" fill="#f08fa0" opacity="0.7"/>' : ''}
    ${mood === 'worry' ? `<path d="M170 54 Q160 70 170 76 Q180 70 170 54Z" fill="#8fd3f4" ${l(3)}/>` : ''}
    <path d="M58 52 Q100 22 142 52 L136 68 Q100 56 64 68Z" fill="#fff" ${L}/>
    <rect x="95" y="34" width="10" height="22" rx="2" fill="#e94f4f"/><rect x="89" y="40" width="22" height="10" rx="2" fill="#e94f4f"/>
    <path d="M80 206 l-10 8 M80 206 v10 M80 206 l10 8 M120 206 l-10 8 M120 206 v10 M120 206 l10 8" fill="none" stroke="#f6a53c" stroke-width="5" stroke-linecap="round"/>
  `
}

function roast(skin, shade, cooked) {
  const leg = (sx) => `
    <g transform="translate(${sx < 0 ? 400 : 0} 0) scale(${sx} 1)">
      <rect x="18" y="40" width="44" height="14" rx="7" fill="#fff8ec" ${l(4)} transform="rotate(-40 40 47)"/>
      <circle cx="14" cy="52" r="10" fill="#fff8ec" ${l(4)}/><circle cx="28" cy="32" r="10" fill="#fff8ec" ${l(4)}/>
      <ellipse cx="74" cy="100" rx="56" ry="32" fill="${skin}" ${L} transform="rotate(-40 74 100)"/>
      <path d="M52 86 Q68 74 88 80" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.4"/>
    </g>`
  return `
    <ellipse cx="200" cy="244" rx="160" ry="20" fill="#000" opacity="0.18"/>
    ${leg(1)}${leg(-1)}
    <ellipse cx="200" cy="160" rx="150" ry="90" fill="${skin}" ${L}/>
    <path d="M86 196 Q200 240 314 196" fill="none" stroke="${shade}" stroke-width="10" stroke-linecap="round"/>
    <path d="M120 110 Q170 84 230 90" fill="none" stroke="#ffffff" stroke-width="12" stroke-linecap="round" opacity="${cooked ? 0.35 : 0.55}"/>
    ${cooked ? `<path d="M200 74 q-14 -22 -34 -14 q14 14 34 14 q14 -22 34 -14 q-14 14 -34 14Z" fill="#3d8a4d" ${l(3)}/><circle cx="200" cy="72" r="8" fill="#e94f4f" ${l(3)}/><circle cx="214" cy="66" r="7" fill="#e94f4f" ${l(3)}/>` : ''}
  `
}

// the bowl for chopping, in two layers on one canvas: the whole bowl, and its front (drawn over the food)
ART.chopBowlBack = [380, 274, `<g>${ART.bowlBack[2]}</g><g transform="translate(0 74)">${ART.bowlFront[2]}</g>`]
ART.chopBowlFront = [380, 274, `<g transform="translate(0 74)">${ART.bowlFront[2]}</g>`]

/** Turns ART into Phaser textures: the painted PNG in art/ when there is one (art/manifest.json),
 *  otherwise the SVG (drawn at `scale` for crisp edges). */
export async function loadArt(scene, scale = 2) {
  let painted = {}
  try { painted = await (await fetch('art/manifest.json', { cache: 'no-store' })).json() } catch { /* none yet */ }
  const load = (key, src) => new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => { scene.textures.addImage(key, img); resolve() }
    img.onerror = () => reject(new Error(`art ${key} failed`))
    img.src = src
  })
  // every painted picture, plus the SVG of anything not painted yet
  const keys = new Set([...Object.keys(ART), ...Object.keys(painted)])
  return Promise.all([...keys].map((key) => {
    if (painted[key]) return load(key, `art/${key}.png?v=${painted[key].w}x${painted[key].h}`)
    const [w, h, body] = ART[key]
    return load(key, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}">${body}</svg>`))
  }))
}
