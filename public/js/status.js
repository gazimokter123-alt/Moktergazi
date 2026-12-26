import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { $, bn, latin, h, CATEGORIES } from './util.js';

// রসিদ নম্বর দিয়ে সমস্যার অবস্থা। এডমিন প্যানেলে অবস্থা বদলালে এখানেও বদলায়।
const STEPS = [
  ['new', 'জমা হয়েছে', 'আপনার সমস্যা আমাদের কাছে পৌঁছেছে।'],
  ['seen', 'দেখা হয়েছে', 'সমস্যাটি দেখা হয়েছে।'],
  ['done', 'সমাধান হয়েছে', 'সমস্যাটির সমাধান হয়েছে বলে জানানো হয়েছে।'],
];

export const startStatus = () => {
  const form = $('#status-form');
  const out = $('#status-result');
  const btn = $('button', form);
  const tell = (text) => out.replaceChildren(h('p', { className: 'bad' }, text));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = latin($('#s-code').value).replace(/[\s-]/g, '').toUpperCase();
    if (!/^[0-9A-F]{8}$/.test(code)) return tell('রসিদ নম্বরটি ঠিক নেই। ইংরেজি অক্ষর ও সংখ্যা মিলিয়ে ৮টি হবে।');
    btn.disabled = true;
    out.replaceChildren();
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/problem_status`, {
        method: 'POST',
        headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_code: code }),
      });
      if (!res.ok) throw new Error(res.status);
      const p = await res.json();
      if (!p) return tell('এই রসিদ নম্বরে কোনো সমস্যা পাওয়া যায়নি। নম্বরটি মিলিয়ে আবার দেখুন।');
      const day = new Date(p.created_at).toLocaleDateString('bn-BD', { dateStyle: 'long', timeZone: 'Asia/Dhaka' });
      const at = STEPS.findIndex(([key]) => key === p.status);
      out.replaceChildren(
        h('p', { className: 'ok' }, h('b', {}, STEPS[at][1]), h('br'), `${CATEGORIES[p.category]}, ${bn(p.ward)} নং ওয়ার্ড, ${day}`),
        h('ol', { className: 'steps' }, ...STEPS.map(([, title, text], i) => h('li', { className: i <= at ? 'on' : '' }, title, ...(i === at ? [h('small', {}, text)] : [])))),
      );
    } catch {
      tell('অবস্থা দেখা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।');
    } finally { btn.disabled = false; }
  });
};
