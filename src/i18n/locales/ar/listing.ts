import type { Translation } from '../../types';
import type en from '../en/listing';

const listing: Translation<typeof en> = {
  match: 'يطابق طلبك',
  badge: {
    flagged: 'تم الإبلاغ عنه',
    batchChecked: 'تم فحص الدفعة',
    pharmacist: 'صيدلي موثّق',
    member: 'عضو موثّق',
    approved: 'مفحوص بالصور',
    notApproved: 'غير مفحوص بالصور',
  },
  forms: {
    tablet: 'أقراص',
    syrup: 'شراب',
    capsule: 'كبسولات',
    suspension: 'معلّق',
    inhaler: 'بخاخ',
    pen: 'قلم',
    vial: 'قارورة',
  },
  expiry: 'تاريخ الانتهاء: {date}',
  time: {
    justNow: 'الآن',
    minutes: {
      zero: 'الآن',
      one: 'منذ دقيقة',
      two: 'منذ دقيقتين',
      few: 'منذ {count} دقائق',
      many: 'منذ {count} دقيقة',
      other: 'منذ {count} دقيقة',
    },
    hours: {
      zero: 'الآن',
      one: 'منذ ساعة',
      two: 'منذ ساعتين',
      few: 'منذ {count} ساعات',
      many: 'منذ {count} ساعة',
      other: 'منذ {count} ساعة',
    },
    days: {
      zero: 'اليوم',
      one: 'منذ يوم',
      two: 'منذ يومين',
      few: 'منذ {count} أيام',
      many: 'منذ {count} يوماً',
      other: 'منذ {count} يوم',
    },
  },
  checkedBy: 'فحصه {names}',
  listSeparator: '، ',
  flaggedWarning: 'أبلغ مُدقِّق عن هذا العرض. لا تستعمله قبل أن تسأل الصيدلي.',
  screeningWarning: 'يلزم فحص الصيدلي ومراجعة القواعد المحلية قبل التسليم. لا تتحقق الصور من الأصالة أو ظروف التخزين أو السلامة.',
  askForThis: 'اطلب هذا الدواء',
  canHelp: 'أستطيع المساعدة',
  batchCheckButton: 'تم فحص الدفعة',
  report: {
    button: 'إبلاغ',
    title: 'الإبلاغ عن هذا العرض',
    description: 'مجهول الهوية. يراجعه المدققون.',
    send: 'أرسل البلاغ',
    sent: 'تم إرسال البلاغ',
    sentDescription: 'سيراجعه صيدلي أو مُدقِّق.',
    failed: 'تعذّر الاتصال بالخوادم',
    failedDescription: 'حاول مجدداً بعد قليل.',
  },
  photoBy: 'الصورة · {npub}',
};

export default listing;
