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
  language: {
    label: 'اللغة',
    choose: 'اختر اللغة',
    auto: 'تلقائي (لغة الهاتف)',
  },
  location: { denied: 'الموقع محظور لهذا الموقع', deniedHelp: 'اسمح بالموقع من إعدادات المتصفح، أو اختر منطقتك.' },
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
