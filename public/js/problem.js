import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { $, bn, latin, h, shrink } from './util.js';

// সমস্যা জানান। আগে লেখা যায়, তারপর ছবি ও ভিডিও, যাতে নেট কেটে গেলেও লেখাটা পৌঁছায়।
// ফাইল গোপন জায়গায় থাকে, শুধু এডমিন দেখতে পারেন (supabase/migrations/0007_problem_files.sql)।
const MAX_FILES = 4;
const MAX_VIDEO = 50 * 1024 * 1024;
const VIDEO = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm', 'video/3gpp': '3gp' };

const icon = (name) => {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  return t.content.firstChild;
};

const send = (path, blob, progress) => new Promise((ok, fail) => {
  const x = new XMLHttpRequest();
  x.open('POST', `${SUPABASE_URL}/storage/v1/object/problems/${path}`);
  x.setRequestHeader('apikey', SUPABASE_KEY);
  x.setRequestHeader('Content-Type', blob.type);
  x.upload.onprogress = (e) => progress(e.loaded / blob.size);
  // Duplicate মানে আগের চেষ্টাতেই ফাইলটি পৌঁছেছিল
  x.onload = () => (x.status < 300 || x.responseText.includes('"Duplicate"') ? ok() : fail(new Error(x.responseText)));
  x.onerror = () => fail(new Error('network'));
  x.send(blob);
});

export const startProblem = () => {
  const form = $('#problem-form');
  const out = $('#problem-result');
  const btn = $('button.full', form);
  const note = $('#p-files-note');
  const hint = note.textContent;
  let files = []; // { blob, ext, view }
  let waiting; // লেখা গেছে, কিন্তু কিছু ফাইল বাকি: { code, key }

  const say = (text, ok = false) => { out.textContent = text; out.className = `full ${ok ? 'ok' : 'bad'}`; out.hidden = false; };
  const tell = (text) => { note.textContent = text || hint; note.classList.toggle('bad', !!text); };
  const showFiles = () => {
    $('#p-thumbs').replaceChildren(...files.map((f) => f.view));
    $('#p-pick').hidden = files.length >= MAX_FILES || !!waiting;
  };
  const lock = (busy) => {
    btn.disabled = busy;
    for (const el of $('#p-files').querySelectorAll('button, input')) el.disabled = busy;
  };
  const add = (blob, ext) => {
    const drop = h('button', { type: 'button', ariaLabel: 'বাদ দিন' }, icon('close'));
    const url = ext === 'jpg' && URL.createObjectURL(blob);
    const f = { blob, ext, view: h('div', {}, url ? h('img', { src: url, alt: 'বাছাই করা ছবি' }) : h('span', {}, icon('video'), h('br'), `${bn((blob.size / 1048576).toFixed(1))} MB`), drop) };
    drop.addEventListener('click', () => {
      files = files.filter((x) => x !== f);
      if (url) URL.revokeObjectURL(url);
      tell('');
      if (waiting && !files.length) finish();
      showFiles();
    });
    files.push(f);
    showFiles();
  };

  $('#p-pick input').addEventListener('change', async (e) => {
    const picked = [...e.target.files];
    e.target.value = '';
    tell('');
    lock(true);
    for (const file of picked) {
      if (files.length >= MAX_FILES) { tell('সর্বোচ্চ ৪টি ফাইল দেওয়া যায়।'); break; }
      if (file.type.startsWith('video/')) {
        const ext = VIDEO[file.type];
        if (!ext) tell('এই ধরনের ভিডিও নেওয়া যায় না। MP4 ভিডিও দিন।');
        else if (file.size > MAX_VIDEO) tell(`ভিডিওটি ${bn(Math.ceil(file.size / 1048576))} MB। ৫০ MB-এর মধ্যে ছোট ভিডিও দিন।`);
        else if (files.some((f) => f.ext !== 'jpg')) tell('একটির বেশি ভিডিও দেওয়া যায় না।');
        else add(file, ext);
        continue;
      }
      const blob = await shrink(file, 1600, 'image/jpeg').catch(() => null);
      if (blob) add(blob, 'jpg'); else tell('এই ছবি খোলা যায়নি। JPG বা PNG ছবি দিন।');
    }
    lock(false);
  });

  const finish = () => {
    const { code, key } = waiting;
    // এডমিনকে ইমেইল। না গেলে সার্ভার নিজেই ১৫ মিনিট পর পাঠায়, তাই উত্তরের অপেক্ষা নেই
    fetch(`${SUPABASE_URL}/functions/v1/notify-problem`, {
      method: 'POST', keepalive: true, headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ key }),
    }).catch(() => {});
    waiting = null;
    files = [];
    form.reset();
    tell('');
    showFiles();
    btn.textContent = 'সমস্যা পাঠান';
    say(`আপনার সমস্যা পৌঁছেছে। রসিদ নম্বর: ${code}। নম্বরটি লিখে রাখুন। "আরও" মেনুর "সমস্যার সমাধান" পাতায় এটি দিয়ে অবস্থা দেখতে পারবেন।`, true);
  };
  const sendFiles = async () => {
    files.forEach((f, i) => { f.slot ??= i + 1; });
    const total = files.reduce((sum, f) => sum + f.blob.size, 0);
    let gone = 0;
    const left = [];
    for (const f of files) {
      const show = (part) => { btn.textContent = `ছবি ও ভিডিও যাচ্ছে… ${bn(Math.min(99, Math.round(((gone + f.blob.size * part) / total) * 100)))}%`; };
      show(0);
      await send(`${waiting.key}/${f.slot}.${f.ext}`, f.blob, show).catch(() => left.push(f));
      gone += f.blob.size;
    }
    files = left;
    if (!left.length) return finish();
    showFiles();
    btn.textContent = 'বাকি ফাইল আবার পাঠান';
    say(`আপনার লেখা পৌঁছেছে। রসিদ নম্বর: ${waiting.code}। তবে ${bn(left.length)}টি ফাইল যায়নি। ইন্টারনেট দেখে "বাকি ফাইল আবার পাঠান" চাপুন।`);
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    if (f.website) return; // বট
    if (!waiting) {
      if (!f.ward || !f.category) return say('ওয়ার্ড ও সমস্যার ধরন বেছে নিন।');
      if (f.details.trim().length < 10) return say('সমস্যাটি আরেকটু খুলে লিখুন।');
    }
    const phone = latin(f.phone).replace(/[\s-]/g, '').replace(/^\+?88(?=01)/, '');
    if (!waiting && phone && !/^01[3-9]\d{8}$/.test(phone)) return say('মোবাইল নম্বরটি ঠিক নেই। ১১ সংখ্যার নম্বর দিন, অথবা ঘরটি খালি রাখুন।');
    out.hidden = true;
    lock(true);
    try {
      if (!waiting) {
        btn.textContent = 'পাঠানো হচ্ছে…';
        const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/submit_problem_files`, {
          method: 'POST',
          headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_ward: +f.ward, p_category: f.category, p_details: f.details, p_name: f.name, p_phone: phone }),
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body.message);
        waiting = body;
      }
      await sendFiles();
    } catch (err) {
      btn.textContent = 'সমস্যা পাঠান';
      say(err.message === 'too_many' ? 'এই মুহূর্তে অনেক বার্তা এসেছে। এক ঘণ্টা পরে আবার চেষ্টা করুন।' : 'পাঠানো যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন, আপনার লেখা মুছে যায়নি।');
    } finally { lock(false); }
  });
};
