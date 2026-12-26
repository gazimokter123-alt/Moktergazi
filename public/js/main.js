import { loadSite } from './site.js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { $, bn, latin, h, CATEGORIES, longDate } from './util.js';
import { drawSlip } from './slip.js';
import { drawScene } from './scene.js';

const { site, state, published } = await loadSite();
document.body.classList.remove('loading');
if (state === 'hidden') {
  for (const el of document.body.children) el.hidden = true;
  $('#soon').hidden = false;
}
drawScene($('.scene'));

const blank = (label) => h('span', { className: 'blank', title: 'এই তথ্য এখনো পাওয়া যায়নি' }, label);
const LABELS = { name: 'প্রার্থীর নাম', union: 'ইউনিয়নের নাম', upazila: 'উপজেলা, জেলা', symbol: 'বরাদ্দের পর বসবে', phone: 'ফোন নম্বর', office: 'নির্বাচনী কার্যালয়ের ঠিকানা', votingHours: 'সময় পরে জানানো হবে', intro: 'প্রার্থীর দুই-তিন লাইনের সংক্ষিপ্ত পরিচয় এখানে বসবে' };

for (const el of document.querySelectorAll('[data-t]')) {
  const key = el.dataset.t;
  el.replaceChildren(site[key] || (published ? '' : blank(LABELS[key])));
}
$('#draft').hidden = published || state === 'hidden';
if (site.name) document.title = `${site.name} | চেয়ারম্যান পদপ্রার্থী`;
if (published) $('meta[name=robots]')?.remove();
if (site.photo) $('#photo').replaceChildren(h('img', { src: site.photo, alt: site.name ?? 'প্রার্থীর ছবি' }));
if (site.symbolImage) $('#symbol').prepend(h('img', { src: site.symbolImage, alt: '' }));
if (site.facebook) $('#facebook').append(h('a', { href: site.facebook, rel: 'noopener' }, 'ফেসবুক পেজ'));
if (site.phone) $('#phone').replaceChildren(h('a', { href: `tel:${latin(site.phone)}` }, site.phone));

for (const group of ['personal', 'political', 'social']) {
  const rows = site[group].filter(([, value]) => value || !published);
  $(`#${group}`).append(...rows.map(([term, value]) => h('div', {}, h('dt', {}, term), h('dd', {}, value || blank('তথ্য বসবে')))));
  $(`#${group}`).parentElement.hidden = !rows.length;
}
$('#pledge-list').append(...site.pledges.map(([title, text]) => h('li', {}, h('h3', {}, title), h('p', {}, text))));
$('#pledge-note').hidden = site.hasPledges;

// প্রকাশিত সাইটে খালি বা নমুনা অংশ দেখানো হয় না
if (published) {
  const hide = (sel, when) => { for (const el of document.querySelectorAll(sel)) el.hidden = when; };
  hide('#pledges, nav a[href="#pledges"]', !site.hasPledges || !site.pledges.length);
  hide('.count', !site.hasDate);
  hide('#symbol', !site.symbol && !site.symbolImage);
  hide('.union', !site.union);
  hide('.lead', !site.intro);
  hide('#about, nav a[href="#about"]', !site.intro && ![site.personal, site.political, site.social].flat().some(([, value]) => value));
  hide('.side h3:first-child, [data-t=votingHours]', !site.votingHours);
}

// সময় গণনা: ভোটের দিন শুরু পর্যন্ত, বাংলাদেশ সময়
const start = Date.parse(`${site.electionDate}T00:00:00+06:00`);
$('#date').textContent = longDate(site.electionDate);
$('#date-note').hidden = site.hasDate;
let timer;
const tick = () => {
  const left = start - Date.now();
  if (left <= 0) {
    clearInterval(timer);
    $('#clock').hidden = true;
    $('#clock-title').textContent = left > -864e5 ? 'আজ ভোটের দিন। আপনার ভোট দিন।' : 'ভোটগ্রহণ শেষ হয়েছে। সবাইকে ধন্যবাদ।';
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
const redraw = () => drawSlip(canvas, slipData(), site);
slipForm.addEventListener('input', () => { redraw(); canvas.hidden = false; $('#slip-done').hidden = true; });
document.fonts.load('700 40px "Anek Bangla"', 'ভোটার').then(() => document.fonts.ready).finally(redraw);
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
