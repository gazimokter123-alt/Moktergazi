// নতুন সমস্যার খবর এডমিনের ইমেইলে পাঠায় (Resend দিয়ে)।
// ফর্ম পাঠানো শেষে { key } দিয়ে ডাকে। নেট কেটে গেলে বাকিগুলো প্রতি ১০ মিনিটে cron এসে {} দিয়ে ডাকে।
// যে কেউ ডাকতে পারে, কিন্তু মেইল শুধু এডমিনের কাছেই যায়, একটি সমস্যার জন্য একবারই, আর উত্তরে কোনো তথ্য থাকে না।
type Problem = {
  id: string; code: string; created_at: string; ward: number; category: string;
  details: string; name: string | null; phone: string | null; files: string[];
};

const URL_BASE = Deno.env.get('SUPABASE_URL')!;
const secrets = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
const KEY = secrets.default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const SITE = 'https://moktergaziinfo.vercel.app';
const WEEK = 7 * 24 * 3600;
const CATEGORIES: Record<string, string> = {
  road: 'রাস্তা ও কালভার্ট', water: 'পানি ও পয়ঃনিষ্কাশন', electricity: 'বিদ্যুৎ', health: 'স্বাস্থ্য',
  education: 'শিক্ষা', security: 'নিরাপত্তা ও মাদক', service: 'পরিষদের সেবা ও ভাতা', other: 'অন্যান্য',
  idea: 'মতামত ও পরামর্শ',
};
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'apikey, content-type',
  'Access-Control-Allow-Methods': 'POST',
};

const bn = (n: number | string) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[+d]);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const reply = (status: number, body: unknown) => Response.json(body, { status, headers: CORS });

const call = async (path: string, body: unknown) => {
  const res = await fetch(URL_BASE + path, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path} ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
};

const mail = async (p: Problem) => {
  const signed: { path: string; signedURL: string | null }[] = p.files.length
    ? await call('/storage/v1/object/sign/problems', { expiresIn: WEEK, paths: p.files }) : [];
  const files = signed.filter((f) => f.signedURL).map((f, i) => {
    const photo = f.path.endsWith('.jpg');
    return { photo, label: `${photo ? 'ছবি' : 'ভিডিও'} ${bn(i + 1)}`, url: `${URL_BASE}/storage/v1${f.signedURL}` };
  });
  const head = `${CATEGORIES[p.category]}, ${bn(p.ward)} নং ওয়ার্ড`;
  const idea = p.category === 'idea'; // মতামতের রসিদ দেখানো হয় না
  const title = idea ? `নতুন ${head}` : `নতুন সমস্যা: ${head}`;
  const when = new Date(p.created_at).toLocaleString('bn-BD', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' });
  // গ্রুপে অনেকে থাকে, তাই হোয়াটসঅ্যাপের লেখায় নাম ও ফোন নম্বর দেওয়া হয় না
  const short = p.details.length > 500 ? `${p.details.slice(0, 500)}…` : p.details;
  const text = [`*${title}*`, short, ...files.map((f) => `${f.label}: ${f.url}`), ...(idea ? [] : [`রসিদ ${p.code}`])].join('\n\n');
  const wa = `https://wa.me/?text=${encodeURIComponent(text)}`;
  const button = (href: string, label: string, color: string) =>
    `<a href="${esc(href)}" style="display:inline-block;margin:0 8px 8px 0;padding:12px 18px;border-radius:12px;background:${color};color:#fff;font-weight:700;text-decoration:none">${label}</a>`;
  const html = `<div style="max-width:560px;margin:auto;font-family:sans-serif;font-size:16px;line-height:1.6;color:#0f172a">
<h2 style="margin:0;color:#065f46">${head}</h2>
<p style="margin:0 0 12px;color:#64748b">${when}${idea ? '' : `, রসিদ ${esc(p.code)}`}</p>
<p style="padding:14px;border-radius:12px;background:#f1f5f9;white-space:pre-wrap">${esc(p.details)}</p>
<p><b>নাম:</b> ${p.name ? esc(p.name) : 'দেননি'}<br><b>ফোন:</b> ${p.phone ? `<a href="tel:${esc(p.phone)}">${esc(p.phone)}</a>` : 'দেননি'}</p>
${files.map((f) => f.photo
    ? `<p><a href="${esc(f.url)}"><img src="${esc(f.url)}" alt="${f.label}" style="max-width:100%;border-radius:12px"></a></p>`
    : `<p><a href="${esc(f.url)}">▶ ${f.label} দেখুন</a></p>`).join('\n')}
<p>${button(wa, 'হোয়াটসঅ্যাপে পাঠান', '#128c4b')}${button(`${SITE}/admin#${idea ? 'ideas' : 'problems'}`, 'প্যানেলে দেখুন', '#065f46')}</p>
${files.length ? '<p style="font-size:13px;color:#64748b">ছবি ও ভিডিওর লিংক ৭ দিন চলবে। লিংক যাঁর কাছে থাকবে তিনিই দেখতে পারবেন। পরে প্যানেলে দেখা যাবে।</p>' : ''}
</div>`;
  return { subject: title, html };
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return reply(405, { ok: false });
  const { key = null } = await req.json().catch(() => ({}));
  if (key !== null && !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(String(key))) return reply(400, { ok: false });
  const resend = Deno.env.get('RESEND_API_KEY');
  // চাবি বসানোর আগে কিছুই "পাঠানো হয়েছে" ধরা হয় না, তাই পরে cron এসে সেগুলো পাঠায়
  if (!resend) return reply(200, { ok: false, reason: 'no_key' });
  try {
    const { to, problems }: { to: string[]; problems: Problem[] } = await call('/rest/v1/rpc/claim_problem_notices', { p_key: key });
    let failed = 0;
    for (const p of problems) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${resend.trim()}`, 'Content-Type': 'application/json', 'Idempotency-Key': `problem-${p.id}` },
          body: JSON.stringify({ from: 'Moktar Gazi Website <onboarding@resend.dev>', to, ...await mail(p) }),
        });
        // 409: একই মেইল আগের চেষ্টাতেই গেছে
        if (!res.ok && res.status !== 409) throw new Error(`resend ${res.status} ${await res.text()}`);
      } catch (err) {
        failed++;
        console.error((err as Error).message);
        await call('/rest/v1/rpc/release_problem_notice', { p_id: p.id });
      }
    }
    return reply(200, { ok: failed === 0 });
  } catch (err) {
    console.error((err as Error).message);
    return reply(500, { ok: false });
  }
});
