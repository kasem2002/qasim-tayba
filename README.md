# دعوة عقد قران قاسم وطيبة

موقع ثابت باللغة العربية، يعمل بدون مكتبات أو خادم Backend.

## تشغيل محلي
افتح المجلد في VS Code واستخدم Live Server، أو من Terminal:
```sh
python -m http.server 5500
```
ثم افتح http://localhost:5500/ .

## الروابط
- الرابط الأساسي: اختيار جهة الدعوة
- ?guest=qasim: معازيم العريس
- ?guest=tayba: معازيم العروس

## GitHub Pages
ارفع محتويات المجلد إلى الفرع main في المستودع qasim-tayba.
في Settings > Pages اختر Deploy from a branch ثم main و /(root) ثم Save.
ملف .nojekyll موجود لتقديم ملفات الموقع مباشرة.
بعد نجاح النشر، يكون الرابط https://kasem2002.github.io/qasim-tayba/ .

## الملفات
- index.html: واجهة الموقع.
- style.css: التصميم، الخطوط، الشعار، التحريكات.
- script.js: التحكم بالسكرول والـCanvas، اختيار المعازيم، العد التنازلي والتقويم والمشاركة.
- assets/film-frames: الإطارات الفعلية للفيديو، 265 إطاراً.
- assets: الخطوط المحلية، لقطة البداية، صورة معاينة الرابط، ومقطع الصوت MP3 مع بديل M4A.
- assets/noto-font-license.txt: ترخيص الخطوط.
- النسخة الاحتياطية قبل التنظيف: `backup/v1.0.0-v13` (commit `946e352`).

تعديل تفاصيل جهة الدعوة: ابحث عن الكائن guests في script.js.

## Developer

Dev by sara almajmaai
