export interface Top45ReactionMeta {
  id: string;
  short: string;
  ru: string;
  statsCount: number;
}

export const TOP_45_NAMED_REACTIONS: Top45ReactionMeta[] = [
  { id: 'Diels-Alder Reaction', short: 'Diels–Alder', ru: 'Реакция Дильса–Альдера', statsCount: 35 },
  { id: 'Grignard Reaction', short: 'Grignard', ru: 'Реакция Гриньяра', statsCount: 32 },
  { id: 'Aldol Condensation', short: 'Aldol', ru: 'Альдольная конденсация', statsCount: 29 },
  { id: 'Wittig Reaction', short: 'Wittig', ru: 'Реакция Виттига', statsCount: 22 },
  { id: 'Williamson Ether Synthesis', short: 'Williamson', ru: 'Синтез эфиров по Вильямсону', statsCount: 17 },
  { id: 'Michael Addition', short: 'Michael', ru: 'Присоединение по Михаэлю', statsCount: 15 },
  { id: 'Fischer Esterification', short: 'Fischer', ru: 'Этерификация по Фишеру', statsCount: 14 },
  { id: 'Lindlar Hydrogenation', short: 'Lindlar', ru: 'Гидрирование на катализаторе Линдлара', statsCount: 13 },
  { id: 'Sonogashira Coupling', short: 'Sonogashira', ru: 'Сочетание Соногаширы', statsCount: 13 },
  { id: 'Brown Hydroboration', short: 'Brown', ru: 'Гидроборирование–окисление по Брауну', statsCount: 12 },
  { id: 'Swern Oxidation', short: 'Swern', ru: 'Окисление по Сверну', statsCount: 12 },
  { id: 'Friedel-Crafts Alkylation', short: 'Friedel–Crafts (Alk)', ru: 'Алкилирование по Фриделю–Крафтсу', statsCount: 11 },
  { id: 'Ozonolysis', short: 'Ozonolysis', ru: 'Озонолиз (по Гарриесу)', statsCount: 11 },
  { id: 'Prilezhaev Reaction', short: 'Prilezhaev', ru: 'Эпоксидирование по Прилежаеву', statsCount: 10 },
  { id: 'Horner-Wadsworth-Emmons Reaction', short: 'HWE', ru: 'Реакция Хорнера–Уодсворта–Эммонса', statsCount: 10 },
  { id: 'Dess-Martin Oxidation', short: 'Dess–Martin', ru: 'Окисление по Дессу–Мартину', statsCount: 9 },
  { id: 'Friedel-Crafts Acylation', short: 'Friedel–Crafts (Ac)', ru: 'Ацилирование по Фриделю–Крафтсу', statsCount: 8 },
  { id: 'Appel Reaction', short: 'Appel', ru: 'Реакция Аппеля', statsCount: 8 },
  { id: 'Dieckmann Condensation', short: 'Dieckmann', ru: 'Конденсация Дикмана', statsCount: 7 },
  { id: 'Jones Oxidation', short: 'Jones', ru: 'Окисление по Джонсу', statsCount: 7 },
  { id: 'Malaprade Reaction', short: 'Malaprade', ru: 'Окисление по Малапраду (периодатное расщепление)', statsCount: 7 },
  { id: 'Claisen Condensation', short: 'Claisen', ru: 'Конденсация Кляйзена', statsCount: 6 },
  { id: 'Vilsmeier-Haack Formylation', short: 'Vilsmeier–Haack', ru: 'Реакция Вильсмайера–Хаака', statsCount: 6 },
  { id: 'Suzuki-Miyaura Coupling', short: 'Suzuki–Miyaura', ru: 'Сочетание Сузуки (Сузуки–Мияуры)', statsCount: 6 },
  { id: 'Mitsunobu Reaction', short: 'Mitsunobu', ru: 'Реакция Мицунобу', statsCount: 5 },
  { id: 'Riley Oxidation', short: 'Riley', ru: 'Окисление по Райли', statsCount: 5 },
  { id: 'Birch Reduction', short: 'Birch', ru: 'Восстановление по Бёрчу', statsCount: 4 },
  { id: 'Haloform Reaction', short: 'Haloform', ru: 'Галоформная реакция', statsCount: 4 },
  { id: 'Corey-Suggs Oxidation', short: 'Corey–Suggs (PCC)', ru: 'Окисление по Кори–Саггсу (PCC)', statsCount: 4 },
  { id: 'Wacker Tsuji Oxidation', short: 'Wacker–Tsuji', ru: 'Окисление по Вакеру–Цудзи', statsCount: 4 },
  { id: 'Corey-Fuchs Reaction', short: 'Corey–Fuchs', ru: 'Реакция Кори–Фукса', statsCount: 4 },
  { id: 'Favorskii Reaction', short: 'Favorskii', ru: 'Реакция Фаворского (этинилирование)', statsCount: 4 },
  { id: 'Hell-Volhard-Zelinsky Reaction', short: 'HVZ', ru: 'Реакция Гелля–Фольгарда–Зелинского', statsCount: 4 },
  { id: 'Knoevenagel Condensation', short: 'Knoevenagel', ru: 'Конденсация Кнёвенагеля', statsCount: 4 },
  { id: 'Sandmeyer Reaction', short: 'Sandmeyer', ru: 'Реакция Зандмейера', statsCount: 4 },
  { id: 'Buchwald-Hartwig Coupling', short: 'Buchwald–Hartwig', ru: 'Сочетание Бухвальда–Хартвига', statsCount: 4 },
  { id: 'McMurry Coupling', short: 'McMurry', ru: 'Сочетание Мак-Мурри', statsCount: 4 },
  { id: 'Hofmann Rearrangement', short: 'Hofmann', ru: 'Перегруппировка Гофмана', statsCount: 3 },
  { id: 'Luche Reduction', short: 'Luche', ru: 'Восстановление по Люше', statsCount: 3 },
  { id: 'Tollens Oxidation', short: 'Tollens', ru: 'Окисление по Толленсу', statsCount: 3 },
  { id: 'Mannich Reaction', short: 'Mannich', ru: 'Реакция Манниха', statsCount: 3 },
  { id: 'Collins Oxidation', short: 'Collins', ru: 'Окисление по Коллинзу', statsCount: 3 },
  { id: 'Mizoroki-Heck Reaction', short: 'Mizoroki–Heck', ru: 'Реакция Мидзороки–Хека', statsCount: 3 },
  { id: 'Wolff-Kishner Reduction', short: 'Wolff–Kishner', ru: 'Восстановление по Кижнеру–Вольфу', statsCount: 3 },
  { id: 'Hock Rearrangement', short: 'Hock', ru: 'Перегруппировка Хока (кумольный метод)', statsCount: 3 },
];

export const TOP_45_MAP: Record<string, Top45ReactionMeta> = Object.fromEntries(
  TOP_45_NAMED_REACTIONS.map((r) => [r.id, r]),
);
