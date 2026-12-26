// সরিষা ক্ষেতের ছবি। একই seed থাকায় প্রতিবার একই ছবি আঁকা হয়।
const W = 1600, H = 1000;
let seed = 7;
const rnd = (a = 0, b = 1) => {
  seed = (seed * 16807) % 2147483647;
  return a + (b - a) * (seed / 2147483647);
};
const n = Math.round;

const FROND = [-175, -150, -120, -90, -60, -30, -5, 20, 160].map((deg, i) => {
  const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180);
  return `<path d="M4-170Q${n(4 + c * 42)} ${n(-190 + s * 30)} ${n(4 + c * 78)} ${n(-160 + s * 52)}Q${n(4 + c * 36)} ${n(-172 + s * 26)} 4-170Z" fill="${i % 2 ? '#3b7350' : '#2f6246'}"/>`;
}).join('');

const DEFS = `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d6"/><stop offset="1" stop-color="#ffdf8e"/></linearGradient>
<linearGradient id="land" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3cf3f"/><stop offset="1" stop-color="#f2b705"/></linearGradient>
<g id="bloom"><circle cx="-5" r="6" fill="#ffd91f"/><circle cx="5" r="6" fill="#ffe452"/><circle cy="-5" r="6" fill="#ffe866"/><circle cy="5" r="6" fill="#f5b800"/><circle r="2.6" fill="#a86a00"/></g>
<g id="palm"><path d="M-4 0C-2-60-9-110 2-170L8-170C0-110 7-60 6 0Z" fill="#5a5a35"/>${FROND}<path d="M7-152h13l-2 16h-10z" fill="#b5532c"/></g></defs>`;

const trees = (y, h, color, lo, hi) => {
  let d = `M-20 ${y + 80}V${y}`;
  for (let x = -20; x < W + 20;) {
    const w = n(rnd(lo, hi)), k = n(rnd(h / 2, h));
    d += `q${n(w * 0.1)} ${-k} ${n(w * 0.5)} ${-k}q${n(w * 0.4)} 0 ${n(w * 0.5)} ${k}`;
    x += w;
  }
  return `<path d="${d}V${y + 80}Z" fill="${color}"/>`;
};
const house = (x, y, s, wall, roof, shade) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0V-46H120V0Z" fill="${wall}"/><path d="M120 0V-46L160-52V-4Z" fill="${shade}"/><path d="M-12-44L18-84H140L128-44Z" fill="${roof}"/><path d="M128-44L140-84L172-50Z" fill="${shade}"/><path d="M50 0V-32H72V0Z" fill="#12372a"/><path d="M14-32h20v16h-20zM88-32h20v16h-20z" fill="#12372a" opacity=".7"/></g>`;
const bloom = (x, y, s) => `<use href="#bloom" transform="translate(${n(x)} ${n(y)}) scale(${s.toFixed(2)})"/>`;

export function drawScene(el) {
  let o = DEFS + `<rect width="${W}" height="${H}" fill="url(#sky)"/><circle cx="1010" cy="400" r="150" fill="#fff" opacity=".55"/><circle cx="1010" cy="400" r="104" fill="#fffdf2"/>`;
  o += '<g transform="translate(0 120)">' + trees(560, 60, '#d9d9a0', 90, 170) + trees(580, 56, '#a9bd84', 70, 140) + '<path d="M0 588H1600V640H0Z" fill="#a9bd84"/>';
  for (const [x, s] of [[640, 0.8], [715, 1.05], [1240, 0.95], [1440, 1.15], [1510, 0.85]]) o += `<use href="#palm" transform="translate(${x} 606) scale(${s})"/>`;
  o += trees(612, 44, '#5f8f5c', 60, 120);
  o += house(760, 634, 1, '#e9c9a0', '#b9452e', '#8e3524') + house(930, 630, 0.75, '#d7dccb', '#8fa7a3', '#6d8784') + house(1310, 632, 0.9, '#e9c9a0', '#8fa7a3', '#6d8784') + '</g>';
  o += `<path d="M0 754Q400 740 800 752T1600 746V${H}H0Z" fill="url(#land)"/>`;
  for (let i = -22; i < 23; i++) o += `<path d="M${800 + i * 34} 754L${774 + i * 190} ${H}h52Z" fill="#7f9a2e" opacity=".5"/>`;
  const dots = Array.from({ length: 700 }, () => { const t = rnd() ** 0.8; return [rnd(-10, W + 10), 760 + t * 240, 0.18 + t * 0.95]; });
  o += dots.sort((a, b) => a[1] - b[1]).map((d) => bloom(...d)).join('');
  for (let i = 0; i < 46; i++) {
    const x = rnd(0, W), h = rnd(60, 150), k = rnd(-14, 14);
    o += `<path d="M${n(x)} ${H}q${n(k)} ${n(-h / 2)} ${n(k)} ${n(-h)}" stroke="#4c7a34" stroke-width="5" fill="none"/>`;
    for (let j = 0; j < 5; j++) o += bloom(x + k + rnd(-16, 16), H - h + rnd(-14, 22), rnd(1.1, 1.7));
  }
  el.innerHTML = o;
}
