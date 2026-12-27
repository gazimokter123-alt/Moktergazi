import { developer } from './content.js';
import { loadSite } from './site.js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { $, bn, latin, h, CATEGORIES, longDate, shortDate, video } from './util.js';
import { drawSlip } from './slip.js';
import { startFrame } from './frame.js';
import { startProblem } from './problem.js';
import { startStatus } from './status.js';
import { startServices } from './services.js';

const { site, state, published } = await loadSite();
document.body.classList.remove('loading');
if (state === 'hidden') {
  for (const el of document.body.children) el.hidden = true;
  $('#soon').hidden = false;
}

const blank = (label) => h('span', { className: 'blank', title: 'এই তথ্য এখনো পাওয়া যায়নি' }, label);
const LABELS = { name: 'প্রার্থীর নাম', union: 'ইউনিয়নের নাম', upazila: 'উপজেলা, জেলা', symbol: 'প্রতীকের নাম', slogan: 'স্লোগান এখানে বসবে', office: 'নির্বাচনী কার্যালয়ের ঠিকানা', votingHours: 'সময় পরে জানানো হবে', pledgeIntro: 'অঙ্গীকারনামার ভূমিকা এখানে বসবে', pledgeClose: 'শেষ কথা এখানে বসবে', intro: 'প্রার্থীর দুই-তিন লাইনের সংক্ষিপ্ত পরিচয় এখানে বসবে' };
const icon = (name) => {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  return t.content.firstChild;
};

for (const el of document.querySelectorAll('[data-t]')) {
  const key = el.dataset.t;
  el.replaceChildren(site[key] || (published ? '' : blank(LABELS[key])));
}
$('#draft').hidden = published || state === 'hidden';
if (site.name) document.title = `${site.name} | চেয়ারম্যান পদপ্রার্থী`;
if (published) $('meta[name=robots]')?.remove();
for (const el of document.querySelectorAll('[data-photo]')) if (site.photo) el.replaceChildren(h('img', { src: site.photo, alt: site.name ?? 'প্রার্থীর ছবি' }));
for (const el of document.querySelectorAll('[data-symbol]')) if (site.symbolImage) el.replaceChildren(h('img', { src: site.symbolImage, alt: '' }));
if (site.phone) {
  const tel = `tel:${latin(site.phone)}`;
  $('#call').href = tel;
  $('#call').replaceChildren(icon('phone'), 'কল করুন');
  $('#contact').append(h('a', { href: tel }, site.phone));
}
if (site.facebook) $('#contact').append(h('a', { href: site.facebook, rel: 'noopener' }, 'ফেসবুক পেজ'));

// হোম পাতায় জায়গা বাঁচাতে শুধু লোগো, পুরো তথ্য #developer পাতায়
$('#dev-name').textContent = developer.name;
$('#dev-logos').append(...developer.links.map(([pic, label, , href]) => h('a', { href, target: '_blank', rel: 'noopener', title: label, ariaLabel: label, className: pic }, icon({ phone: 'l-wa', fb: 'l-fb' }[pic] ?? pic))));
for (const box of document.querySelectorAll('[data-dev]')) box.append(
  h('p', { className: 'dev-name' }, h('span', { className: 'bubble' }, icon('code')), h('span', {}, h('b', {}, developer.name), h('small', {}, 'ওয়েবসাইট ডেভেলপার'))),
  ...developer.links.map(([pic, label, text, href]) => h('a', { href, target: '_blank', rel: 'noopener' },
    h('span', { className: 'bubble soft' }, icon(pic)), h('span', {}, h('small', {}, label), h('b', {}, text)))));

for (const group of ['personal', 'political', 'social']) {
  const rows = site[group].filter(([, value]) => value || !published);
  $(`#${group}`).append(...rows.map(([term, value]) => h('div', {}, h('dt', {}, term), h('dd', {}, value || blank('তথ্য বসবে')))));
  $(`#${group}`).parentElement.hidden = !rows.length;
}
$('#struggle-list').append(...site.struggle.filter(([, text]) => text).map(([title, text], i) => h('details', { className: 'fold', open: i === 0 },
  h('summary', {}, h('span', { className: 'bubble' }, bn(i + 1)), h('span', {}, h('b', {}, title)), icon('down')),
  h('p', { className: 'story' }, text))));
const letter = ([title, text, src, note]) => h('div', { className: 'card letter' }, h('h2', {}, title), h('p', {}, text),
  h('a', { href: src, target: '_blank', rel: 'noopener', ariaLabel: `${title}, চিঠি বড় করে দেখুন` }, h('img', { src, alt: title, loading: 'lazy' })), h('small', {}, `${note} ছবিতে চাপলে বড় হবে।`));
$('#effort-list').append(...site.efforts.map(letter));
$('#effort-first').append(...site.efforts.slice(0, 1).map(letter));
$('#effort-more').hidden = site.efforts.length < 2;
const pledges = site.pledges.map(([title, text]) => [title, text.split('\n').map((line) => line.trim()).filter(Boolean)]);
$('#pledge-list').append(...pledges.map(([title, lines], i) => h('details', { className: 'fold', open: i === 0 },
  h('summary', {}, h('span', { className: 'bubble' }, bn(i + 1)), h('span', {}, h('b', {}, title)), icon('down')),
  h('ol', {}, ...lines.map((line) => h('li', {}, line))))));
$('#pledge-count').textContent = `${bn(pledges.length)}টি বিষয়ে ${bn(pledges.flatMap(([, lines]) => lines).length)}টি অঙ্গীকার`;
$('#pledge-tiles').append(...site.pledges.slice(0, 6).map(([title]) => h('span', {}, title)));
$('#pledge-note').hidden = site.hasPledges;

const tile = (src) => h('a', { href: src, target: '_blank', rel: 'noopener' }, h('img', { src, alt: 'প্রচারণার ছবি', loading: 'lazy' }));
const empty = () => h('span', { className: 'spot' }, 'ছবি বসবে');
$('#struggle-photos').append(...site.strugglePhotos.map(tile));
const shots = site.gallery;
$('#gallery-all').append(...(shots.length ? shots.map(tile) : [1, 2, 3, 4].map(empty)));
$('#gallery-few').append(...(shots.length ? shots.slice(0, 4).map(tile) : [1, 2, 3, 4].map(empty)));
if (shots.length > 4) {
  const last = $('#gallery-few').lastChild;
  last.href = '#gallery';
  last.removeAttribute('target');
  last.append(h('b', {}, 'আরও দেখুন', h('small', {}, `মোট ${bn(shots.length)}টি ছবি`)));
}

// ভিডিও চাপলে তবেই ফেসবুক থেকে আনা হয়, যাতে পাতা হালকা থাকে
const videos = site.videos.map(([title, link]) => [title, video(link ?? '')]).filter(([, v]) => v);
const clip = ([title, v]) => {
  const play = h(v.embed ? 'button' : 'a', { className: 'play', ariaLabel: `${title || 'ভিডিও'} চালান`, ...(v.embed ? { type: 'button' } : { href: v.href, target: '_blank', rel: 'noopener' }) }, h('span', {}, icon('play')));
  const box = h('div', { className: v.tall ? 'screen tall' : 'screen' }, play);
  if (v.embed) play.addEventListener('click', () => {
    const size = `&width=${box.clientWidth}&height=${box.clientHeight}`;
    const frame = h('iframe', { src: v.embed + (v.embed.includes('facebook') ? size : ''), title: title || 'ভিডিও', allowFullscreen: true, allow: 'autoplay; encrypted-media; picture-in-picture; web-share' });
    box.replaceChildren(frame);
    frame.focus();
  });
  // অন্য পাতায় গেলে ভিডিও বন্ধ হয়
  addEventListener('hashchange', () => box.replaceChildren(play));
  return h('div', { className: 'card' }, ...(title ? [h('b', {}, title)] : []), box, h('a', { className: 'btn alt', href: v.href, target: '_blank', rel: 'noopener' }, icon('video'), v.site));
};
$('#videos').append(...videos.map(clip));
$('#video-first').append(...videos.slice(0, 1).map(clip));
$('#video-more').hidden = videos.length < 2;

// প্রকাশিত সাইটে খালি বা নমুনা অংশ দেখানো হয় না
const has = {
  developer: true,
  frame: true,
  solution: true,
  services: true,
  idea: true,
  voter: true,
  ...site,
  aid: site.aid.length,
  river: site.river.length,
  abroad: site.abroad.length,
  date: site.hasDate,
  pledges: site.hasPledges && site.pledges.length,
  gallery: shots.length || videos.length,
  shots: shots.length,
  videos: videos.length,
  strugglePhotos: site.strugglePhotos.length,
  efforts: site.efforts.length,
  struggle: site.struggle.some(([, text]) => text) || site.strugglePhotos.length,
  slip: true,
  guide: true,
  problem: true,
  about: site.intro || [site.personal, site.political, site.social].flat().some(([, value]) => value),
};
const missing = (key) => published && !has[key];
for (const el of document.querySelectorAll('[data-need]')) if (missing(el.dataset.need)) el.hidden = true;
if (site.symbol) $('#vote-for').replaceChildren(h('small', {}, 'ভোট দিন'), h('b', {}, site.symbol), h('small', {}, 'প্রতীকে'));

// প্রতিটি অংশ আলাদা পাতার মতো খোলে, ঠিকানা #slip, #guide ইত্যাদি
const sheet = $('#sheet');
const views = [...document.querySelectorAll('.view')];
const toServices = ['#services', 'নাগরিক সেবায় ফিরুন'];
const PARENT = { voter: ['#slip', 'খোঁজার পাতায় ফিরুন'], aid: toServices, river: toServices, abroad: toServices, idea: toServices };
let slipReady = false; // স্লিপ তৈরি হলে তবেই #voter পাতা খোলে
let resultsAt = 0;
const show = (moved) => {
  if (location.hash === '#voter' && !slipReady) history.replaceState(null, '', '#slip');
  const id = location.hash.slice(1);
  const fromVoter = !$('#voter').hidden;
  const view = views.find((v) => v.id === id && !missing(id)) ?? views[0];
  for (const v of views) v.hidden = v !== view;
  const tab = view.id === 'voter' ? 'slip' : view.id;
  $('#back').hidden = view === views[0];
  const [up, upLabel] = PARENT[view.id] ?? ['#top', 'হোমে ফিরুন'];
  $('#back').href = up;
  $('#back').ariaLabel = upLabel;
  $('header .pill').hidden = tab === 'slip';
  for (const a of document.querySelectorAll('nav a')) a.hash === `#${tab}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  sheet.close();
  if (!moved) return;
  // ভোটারের পাতা থেকে ফিরলে ফলাফলের আগের জায়গাতেই থাকে
  scrollTo(0, fromVoter && view.id === 'slip' ? resultsAt : 0);
  $('h1', view).focus({ preventScroll: true });
};
addEventListener('hashchange', () => show(true));
show(false);
$('#more').addEventListener('click', () => sheet.showModal());
$('#sheet-close').addEventListener('click', () => sheet.close());
sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('a')) sheet.close(); });

// হোমের "আরও দেখুন" গ্যালারি পাতার ভিডিও অংশে নিয়ে যায়
$('#video-more').addEventListener('click', () => addEventListener('hashchange', () => $('#videos').parentElement.scrollIntoView(), { once: true }));

for (const btn of document.querySelectorAll('[data-share]')) btn.addEventListener('click', async () => {
  const url = location.origin + location.pathname;
  const label = btn.lastElementChild;
  if (navigator.share) return navigator.share({ title: document.title, url }).catch(() => {});
  const before = label.textContent;
  label.textContent = await navigator.clipboard.writeText(url).then(() => 'লিংক কপি হয়েছে', () => url);
  setTimeout(() => { label.textContent = before; }, 3000);
});

// নাম এক লাইনে রাখতে অক্ষর ছোট করে। ২০px-এও না ধরলে দুই লাইন হয়।
const title = $('.who h1');
const fit = () => {
  title.style.cssText = 'white-space:nowrap';
  let size = parseFloat(getComputedStyle(title).fontSize);
  while (title.scrollWidth > title.clientWidth && size > 20) title.style.fontSize = `${size -= 1}px`;
  if (title.scrollWidth > title.clientWidth) title.style.whiteSpace = 'normal';
};
fit();
document.fonts.ready.then(fit);
addEventListener('resize', fit);
addEventListener('hashchange', fit);

// সময় গণনা: ভোটের দিন শুরু পর্যন্ত, বাংলাদেশ সময়
const start = Date.parse(`${site.electionDate}T00:00:00+06:00`);
$('#date').textContent = longDate(site.electionDate);
if (site.hasDate || !published) $('#date-short').textContent = `: ${shortDate(site.electionDate)}`;
$('#date-note').hidden = site.hasDate;
let timer;
const tick = () => {
  const left = start - Date.now();
  if (left <= 0) {
    clearInterval(timer);
    $('#clock').hidden = true;
    $('#clock-title span').textContent = left > -864e5 ? 'আজ ভোটের দিন। আপনার ভোট দিন।' : 'ভোটগ্রহণ শেষ হয়েছে। সবাইকে ধন্যবাদ।';
    return;
  }
  const s = Math.floor(left / 1000);
  const parts = { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 };
  for (const [k, v] of Object.entries(parts)) $(`#c-${k}`).textContent = bn(k === 'd' ? v : String(v).padStart(2, '0'));
};
timer = setInterval(tick, 1000);
tick();

// ওয়ার্ড ও সমস্যার ধরন
for (const sel of document.querySelectorAll('select.ward'))
  for (let i = 1; i <= 9; i++) sel.append(h('option', { value: i }, `${bn(i)} নং ওয়ার্ড`));
for (const [value, label] of Object.entries(CATEGORIES)) $('#p-category').append(h('option', { value }, label));

// ভোটার স্লিপ: সব কিছু শুধু এই ফোনেই থাকে, কোথাও পাঠানো বা রাখা হয় না
const slipForm = $('#slip-form');
const canvas = $('#slip-canvas');
const slipData = () => Object.fromEntries([...new FormData(slipForm)].map(([k, v]) => [k, v.trim()]));
const art = {};
const redraw = () => drawSlip(canvas, slipData(), site, art);
for (const key of ['photo', 'symbolImage']) if (site[key]) {
  // অন্য ঠিকানার ছবি, তাই CORS ছাড়া ক্যানভাস থেকে স্লিপ সেভ করা যায় না
  const img = h('img', { crossOrigin: 'anonymous', src: `${site[key]}?slip` });
  img.decode().then(() => { art[key] = img; redraw(); }, () => {});
}
slipForm.addEventListener('input', (e) => {
  // তালিকা থেকে বসানো তথ্য হাতে বদলালে তালিকার বাকি তথ্য আর তাঁর নয়
  if (['name', 'voter', 'serial', 'ward'].includes(e.target.name)) for (const key of ['sex', 'area', 'father', 'mother']) slipForm.elements[key].value = '';
  redraw(); canvas.hidden = false; });
document.fonts.load('700 40px "Noto Sans Bengali"', 'ভোটার').then(() => document.fonts.ready).finally(redraw);
redraw();
let slipFile;
const makeSlip = (info = []) => {
  redraw();
  const url = canvas.toDataURL('image/png');
  // শেয়ারের ফাইল আগেই তৈরি রাখি, কারণ ফোন শুধু চাপের সাথে সাথেই শেয়ার খুলতে দেয়
  slipFile = null;
  canvas.toBlob((blob) => { if (blob) slipFile = new File([blob], 'voter-slip.png', { type: 'image/png' }); }, 'image/png');
  $('#slip-info').hidden = !info.length;
  $('#voter h1').textContent = info.length ? 'ভোটারের বিস্তারিত' : 'আপনার ভোটার স্লিপ';
  $('#slip-info').replaceChildren(...info.map(([label, value]) => h('div', {}, h('dt', {}, label), h('dd', {}, value))));
  $('#share-note').textContent = '';
  $('#slip-img').src = url;
  $('#slip-save').href = url;
  canvas.hidden = true;
  slipReady = true;
  resultsAt = scrollY;
  location.hash = 'voter';
};
slipForm.addEventListener('submit', (e) => { e.preventDefault(); makeSlip(); });
$('#slip-share').addEventListener('click', async () => {
  const data = { files: [slipFile], title: 'ভোটার স্লিপ' };
  if (!slipFile || !navigator.canShare?.(data)) {
    $('#share-note').textContent = 'এই ব্রাউজার থেকে সরাসরি শেয়ার করা যায় না। ছবিটি ডাউনলোড করে পাঠান।';
    return;
  }
  try { await navigator.share(data); } catch (err) {
    if (err.name !== 'AbortError') $('#share-note').textContent = 'শেয়ার করা যায়নি। ছবিটি ডাউনলোড করে পাঠান।';
  }
});

// ভোটার তালিকায় খোঁজা। শুধু নাম দিলে মিল থাকা কয়েকজন আসে, ভোটার নম্বর ছাড়া। জন্মতারিখও দিলে শুধু সেই ভোটার আসে, নম্বরসহ।
const MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
for (let i = 1; i <= 31; i++) $('#f-day').append(h('option', { value: i }, bn(i)));
MONTHS.forEach((name, i) => $('#f-month').append(h('option', { value: i + 1 }, name)));
for (let y = 2009; y >= 1900; y--) $('#f-year').append(h('option', { value: y }, bn(y)));

const findOut = $('#find-result');
const tell = (text) => findOut.replaceChildren(h('p', { className: 'bad' }, text));
const useVoter = (v) => {
  slipForm.reset();
  const values = { name: v.name, voter: bn(v.voter ?? ''), serial: bn(v.serial), ward: v.ward, centre: v.centre ?? '', sex: v.sex, area: v.area, father: v.father ?? '', mother: v.mother ?? '' };
  for (const [key, value] of Object.entries(values)) slipForm.elements[key].value = value;
  makeSlip([
    ['নাম', v.name], ['পিতা', v.father], ['মাতা', v.mother], ['জন্মসাল', v.born && bn(v.born)],
    ['লিঙ্গ', v.sex === 'm' ? 'পুরুষ' : 'মহিলা'], ['ক্রমিক নম্বর', bn(v.serial)], ['ভোটার নম্বর', v.voter && bn(v.voter)],
    ['ওয়ার্ড', `${bn(v.ward)} নং`], ['ভোটার এলাকা', v.area], ['ভোটকেন্দ্র', v.centre],
  ].filter(([, value]) => value));
};
const ask = async (fn, args) => {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.message);
  return body;
};
const findError = (err) => (err.message === 'too_many' ? 'অনেকবার খোঁজা হয়েছে। এক ঘণ্টা পরে আবার চেষ্টা করুন।' : 'খোঁজা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।');
const hit = (v) => h('button', { type: 'button', className: 'hit', onclick: () => useVoter(v) },
  h('span', { className: 'bubble' }, icon('user')),
  h('span', {}, h('b', {}, v.name), ...[v.father && `পিতা: ${v.father}`, v.mother && `মাতা: ${v.mother}`, v.born && `জন্মসাল: ${bn(v.born)}`, v.area].filter(Boolean).map((line) => h('small', {}, line)), h('small', { className: 'more' }, 'বিস্তারিত দেখতে চাপুন')));

// শুধু নামে খুঁজলে ২০ জন করে আসে, বাকিরা "আরও দেখুন" চাপলে
const listByName = (args, body) => {
  let shown = body.found.length;
  const count = h('small', {});
  const next = h('button', { type: 'button', className: 'btn alt', id: 'find-more' }, 'আরও দেখুন');
  const note = h('p', { className: 'bad', hidden: true });
  const update = () => {
    count.textContent = shown < body.total
      ? `এই নামের বা কাছাকাছি নামের ${bn(body.total)} জন আছেন, এখানে ${bn(shown)} জন।${args.p_ward ? '' : ' নিজের ওয়ার্ড বেছে নিলে তালিকা ছোট হবে।'}`
      : `এই নামের বা কাছাকাছি নামের ${bn(body.total)} জন আছেন।`;
    next.hidden = shown >= body.total;
  };
  next.addEventListener('click', async () => {
    next.disabled = note.hidden = true;
    try {
      const { found } = await ask('find_voter_by_name', { ...args, p_skip: shown });
      const cards = found.map(hit);
      next.before(...cards);
      shown = found.length ? shown + found.length : body.total;
      update();
      cards[0]?.focus({ preventScroll: true });
    } catch (err) {
      note.textContent = findError(err);
      note.hidden = false;
    } finally { next.disabled = false; }
  });
  update();
  findOut.replaceChildren(count, ...body.found.map(hit), next, note);
};

$('#find-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const query = $('#f-query').value.trim();
  const [y, m, d] = ['#f-year', '#f-month', '#f-day'].map((sel) => $(sel).value.padStart(2, '0'));
  if (!query) return tell('নাম অথবা ভোটার নম্বর লিখুন।');
  if (/[a-z]/i.test(query)) return tell('নামটি বাংলায় লিখুন।');
  const byName = !$('#f-year').value && !$('#f-month').value && !$('#f-day').value;
  if (byName && !/[\u0985-\u09b9]/.test(query)) return tell('ভোটার নম্বর দিয়ে খুঁজতে জন্মতারিখও দিন।');
  const day = new Date(`${y}-${m}-${d}T00:00:00Z`);
  if (!byName && (Number.isNaN(+day) || day.getUTCDate() !== +d)) return tell('জন্মতারিখের দিন, মাস ও বছর ঠিকমতো বেছে নিন।');
  const btn = $('button', e.target);
  btn.disabled = true;
  findOut.replaceChildren();
  canvas.hidden = true;
  try {
    if (byName) {
      const args = { p_name: query, p_ward: +$('#f-ward').value || null };
      const body = await ask('find_voter_by_name', { ...args, p_skip: 0 });
      return body.found.length ? listByName(args, body) : tell('এই নামে পাওয়া যায়নি। পুরো নাম লিখুন, অথবা বানান বদলে আবার দেখুন।');
    }
    const { found } = await ask('find_voter', { p_dob: `${y}-${m}-${d}`, p_query: query });
    if (!found.length) return tell('তালিকায় পাওয়া যায়নি। নামের বানান ও জন্মতারিখ মিলিয়ে আবার দেখুন।');
    findOut.replaceChildren(...found.map(hit));
  } catch (err) {
    tell(findError(err));
  } finally { btn.disabled = false; }
});
startFrame(site);
$('#slip-print').addEventListener('click', () => window.print());

startProblem();
startStatus();
startServices(site);
