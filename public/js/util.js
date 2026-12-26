export const $ = (s, el = document) => el.querySelector(s);
export const bn = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
export const latin = (s) => s.replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d));
export const h = (tag, props = {}, ...kids) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids);
  return el;
};
export const CATEGORIES = {
  road: 'রাস্তা ও কালভার্ট', water: 'পানি ও পয়ঃনিষ্কাশন', electricity: 'বিদ্যুৎ', health: 'স্বাস্থ্য',
  education: 'শিক্ষা', security: 'নিরাপত্তা ও মাদক', service: 'পরিষদের সেবা ও ভাতা', other: 'অন্যান্য',
};
// সব ধরনের বার্তার নাম। মতামত সমস্যার তালিকায় আসে না, প্যানেলে আলাদা ঘরে থাকে
export const KINDS = { ...CATEGORIES, idea: 'মতামত ও পরামর্শ' };
// খালি হলে '', ভুল হলে null
export const mobile = (text) => {
  const phone = latin(text).replace(/[\s-]/g, '').replace(/^\+?88(?=01)/, '');
  return !phone || /^01[3-9]\d{8}$/.test(phone) ? phone : null;
};
const date = (iso, more) => new Intl.DateTimeFormat('bn-BD', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka', ...more })
  .format(new Date(`${iso}T12:00:00+06:00`));
export const longDate = (iso) => date(iso, { weekday: 'long' });
export const shortDate = (iso) => date(iso);

// ছবি ছোট করে পাঠানো হয়, এতে ছবির ভেতরের লোকেশন তথ্যও বাদ যায়
export const shrink = async (file, max, type) => {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = h('canvas', { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob(ok, type, 0.86));
};
