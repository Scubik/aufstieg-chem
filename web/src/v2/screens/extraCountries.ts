import { papers } from './worldPapers';
// National archives. A season is indexed by the year in which it ends.
type Paper = { label: string; kind: string; url: string };
export const extra: Record<string, Record<number, Paper[]>> = { am: {}, hu: {}, lt: {}, si: {} };

function pair(label: string, url: string, solution: string) {
  return [{ label, kind: 'Задания', url }, { label, kind: 'Решения', url: solution }];
}

// https://kemia.apaczai.elte.hu/versenyek/feladatok/oktv/feladatsorok/
for (const year of [2023, 2022, 2021, 2019, 2018, 2017, 2016, 2015]) {
  const url = 'https://kemia.apaczai.elte.hu/versenyek/feladatok/oktv/feladatsorok/' +
    year + '/kemia12_flap1f_oktv_' + (year - 2001) + (year - 2000) + '.pdf';
  extra.hu[year] = pair('Первый тур · категории I и II', url, url.replace('flap1f', 'javut1f'));
}

// https://olymp.am/hy/node/1280
for (const year of [2026, 2025, 2024]) {
  extra.am[year] = ['ArPat-Qimia', year === 2024 ? 'ArPorc-Qimia' : 'Pat-Qimia-Porc'].flatMap((prefix, i) =>
    ['9', '10', '11-12'].map(grade => ({
      label: (i ? 'Практика' : 'Теория') + ' · ' + grade.replace('-', '–') + ' кл.',
      kind: 'Задания и решения',
      url: 'https://olymp.am/sites/default/file/problems/' + prefix + '-' + grade + 'das-HP' + year + '.pdf',
    })));
}

// https://olimpiados.lt/ — theory and practical papers, without blank answer sheets
const lithuania = [
  [2026, 'Теория · 9–10 кл.', '1xNZPCWHamcqhHRHOk3eL4-9oO01enYMe', '1aZazmqzwLWyehqa6I2dO6B6fvwtrrP1s'],
  [2026, 'Теория · 11–12 кл.', '1HcCX8SR061uFG9dUHbLMs6YySSw8trC_', '15mQG691GF2eS7BIN3hxAX8NUCLADRwjs'],
  [2026, 'Практика · 9–10 кл.', '1FPvu4RfyYoGIJXBACXryZrQdORRX3hz7', '1W-whJojvC5IYHD2baQhKF2Dg3xbfW-lN'],
  [2026, 'Практика · 11–12 кл.', '1l8-QdZ2HdBjL_DWrupyzTDAqQD4gJ9s9', '1y4mg6wzsgQvy48lnfinRCDvxIA5Y2xWB'],
  [2025, 'Теория · 9–10 кл.', '18y66ijX3AdE49FXoK7ksxWPOeSwAlA2f', '1Kt1epxvLsLG4MdGR5wP4HdjehPFRfku5'],
  [2025, 'Теория · 11–12 кл.', '16y1M2W10krTO9PCSm8oWNJttt39hilSJ', '1GLn5seMzf-_NbzOB85hM6cbeRlDlATg7'],
  [2025, 'Практика · 9–10 кл.', '1rBauAt3amP0isrcrmgRkuMdYm0HfBCkS', '1vZA7UMwP-HjQO0f1lAJSN740SnJE_wAg'],
  [2025, 'Практика · 11–12 кл.', '1_3WArSanl5zDulhlv11B--WX0CwhP7gx', '1Ij4CvuSqsEHHNWnPZId3WDK12EusY8uE'],
] as const;
for (const [year, label, tasks, answers] of lithuania) {
  const preview = (id: string) => 'https://drive.google.com/file/d/' + id + '/preview';
  (extra.lt[year] ??= []).push(...pair(label, preview(tasks), preview(answers)));
}

// https://zotks.si/naloge-in-resitve/kemija/
const slovenia: [number, string, string, string, string][] = [
  [2026,"8 кл.","Национальный","2022/12/8r_drzavno_2026_tekmovalna-pola.pdf","2022/12/8r_drzavno_2026_resitve_KEM.pdf"],
  [2026,"9 кл.","Национальный","2022/12/9r_drzavno_2026_tekmovalna-pola.pdf","2022/12/9r_drzavno_2026_resitve_KEM.pdf"],
  [2026,"Старшая школа · 1 год","Национальный","2022/12/1L_drzavno_2026_tekmovalna_pola_ZADNJA.pdf","2022/12/1L_drzavno_2026_resitve_ZADNJA.pdf"],
  [2026,"Старшая школа · 2 год","Национальный","2022/12/2L_drzavno_2026_tekmovalna_new.pdf","2022/12/2L_drzavno_2026_resitve.pdf"],
  [2026,"Старшая школа · 3 год","Национальный","2022/12/3L_drzavno_2026_tekmovalna-pola_ZADNJA.pdf","2022/12/3L_drzavno_2026_resitve_ZADNJA.pdf"],
  [2026,"Старшая школа · 4 год","Национальный","2022/12/4L_drzavno_2026_tekmovalna-pola_ZADNJA.pdf","2022/12/4L_drzavno_2026_resitve_ZADNJA.pdf"],
  [2026,"8 кл.","Региональный","2022/12/8r_regijsko_2026_tekmovalna-pola.pdf","2022/12/8r_regijsko_2026_resitve.pdf"],
  [2026,"9 кл.","Региональный","2022/12/9r_regijsko_2026_tekmovalna-pola.pdf","2022/12/9r_regijsko_2026_resitve.pdf"],
  [2026,"8 кл.","Школьный","2022/12/8r_solsko_2026_tekmovalna-pola.pdf","2022/12/8r_solsko_2026_resitve.pdf"],
  [2026,"9 кл.","Школьный","2022/12/9r_solsko_2026_tekmovalna-pola.pdf","2022/12/9r_solsko_2026_resitve.pdf"],
  [2026,"Старшая школа · 1 год","Школьный","2022/12/1L_solsko_2026_tekmovalna_pola.pdf","2022/12/1L_solsko_2026_resitve.pdf"],
  [2026,"Старшая школа · 2 год","Школьный","2022/12/2L_solsko_2026_tekmovalna_pola.pdf","2022/12/2L_solsko_2026_resitve.pdf"],
  [2026,"Старшая школа · 3 год","Школьный","2022/12/3L_solsko_2026_tekmovalna_pola.pdf","2022/12/3L_solsko_2026_resitve.pdf"],
  [2026,"Старшая школа · 4 год","Школьный","2022/12/4L_solsko_2026_tekmovalna_pola.pdf","2022/12/4L_solsko_2026_resitve.pdf"],
  [2025,"8 кл.","Национальный","2022/12/8r_drzavno_2025_tekmovalna-pola_NOVA_2.pdf","2022/12/8r_drzavno_2025_resitve.pdf"],
  [2025,"9 кл.","Национальный","2022/12/9r_drzavno_2025_tekmovalna-pola.pdf","2022/12/9r_drzavno_2025_resitve.pdf"],
  [2025,"Старшая школа · 1 год","Национальный","2022/12/1L_drzavno_2025_tekmovalna_pola_FINAL.pdf","2022/12/1L_drzavno_2025_resitve_FINAL.pdf"],
  [2025,"Старшая школа · 2 год","Национальный","2022/12/2L_drzavno_2025_tekmovalna_pola_FINAL.pdf","2022/12/2L_drzavno_2025_resitve_FINAL.pdf"],
  [2025,"Старшая школа · 3 год","Национальный","2022/12/3L_drzavno_2025_tekmovalna-pola_FINAL.pdf","2022/12/3L_drzavno_2025_resitve_FINAL.pdf"],
  [2025,"Старшая школа · 4 год","Национальный","2022/12/4L_drzavno_2025_tekmovalna-pola_FINAL.pdf","2022/12/4L_drzavno_2025_resitve_FINAL.pdf"],
  [2025,"8 кл.","Региональный","2022/12/8r_regijsko_2025_tekmovalna-pola.pdf","2022/12/8r_regijsko_2025_resitve.pdf"],
  [2025,"9 кл.","Региональный","2022/12/9r_regijsko_2025_tekmovalna-pola.pdf","2022/12/9r_regijsko_2025_resitve.pdf"],
  [2025,"8 кл.","Школьный","2022/12/8r_solsko_2025_tekmovalna-pola.pdf","2022/12/8r_solsko_2025_resitve.pdf"],
  [2025,"9 кл.","Школьный","2022/12/9r_solsko_2025_tekmovalna-pola.pdf","2022/12/9r_solsko_2025_resitve.pdf"],
  [2025,"Старшая школа · 1 год","Школьный","2022/12/1L_solsko_2025_tekmovalna_pola_FINAL.pdf","2022/12/1L_solsko_2025_resitve_FINAL.pdf"],
  [2025,"Старшая школа · 2 год","Школьный","2022/12/2L_solsko_2025_tekmovalna_pola_FINAL.pdf","2022/12/2L_solsko_2025_resitve_FINAL.pdf"],
  [2025,"Старшая школа · 3 год","Школьный","2022/12/3L_solsko_2025_tekmovalna-pola_FINAL.pdf","2022/12/3L_solsko_2025_resitve_FINAL.pdf"],
  [2025,"Старшая школа · 4 год","Школьный","2022/12/4L_solsko_2025_tekmovalna-pola_FINAL.pdf","2022/12/4L_solsko_2025_resitve_FINAL.pdf"],
  [2024,"8 кл.","Национальный","2022/12/8r_drzavno_2024_tekmovalna-pola.pdf","2022/12/8r_drzavno_2024_resitve.pdf"],
  [2024,"9 кл.","Национальный","2022/12/9r_drzavno_2024_tekmovalna-pola.pdf","2022/12/9r_drzavno_2024_resitve.pdf"],
  [2024,"Старшая школа · 1 год","Национальный","2022/12/1L_drzavno_2024_tekmovalna-pola_final.pdf","2022/12/1L_drzavno_2024_resitve_final.pdf"],
  [2024,"Старшая школа · 2 год","Национальный","2022/12/2L_drzavno_2024_tekmovalna-pola_final.pdf","2022/12/2L_drzavno_2024_resitve_final.pdf"],
  [2024,"Старшая школа · 3 год","Национальный","2022/12/3L_drzavno_2024_tekmovalna-pola_final.pdf","2022/12/3L_drzavno_2024_resitve_final.pdf"],
  [2024,"Старшая школа · 4 год","Национальный","2022/12/4L_drzavno_2024_tekmovalna-pola-1.pdf","2022/12/4L_drzavno_2024_resitve-4.pdf"],
  [2024,"8 кл.","Региональный","2022/12/8-r_regijsko_tekmovalna-pola_2024.pdf","2022/12/8-r_regijsko_resitve_2024-5.pdf"],
  [2024,"9 кл.","Региональный","2022/12/9-r_regijsko_tekmovalna-pola_2024.pdf","2022/12/9-r_regijsko_resitve_2024-6.pdf"],
  [2024,"8 кл.","Школьный","2022/12/Tekmovalna-pola-8r.pdf","2022/12/8.r_resitve.pdf"],
  [2024,"9 кл.","Школьный","2022/12/Tekmovalna-pola-9r.pdf","2022/12/9.r_resitve.pdf"],
  [2024,"Старшая школа · 1 год","Школьный","2022/12/1L_solsko_2024_tekmovalna-pola.pdf","2022/12/1L_solsko_2024_resitve_pop.pdf"],
  [2024,"Старшая школа · 2 год","Школьный","2022/12/2L_solsko_2024_tekmovalna-pola.pdf","2022/12/2L_solsko_2024_resitve.pdf"],
  [2024,"Старшая школа · 3 год","Школьный","2022/12/3L_solsko_2024_tekmovalna-pola.pdf","2022/12/3L_solsko_2024_resitve.pdf"],
  [2024,"Старшая школа · 4 год","Школьный","2022/12/4L_solsko_2024_tekmovalna-pola.pdf","2022/12/4L_solsko_2024_resitve_pop.pdf"],
  [2023,"8 кл.","Национальный","2022/12/8r_drzavno_2023_tekmovalna-pola.pdf","2022/12/8r_drzavno_2023_resitve-002.pdf"],
  [2023,"9 кл.","Национальный","2022/12/drzavno.pdf","2022/12/drzavno-2.pdf"],
  [2023,"Старшая школа · 1 год","Национальный","2022/12/1L_drzavno_2023_tekmovalna-pola.pdf","2022/12/1L_drzavno_2023_resitve.pdf"],
  [2023,"Старшая школа · 2 год","Национальный","2022/12/2L_drzavno_2023_tekmovalna-pola.pdf","2022/12/2L_drzavno_2023_resitve.pdf"],
  [2023,"Старшая школа · 3 год","Национальный","2022/12/3L_drzavno_2023_tekmovalna-pola.pdf","2022/12/3L_drzavno_2023_resitve.pdf"],
  [2023,"Старшая школа · 4 год","Национальный","2022/12/4L_drzavno_2023_tekmovalna-pola.pdf","2022/12/4L_drzavno_2023_resitve.pdf"],
  [2023,"8 кл.","Региональный","2022/12/8-r_regijsko_tekmovalna-pola_2023.pdf","2022/12/8-r_regijsko_resitve_2023.pdf"],
  [2023,"9 кл.","Региональный","2022/12/9-r_regijsko_tekmovalna-pola_2023.pdf","2022/12/9-r_regijsko_resitve_2023_Za-tisk.pdf"],
  [2023,"8 кл.","Школьный","2022/12/8-r_solsko_tekmovalna-pola_2023.pdf","2022/12/8-r_solsko_resitve_2023.pdf"],
  [2023,"9 кл.","Школьный","2022/12/9-r_solsko_tekmovalna-pola_2023.pdf","2022/12/9-r_solsko_resitve_2023.pdf"],
  [2023,"Старшая школа · 1 год","Школьный","2022/12/1l_solsko_2023_tekmovalna-pola.pdf","2022/12/1l_solsko_2023_resitve.pdf"],
  [2023,"Старшая школа · 2 год","Школьный","2022/12/2l_solsko_2023_tekmovalna-pola.pdf","2022/12/2l_solsko_2023_resitve.pdf"],
  [2023,"Старшая школа · 3 год","Школьный","2022/12/3l_solsko_2023_tekmovalna-pola.pdf","2022/12/3l_solsko_2023_resitve.pdf"],
  [2023,"Старшая школа · 4 год","Школьный","2022/12/4l_solsko_2023_tekmovalna-pola.pdf","2022/12/4l_solsko_2023_resitve.pdf"],
  [2022,"8 кл.","Национальный","2022/12/8r_drzavno_2022_tekmovalna-pola.pdf","2022/12/8r_drzavno_2022_resitve.pdf"],
  [2022,"9 кл.","Национальный","2022/12/9r_drzavno_2022_tekmovalna-pola.pdf","2022/12/9r_drzavno_2022_resitve.pdf"],
  [2022,"Старшая школа · 1 год","Национальный","2022/12/1L_drzavno_2022_tekmovalna-pola.pdf","2022/12/1L_drzavno_2022_resitve.pdf"],
  [2022,"Старшая школа · 2 год","Национальный","2022/12/2L_drzavno_2022_tekmovalna_pola-v2.pdf","2022/12/2L_drzavno_2022_resitve-v2.pdf"],
  [2022,"Старшая школа · 3 год","Национальный","2022/12/3L_drzavno_2022_tekmovalna-pola.pdf","2022/12/3L_drzavno_2022_resitve.pdf"],
  [2022,"Старшая школа · 4 год","Национальный","2022/12/4L_drzavno_2022_tekmovalna-pola.pdf","2022/12/4L_drzavno_2022_resitve.pdf"],
  [2022,"8 кл.","Региональный","2022/12/8-r_regijsko_tekmovalna-pola_2022.pdf","2022/12/8-r_regijsko_resitve_2022.pdf"],
  [2022,"9 кл.","Региональный","2022/12/9-r_regijsko_tekmovalna-pola_2022_pop.pdf","2022/12/9-r_regijsko_resitve_2022_pop.pdf"],
  [2022,"8 кл.","Школьный","2022/12/8-r_solsko_tekmovalna-pola_2022.pdf","2022/12/8-r_solsko_resitve_2022.pdf"],
  [2022,"9 кл.","Школьный","2022/12/9-r_solsko_tekmovalna-pola_2022.pdf","2022/12/9-r_solsko_resitve_2022.pdf"],
  [2022,"Старшая школа · 1 год","Школьный","2022/12/1l_solsko_2022_tekmovalna-pola_FINAL.pdf","2022/12/1l_solsko_2022_resitve_FINAL.pdf"],
  [2022,"Старшая школа · 2 год","Школьный","2022/12/2l_solsko_2022_tekmovalna-pola.pdf","2022/12/2l_solsko_2022_resitve.pdf"],
  [2022,"Старшая школа · 3 год","Школьный","2022/12/3l_solsko_2022_tekmovalna-pola_FINAL.pdf","2022/12/3l_solsko_2022_resitve_FINAL.pdf"],
  [2022,"Старшая школа · 4 год","Школьный","2022/12/4l_solsko_2022_tekmovalna-pola_NOVA.pdf","2022/12/4l_solsko_2022_resitve_NOVA.pdf"],
  [2021,"8 кл.","Национальный","2022/12/8r_drzavno_2021_tekmovalna-pola.pdf","2022/12/8r_drzavno_2021_resitve.pdf"],
  [2021,"9 кл.","Национальный","2022/12/9r_drzavno_2021_tekmovalna-pola.pdf","2022/12/9r_drzavno_2021_resitve.pdf"],
  [2021,"Старшая школа · 1 год","Национальный","2022/12/1L_drzavno_2021_tekmovalna_pola_V2-md.pdf","2022/12/1L_drzavno_2021_resitve.pdf"],
  [2021,"Старшая школа · 2 год","Национальный","2022/12/2L_drzavno_2021_tekmovalna-pola.pdf","2022/12/2L_drzavno_2021_resitve.pdf"],
  [2021,"Старшая школа · 3 год","Национальный","2022/12/3L_drzavno_2021_tekmovalna-pola.pdf","2022/12/3L_drzavno_2021_resitve.pdf"],
  [2021,"Старшая школа · 4 год","Национальный","2022/12/4L_drzavno_2021_tekmovalna-pola.pdf","2022/12/4L_drzavno_2021_resitve.pdf"],
  [2021,"8 кл.","Школьный","2022/12/8-r_solsko_tekmovalna-pola_2021_zadnja.pdf","2022/12/8-r_solsko_resitve_2021_zadnja.pdf"],
  [2021,"9 кл.","Школьный","2022/12/9-r_solsko_tekmovalna-pola_2021_zadnja.pdf","2022/12/9-r_solsko_resitve_2021_zadnja.pdf"],
  [2021,"Старшая школа · 1 год","Школьный","2022/12/1l_solsko_2021_tekmovalna-pola.pdf","2022/12/1l_solsko_2021_resitve.pdf"],
  [2021,"Старшая школа · 2 год","Школьный","2022/12/2l_solsko_2021_tekmovalna-pola.pdf","2022/12/2l_solsko_2021_resitve.pdf"],
  [2021,"Старшая школа · 3 год","Школьный","2022/12/3l_solsko_2021_tekmovalna-pola_V2.pdf","2022/12/3l_solsko_2021_resitve_V2.pdf"],
  [2021,"Старшая школа · 4 год","Школьный","2022/12/4l_solsko_2021_tekmovalna-pola.pdf","2022/12/4l_solsko_2021_resitve.pdf"],
  [2020,"8 кл.","Национальный","2022/12/8r_drzavno_2020_tekmovalna-pola.pdf","2022/12/8r_drzavno_2020_resitve.pdf"],
  [2020,"9 кл.","Национальный","2022/12/9r_drzavno_2020_tekmovalna-pola_corrID_V2.pdf","2022/12/9r_drzavno_2020_resitve.pdf"],
  [2020,"8 кл.","Школьный","2022/12/8-r_solsko_tekmovalna-pola_2020.pdf","2022/12/8-r_solsko_resitve_2020.pdf"],
  [2020,"9 кл.","Школьный","2022/12/9-r_solsko_tekmovalna-pola_2020.pdf","2022/12/9-r_solsko_resitve_2020.pdf"],
];
for (const [year, grade, stage, tasks, answers] of slovenia) {
  const root = 'https://zotks.si/wp-content/uploads/';
  (extra.si[year] ??= []).push(...pair(stage + ' · ' + grade, root + tasks, root + answers));
}

for (const [code,year,label,url,answers] of papers) {
  const years = extra[code] ??= {};
  (years[year] ??= []).push({label,url,kind:answers ? 'Решения' : 'Задания'});
}
