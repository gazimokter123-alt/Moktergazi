import { bn, latin, longDate } from './util.js';

const F = '"Anek Bangla", "Noto Sans Bengali", sans-serif';
const INK = '#12372a';

// লেখা জায়গায় না ধরলে অক্ষর ছোট করে
function text(c, value, x, y, max, size, weight = 600, color = INK) {
  c.fillStyle = color;
  do c.font = `${weight} ${size}px ${F}`; while (c.measureText(value).width > max && (size -= 2) > 16);
  c.fillText(value, x, y, max);
}

export function drawSlip(canvas, d, site) {
  const W = (canvas.width = 1200);
  const H = (canvas.height = 760);
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = INK;
  c.lineWidth = 6;
  c.strokeRect(16, 16, W - 32, H - 32);
  c.fillStyle = INK;
  c.fillRect(16, 16, W - 32, 118);
  text(c, 'ভোটার স্লিপ', 52, 96, 420, 62, 800, '#fff');
  c.textAlign = 'right';
  text(c, site.union ? `${site.union} ইউনিয়ন পরিষদ নির্বাচন` : 'ইউনিয়ন পরিষদ নির্বাচন', W - 52, 90, 640, 38, 600, '#ffd91f');
  c.textAlign = 'left';

  const cell = (label, value, x, y, w) => {
    text(c, label, x, y, w, 27, 500, '#4b6158');
    if (value) text(c, value, x, y + 50, w, 44, 700);
    c.lineWidth = 2;
    c.setLineDash(value ? [] : [6, 7]);
    c.beginPath();
    c.moveTo(x, y + 68);
    c.lineTo(x + w, y + 68);
    c.stroke();
    c.setLineDash([]);
  };
  const num = (v) => bn(latin(v ?? ''));
  cell('ভোটারের নাম', d.name, 52, 186, 700);
  cell('ওয়ার্ড', d.ward && `${bn(d.ward)} নং`, 800, 186, 348);
  cell('ভোটার নম্বর', num(d.voter), 52, 306, 700);
  cell('ক্রমিক নম্বর', num(d.serial), 800, 306, 348);
  cell('ভোটকেন্দ্র', d.centre, 52, 426, 700);
  cell('কক্ষ নম্বর', num(d.room), 800, 426, 348);

  c.fillStyle = '#ffd91f';
  c.fillRect(19, 540, W - 38, 201);
  text(c, 'ভোটের দিন', 52, 596, 400, 27, 500);
  text(c, site.dateConfirmed ? longDate(site.electionDate) : 'তারিখ চূড়ান্ত হলে বসবে', 52, 648, 560, 42, 800);
  text(c, 'ভোট দেওয়া আপনার অধিকার।', 52, 704, 560, 30, 500);
  text(c, 'চেয়ারম্যান পদপ্রার্থী', 680, 596, 460, 27, 500);
  text(c, site.name ?? 'প্রার্থীর নাম', 680, 648, 460, 42, 800);
  text(c, `প্রতীক: ${site.symbol ?? 'বরাদ্দের পর বসবে'}`, 680, 704, 460, 32, 600);
}
