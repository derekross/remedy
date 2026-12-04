import type { Translation } from '../../types';
import type en from '../en/browse';

const browse: Translation<typeof en> = {
  seo: {
    title: 'Remedy: اعثر على الدواء في الأزمات',
    description:
      'شارك الأدوية المختومة غير المستعملة مع من يحتاجها.',
  },
  title: 'دواء قريب منك',
  intro: 'علب كاملة غير مستعملة يشاركها الجيران والصيادلة. نطابق حسب المادة الفعالة، فلا يهم اسم الماركة.',
  needCta: 'أحتاج دواء',
  shareCta: 'شارك دواء غير مستعمل',
  devMode: {
    before: 'وضع التطوير: فاحص الذكاء الاصطناعي غير متصل (اضبط ',
    after: '). تظهر العروض غير الموافق عليها مع علامة؛ ومع وجود الفاحص يخفيها Remedy.',
  },
  matchesHeading: 'عروض تطابق طلباتك',
  filter: {
    medicine: 'تصفية حسب الدواء',
    allMedicines: 'كل الأدوية',
    area: 'تصفية حسب المنطقة',
    allAreas: 'كل المناطق',
  },
  tabs: {
    available: 'متوفر ({count})',
    needed: 'مطلوب ({count})',
  },
  emptyOffers: 'لا توجد عروض بعد.',
  emptyNeeds: 'لا توجد طلبات بعد.',
  flagged: {
    hidden: {
      zero: 'عروض مُبلَّغ عنها مخفية: {count}',
      one: 'عروض مُبلَّغ عنها مخفية: {count}',
      two: 'عروض مُبلَّغ عنها مخفية: {count}',
      few: 'عروض مُبلَّغ عنها مخفية: {count}',
      many: 'عروض مُبلَّغ عنها مخفية: {count}',
      other: 'عروض مُبلَّغ عنها مخفية: {count}',
    },
    shown: {
      zero: 'عروض مُبلَّغ عنها معروضة مع تحذير: {count}',
      one: 'عروض مُبلَّغ عنها معروضة مع تحذير: {count}',
      two: 'عروض مُبلَّغ عنها معروضة مع تحذير: {count}',
      few: 'عروض مُبلَّغ عنها معروضة مع تحذير: {count}',
      many: 'عروض مُبلَّغ عنها معروضة مع تحذير: {count}',
      other: 'عروض مُبلَّغ عنها معروضة مع تحذير: {count}',
    },
    hide: 'إخفاء ما تم الإبلاغ عنه',
    show: 'إظهارها على أي حال',
  },
  aPharmacist: 'صيدلي',
  batchChecked: 'تم تسجيل فحص الدفعة',
  publishFailed: 'تعذّر النشر',
  view: { label: 'طريقة العرض', list: 'قائمة', map: 'خريطة' },
  map: {
    cellLabel: '{area}: {offers} متوفر، {needs} مطلوب',
    unknownArea: 'منطقة',
    showing: 'المنطقة: {area}',
    clear: 'عرض كل المناطق',
    empty: 'لا شيء على الخريطة بعد.',
    note: 'مناطق تقريبية فقط (~30–40 كم). الخريطة: OpenStreetMap.',
  },
  home: {
    eyebrow: 'عندما تفرغ الرفوف',
    title1: 'ابحث عن الدواء.',
    title2: 'لا عن الماركة فقط.',
    intro: 'جيران يتشاركون أدوية مختومة غير مستعملة.',
    share: { kicker: 'شارك', title: 'عندي دواء غير مستعمل', text: 'صوّر الختم الداخلي للدواء. يفحصه الذكاء الاصطناعي.' },
    browse: { kicker: 'تصفح', title: 'شاهد ما هو متوفر', text: 'أدوية مختومة قريبة منك.' },
    need: { kicker: 'طلب', title: 'أحتاج دواء', text: 'أي ماركة بالمادة الفعالة نفسها.' },
    principles: 'لا وصفات · لا بيع · مناطق تقريبية فقط',
  },
  board: {
    title: 'العروض والطلبات',
    intro: 'أدوية مختومة فحصها الذكاء الاصطناعي.',
    all: 'الكل',
  },
};

export default browse;
