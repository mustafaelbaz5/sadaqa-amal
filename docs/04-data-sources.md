# 04 — البيانات: من أين ومتى

| المحتوى | من أين | كيف | ملاحظة |
|---|---|---|---|
| نص القرآن | [Al Quran Cloud](https://alquran.cloud/api) (نص Tanzil) | ملف محلي `content/quran-uthmani.json` | CC BY 3.0: بلا تعديل، مع ذكر Tanzil ورابطه. البسملة مدمجة في الآية 1 |
| التفسير الميسر | `api.alquran.cloud/v1/surah/{n}/ar.muyassar` | وقت التشغيل | إصدار مجمع الملك فهد؛ لم أجد شروط استخدام منشورة |
| التلاوات | `mp3quran.net/api/v3/reciters?language=ar` | بث من خوادمهم بلا إعادة استضافة | لا شروط منشورة؛ نذكر المصدر |
| صوت الآية | `everyayah.com/data/Alafasy_128kbps/SSSAAA.mp3` | بث | |
| إذاعة القاهرة | [ماسبيرو](https://www.maspero.eg/stream/7): `https://geo.dailymotion.com/player/xi5eg.html?video=x84wyku` | iframe | Dailymotion API: ‏allow_embed=true. يحمل إعلانات/تتبع Dailymotion؛ لا يُحمّل إلا بضغطة الزائر. المعرّف قد يتغير |
| أذكار الصباح والمساء | [Seen-Arabic](https://github.com/Seen-Arabic/Morning-And-Evening-Adhkar-DB) | `content/adhkar-seen.json` | MIT، بالعدد والمصدر |
| باقي الأذكار | [حصن المسلم الرسمي](https://www.hisnmuslim.com) | `content/adhkar-hisn-official.json` (132 بابًا) | |
| أدعية للمتوفاة | مسلم 963، أبو داود 3201 و3202، الحاكم | `content/duas-deceased.json` | تحت |
| أدعية قرآنية | من نص المصحف | `content/duas-quran.json` | |
| التسبيح | قائمة ثابتة | `content/tasbeeh.json` | |

**القراء:** عبد الباسط، المنشاوي، الحصري، مصطفى إسماعيل، البنا، محمد رفعت (31 سورة)، العفاسي، المعيقلي، السديس.

## حالة أدعية المتوفاة
- 963 و3201: النص من كتاب الحديث.
- 3202: صححه الألباني؛ اللفظ في الملف من حصن المسلم.
- «اللهم عبدك وابن أمتك…»: رواه الحاكم وصححه ووافقه الذهبي كما ينقل حصن المسلم ([الدرر السنية](https://dorar.net/h/44K7NtzH)).
- **التأنيث:** [إسلام ويب](https://www.islamweb.net/ar/fatwa/128749/) يتناول جواز تغيير الضمير، وتنقل الصحافة عن دار الإفتاء أنه لا صيغة محددة للدعاء للميت ([فتوى بعد الدفن](https://www.dar-alifta.org/ar/fatwa/details/18031/)). لم أجد نصًا من الأزهر أو الإفتاء بالصيغة المؤنثة نفسها، فلتُراجع مع شيخ.

## أبواب الخير
| الجهة | الرابط | التحقق |
|---|---|---|
| بيت الزكاة والصدقات (تحت إشراف شيخ الأزهر) | https://baitzakat.org.eg/donationChannels/ | ظهر كموقع رسمي في البحث |
| مستشفى 57357 | https://www.57357.org | ظهر كموقع رسمي؛ يرفض الفحص الآلي |
| مجدي يعقوب | https://magdiyacoub.org | فتح |
| بنك الطعام | https://www.efb.eg/ar | فتح |
| الأورمان | https://www.dar-alorman.com | فتح |
| رسالة | https://www.resala.org | فتح |
| بهية | https://baheya.org/ar | فتح |
| أهل مصر | https://ahl-masr.ngo | فتح |

نعرض رابط الموقع فقط، بلا أرقام حسابات.
