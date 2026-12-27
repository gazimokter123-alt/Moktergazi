import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { $, bn, latin, h, shrink, CATEGORIES, KINDS, video } from './util.js';
import { merge } from './site.js';

const STATUS = { new: 'নতুন', seen: 'দেখা হয়েছে', done: 'সমাধান হয়েছে' };
const TABS = {
  home: ['এডমিন প্যানেল', 'home'],
  problems: ['জনগণের সমস্যা', 'horn', 'কে কী জানালেন'],
  ideas: ['মতামত ও পরামর্শ', 'chat', 'মানুষ কী চান'],
  main: ['মূল তথ্য', 'user', 'নাম, ছবি, প্রতীক'],
  bio: ['পরিচিতি', 'flag', 'জীবনবৃত্তান্ত ও ত্যাগ'],
  pledges: ['অঙ্গীকার', 'star', 'কী কী করবেন'],
  gallery: ['ছবি', 'image', 'গ্যালারি ও আন্দোলন'],
  services: ['নাগরিক সেবা', 'care', 'ভাতা, দুর্যোগ, প্রবাসী'],
  vote: ['ভোট ও যোগাযোগ', 'cal', 'তারিখ, ফোন, ঠিকানা'],
};
const icon = (name) => {
  const box = h('span');
  box.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  return box.firstChild;
};
const PAGE = 50;

let msgTimer;
const msg = (text, bad = false) => {
  clearTimeout(msgTimer);
  Object.assign($('#msg'), { textContent: text, hidden: !text, className: bad ? 'bad' : '' });
  if (text && !bad) msgTimer = setTimeout(() => { $('#msg').hidden = true; }, 4000);
};

// ---------- লগইন ----------
let session = null; // এই ট্যাব বন্ধ করলে মুছে যায়
try { session = JSON.parse(sessionStorage.getItem('session')); } catch { /* আগের লগইন নেই */ }
const keep = (s) => {
  session = s && { access_token: s.access_token, refresh_token: s.refresh_token };
  try { s ? sessionStorage.setItem('session', JSON.stringify(session)) : sessionStorage.removeItem('session'); } catch { /* শুধু মেমরিতে থাকবে */ }
};
const auth = async (type, body) => {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=${type}`, {
    method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  if (res.ok) keep(await res.json());
  return res.ok;
};
let renewing;
const renew = () => (renewing ??= auth('refresh_token', { refresh_token: session?.refresh_token }).finally(() => { renewing = null; }));

const api = async (path, opts = {}, again = true) => {
  const res = await fetch(SUPABASE_URL + path, {
    ...opts,
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}`, ...opts.headers },
  }).catch(() => { throw new Error('ইন্টারনেট সংযোগ পাওয়া যায়নি। আবার চেষ্টা করুন।'); });
  const body = await res.json().catch(() => null);
  const expired = res.status === 401 || (res.status === 400 && /jwt|exp/i.test(body?.message ?? ''));
  if (expired && again && await renew().catch(() => false)) return api(path, opts, false);
  // লেখা যেন না হারায়, তাই ফর্ম খোলা রেখেই আবার লগইন চাওয়া হয়
  if (expired) { showLogin(); throw new Error('সময় শেষ হয়েছে। আবার প্রবেশ করে সেভ করুন।'); }
  if (!res.ok) throw new Error(body?.code === '42501' ? 'এই অ্যাকাউন্টের অনুমতি নেই।' : 'কাজটি করা যায়নি। আবার চেষ্টা করুন।');
  return body;
};
const rpc = (name, args = {}) => api(`/rest/v1/rpc/${name}`, { method: 'POST', body: JSON.stringify(args) });

function showLogin() {
  $('#login').hidden = false;
  $('#panel').hidden = true;
}

let opened = false;
let ideas = false; // তালিকায় এখন মতামত দেখাচ্ছে কি না
async function open() {
  $('#login').hidden = true;
  $('#panel').hidden = false;
  if (opened) return; // মাঝপথে আবার লগইন: ফর্মের লেখা যেমন ছিল থাকবে
  const rows = await api('/rest/v1/site_content?select=data,published');
  if (!rows.length) { keep(null); showLogin(); throw new Error('এই অ্যাকাউন্টের এডমিন অনুমতি নেই।'); }
  opened = true;
  fill(rows[0].data);
  showLive(rows[0].published);
  pick();
  countNew();
  await loadProblems(true);
}

$('#login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const { email, password } = Object.fromEntries(new FormData(e.target));
  const btn = $('button', e.target);
  btn.disabled = true;
  try {
    if (!await auth('password', { email: email.trim(), password })) return msg('ইমেইল বা পাসওয়ার্ড ঠিক নেই।', true);
    $('#password').value = '';
    msg('');
    await open();
  } catch (err) {
    msg(err instanceof TypeError ? 'ইন্টারনেট সংযোগ পাওয়া যায়নি।' : err.message, true);
  } finally { btn.disabled = false; }
});
$('#logout').addEventListener('click', async (e) => {
  e.preventDefault();
  await fetch(`${SUPABASE_URL}/auth/v1/logout?scope=local`, { method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${session?.access_token}` } }).catch(() => {});
  keep(null);
  location.replace(location.pathname);
});

// ---------- ট্যাব ----------
// ঠিকানার # অংশ দিয়ে পাতা বদলায়, তাই ফোনের ব্যাক বোতাম কাজ করে
const pick = () => {
  const id = Object.hasOwn(TABS, location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  // সমস্যা ও মতামত একই তালিকা, শুধু ধরন আলাদা
  const list = id === 'problems' || id === 'ideas';
  for (const key of Object.keys(TABS)) if (key !== 'ideas') $(`#t-${key}`).hidden = key === 'problems' ? !list : key !== id;
  if (list && ideas !== (id === 'ideas')) {
    ideas = !ideas;
    $('#kind').hidden = ideas;
    $('#filters').classList.toggle('few', ideas);
    $('#list').replaceChildren();
    $('#empty').hidden = $('#more').hidden = true;
    if (opened) loadProblems(true);
  }
  $('#bar-home').hidden = id !== 'home';
  $('#bar-page').hidden = id === 'home';
  $('#page-title').textContent = TABS[id][0];
  for (const a of document.querySelectorAll('nav a')) a.hash === `#${id}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
};
addEventListener('hashchange', () => { pick(); scrollTo(0, 0); $('#page-title').focus({ preventScroll: true }); });
for (const [id, [label, pic, about]] of Object.entries(TABS)) if (about)
  $('#tiles').append(h('a', { id: `b-${id}`, href: `#${id}` }, h('span', { className: 'bubble' }, icon(pic)), h('b', {}, label), h('small', {}, about)));

// হোম পাতার ওপরের অংশ
const paint = (data) => {
  const site = merge(data);
  $('#hero-name').textContent = site.name ?? 'প্রার্থীর নাম দিন';
  $('#hero-union').textContent = [site.union && `${site.union} ইউনিয়ন`, site.upazila].filter(Boolean).join(', ');
  $('#face').replaceChildren(site.photo ? h('img', { src: site.photo, alt: '' }) : icon('user'));
  const days = Math.ceil((Date.parse(`${site.electionDate}T00:00:00+06:00`) - Date.now()) / 864e5);
  $('#s-days').textContent = site.hasDate ? bn(Math.max(0, days)) : '–';
  $('#s-pics').textContent = bn(site.gallery.length + site.strugglePhotos.length);
};
const countNew = async () => {
  try {
    const rows = await api('/rest/v1/problems?select=category&status=eq.new&limit=1000');
    const { length } = rows.filter((p) => p.category !== 'idea');
    const fresh = rows.length - length;
    $('#b-ideas i')?.remove();
    if (fresh) $('#b-ideas').append(h('i', { title: 'নতুন মতামত' }, bn(fresh)));
    $('#s-new').textContent = $('#n-new').textContent = bn(length);
    $('#n-new').hidden = !length;
  } catch { $('#s-new').textContent = '–'; }
};

// ---------- প্রকাশ ----------
let live = false;
function showLive(on) {
  live = on;
  $('#publish').className = on ? 'live' : '';
  $('#live-dot').textContent = on ? 'চালু' : 'বন্ধ';
  $('#live-title').textContent = on ? 'সাইট সবার জন্য চালু' : 'সাইট এখনো প্রকাশ হয়নি';
  $('#live-text').textContent = on ? 'সেভ করলেই পরিবর্তন সবাই দেখতে পায়।' : 'তথ্য সেভ করলে শুধু আপনি দেখবেন। অন্যরা দেখবে "শীঘ্রই চালু হবে"।';
  $('#live-btn').textContent = on ? 'সাইট বন্ধ করুন' : 'সাইট প্রকাশ করুন';
  $('#live-btn').className = on ? 'btn alt' : 'btn';
  $('#live-ask').hidden = true;
}
const setLive = async (on) => {
  try {
    showLive((await rpc('save_site', { p_patch: {}, p_published: on })).published);
    msg(on ? 'সাইট প্রকাশ হয়েছে।' : 'সাইট বন্ধ হয়েছে।');
  } catch (err) { msg(err.message, true); }
};
$('#live-btn').addEventListener('click', () => (live ? setLive(false) : ($('#live-ask').hidden = false)));
$('#live-yes').addEventListener('click', () => setLive(true));
$('#live-no').addEventListener('click', () => { $('#live-ask').hidden = true; });

// ---------- লেখা বদলানো ----------
const pics = {};
const showPic = (key, url) => {
  pics[key] = url || null;
  const box = $(`[data-pic=${key}]`);
  const img = $('img', box);
  img.hidden = $('.link', box).hidden = !url;
  url ? (img.src = url) : img.removeAttribute('src');
};
const addRow = (box, [first, second] = ['', '']) => {
  const pledge = box.dataset.rows === 'pledges';
  const clip = box.dataset.rows === 'videos';
  const row = h('div', { className: 'row' },
    h('input', { value: first ?? '', maxLength: 80, placeholder: clip ? 'ভিডিওর শিরোনাম' : pledge ? 'শিরোনাম' : 'বিষয়, যেমন: শিক্ষা', ariaLabel: pledge || clip ? 'শিরোনাম' : 'বিষয়' }),
    h('textarea', { value: second ?? '', rows: pledge ? 5 : 2, maxLength: 1500, placeholder: clip ? 'https:// দিয়ে শুরু ভিডিওর লিংক' : pledge ? 'অঙ্গীকারের বিবরণ' : 'তথ্য লিখুন', ariaLabel: clip ? 'ভিডিওর লিংক' : 'বিবরণ' }),
    h('div', {},
      h('button', { type: 'button', className: 'link', onclick: () => { if (row.previousElementSibling?.className === 'row') row.previousElementSibling.before(row); } }, 'উপরে নিন'),
      h('button', { type: 'button', className: 'link', onclick: () => row.remove() }, 'মুছুন')));
  $('.add', box).before(row);
  return row;
};
for (const box of document.querySelectorAll('[data-rows]'))
  box.append(h('button', { type: 'button', className: 'btn alt add', onclick: () => $('input', addRow(box)).focus() }, 'আরেকটি যোগ করুন'));

const shot = (url) => {
  const box = h('div', { className: 'shot' }, h('img', { src: url, alt: 'গ্যালারির ছবি' }), h('button', { type: 'button', className: 'link', onclick: () => box.remove() }, 'সরান'));
  return box;
};

function fill(data) {
  const site = merge(data);
  paint(data);
  for (const el of document.querySelectorAll('[data-save] [name]')) el.value = data[el.name] ?? '';
  for (const box of document.querySelectorAll('[data-rows]')) {
    box.querySelectorAll('.row').forEach((r) => r.remove());
    site[box.dataset.rows].forEach((r) => addRow(box, r));
  }
  $('#sample-note').hidden = site.hasPledges;
  showPic('photo', data.photo);
  showPic('symbolImage', data.symbolImage);
  for (const box of document.querySelectorAll('[data-shots]')) box.replaceChildren(...site[box.dataset.shots].map(shot));
}

for (const form of document.querySelectorAll('[data-save]')) form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const patch = Object.fromEntries([...form.querySelectorAll('[name]')].map((el) => [el.name, el.value.trim() || null]));
  if (patch.facebook && !/^https:\/\//.test(patch.facebook)) return msg('ফেসবুকের লিংক https:// দিয়ে শুরু হতে হবে।', true);
  for (const box of form.querySelectorAll('[data-rows]'))
    patch[box.dataset.rows] = [...box.querySelectorAll('.row')]
      .map((r) => [$('input', r).value.trim(), $('textarea', r).value.trim()]).filter(([a, b]) => a || b);
  if (patch.videos?.some(([, link]) => !video(link))) return msg('ভিডিওর লিংক ঠিক নেই। ফেসবুক বা ইউটিউবের লিংক দিন।', true);
  for (const box of form.querySelectorAll('[data-shots]')) patch[box.dataset.shots] = [...box.querySelectorAll('img')].map((img) => img.src);
  if (form.id === 't-main') Object.assign(patch, pics);
  const btn = $('button.full', form);
  btn.disabled = true;
  try {
    const saved = await rpc('save_site', { p_patch: patch });
    paint(saved.data);
    if (patch.pledges) $('#sample-note').hidden = true;
    msg(saved.published ? 'সেভ হয়েছে। সাইটে দেখা যাচ্ছে।' : 'সেভ হয়েছে। প্রকাশ করলে সবাই দেখবে।');
  } catch (err) { msg(err.message, true); } finally { btn.disabled = false; }
});

const upload = async (file, kind) => {
  const png = kind === 'symbol';
  const blob = await shrink(file, png ? 500 : 1100, png ? 'image/png' : 'image/jpeg').catch(() => { throw new Error('এই ছবি খোলা যায়নি। JPG বা PNG ছবি দিন।'); });
  const name = `${kind}-${Date.now()}.${png ? 'png' : 'jpg'}`;
  await api(`/storage/v1/object/site/${name}`, { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob });
  return `${SUPABASE_URL}/storage/v1/object/public/site/${name}`;
};
for (const box of document.querySelectorAll('[data-pic]')) {
  const key = box.dataset.pic;
  $('.link', box).addEventListener('click', () => { showPic(key, null); msg('সেভ চাপলে ছবি সরে যাবে।'); });
  $('input', box).addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    msg('ছবি উঠছে…');
    try {
      showPic(key, await upload(file, key === 'symbolImage' ? 'symbol' : 'photo'));
      msg('ছবি উঠেছে। এখন "সেভ করুন" চাপুন।');
    } catch (err) { msg(err.message, true); }
  });
}
for (const input of document.querySelectorAll('[data-add]')) input.addEventListener('change', async () => {
  const box = $(`[data-shots=${input.dataset.add}]`);
  const files = [...input.files];
  input.value = '';
  if (box.children.length + files.length > +box.dataset.max) return msg(`সর্বোচ্চ ${bn(box.dataset.max)}টি ছবি রাখা যায়।`, true);
  input.disabled = true;
  try {
    for (const [i, file] of files.entries()) {
      msg(`ছবি উঠছে: ${bn(i + 1)}/${bn(files.length)}`);
      box.append(shot(await upload(file, 'gallery')));
    }
    if (files.length) msg('ছবি উঠেছে। এখন "সেভ করুন" চাপুন।');
  } catch (err) { msg(err.message, true); } finally { input.disabled = false; }
});

// ---------- জনগণের সমস্যা ----------
const options = (sel, map) => { for (const [value, label] of Object.entries(map)) sel.append(h('option', { value }, label)); };
options($('#f-ward'), Object.fromEntries([...Array(9)].map((_, i) => [i + 1, `${bn(i + 1)} নং ওয়ার্ড`])));
options($('#f-category'), CATEGORIES);
options($('#f-status'), STATUS);

const saveProblem = async (id, change) => {
  try {
    await api(`/rest/v1/problems?id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(change) });
    if (change.status) countNew();
    msg('সেভ হয়েছে।');
  } catch (err) { msg(err.message, true); }
};
// গ্রুপে অনেকে থাকে, তাই নাম ও ফোন নম্বর দেওয়া হয় না। একই লেখা ইমেইলেও আছে (supabase/functions/notify-problem)।
const waLink = (p, links = []) => {
  const details = p.details.length > 500 ? `${p.details.slice(0, 500)}…` : p.details;
  const text = [`*${p.category === 'idea' ? '' : 'সমস্যা: '}${KINDS[p.category]}, ${bn(p.ward)} নং ওয়ার্ড*`, details, ...links.map(([label, url], i) => `${label} ${bn(i + 1)}: ${url}`), ...(p.category === 'idea' ? [] : [`রসিদ ${p.code}`])].join('\n\n');
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
};
const files = (names, urls) => {
  const box = h('div', { className: 'files' });
  for (const name of names) {
    const src = SUPABASE_URL + '/storage/v1' + urls[name];
    const drop = h('button', { type: 'button', className: 'link' }, 'মুছুন');
    const item = h('div', {}, name.endsWith('.jpg')
      ? h('a', { href: src, target: '_blank', rel: 'noopener' }, h('img', { src, alt: 'সমস্যার ছবি', loading: 'lazy' }))
      : h('video', { src, controls: true, preload: 'metadata', playsInline: true }), drop);
    // মুছলে আর ফেরে না, তাই দুইবার চাপতে হয়
    drop.addEventListener('click', async () => {
      if (!drop.dataset.sure) {
        drop.dataset.sure = 1;
        drop.textContent = 'নিশ্চিত? আবার চাপুন';
        setTimeout(() => { delete drop.dataset.sure; drop.textContent = 'মুছুন'; }, 4000);
        return;
      }
      drop.disabled = true;
      try {
        const gone = await api('/storage/v1/object/problems', { method: 'DELETE', body: JSON.stringify({ prefixes: [name] }) });
        if (!gone.length) throw new Error('ফাইলটি মোছা যায়নি। আবার চেষ্টা করুন।');
        item.remove();
        msg('ফাইল মুছে গেছে।');
      } catch (err) { drop.disabled = false; msg(err.message, true); }
    });
    box.append(item);
  }
  return box;
};
// ফাইল গোপন জায়গায় থাকে, তাই প্রতিবার ৭ দিনের লিংক নিতে হয়
const attach = async (rows, cards) => {
  const names = (await rpc('problem_files', { p_keys: rows.map((p) => p.files_key) })).map((f) => f.name);
  if (!names.length) return;
  const signed = await api('/storage/v1/object/sign/problems', { method: 'POST', body: JSON.stringify({ expiresIn: 604800, paths: names }) });
  const urls = Object.fromEntries(signed.map((s) => [s.path, s.signedURL]));
  rows.forEach((p, i) => {
    const own = names.filter((name) => name.startsWith(`${p.files_key}/`) && urls[name]);
    if (!own.length) return;
    $('.text', cards[i]).after(files(own, urls));
    $('.wa', cards[i]).href = waLink(p, own.map((name) => [name.endsWith('.jpg') ? 'ছবি' : 'ভিডিও', SUPABASE_URL + '/storage/v1' + urls[name]]));
  });
};
const card = (p) => {
  const status = h('select', { ariaLabel: 'অবস্থা', className: `state ${p.status}`, onchange: () => { status.className = `state ${status.value}`; saveProblem(p.id, { status: status.value }); } });
  const idea = p.category === 'idea';
  options(status, idea ? { ...STATUS, done: 'কাজ হয়েছে' } : STATUS);
  status.value = p.status;
  const note = h('input', { value: p.note ?? '', placeholder: 'নিজের নোট', ariaLabel: 'নোট', maxLength: 1000, onchange: () => saveProblem(p.id, { note: note.value.trim() || null }) });
  const when = new Date(p.created_at).toLocaleString('bn-BD', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' });
  const who = h('p', {}, p.name ?? 'নাম দেননি', ' ');
  if (p.phone) who.append(h('a', { href: `tel:${latin(p.phone)}` }, p.phone));
  return h('article', {}, h('div', { className: 'top' }, h('span', { className: 'bubble' }, icon(idea ? 'chat' : 'horn')), h('div', {}, h('h3', {}, KINDS[p.category]), h('p', { className: 'meta' }, `${bn(p.ward)} নং ওয়ার্ড, ${when}`))),
    h('p', { className: 'text' }, p.details), who, ...(idea ? [] : [h('p', { className: 'meta' }, `রসিদ ${p.code}`)]), h('div', { className: 'duo' }, status, note),
    h('a', { className: 'btn alt wa', href: waLink(p), target: '_blank', rel: 'noopener' }, icon('l-wa'), 'হোয়াটসঅ্যাপে পাঠান'));
};
let offset = 0;
let run = 0;
async function loadProblems(reset) {
  const mine = ++run;
  if (reset) offset = 0;
  const q = new URLSearchParams({ select: '*', order: 'created_at.desc,id', limit: PAGE, offset });
  const picked = (ideas ? ['ward', 'status'] : ['ward', 'category', 'status']).filter((k) => $(`#f-${k}`).value);
  q.set('category', ideas ? 'eq.idea' : 'neq.idea');
  for (const k of picked) q.set(k, `eq.${$(`#f-${k}`).value}`);
  try {
    const rows = await api(`/rest/v1/problems?${q}`);
    if (mine !== run) return;
    if (reset) $('#list').replaceChildren();
    const cards = rows.map(card);
    $('#list').append(...cards);
    if (rows.length) attach(rows, cards).catch(() => msg('ছবি ও ভিডিও আনা যায়নি। পাতাটি আবার খুলুন।', true));
    offset += rows.length;
    $('#more').hidden = rows.length < PAGE;
    $('#empty').hidden = offset > 0;
    $('#empty').textContent = picked.length ? 'এই বাছাইয়ে কিছু নেই।' : `এখনো কোনো ${ideas ? 'মতামত' : 'সমস্যা'} আসেনি।`;
  } catch (err) { msg(err.message, true); }
}
for (const k of ['ward', 'category', 'status']) $(`#f-${k}`).addEventListener('change', () => loadProblems(true));
$('#more').addEventListener('click', () => loadProblems(false));

if (session) open().catch((err) => msg(err.message, true));
else showLogin();
