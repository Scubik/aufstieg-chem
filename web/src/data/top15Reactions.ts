export interface Top15ReactionMeta {
  id: string;
  short: string;
  ru: string;
  statsCount: number;
}

export const TOP_15_NAMED_REACTIONS: Top15ReactionMeta[] = [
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
  { id: 'Ozonolysis', short: 'Ozonolysis', ru: 'Озонолиз (по Гарриесу)', statsCount: 11 },
  { id: 'Friedel-Crafts Alkylation', short: 'Friedel–Crafts', ru: 'Алкилирование по Фриделю–Крафтсу', statsCount: 11 },
  { id: 'Prilezhaev Reaction', short: 'Prilezhaev', ru: 'Эпоксидирование по Прилежаеву', statsCount: 10 },
  { id: 'Horner-Wadsworth-Emmons Reaction', short: 'HWE', ru: 'Реакция Хорнера–Уодсворта–Эммонса', statsCount: 10 },
];

export const TOP_15_MAP: Record<string, Top15ReactionMeta> = Object.fromEntries(
  TOP_15_NAMED_REACTIONS.map((r) => [r.id, r]),
);

export interface ChainNamedReactionsEntry {
  rxns: string[];
  steps: Record<number, string[]>;
}

export interface TestNamedReactionsIndex {
  version: number;
  source: string;
  status: string;
  updatedAt?: string;
  uniqueMolecules?: number;
  verified2?: number;
  reviewStereo?: number;
  chains: Record<string, ChainNamedReactionsEntry>;
}
