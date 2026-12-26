import { loadSite } from './site.js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { $, bn, latin, h, CATEGORIES, longDate, shortDate } from './util.js';
import { drawSlip } from './slip.js';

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

for (const group of ['personal', 'political', 'social']) {
  const rows = site[group].filter(([, value]) => value || !published);
  $(`#${group}`).append(...rows.map(([term, value]) => h('div', {}, h('dt', {}, term), h('dd', {}, value || blank('তথ্য বসবে')))));
  $(`#${group}`).parentElement.hidden = !rows.length;
}
const pledges = site.pledges.map(([title, text]) => [title, text.split('\n').map((line) => line.trim()).filter(Boolean)]);
$('#pledge-list').append(...pledges.map(([title, lines], i) => h('details', { className: 'fold', open: i === 0 },
  h('summary', {}, h('span', { className: 'bubble' }, bn(i + 1)), h('span', {}, h('b', {}, title)), icon('down')),
  h('ol', {}, ...lines.map((line) => h('li', {}, line))))));
$('#pledge-count').textContent = `${bn(pledges.length)}টি বিষয়ে ${bn(pledges.flatMap(([, lines]) => lines).length)}টি অঙ্গীকার`;
$('#pledge-tiles').append(...site.pledges.slice(0, 6).map(([title]) => h('span', {}, title)));
$('#pledge-note').hidden = site.hasPledges;

const tile = (src) => h('a', { href: src, target: '_blank', rel: 'noopener' }, h('img', { src, alt: 'প্রচারণার ছবি', loading: 'lazy' }));
const empty = () => h('span', { className: 'spot' }, 'ছবি বসবে');
const shots = site.gallery;
$('#gallery-all').append(...(shots.length ? shots.map(tile) : [1, 2, 3, 4].map(empty)));
$('#gallery-few').append(...(shots.length ? shots.slice(0, 4).map(tile) : [1, 2, 3, 4].map(empty)));
if (shots.length > 4) {
  const last = $('#gallery-few').lastChild;
  last.href = '#gallery';
  last.removeAttribute('target');
  last.append(h('b', {}, 'আরও দেখুন', h('small', {}, `মোট ${bn(shots.length)}টি ছবি`)));
}

// প্রকাশিত সাইটে খালি বা নমুনা অংশ দেখানো হয় না
const has = {
  ...site,
  date: site.hasDate,
  anySymbol: site.symbol,
  pledges: site.hasPledges && site.pledges.length,
  gallery: shots.length,
  slip: true,
  guide: true,
  problem: true,
  about: site.intro || [site.personal, site.political, site.social].flat().some(([, value]) => value),
};
const missing = (key) => published && !has[key];
for (const el of document.querySelectorAll('[data-need]')) if (missing(el.dataset.need)) el.hidden = true;
$('.badge').hidden = !site.symbolImage;

// প্রতিটি অংশ আলাদা পাতার মতো খোলে, ঠিকানা #slip, #guide ইত্যাদি
const sheet = $('#sheet');
const views = [...document.querySelectorAll('.view')];
const show = (moved) => {
  const id = location.hash.slice(1);
  const view = views.find((v) => v.id === id && !missing(id)) ?? views[0];
  for (const v of views) v.hidden = v !== view;
  $('#back').hidden = view === views[0];
  $('header .pill').hidden = view.id === 'slip';
  for (const a of document.querySelectorAll('nav a')) a.hash === `#${view.id}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  sheet.close();
  if (!moved) return;
  scrollTo(0, 0);
  $('h1', view).focus({ preventScroll: true });
};
addEventListener('hashchange', () => show(true));
show(false);
$('#more').addEventListener('click', () => sheet.showModal());
$('#sheet-close').addEventListener('click', () => sheet.close());
sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('a')) sheet.close(); });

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
slipForm.addEventListener('input', () => { redraw(); canvas.hidden = false; $('#slip-done').hidden = true; });
document.fonts.load('700 40px "Noto Sans Bengali"', 'ভোটার').then(() => document.fonts.ready).finally(redraw);
redraw();
slipForm.addEventListener('submit', (e) => {
  e.preventDefault();
  redraw();
  const url = canvas.toDataURL('image/png');
  $('#slip-img').src = url;
  $('#slip-save').href = url;
  canvas.hidden = true;
  $('#slip-done').hidden = false;
  $('#slip-done').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});
$('#slip-print').addEventListener('click', () => window.print());

// সমস্যা জানান
const form = $('#problem-form');
const out = $('#problem-result');
const say = (text, ok = false) => { out.textContent = text; out.className = `full ${ok ? 'ok' : 'bad'}`; out.hidden = false; };
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(form));
  if (f.website) return; // বট
  if (!f.ward || !f.category) return say('ওয়ার্ড ও সমস্যার ধরন বেছে নিন।');
  const phone = latin(f.phone).replace(/[\s-]/g, '').replace(/^\+?88(?=01)/, '');
  if (f.details.trim().length < 10) return say('সমস্যাটি আরেকটু খুলে লিখুন।');
  if (phone && !/^01[3-9]\d{8}$/.test(phone)) return say('মোবাইল নম্বরটি ঠিক নেই। ১১ সংখ্যার নম্বর দিন, অথবা ঘরটি খালি রাখুন।');
  const btn = $('button', form);
  btn.disabled = true;
  btn.textContent = 'পাঠানো হচ্ছে…';
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/submit_problem`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_ward: +f.ward, p_category: f.category, p_details: f.details, p_name: f.name, p_phone: phone }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message);
    form.reset();
    say(`আপনার সমস্যা পৌঁছেছে। রসিদ নম্বর: ${body}`, true);
  } catch (err) {
    say(err.message === 'too_many' ? 'এই মুহূর্তে অনেক বার্তা এসেছে। এক ঘণ্টা পরে আবার চেষ্টা করুন।' : 'পাঠানো যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন, আপনার লেখা মুছে যায়নি।');
  } finally {
    btn.disabled = false;
    btn.textContent = 'সমস্যা পাঠান';
  }
});
