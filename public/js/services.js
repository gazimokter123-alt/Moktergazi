import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { $, bn, latin, h, mobile } from './util.js';

const icon = (name) => {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  return t.content.firstChild;
};

// প্যানেলে লেখা প্রতিটি লাইন: লিংক থাকলে বোতাম, "কল: নাম নম্বর" হলে কল বোতাম, শেষে ":" থাকলে ছোট শিরোনাম, বাকিগুলো সাধারণ লেখা
const line = (text) => {
  const url = text.match(/https?:\/\/\S+/)?.[0];
  if (url) return h('a', { className: 'btn alt', href: url, target: '_blank', rel: 'noopener' }, icon('globe'), text.replace(url, '').replace(/[\s:]+$/, '').trim() || 'ওয়েবসাইট দেখুন');
  const call = text.match(/^কল:\s*(.*?)\s*(\+?[\d০-৯][\d০-৯\s-]*)$/);
  if (call) return h('a', { className: 'btn alt', href: `tel:${latin(call[2]).replace(/[\s-]/g, '')}` }, icon('phone'), `${call[1]} ${bn(call[2])}`.trim());
  return text.endsWith(':') ? h('b', {}, text.slice(0, -1)) : h('p', {}, text);
};
const lines = (text) => text.split('\n').map((l) => l.trim()).filter(Boolean).map(line);

export const startServices = (site) => {
  for (const key of ['aid', 'river', 'abroad']) $(`#${key}-list`).append(...site[key].map(([title, text], i) => h('details', { className: 'fold', open: i === 0 },
    h('summary', {}, h('span', { className: 'bubble' }, bn(i + 1)), h('span', {}, h('b', {}, title)), icon('down')),
    h('div', { className: 'info' }, ...lines(text ?? '')))));

  // মতামত: সমস্যার মতোই জমা হয়, শুধু ধরন 'idea' (supabase/migrations/0010_ideas.sql)
  const form = $('#idea-form');
  const out = $('#idea-result');
  const btn = $('button', form);
  const say = (text, ok = false) => { out.textContent = text; out.className = `full ${ok ? 'ok' : 'bad'}`; out.hidden = false; };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    if (f.website) return; // বট
    if (!f.ward) return say('ওয়ার্ড বেছে নিন।');
    if (f.details.trim().length < 10) return say('মতামতটি আরেকটু খুলে লিখুন।');
    const phone = mobile(f.phone);
    if (phone === null) return say('মোবাইল নম্বরটি ঠিক নেই। ১১ সংখ্যার নম্বর দিন, অথবা ঘরটি খালি রাখুন।');
    out.hidden = true;
    btn.disabled = true;
    const headers = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/submit_problem_files`, {
        method: 'POST', headers, body: JSON.stringify({ p_ward: +f.ward, p_category: 'idea', p_details: f.details, p_name: f.name, p_phone: phone }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.message);
      fetch(`${SUPABASE_URL}/functions/v1/notify-problem`, { method: 'POST', keepalive: true, headers, body: JSON.stringify({ key: body.key }) }).catch(() => {});
      form.reset();
      say('আপনার মতামত পৌঁছেছে। ধন্যবাদ।', true);
    } catch (err) {
      say(err.message === 'too_many' ? 'এই মুহূর্তে অনেক বার্তা এসেছে। এক ঘণ্টা পরে আবার চেষ্টা করুন।' : 'পাঠানো যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন, আপনার লেখা মুছে যায়নি।');
    } finally { btn.disabled = false; }
  });
};
