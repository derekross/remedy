import type { Translation } from '../../types';
import type en from '../en/common';

const common: Translation<typeof en> = {
  back: 'رجوع',
  appName: 'Remedy',
  nav: {
    main: 'القائمة الرئيسية',
    browse: 'تصفح',
    need: 'أحتاج',
    share: 'شارك',
    messages: 'الرسائل',
    trust: 'الثقة',
    brain: 'المساعد',
    settings: 'الإعدادات',
    settingsAtRisk: 'الإعدادات: لم تحفظ نسخة احتياطية من مفتاحك',
    backUpKey: 'احفظ نسخة من مفتاحك',
    home: 'Remedy، تصفح الأدوية',
  },
  disclaimer: 'ليست نصيحة طبية.',
  liveLink: 'شاهد ريميدي مباشرةً',
  language: {
    label: 'اللغة',
    choose: 'اختر اللغة',
    auto: 'تلقائي (لغة الهاتف)',
  },
  identicon: 'الحساب {npub}',
  location: { denied: 'الموقع محظور لهذا الموقع', deniedHelp: 'اسمح بالموقع من إعدادات المتصفح، أو اختر منطقتك.', noTown: 'تعذّر العثور على بلدتك', noTownHelp: 'اكتب اسم بلدتك أو حيّك في خانة البحث.' },
  areaSearch: { placeholder: 'ابحث عن مدينة أو حي', searching: 'جارٍ البحث…', empty: 'لم يتم العثور على مدن أو أحياء.', failed: 'البحث عن الأماكن غير متاح. اختر منطقة من الأعلى.', signIn: 'سجّل الدخول للبحث عن أي مدينة، أو اختر واحدة من الأعلى.', privacy: 'فقط اسم المدينة ومنطقة تقارب ٢٠ كم تكون علنية.' },
  tier: { label: 'النوع', otc: 'بدون وصفة طبية', rx: 'دواء بوصفة طبية', supplement: 'مكمّل غذائي' },
  install: {
    notNow: 'ليس الآن',
    iosStep1: 'اضغط',
    iosStep2: 'ثم «إضافة إلى الشاشة الرئيسية».',
    button: 'ثبّت التطبيق',
    ios: 'على iPhone: اضغط مشاركة، ثم «إضافة إلى الشاشة الرئيسية».',
    title: 'ثبّت Remedy',
    description: 'أضف Remedy إلى شاشتك الرئيسية. يفتح كتطبيق ويعمل مع اتصال ضعيف.',
  },
};

export default common;
