import type { Translation } from '../../types';
import type en from '../en/need';

const need: Translation<typeof en> = {
  seo: {
    title: 'أحتاج دواء · Remedy',
    description: 'اطلب دواءً. لا حاجة لحساب.',
  },
  title: 'أحتاج دواء',
  medicineLabel: 'الدواء (حسب المادة الفعالة)',
  medicinePlaceholder: 'اختر دواء',
  brandHint: 'أي ماركة بالمادة الفعالة نفسها تُعتبر مطابقة.',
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
  photo: {
    button: 'ابحث بصورة',
    help: 'صوّر علبة فارغة أو شريطًا أو ملصقًا، فيملأ الذكاء الاصطناعي اسم الدواء. لا تُحفظ الصورة ولا تُنشر.',
    checking: 'جارٍ قراءة الصورة…',
    found: 'تم العثور على {name}. تحقّق من التركيز والشكل أدناه.',
    unreadable: 'تعذّرت قراءة الدواء. أعد التصوير عن قرب وبإضاءة جيدة مع ظهور الاسم.',
    notListed: '{name} غير موجود في قائمة Remedy بعد. اختر أقرب دواء أدناه.',
    notListedNoName: 'هذا الدواء غير موجود في قائمة Remedy بعد. اختر أقرب دواء أدناه.',
    controlled: 'لا يمكن طلب الأدوية الخاضعة للرقابة على Remedy.',
    failed: 'تعذّر فحص الصورة.',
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
