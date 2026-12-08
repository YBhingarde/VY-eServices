import { str, isDate, CATS } from './util.js';

export function cleanBharti(b) {
  const out = {
    category: CATS.includes(b.category) ? b.category : 'bharti',
    title_mr: str(b.title_mr, 200),
    title_hi: str(b.title_hi, 200),
    title_en: str(b.title_en, 200),
    subtitle: str(b.subtitle, 120),
    posts: str(b.posts, 40),
    last_date: isDate(b.last_date) ? b.last_date : null,
    fee_note: str(b.fee_note, 200),
    docs_mr: str(b.docs_mr, 3000),
    docs_hi: str(b.docs_hi, 3000),
    docs_en: str(b.docs_en, 3000),
    official_link: /^https?:\/\//i.test(str(b.official_link)) ? str(b.official_link, 400) : '',
    image: str(b.image, 300),
    active: b.active === 0 || b.active === false || b.active === '0' ? 0 : 1,
  };
  return out;
}
export const BH_FIELDS = ['category','title_mr','title_hi','title_en','subtitle','posts','last_date','fee_note','docs_mr','docs_hi','docs_en','official_link','image','active'];
