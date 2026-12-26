import { bn, latin, longDate } from './util.js';

const F = '"Noto Sans Bengali", sans-serif';
const INK = '#0f172a';

// লেখা জায়গায় না ধরলে অক্ষর ছোট করে
function text(c, value, x, y, max, size, weight = 600, color = INK) {
  c.fillStyle = color;
  do c.font = `${weight} ${size}px ${F}`; while (c.measureText(value).width > max && (size -= 2) > 16);
  c.fillText(value, x, y, max);
}

// ছবি কেটে ঘর ভরায় (cover), অথবা পুরোটা ঘরে ধরায় (contain)
function picture(c, img, x, y, w, h, r, cover) {
  const k = Math[cover ? 'max' : 'min'](w / img.naturalWidth, h / img.naturalHeight);
  const iw = img.naturalWidth * k;
  const ih = img.naturalHeight * k;
  c.save();
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = '#fff';
  c.fill();
  c.clip();
  c.drawImage(img, x + (w - iw) / 2, y + (cover ? 0 : (h - ih) / 2), iw, ih);
  c.restore();
}

export function drawSlip(canvas, d, site, art = {}) {
  const W = (canvas.width = 1200);
  // পিতা-মাতার নাম থাকলে এক সারি বাড়ে
  const more = d.father || d.mother ? 136 : 0;
  const H = (canvas.height = 900 + more);
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, W, H);

  const g = c.createLinearGradient(0, 270, W, 0);
  g.addColorStop(0, '#022c22');
  g.addColorStop(0.55, '#065f46');
  g.addColorStop(1, '#0d9488');
  c.fillStyle = g;
  c.fillRect(0, 0, W, 270);
  const left = art.photo ? 270 : 56;
  const right = art.symbolImage ? 230 : 56;
  if (art.photo) picture(c, art.photo, 56, 30, 176, 210, 28, true);
  if (art.symbolImage) picture(c, art.symbolImage, W - 206, 60, 150, 150, 75, false);
  const room = W - left - right;
  text(c, `চেয়ারম্যান পদপ্রার্থী${site.union ? `, ${site.union} ইউনিয়ন পরিষদ` : ''}`, left, 84, room, 32, 500, '#d1fae5');
  text(c, site.name ?? 'প্রার্থীর নাম', left, 162, room, 64, 800, '#fff');
  text(c, `প্রতীক: ${site.symbol ?? 'বরাদ্দের পর বসবে'}`, left, 224, room, 36, 600, '#fcd34d');

  const cell = (label, value, x, y, w, color) => {
    text(c, label, x, y, w, 28, 500, '#526074');
    if (value) text(c, value, x, y + 54, w, 44, 700, color);
    c.strokeStyle = value ? '#e2e8f0' : '#94a3b8';
    c.lineWidth = 2;
    c.setLineDash(value ? [] : [6, 7]);
    c.beginPath();
    c.moveTo(x, y + 80);
    c.lineTo(x + w, y + 80);
    c.stroke();
    c.setLineDash([]);
  };
  const num = (v) => bn(latin(v ?? ''));
  cell('ভোটারের নাম', d.name, 56, 340, 690);
  cell('ওয়ার্ড', d.ward && `${bn(d.ward)} নং`, 800, 340, 344);
  if (more) {
    cell('পিতা', d.father, 56, 476, 520);
    cell('মাতা', d.mother, 624, 476, 520);
    c.translate(0, more);
  }
  cell('ভোটার নম্বর', num(d.voter), 56, 476, 690);
  cell('ক্রমিক নম্বর', `${num(d.serial)}${d.serial && d.sex ? (d.sex === 'm' ? ' (পুরুষ)' : ' (মহিলা)') : ''}`, 800, 476, 344, '#be123c');
  cell(!d.centre && d.area ? 'ভোটার এলাকা' : 'ভোটকেন্দ্র', d.centre || d.area, 56, 612, 690);
  cell('কক্ষ নম্বর', num(d.room), 800, 612, 344);

  c.fillStyle = '#ecfdf5';
  c.fillRect(0, 740, W, 160);
  text(c, 'ভোটের দিন', 56, 800, 400, 28, 500, '#526074');
  text(c, site.hasDate ? longDate(site.electionDate) : 'তারিখ চূড়ান্ত হলে বসবে', 56, 854, 690, 42, 800, '#064e3b');
  text(c, 'ভোটার স্লিপ', 800, 840, 344, 52, 800, '#047857');
}
