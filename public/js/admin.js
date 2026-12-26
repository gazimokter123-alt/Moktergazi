import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { $, bn, h, CATEGORIES } from './util.js';

const STATUS = { new: 'নতুন', seen: 'দেখা হয়েছে', done: 'সমাধান হয়েছে' };
const PAGE = 50;
let token = null; // শুধু এই ট্যাব খোলা থাকা পর্যন্ত
let offset = 0;
let run = 0;
const msg = (t) => { $('#msg').textContent = t; };

const api = async (path, opts = {}) => {
  const res = await fetch(SUPABASE_URL + path, {
    ...opts,
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }), ...opts.headers },
  });
  if (res.status === 401) { logout(); throw new Error('সময় শেষ হয়েছে, আবার প্রবেশ করুন।'); }
  if (!res.ok) throw new Error('কাজটি করা যায়নি, আবার চেষ্টা করুন।');
  return res.status === 204 ? null : res.json();
};
function logout() {
  token = null;
  run++;
  $('#list').replaceChildren();
  $('#panel').hidden = $('#logout').hidden = true;
  $('#login').hidden = false;
}

const options = (sel, map) => { for (const [value, label] of Object.entries(map)) sel.append(h('option', { value }, label)); };
options($('#f-ward'), Object.fromEntries([...Array(9)].map((_, i) => [i + 1, `${bn(i + 1)} নং ওয়ার্ড`])));
options($('#f-category'), CATEGORIES);
options($('#f-status'), STATUS);

const save = async (id, change) => {
  try {
    const rows = await api(`/rest/v1/problems?id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(change) });
    msg(rows.length ? 'সেভ হয়েছে।' : 'সেভ হয়নি। এই অ্যাকাউন্টের অনুমতি নেই।');
  } catch (e) { msg(e.message); }
};

const card = (p) => {
  const status = h('select', { ariaLabel: 'অবস্থা', onchange: () => save(p.id, { status: status.value }) });
  options(status, STATUS);
  status.value = p.status;
  const note = h('input', { value: p.note ?? '', placeholder: 'নিজের নোট', ariaLabel: 'নোট', maxLength: 1000, onchange: () => save(p.id, { note: note.value || null }) });
  const when = new Date(p.created_at).toLocaleString('bn-BD', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' });
  const who = h('p', {}, p.name ?? 'নাম দেননি', ' ');
  if (p.phone) who.append(h('a', { href: `tel:${p.phone}` }, p.phone));
  return h('article', {}, h('h3', {}, `${bn(p.ward)} নং ওয়ার্ড: ${CATEGORIES[p.category]}`), h('p', { className: 'meta' }, `${when}, রসিদ ${p.code}`),
    h('p', { className: 'text' }, p.details), who, h('div', { className: 'row' }, status, note));
};

const load = async (reset) => {
  const mine = ++run;
  if (reset) offset = 0;
  const q = new URLSearchParams({ select: '*', order: 'created_at.desc,id', limit: PAGE, offset });
  for (const k of ['ward', 'category', 'status']) if ($(`#f-${k}`).value) q.set(k, `eq.${$(`#f-${k}`).value}`);
  try {
    const rows = await api(`/rest/v1/problems?${q}`);
    if (mine !== run) return;
    if (reset) $('#list').replaceChildren();
    $('#list').append(...rows.map(card));
    offset += rows.length;
    $('#more').hidden = rows.length < PAGE;
    msg(offset ? '' : 'এখনো কোনো সমস্যা নেই, অথবা এই অ্যাকাউন্টের দেখার অনুমতি নেই।');
  } catch (e) { msg(e.message); }
};
for (const k of ['ward', 'category', 'status']) $(`#f-${k}`).addEventListener('change', () => load(true));
$('#more').addEventListener('click', () => load(false));
$('#logout').addEventListener('click', (e) => { e.preventDefault(); logout(); msg(''); });

$('#login').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!SUPABASE_URL) return msg('Supabase এখনো যুক্ত হয়নি।');
  const { email, password } = Object.fromEntries(new FormData(e.target));
  msg('প্রবেশ হচ্ছে…');
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
    });
    if (!res.ok) return msg('ইমেইল বা পাসওয়ার্ড ঠিক নেই।');
    token = (await res.json()).access_token;
    e.target.reset();
    $('#login').hidden = true;
    $('#panel').hidden = $('#logout').hidden = false;
    load(true);
  } catch { msg('সংযোগ পাওয়া যায়নি।'); }
});
