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
  disclaimer: 'ليست نصيحة طبية. اسأل الصيدلي.',
  language: {
    label: 'اللغة',
    choose: 'اختر اللغة',
    auto: 'تلقائي (لغة الهاتف)',
  },
};

export default common;
