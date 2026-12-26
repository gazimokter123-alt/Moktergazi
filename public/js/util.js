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
export const longDate = (iso) => new Intl.DateTimeFormat('bn-BD', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' })
  .format(new Date(`${iso}T12:00:00+06:00`));
