# طعوس

لعبة تطعيس ثلاثية الأبعاد بالمتصفح: طعوس، جبل، سباقات، وتغريز بحلول حقيقية.

- `public/` اللعبة وصفحات الخصوصية والشروط وحذف الحساب. تشتغل لحالها كضيف، بدون سيرفر.
- `server/` الحسابات والغرف والصدارة والبلاغات، على Cloudflare Workers.

## التشغيل والنشر

```
cd taos
npm ci            # أو npm install أول مرة
npm run dev       # على جهازك
npm test          # يجرب السيرفر بمتصفحين (يحتاج playwright)
npx wrangler login && npm run deploy
npx wrangler secret put OWNER_KEY    # كلمة سر طويلة لمراجعة البلاغات
```

من ربط المستودع في Cloudflare: اختر المجلد `taos`، وأمر النشر `npx wrangler deploy`.

## مراجعة البلاغات

```
curl -X POST https://<موقع اللعبة>/api/owner -H 'origin: https://<موقع اللعبة>' -d '{"key":"..."}'
curl ... -d '{"key":"...","ban":"<who>"}'              # إيقاف لاعب
curl ... -d '{"key":"...","ban":"<who>","off":true}'   # رفع الإيقاف
```

راجعها بانتظام: المتاجر تطلب إن البلاغات يتصرف فيها أحد. التفاصيل في `STORE.md`.

## نسخة ويندوز

`desktop/` برنامج Electron فيه نفس ملفات `public/`، يشتغل بدون نت. أي تحديث في اللعبة يدخلها لما تنبني من جديد.

```
cd taos/desktop
npm ci
npm start                 # يفتحها على جهازك
npm run build             # dist/Taos-<النسخة>-win32.zip، فك الضغط وافتح Taos.exe
node build.mjs linux      # نفس البرنامج للفحص، والأمر مكتوب أول test.cjs
```

غير موقّعة رقمياً، فويندوز يحذر أول مرة. باقي لستيم: الإنجازات والحفظ السحابي، ولا ترفع شي قبل فحص اسم «طعوس».
