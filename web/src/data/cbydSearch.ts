import type { CbydGhIndexItem } from './cbydGhRepo';
import { TOP_15_NAMED_REACTIONS } from './top15Reactions';

const aliases: Record<string, string[]> = {
  'Diels–Alder': ['Дильс Альдер', 'Дильса Альдера', 'ДА', 'IMDA'],
  Grignard: ['Гриньяр', 'реактив Гриньяра'],
  Aldol: ['альдоль', 'альдольная реакция'],
  Wittig: ['Виттиг', 'Виттига'],
  Williamson: ['Вильямсон', 'Вильямсона', 'Вильямсона синтез', 'Вильямсоновский'],
  Michael: ['Михаэль', 'Михаэля', 'Михаеля', 'Майкла'],
  Fischer: ['Фишер', 'Фишера', 'этерификация Фишера'],
  Lindlar: ['Линдлар', 'Линдлара', 'Линдляра'],
  Sonogashira: ['Соногашира', 'Соногасира', 'Соногасиры'],
  Brown: ['Браун', 'Брауна', 'гидроборирование'],
  Swern: ['Сверн', 'Свёрн', 'Сверна', 'окисление Сверна'],
  'Friedel–Crafts': ['Фридель Крафтс', 'Фриделя Крафтса', 'Фриделя Крафтса алкилирование'],
  Ozonolysis: ['озонолиз', 'Гарриес'],
  Prilezhaev: ['Прилежаев', 'Прилежаева', 'эпоксидирование Прилежаева', 'Prilezhaev epoxidation'],
  HWE: ['Хорнер', 'Хорнера', 'Хорнер Уодсворт Эммонс', 'Хорнера Вадсворта Эммонса', 'ХУЭ', 'ХВЭ'],
};

function normalize(text: string) {
  return text.toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim();
}

const terms = TOP_15_NAMED_REACTIONS.map(({ id, ru, short }) => ({
  id, forms: [id, ru, short, ...(aliases[short] ?? [])].map(normalize),
}));

/** Explicit filter and free text can be combined, e.g. HWE + MacMillan. */
export function catalogSearch(query: string, selected: string) {
  const q = normalize(query);
  const exact = terms.filter(({ forms }) => forms.includes(q));
  const partial = terms.filter(({ forms }) =>
    forms.some((form) => q.length >= 3 && (form.startsWith(q) || (q.length > 3 && form.includes(q)))),
  );
  const names = (exact.length ? exact : partial).map(({ id }) => id);
  const focus = selected ? [selected] : names;
  const matches = (item: CbydGhIndexItem) => {
    if (selected && !item.rx[selected]) return false;
    if (!query.trim()) return true;
    if (names.length) return names.some((name) => item.rx[name]);
    const metadata = [item.n, item.a, item.y, item.d, item.m, item.c, item.doi].join(' ');
    return q ? normalize(metadata).includes(q) : metadata.toLowerCase().includes(query.trim().toLowerCase());
  };
  return { matches, focus };
}
