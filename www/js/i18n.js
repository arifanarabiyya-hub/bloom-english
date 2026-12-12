// Interface texts. Child screens: English first, Turkish helper line.
// Parent area: Arabic or Turkish (chosen by the parent).
import * as store from './store.js';

const P = {
  tr: {
    parent: 'Ebeveyn paneli', children: 'Çocuklar', addChild: 'Çocuk ekle', name: 'Ad', level: 'Seviye',
    progress: 'Kitap ilerlemesi', lessonsDone: 'Tamamlanan dersler', wordsMastered: 'Öğrenilen kelimeler',
    needReview: 'Tekrar gereken kelimeler', hardGrammar: 'Zorlandığı dil bilgisi konuları', tests: 'Test sonuçları',
    skills: 'Beceriler', reading: 'Okuma', listening: 'Dinleme', writing: 'Yazma', vocab: 'Kelime', grammar: 'Dil bilgisi', phonics: 'Sesler',
    studyTime: 'Çalışma süresi', today: 'Bugün', week: 'Bu hafta', minutes: 'dk', recommendations: 'Gelecek hafta için öneriler',
    dailyLimit: 'Günlük çalışma süresi', focusUnit: 'Tekrar için ünite seç', none: 'Seçilmedi', translation: 'Türkçe çeviri',
    tShow: 'Her zaman göster', tTap: 'Dokununca göster', tHide: 'Gösterme', sounds: 'Ses efektleri', on: 'Açık', off: 'Kapalı',
    unlockLevel: 'Seviye kilidini aç', unlockUnit: 'Sonraki üniteyi aç', backup: 'Yedekleme', exportBtn: 'İlerlemeyi indir (yedek)',
    importBtn: 'Yedekten geri yükle', deleteChild: 'Bu çocuğun profilini sil', confirmDelete: 'Profil ve tüm ilerleme silinecek. Emin misiniz?',
    pin: 'Ebeveyn şifresi (4 rakam)', setPin: 'Şifre belirle', changePin: 'Şifreyi değiştir', enterPin: 'Ebeveyn şifresini girin',
    wrongPin: 'Şifre yanlış', solve: 'Devam etmek için işlemi çözün', lang: 'Panel dili', close: 'Kapat', save: 'Kaydet',
    imported: 'Yedek geri yüklendi', badFile: 'Dosya okunamadı', exported: 'Yedek dosyası indirildi', noData: 'Henüz veri yok',
    passed: 'Geçti', notPassed: 'Tekrar gerekli', unit: 'Ünite', score: 'Puan', date: 'Tarih', privacy: 'Gizlilik',
    privacyText: 'Tüm veriler yalnızca bu cihazda saklanır. Uygulama internete veri göndermez, ses kaydı saklamaz.',
    offline: 'Çevrimdışı kullanım', offlineReady: 'Bu seviyenin sesleri cihaza indirildi', offlineGet: 'Sesleri çevrimdışı için indir',
    downloading: 'İndiriliyor…', recNoReview: 'Bu hafta tekrar edilecek kelime yok. Yeni ünitelere devam edebilir.',
    recReview: n => `Her gün “Günlük Tekrar” bölümünü yapsın: ${n} kelime tekrar bekliyor.`,
    recGrammar: t => `Şu konuyu birlikte tekrar edin: ${t}`,
    recSkill: s => `${s} becerisi diğerlerinden zayıf; bu bölüme ağırlık verin.`,
    recTime: 'Günde 15–25 dakika düzenli çalışma, uzun ve seyrek çalışmadan daha etkilidir.',
    recNext: u => `Sıradaki ünite: ${u}`,
    switchChild: 'Çocuk değiştir', levelLocked: 'Kilitli', startLevel: 'Başlangıç seviyesi', avatar: 'Simge',
    certificates: 'Sertifikalar', weekly: 'Haftalık kayıt', answers: 'cevap', correct: 'doğru', about: 'Hakkında', ok: 'Tamam',
    aboutText: 'Bu uygulama Family and Friends 1, American Family and Friends 2 ve Family and Friends 3 (Oxford University Press) müfredat sırasını izler. Kitaplardaki kelime listeleri, dil bilgisi hedefleri ve ses konuları kullanılmıştır; diyaloglar, okuma metinleri, alıştırmalar ve resimler uygulamaya özgüdür. Uygulama Oxford University Press ile bağlantılı değildir.',
    resetPin: 'Şifreyi kaldır', pinSet: 'Şifre kaydedildi', unlocked: 'Kilit açıldı', levelOf: 'Seviye', of: '/',
  },
  ar: {
    parent: 'لوحة الوالدين', children: 'الأطفال', addChild: 'إضافة طفل', name: 'الاسم', level: 'المستوى',
    progress: 'نسبة التقدم في الكتاب', lessonsDone: 'الدروس المكتملة', wordsMastered: 'الكلمات المتقنة',
    needReview: 'كلمات تحتاج إلى مراجعة', hardGrammar: 'قواعد يواجه فيها صعوبة', tests: 'نتائج الاختبارات',
    skills: 'المهارات', reading: 'القراءة', listening: 'الاستماع', writing: 'الكتابة', vocab: 'المفردات', grammar: 'القواعد', phonics: 'الصوتيات',
    studyTime: 'مدة الدراسة', today: 'اليوم', week: 'هذا الأسبوع', minutes: 'د', recommendations: 'توصيات للأسبوع القادم',
    dailyLimit: 'مدة الدراسة اليومية', focusUnit: 'اختيار وحدة للمراجعة', none: 'لا شيء', translation: 'الترجمة التركية',
    tShow: 'ظاهرة دائمًا', tTap: 'تظهر عند الضغط', tHide: 'مخفية', sounds: 'المؤثرات الصوتية', on: 'تشغيل', off: 'إيقاف',
    unlockLevel: 'فتح المستوى', unlockUnit: 'فتح الوحدة التالية', backup: 'النسخ الاحتياطي', exportBtn: 'تنزيل نسخة احتياطية من التقدم',
    importBtn: 'استعادة من نسخة احتياطية', deleteChild: 'حذف ملف هذا الطفل', confirmDelete: 'سيُحذف الملف وكل التقدم. هل أنت متأكد؟',
    pin: 'رمز الوالدين (4 أرقام)', setPin: 'تعيين الرمز', changePin: 'تغيير الرمز', enterPin: 'أدخل رمز الوالدين',
    wrongPin: 'الرمز غير صحيح', solve: 'حُلّ العملية للمتابعة', lang: 'لغة اللوحة', close: 'إغلاق', save: 'حفظ',
    imported: 'تمت الاستعادة', badFile: 'تعذّرت قراءة الملف', exported: 'تم تنزيل ملف النسخة الاحتياطية', noData: 'لا توجد بيانات بعد',
    passed: 'ناجح', notPassed: 'يحتاج إعادة', unit: 'الوحدة', score: 'النتيجة', date: 'التاريخ', privacy: 'الخصوصية',
    privacyText: 'تُحفظ كل البيانات على هذا الجهاز فقط. لا يرسل التطبيق أي بيانات إلى الإنترنت ولا يحتفظ بتسجيلات صوتية.',
    offline: 'العمل دون إنترنت', offlineReady: 'تم تنزيل أصوات هذا المستوى على الجهاز', offlineGet: 'تنزيل الأصوات للعمل دون إنترنت',
    downloading: 'جارٍ التنزيل…', recNoReview: 'لا توجد كلمات متأخرة في المراجعة. يمكنه متابعة الوحدات الجديدة.',
    recReview: n => `ليُنجز «المراجعة اليومية» كل يوم: ${n} كلمة تنتظر المراجعة.`,
    recGrammar: t => `راجعا معًا هذه القاعدة: ${t}`,
    recSkill: s => `مهارة ${s} أضعف من غيرها؛ ركّزوا عليها هذا الأسبوع.`,
    recTime: 'الدراسة المنتظمة من 15 إلى 25 دقيقة يوميًا أنفع من جلسات طويلة متباعدة.',
    recNext: u => `الوحدة التالية: ${u}`,
    switchChild: 'تبديل الطفل', levelLocked: 'مقفل', startLevel: 'مستوى البداية', avatar: 'الرمز',
    certificates: 'الشهادات', weekly: 'سجل الأسبوع', answers: 'إجابة', correct: 'صحيحة', about: 'حول التطبيق', ok: 'دخول',
    aboutText: 'يتبع هذا التطبيق تسلسل منهج ⁦Family and Friends 1⁩ و⁦American Family and Friends 2⁩ و⁦Family and Friends 3⁩ (الناشر: ⁦Oxford University Press⁩). استُخدمت من الكتب قوائم المفردات وأهداف القواعد والصوتيات، أما الحوارات ونصوص القراءة والتمارين والرسوم فهي من إعداد التطبيق. التطبيق غير تابع لدار ⁦Oxford University Press⁩.',
    resetPin: 'إزالة الرمز', pinSet: 'تم حفظ الرمز', unlocked: 'تم الفتح', levelOf: 'المستوى', of: '/',
  },
};

export function pt(key, ...args) {
  const lang = store.rootData()?.parent?.lang === 'ar' ? 'ar' : 'tr';
  const v = P[lang][key] ?? P.tr[key] ?? key;
  return typeof v === 'function' ? v(...args) : v;
}
export function plang() { return store.rootData()?.parent?.lang === 'ar' ? 'ar' : 'tr'; }
