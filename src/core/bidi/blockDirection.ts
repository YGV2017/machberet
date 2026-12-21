export type BlockDirection = 'rtl' | 'ltr' | 'auto';

const hebrew = /[\u0590-\u05FF]/;
const latin = /[A-Za-z]/;

export function detectBlockDirection(text: string): BlockDirection {
  const hebrewCount = (text.match(hebrew) ?? []).length;
  const latinCount = (text.match(latin) ?? []).length;

  if (hebrewCount > 0 && latinCount === 0) return 'rtl';
  if (latinCount > 0 && hebrewCount === 0) return 'ltr';
  return 'auto';
}
