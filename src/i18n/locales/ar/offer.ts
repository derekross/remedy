import type { Translation } from '../../types';
import type en from '../en/offer';

const offer: Translation<typeof en> = {
  seo: {
    title: 'شارك دواء · Remedy',
    description: 'شارك دواءً مختوماً غير مستعمل.',
  },
  title: 'شارك دواء',
  intro: 'علب مختومة غير مستعملة فقط. صورتان يفحصهما الذكاء الاصطناعي.',
  signIn: 'سجّل الدخول للمشاركة. لا حاجة لبريد إلكتروني أو هوية.',
  slots: {
    front: { label: 'واجهة العلبة', hint: 'يظهر الاسم والتركيز وتاريخ الانتهاء' },
    seal: { label: 'الختم أو طرف الفتح', hint: 'أظهر أنها لم تُفتح أبدًا' },
  },
  photoPrivacy: 'تُزال بيانات الموقع. تُنشر صورة الواجهة فقط.',
  check: 'افحص العلبة',
  checking: 'جارٍ فحص العلبة…',
  rejected: {
    title: 'لم تتم الموافقة',
    reasonHeading: 'السبب من فحص الذكاء الاصطناعي',
    help: 'العلب المختومة فقط. إن كانت مختومة، أعد التصوير في ضوء جيد والختم ظاهر.',
    retake: 'أعد التصوير',
  },
  approved: {
    title: 'وافق عليه الذكاء الاصطناعي',
    sealed: 'علبة مختومة غير مستعملة',
    expiry: 'تاريخ الانتهاء: {date}',
    box: 'العلبة: {brand}',
  },
  area: {
    label: 'منطقتك',
    placeholder: 'اختر منطقتك',
    useLocation: 'استخدم منطقتي التقريبية',
    help: 'المنطقة فقط علنية.',
  },
  list: 'انشر العرض',
  startOver: 'ابدأ من جديد',
  toast: {
    photoError: 'تعذّرت قراءة الصورة',
    photoErrorHelp: 'حاول التصوير مرة أخرى.',
    checkerUnavailable: 'فحص الذكاء الاصطناعي غير متاح',
    locationError: 'تعذّر تحديد موقعك',
    locationErrorHelp: 'اختر منطقتك من القائمة.',
    listed: 'تم النشر',
    listedHelp: 'يمكن للمحتاجين لهذا الدواء بالقرب منك أن يجدوه الآن.',
    listError: 'تعذّر النشر',
  },
  forms: {
    tablet: 'أقراص',
    capsule: 'كبسولات',
    syrup: 'شراب',
    suspension: 'معلّق',
    inhaler: 'بخاخ',
    pen: 'قلم',
    vial: 'قارورة',
  },
  camera: {
    use: 'استخدم الكاميرا',
    chooseFile: 'اختر ملفاً بدلاً من ذلك',
    useLive: 'استخدم الكاميرا المباشرة',
    help: 'قرّب العلبة في ضوء جيد حتى يكون النص واضحاً.',
    take: 'التقط صورة',
    switch: 'بدّل الكاميرا',
    denied: 'الكاميرا محظورة. اسمح بها من شريط العنوان، أو اختر ملفاً.',
    unavailable: 'لم يتم العثور على كاميرا. اختر صورة بدلاً من ذلك.',
  },
  confirm: {
    ready: 'جاهز',
    medicine: 'الدواء',
    brand: 'العلبة',
    strength: 'التركيز',
    form: 'الشكل',
    expiry: 'تاريخ الانتهاء',
    package: 'التغليف',
    sealed: 'مختومة',
    watermarkNote: 'اختر مدينة، لا عنوانك أبداً. الصورة تحمل علامة مائية بمعرّف npub الخاص بك.',
  },
};

export default offer;
