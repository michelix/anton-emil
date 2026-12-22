/* Zeichnet die Karten fürs Pack-Memory (je Ding zwei Varianten) als SVG.
   Aufruf: node karten.js  -> schreibt karten.html; render.js macht daraus img/memory/<id>.jpg */
const L = 'stroke="#3a2a20" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
const hi = (d, o = .35) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity="${o}"/>`;
const boot = (c, cuff, sole, laces) => `<g ${L}><path d="M66 36 h62 v84 q44 6 54 32 v16 h-128 z" fill="${c}"/><path d="M54 150 h128 v18 h-128z" fill="${sole}"/>${cuff ? `<path d="M58 26 q40 -16 78 0 v28 q-40 -14 -78 0z" fill="${cuff}"/>` : `<path d="M66 36 h62" fill="none"/>`}${laces ? `<path d="M90 60 l26 12 M116 60 l-26 12 M90 84 l26 12 M116 84 l-26 12 M90 108 l26 12 M116 108 l-26 12" fill="none" stroke="#fff4c9" stroke-width="5"/>` : `<path d="M88 76 h28 M88 96 h28 M88 116 h28" fill="none"/>`}</g>${hi('M76 60 v60')}`;
const pants = (c, dark, brace, stripe) => `<g ${L}><path d="M58 50 h84 l10 126 h-40 l-12 -86 l-12 86 h-40 z" fill="${c}"/>${brace ? `<path d="M70 50 l-10 -36 M130 50 l10 -36" fill="none" stroke="${brace}" stroke-width="10"/>` : ''}<path d="M58 50 h84 v16 h-84z" fill="${dark}"/>${stripe ? `<path d="M52 92 l-4 80 M148 92 l4 80" fill="none" stroke="${stripe}" stroke-width="7"/>` : `<path d="M50 156 h40 M110 156 h40" fill="none" stroke="#f2c14e" stroke-width="7"/>`}</g>${hi('M72 76 l-6 80')}`;
const suit = (c, zip, band, hood) => `<g ${L}>${hood ? `<path d="M76 30 q24 -30 48 0" fill="${c}"/>` : ''}<path d="M74 28 q26 -12 52 0 l34 18 l18 56 l-22 8 l-12 -34 v54 l4 70 h-32 l-6 -60 l-6 60 h-32 l4 -70 v-54 l-12 34 l-22 -8 l18 -56 z" fill="${c}"/><path d="M100 26 v100" fill="none" stroke="${zip}" stroke-width="5"/><path d="M70 72 h60" fill="none" stroke="${band}" stroke-width="10"/></g>${hi('M64 60 l-12 36')}`;
const hatBobble = (c, s) => `<g ${L}><path d="M46 140 q4 -94 54 -98 q50 4 54 98 z" fill="${c}"/><path d="M68 70 q32 -10 64 0 M58 100 q42 -12 84 0" fill="none" stroke="${s}" stroke-width="9"/><rect x="38" y="132" width="124" height="32" rx="15" fill="#f3ead8"/><circle cx="100" cy="36" r="19" fill="#f3ead8"/></g>`;
const hatFlap = (c, s) => `<g ${L}><path d="M44 128 q2 -92 56 -94 q54 2 56 94 z" fill="${c}"/><path d="M44 116 q-2 30 14 40 q16 -6 16 -36z M156 116 q2 30 -14 40 q-16 -6 -16 -36z" fill="${c}"/><path d="M58 156 v26 M142 156 v26" fill="none"/><circle cx="58" cy="186" r="6" fill="${s}"/><circle cx="142" cy="186" r="6" fill="${s}"/>${[70,100,130].map(x=>`<path d="M${x-8} 80 l8 -10 l8 10 l-8 10z" fill="${s}" stroke="none"/>`).join('')}</g>`;
const mitten = (c, cuff) => [`<g transform="rotate(-12 70 110)"><path d="M46 162 v-72 q0 -36 32 -36 q32 0 32 36 v72z" fill="${c}"/><path d="M46 106 q-26 -4 -22 -28 q12 -8 24 6" fill="${c}"/><rect x="42" y="150" width="72" height="20" rx="8" fill="${cuff}"/></g>`, `<g transform="rotate(12 130 110) translate(44 0)"><path d="M46 162 v-72 q0 -36 32 -36 q32 0 32 36 v72z" fill="${c}"/><path d="M110 106 q26 -4 22 -28 q-12 -8 -24 6" fill="${c}"/><rect x="42" y="150" width="72" height="20" rx="8" fill="${cuff}"/></g>`].map(g => `<g ${L}>${g}</g>`).join('');
const glove = c => [0, 1].map(i => `<g ${L} transform="${i ? 'translate(200 0) scale(-1 1) ' : ''}rotate(-10 70 110)"><path d="M44 166 v-64 q0 -12 6 -18 v-40 q0 -10 10 -10 q10 0 10 10 v30 v-42 q0 -10 10 -10 q10 0 10 10 v42 v-36 q0 -10 10 -10 q10 0 10 10 v40 q8 2 8 14 v74z" fill="${c}"/><path d="M44 110 q-22 -6 -18 -30 q10 -6 20 4" fill="${c}"/><rect x="40" y="154" width="72" height="18" rx="8" fill="#3a2a20" opacity=".25"/></g>`).join('');
const socks = (a, b, pat) => `<g ${L}>${[[34, a], [70, b]].map(([x, c], i) => `<g transform="translate(${x} ${i * 10})"><path d="M18 18 h38 v86 q0 14 14 18 h22 q16 0 16 18 q0 18 -18 18 h-50 q-22 0 -22 -24z" fill="${c}"/>${pat === 'ring' ? `<path d="M18 38 h38 M18 58 h38 M18 78 h38" fill="none" stroke="#fff" stroke-width="7" opacity=".85"/>` : [30, 50, 70, 90, 118].map((y, k) => `<circle cx="${k % 2 ? 44 : 30}" cy="${y}" r="5" fill="#fff" stroke="none"/>`).join('')}<path d="M18 18 h38 v10 h-38z" fill="#fff" opacity=".7"/></g>`).join('')}</g><text x="0" y="196" font-size="34" font-weight="800" fill="#3a2a20" font-family="Baloo 2">×2</text>`;
const undies = (c, p, kind) => `<g ${L}><path d="M54 22 h92 l28 30 l-16 14 l-16 -14 v56 h-80 v-56 l-16 14 l-16 -14z" fill="${c}"/><path d="M66 112 h68 l6 72 h-30 l-10 -52 l-10 52 h-30z" fill="${c}"/><path d="M88 22 q12 12 24 0" fill="none"/></g>${kind === 'ring' ? `<path d="M70 44 h60 M70 64 h60 M70 84 h60 M74 140 h20 M106 140 h20 M76 162 h16 M108 162 h16" fill="none" stroke="${p}" stroke-width="5"/>` : [[76, 46], [114, 50], [96, 70], [76, 92], [120, 90], [82, 140], [118, 150], [84, 170], [116, 172]].map(([x, y]) => `<path d="M${x} ${y + 4} q-8 -6 -4 -11 q4 -3 4 2 q0 -5 4 -2 q4 5 -4 11z" fill="${p}"/>`).join('')}`;
const steam = `<path d="M70 52 q-10 -12 0 -24 q10 -12 0 -24 M100 52 q-10 -12 0 -24 q10 -12 0 -24 M130 52 q-10 -12 0 -24 q10 -12 0 -24" fill="none" stroke="#a9bdd1" stroke-width="6" stroke-linecap="round"/>`;
const towelFold = (c, s) => `${steam}<g ${L}><path d="M30 88 h140 v76 h-140z" fill="${c}"/><path d="M30 106 h140 M30 148 h140" fill="none" stroke="${s}" stroke-width="8"/><path d="M30 88 q0 -16 16 -16 h108 q16 0 16 16" fill="${c}"/></g>${hi('M44 124 h112', .3)}`;
const towelRoll = (c, s) => `${steam}<g ${L}><rect x="34" y="84" width="132" height="80" rx="40" fill="${c}"/><path d="M60 86 v76 M90 84 v80 M120 84 v80" fill="none" stroke="${s}" stroke-width="8"/><ellipse cx="146" cy="124" rx="20" ry="40" fill="${c}"/><path d="M146 104 q-12 20 0 40 q10 -10 4 -22" fill="none"/></g>`;
const pack = (c, d, pk) => `<g ${L}><path d="M54 62 q0 -42 46 -42 q46 0 46 42 v104 q0 14 -14 14 h-64 q-14 0 -14 -14z" fill="${c}"/><path d="M54 72 q46 28 92 0" fill="${d}"/><path d="M84 20 q16 -16 32 0" fill="none"/>${pk ? `<rect x="68" y="112" width="64" height="48" rx="10" fill="${d}"/><path d="M68 128 h64" fill="none"/><path d="M38 100 h16 v50 h-16z M146 100 h16 v50 h-16z" fill="${d}"/>` : `<path d="M100 96 v70" fill="none"/><circle cx="100" cy="96" r="7" fill="#f2c14e"/><path d="M62 150 h76" fill="none" stroke="#f2c14e" stroke-width="6"/>`}</g>${hi('M66 70 v80')}`;

const CARDS = {
  'stiefel-a': ['Stiefel', boot('#8a5a33', '#f3ead8', '#3e2c22')],
  'stiefel-b': ['Stiefel', boot('#c63b30', null, '#2b2b2b', true)],
  'skihose-a': ['Skihose', pants('#2f6fb3', '#1f4e86', '#d6403a')],
  'skihose-b': ['Skihose', pants('#4a4f57', '#30343a', null, '#5bc26a')],
  'schianzug-a': ['Schianzug', suit('#d6403a', '#f2c14e', '#ffffff', false)],
  'schianzug-b': ['Schianzug', suit('#2a9d9a', '#ffffff', '#f28c28', true)],
  'muetze-a': ['Mütze', hatBobble('#d6403a', '#ffffff')],
  'muetze-b': ['Mütze', hatFlap('#3b67b0', '#f2c14e')],
  'handschuhe-a': ['Handschuhe', mitten('#3f8f4e', '#f3ead8')],
  'handschuhe-b': ['Handschuhe', glove('#f2b632')],
  'socken-a': ['2 Paar Socken', socks('#d6403a', '#2f6fb3', 'ring')],
  'socken-b': ['2 Paar Socken', socks('#3f8f4e', '#8e5bb5', 'dot')],
  'unterwaesche-a': ['Warme Unterwäsche', undies('#cfe3f5', '#8fb3da', 'ring')],
  'unterwaesche-b': ['Warme Unterwäsche', undies('#f6d3da', '#d6403a', 'heart')],
  'handtuch-a': ['Handtuch für die Sauna', towelFold('#f2c14e', '#d6403a')],
  'handtuch-b': ['Handtuch für die Sauna', towelRoll('#ffffff', '#3b8fd9')],
  'rucksack-a': ['Rucksack', pack('#3f8f4e', '#2e6e3b', true)],
  'rucksack-b': ['Rucksack', pack('#f28c28', '#c96a12', false)]
};
/* Jede Karte hat einen eigenen kräftigen Hintergrund mit eigenem Muster, damit man sie sich leichter merkt */
const BG = {
  'stiefel-a': ['#7fc8f8', 'schnee'], 'stiefel-b': ['#ffd23f', 'punkte'],
  'skihose-a': ['#ffb3c6', 'sterne'], 'skihose-b': ['#b8e986', 'streifen'],
  'schianzug-a': ['#9ad1d4', 'wellen'], 'schianzug-b': ['#ffcf99', 'herzen'],
  'muetze-a': ['#a5d8a0', 'punkte'], 'muetze-b': ['#ffe066', 'sterne'],
  'handschuhe-a': ['#e76f51', 'sterne'], 'handschuhe-b': ['#a0c4ff', 'karo'],
  'socken-a': ['#43aa8b', 'karo'], 'socken-b': ['#caffbf', 'wellen'],
  'unterwaesche-a': ['#ffadad', 'herzen'], 'unterwaesche-b': ['#bdb2ff', 'punkte'],
  'handtuch-a': ['#8ecae6', 'wellen'], 'handtuch-b': ['#f7a072', 'sterne'],
  'rucksack-a': ['#ffc6ff', 'karo'], 'rucksack-b': ['#3d5a80', 'schnee']
};
const PAT = {
  punkte: '<circle cx="15" cy="15" r="7"/><circle cx="45" cy="45" r="7"/>',
  sterne: '<path d="M15 4 l3.5 7 7.5 1 -5.5 5 1.5 7.5 -7 -3.5 -7 3.5 1.5 -7.5 -5.5 -5 7.5 -1z"/><path transform="translate(30 30)" d="M15 4 l3.5 7 7.5 1 -5.5 5 1.5 7.5 -7 -3.5 -7 3.5 1.5 -7.5 -5.5 -5 7.5 -1z"/>',
  schnee: '<g stroke-width="3.5" stroke-linecap="round"><path d="M15 4 v22 M5 9 l20 12 M25 9 l-20 12"/><path transform="translate(30 30)" d="M15 4 v22 M5 9 l20 12 M25 9 l-20 12"/></g>',
  streifen: '<path d="M-10 10 l20 -20 M-10 40 l50 -50 M-10 70 l80 -80 M20 70 l50 -50 M50 70 l20 -20" stroke-width="9"/>',
  herzen: '<path d="M15 24 q-12 -8 -6 -15 q6 -5 6 2 q0 -7 6 -2 q6 7 -6 15z"/><path transform="translate(30 30)" d="M15 24 q-12 -8 -6 -15 q6 -5 6 2 q0 -7 6 -2 q6 7 -6 15z"/>',
  wellen: '<path d="M0 15 q7.5 -10 15 0 t15 0 t15 0 t15 0 M0 45 q7.5 -10 15 0 t15 0 t15 0 t15 0" fill="none" stroke-width="5"/>',
  karo: '<rect x="0" y="0" width="30" height="30"/><rect x="30" y="30" width="30" height="30"/>'
};
const bgSvg = id => { const [c, p] = BG[id]; return `<svg class="bg" viewBox="0 0 300 400"><rect width="300" height="400" fill="${c}"/><defs><pattern id="p-${id}" width="60" height="60" patternUnits="userSpaceOnUse" patternTransform="rotate(${p === 'karo' ? 0 : 8})"><g fill="#fff" stroke="#fff" opacity=".45">${PAT[p]}</g></pattern></defs><rect width="300" height="400" fill="url(#p-${id})"/></svg>`; };
module.exports = CARDS;
if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const F = f => 'file://' + path.resolve(__dirname, '../../fonts/' + f);
  const html = `<!doctype html><html><head><style>
@font-face{font-family:"Baloo 2";font-weight:800;src:url(${F('baloo-2-latin-800-normal.woff2')})}
@font-face{font-family:G;src:url(${F('gochi-hand-latin-400-normal.woff2')})}
body{margin:0;display:flex;flex-wrap:wrap;width:${300 * 6}px}
.k{width:300px;height:400px;position:relative;overflow:hidden;background:radial-gradient(circle at 50% 42%,#fffaf0,#f6e9cf 75%,#ecd8b2)}
.k svg.bg{position:absolute;inset:0;width:100%;height:100%}
.k::after{content:"";position:absolute;inset:0;filter:url(#paper);opacity:.25;background:#c8a878;mix-blend-mode:multiply;pointer-events:none}
.k svg.art{position:absolute;left:14px;top:14px;width:272px;height:272px;filter:drop-shadow(0 0 6px #fff) drop-shadow(0 0 3px #fff)}
.k p{position:absolute;left:16px;right:16px;bottom:18px;margin:0;text-align:center;font-family:G;font-size:30px;line-height:1.05;color:#3a2a20;padding:6px 10px;background:#fffaf0;border-radius:18px;box-shadow:0 3px 0 #0002}
</style></head><body><svg width="0" height="0" style="position:absolute"><filter id="paper"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .6 0"/></filter>
<filter id="wc"><feTurbulence baseFrequency=".03" numOctaves="3" seed="3"/><feDisplacementMap in="SourceGraphic" scale="4"/></filter></svg>
<div class="k" id="kachel" style="width:400px;height:300px">${[['muetze-a',14,40,120],['socken-a',290,24,100],['handschuhe-a',18,170,110],['stiefel-b',286,160,104],['rucksack-a',120,52,170]].map(([id,x,y,w]) => `<svg style="overflow:hidden;position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${w}px" viewBox="0 0 200 200"><g filter="url(#wc)">${CARDS[id][1]}</g></svg>`).join('')}</div>
${Object.entries(CARDS).map(([id, [n, s]]) => `<div class="k" id="${id}">${bgSvg(id)}<svg class="art" viewBox="0 0 200 200"><g filter="url(#wc)">${s}</g></svg><p>${n}</p></div>`).join('\n')}
</body></html>`;
  fs.writeFileSync(path.join(__dirname, 'karten.html'), html);
}
