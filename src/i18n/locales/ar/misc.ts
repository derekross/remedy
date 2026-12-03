import type { Translation } from '../../types';
import type en from '../en/misc';

const misc: Translation<typeof en> = {
  notFound: {
    seoTitle: '404 - الصفحة غير موجودة',
    seoDescription: 'لم نجد الصفحة التي تبحث عنها. عُد إلى الصفحة الرئيسية لمتابعة التصفح.',
    message: 'عذرًا! الصفحة غير موجودة',
    home: 'العودة إلى الرئيسية',
  },
};

export default misc;
