import type { Translation } from '../../types';
import type en from '../en/need';

const need: Translation<typeof en> = {
  seo: {
    title: 'أحتاج دواء · Remedy',
    description: 'اطلب دواء بدون حساب. لا يظهر للعموم إلا الدواء ومنطقة تقريبية.',
  },
  title: 'أحتاج دواء',
  medicineLabel: 'الدواء (حسب المادة الفعالة)',
  medicinePlaceholder: 'اختر دواء',
  brandHint: 'اسم الماركة لا يهم: أي ماركة بنفس المادة الفعالة تطابق طلبك.',
  strength: 'التركيز',
  form: 'الشكل',
  areaLabel: 'منطقتك',
  areaPlaceholder: 'اختر منطقتك',
  useLocation: 'استعمل منطقتي التقريبية',
  privacy: {
    before: 'يُنشر الطلب من ',
    strong: 'هوية تُستعمل مرة واحدة',
    after: '، وليس من حسابك. لا يظهر للعموم إلا الدواء والتركيز ومنطقة تقريبية (نحو 20 كم). لا تتم مشاركة أي شيء آخر عنك.',
  },
  post: 'انشر الطلب',
  yourRequests: 'طلباتك على هذا الجهاز',
  none: 'لا توجد طلبات بعد.',
  foundIt: 'وجدته',
  found: 'تم العثور عليه',
  matchesHint: {
    before: 'تظهر العروض المطابقة أولاً في صفحة ',
    link: 'تصفح',
    after: '.',
  },
  toast: {
    noLocation: 'الموقع غير متاح',
    pickArea: 'اختر منطقتك من القائمة.',
    locationFailed: 'تعذّر تحديد موقعك',
    posted: 'تم نشر الطلب',
    postedDescription: 'يستطيع من لديه هذا الدواء بالقرب منك أن يراه الآن.',
    relaysFailed: 'تعذّر الاتصال بالخوادم',
    relaysFailedDescription: 'طلبك محفوظ على هذا الجهاز. حاول مجدداً بعد قليل.',
    markedFound: 'تم وضع علامة: وُجد',
  },
};

export default need;
