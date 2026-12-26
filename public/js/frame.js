import { $, h } from './util.js';

// প্রোফাইল ফ্রেম: সমর্থকের ছবির ওপর img/frame.webp বসে। প্যানেলে প্রতীক দিলে সেটা ডান পাশে নিজে থেকেই আসে।
// সব কাজ ফোনেই হয়, ছবি কোথাও পাঠানো হয় না।
const SIZE = 1080;
const HOLE = { x: 540, y: 402, r: 358 };
const MARK = { x: 912, y: 540, r: 108 };

const load = (src, cors) => {
  const img = h('img', { ...(cors && { crossOrigin: 'anonymous' }), src });
  return img.decode().then(() => img);
};

const drawPerson = (c) => {
  c.fillStyle = '#cbd5e1';
  c.fillRect(0, 0, SIZE, SIZE);
  c.fillStyle = '#94a3b8';
  c.beginPath();
  c.arc(HOLE.x, 330, 130, 0, 7);
  c.ellipse(HOLE.x, 720, 250, 230, 0, 0, 7);
  c.fill();
};

const drawMark = (c, img, name) => {
  if (img) {
    const { x, y, r } = MARK;
    c.save();
    c.shadowColor = '#00000059';
    c.shadowBlur = 24;
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(x, y, r + 12, 0, 7);
    c.fill();
    c.restore();
    c.save();
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.clip();
    const k = (r * 1.5) / Math.max(img.naturalWidth, img.naturalHeight);
    const [w, t] = [img.naturalWidth * k, img.naturalHeight * k];
    c.drawImage(img, x - w / 2, y - t / 2, w, t);
    c.restore();
    c.strokeStyle = '#047857';
    c.lineWidth = 7;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.stroke();
  }
  if (!name) return;
  const label = `${name} মার্কা`;
  let size = 38;
  do c.font = `800 ${size}px "Noto Sans Bengali", sans-serif`; while (c.measureText(label).width > 290 && --size > 18);
  const w = c.measureText(label).width + 44;
  const x = Math.min(MARK.x, 1052 - w / 2);
  c.fillStyle = '#fde047';
  c.strokeStyle = '#fff';
  c.lineWidth = 6;
  c.beginPath();
  c.roundRect(x - w / 2, 622, w, 58, 29);
  c.fill();
  c.stroke();
  c.fillStyle = '#7f1d1d';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(label, x, 653);
};

export const startFrame = (site) => {
  const canvas = $('#frame-canvas');
  const c = canvas.getContext('2d');
  const zoom = $('#frame-zoom');
  const note = $('#frame-note');
  const at = { x: 0, y: 0 };
  const room = { x: 0, y: 0 }; // কোন দিকে কতটা সরানো যায়
  const slide = { x: $('#frame-x'), y: $('#frame-y') };
  let base;
  let mark;
  let photo;
  let file;

  const draw = () => {
    drawPerson(c);
    if (photo) {
      // ছবি সব সময় গোল জায়গাটা পুরো ঢেকে রাখে
      const k = ((HOLE.r * 2) / Math.min(photo.width, photo.height)) * zoom.value;
      const [w, t] = [photo.width * k, photo.height * k];
      room.x = w / 2 - HOLE.r;
      room.y = t / 2 - HOLE.r;
      for (const d of ['x', 'y']) {
        at[d] = Math.max(-room[d], Math.min(room[d], at[d]));
        slide[d].disabled = room[d] < 1;
        slide[d].value = room[d] < 1 ? 0 : at[d] / room[d];
      }
      c.drawImage(photo, HOLE.x + at.x - w / 2, HOLE.y + at.y - t / 2, w, t);
    }
    if (base) c.drawImage(base, 0, 0, SIZE, SIZE);
    drawMark(c, mark, site.symbol);
  };
  // শেয়ারের ফাইল আগেই তৈরি রাখি, কারণ ফোন শুধু চাপের সাথে সাথেই শেয়ার খুলতে দেয়
  const finish = () => {
    draw();
    if (!photo) return;
    file = null;
    canvas.toBlob((blob) => { if (blob) file = new File([blob], 'moktar-gazi-frame.jpg', { type: 'image/jpeg' }); }, 'image/jpeg', 0.93);
  };

  // ফ্রেমের পাতা খুললে তবেই ছবিগুলো নামে, হোম পাতা হালকা থাকে
  let opened = false;
  const open = () => {
    if (opened || location.hash !== '#frame') return;
    opened = true;
    draw();
    load('img/frame.webp').then((img) => { base = img; finish(); }, () => { note.textContent = 'ফ্রেম খোলা যায়নি। পাতাটি আবার খুলুন।'; });
    if (site.symbolImage) load(`${site.symbolImage}?slip`, true).then((img) => { mark = img; finish(); }, () => {});
    document.fonts.load('800 38px "Noto Sans Bengali"', 'মার্কা').finally(finish);
  };
  addEventListener('hashchange', open);
  open();

  $('#frame-pick input').addEventListener('change', async (e) => {
    const picked = e.target.files[0];
    e.target.value = '';
    if (!picked) return;
    try {
      // বড় ছবি ছোট করে রাখি, নইলে টানার সময় ফোন আটকে যায়
      const full = await createImageBitmap(picked, { imageOrientation: 'from-image' });
      const k = Math.min(1, 2000 / Math.max(full.width, full.height));
      const small = h('canvas', { width: Math.round(full.width * k), height: Math.round(full.height * k) });
      small.getContext('2d').drawImage(full, 0, 0, small.width, small.height);
      full.close();
      photo = small;
    } catch {
      note.textContent = 'এই ছবি খোলা যায়নি। JPG বা PNG ছবি দিন।';
      return;
    }
    Object.assign(at, { x: 0, y: 0 });
    zoom.value = 1.25; // একটু বড়, যাতে শুরু থেকেই সব দিকে সরানো যায়
    note.textContent = 'আপনার ছবি শুধু এই ফোনেই থাকে, কোথাও পাঠানো হয় না।';
    $('#frame-pick span').textContent = 'অন্য ছবি বাছুন';
    $('#frame-pick').classList.add('alt');
    $('#frame-tools').hidden = false;
    canvas.classList.add('on');
    finish();
  });
  zoom.addEventListener('input', draw);
  zoom.addEventListener('change', finish);
  for (const d of ['x', 'y']) {
    slide[d].addEventListener('input', () => { at[d] = slide[d].value * room[d]; draw(); });
    slide[d].addEventListener('change', finish);
  }

  // এক আঙুলে টানলে ছবি সরে, দুই আঙুলে বড়-ছোটও হয়
  const fingers = new Map();
  const grip = () => {
    const [a, b = a] = [...fingers.values()];
    const box = canvas.getBoundingClientRect();
    const k = SIZE / box.width;
    return {
      x: ((a.clientX + b.clientX) / 2 - box.left) * k - HOLE.x,
      y: ((a.clientY + b.clientY) / 2 - box.top) * k - HOLE.y,
      gap: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
    };
  };
  let last;
  let queued = false;
  canvas.addEventListener('pointerdown', (e) => {
    if (!photo || fingers.size > 1) return;
    fingers.set(e.pointerId, e);
    canvas.setPointerCapture(e.pointerId);
    last = grip();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, e);
    const now = grip();
    const before = +zoom.value;
    if (last.gap && now.gap) zoom.value = before * (now.gap / last.gap);
    const k = zoom.value / before;
    // আঙুলের নিচের জায়গাটা আঙুলের নিচেই থাকে
    at.x = now.x + (at.x - last.x) * k;
    at.y = now.y + (at.y - last.y) * k;
    last = now;
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; draw(); });
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, (e) => {
    if (!fingers.delete(e.pointerId)) return;
    if (fingers.size) last = grip(); else finish();
  });

  $('#frame-save').addEventListener('click', (e) => { e.currentTarget.href = canvas.toDataURL('image/jpeg', 0.93); });
  $('#frame-share').addEventListener('click', async () => {
    const data = { files: [file] };
    if (!file || !navigator.canShare?.(data)) {
      note.textContent = 'এই ব্রাউজার থেকে সরাসরি শেয়ার করা যায় না। ছবিটি ডাউনলোড করে দিন।';
      return;
    }
    try { await navigator.share(data); } catch (err) {
      if (err.name !== 'AbortError') note.textContent = 'শেয়ার করা যায়নি। ছবিটি ডাউনলোড করে দিন।';
    }
  });
};
