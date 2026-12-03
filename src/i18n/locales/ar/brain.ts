import type { Translation } from '../../types';
import type en from '../en/brain';

const brain: Translation<typeof en> = {
  seo: {
    title: 'المساعد · Remedy',
    description: 'اسأل عن الأدوية على Remedy.',
  },
  title: 'المساعد',
  intro: 'إجابات من ملاحظات الصيادلة والعروض الحالية، مع المصادر.',
  ask: {
    label: 'اسأل المساعد',
    placeholder: 'ما البديل عن غلوكوفاج إذا انقطع؟',
    submit: 'اسأل',
    asking: 'نبحث في الملاحظات…',
    examples: 'جرّب أن تسأل',
    example1: 'هل بنادول هو نفسه تايلينول؟',
    example2: 'أين أجد فنتولين؟',
    example3: 'ما البديل عن غلوكوفاج إذا انقطع؟',
    signIn: 'سجّل الدخول لتسأل.',
    failed: 'لا يمكن الوصول إلى المساعد. حاول مجدداً.',
    noDoses: 'لا جرعات ولا تشخيصات.',
  },
  answer: {
    heading: 'الإجابة',
    refused: 'اسأل صيدلياً',
    notFound: 'غير موجود في الملاحظات بعد',
    sources: 'المصادر',
  },
  source: {
    card: 'بطاقة دواء',
    lesson: 'درس من صيدلي',
    stock: 'على Remedy الآن',
    brain: 'دماغ مارسيل',
    registry: 'لائحة وزارة الصحة اللبنانية',
  },
  lessons: {
    header: 'دروس من صيادلة موثّقين',
    empty: 'لا توجد دروس بعد.',
    footer: 'فقط من صيادلة وثّقتهم شبكتك.',
    write: 'اكتب درساً',
    titleLabel: 'العنوان',
    titlePlaceholder: 'كيف تكشف بنادول المزوّر',
    textLabel: 'الدرس',
    textPlaceholder: 'ماذا تفحص على العلبة، وماذا تفعل بدلاً من ذلك…',
    medicineLabel: 'الدواء',
    anyMedicine: 'أي دواء',
    publish: 'انشر الدرس',
    published: 'تم نشر الدرس',
    failed: 'تعذّر النشر',
  },
  cards: {
    header: 'بطاقات الأدوية',
    footer: 'البطاقة نفسها، المادة الفعالة نفسها. طابق التركيز والشكل.',
    brands: 'الماركات',
    strengths: 'التركيزات',
  },
};

export default brain;
