# চেয়ারম্যান প্রার্থীর ওয়েবসাইট

কোনো build লাগে না। Vercel সরাসরি `public/` ফোল্ডারটি দেখায়।

- **লেখা, তারিখ, ছবি:** `public/js/content.js`। ছবি রাখুন `public/img/` ফোল্ডারে। সব তথ্য বসলে `draft: false` করুন।
- **ডাটাবেস:** `supabase/migrations/0001_problems.sql` Supabase প্রজেক্ট `wdbogvvenshulogiyhln`-এ চালানো হয়েছে। প্রজেক্ট URL ও publishable key আছে `public/js/config.js`-এ।
- **সমস্যার তালিকা দেখা:** `/admin`। Supabase Authentication-এ একজন ব্যবহারকারী যোগ করে `insert into public.site_admins values ('<user id>');` চালান। Authentication-এ নতুন sign-up বন্ধ রাখুন।
- **নিজের কম্পিউটারে দেখা:** `npx serve public`

ভোটার স্লিপের তথ্য ব্যবহারকারীর ব্রাউজারেই থাকে। এনআইডি বা মোবাইল ব্যাংকিং নম্বর চাওয়ার ঘর যোগ করবেন না, ২০২৬ সালের আচরণবিধিতে তা সংগ্রহ নিষিদ্ধ।
প্রতীক বরাদ্দের আগে প্রচার নিষিদ্ধ, তাই তার আগে সাইট প্রকাশ করবেন না।
