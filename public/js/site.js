import { site as defaults } from './content.js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const savedToken = () => {
  try { return JSON.parse(sessionStorage.getItem('session'))?.access_token; } catch { return null; }
};

const ask = async (token) => {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_site`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: '{}',
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(res.status);
  return res.json();
};

// খালি ঘর বাদ দিয়ে প্যানেলের তথ্য শুরুর লেখার ওপর বসায়
export const merge = (data) => ({
  ...defaults,
  ...Object.fromEntries(Object.entries(data ?? {}).filter(([, v]) => v !== null && v !== '')),
  hasDate: !!data?.electionDate,
  hasPledges: Array.isArray(data?.pledges),
});

// state: live (প্রকাশিত), draft (খসড়া), hidden (তথ্য আছে, কিন্তু প্রকাশ হয়নি)
export async function loadSite() {
  let r;
  try {
    r = await ask(savedToken()).catch(() => ask());
    if (r.published) try { localStorage.setItem('site', JSON.stringify(r)); } catch { /* জায়গা নেই */ }
  } catch {
    try { r = JSON.parse(localStorage.getItem('site')); } catch { /* আগের কপি নেই */ }
    r ??= { published: false, empty: false, data: null };
  }
  const state = r.published ? 'live' : r.data || r.empty ? 'draft' : 'hidden';
  return { site: merge(r.data), state, published: r.published };
}
