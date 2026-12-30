import { competitions } from './competitions';
import { regions } from './olympiadCountries';
import { totals } from './archiveTotals';

export type Catalog = { organic: Set<string>; inorganic: Set<string> };
export type Chains = { organic: number; inorganic: number };
export type Papers = Map<string, number>;
export const categories = ['Цепочки','Органика','Неорганика','Олимпиады','Серия занятий','Экспериментальный тур'] as const;
export type Badge = { title: string; description: string; group: number; value: number; goal: number; earned: boolean };

const sectionNames = ['ВсОШ','Перечневые','Международные'];
export const contests = [
  ...regions.flatMap(r => r.countries.map(([code,name]) => ({code,name,section:r.title,type:0}))),
  ...competitions.flatMap((list,i) => list.map(({code,name}) => ({code,name,section:sectionNames[i],type:i+1}))),
].map(item => ({...item,total:Object.values(totals[item.code]).reduce((a,b)=>a+b,0)}));

export function chainCounts(catalog: Catalog, organic: Iterable<string>, inorganic: Iterable<string>) {
  const count = (items: Iterable<string>, valid: Set<string>) => [...new Set(items)].filter(id => valid.has(id)).length;
  return { organic: count(organic,catalog.organic), inorganic: count(inorganic,catalog.inorganic) };
}

export function paperCounts(marks: Map<string,Set<string>>) {
  const counts: Papers = new Map();
  for (const [code,keys] of marks) {
    if (!Object.hasOwnProperty.call(totals,code)) continue;
    counts.set(code,[...keys].filter(k=>!!totals[code][Number(k.split(':')[0])]).length);
  }
  return counts;
}

export function achievements(catalog: Catalog, chains: Chains, papers: Papers, best=0, labs:string[]=[]) {
  const badges: Badge[] = [];
  const { organic, inorganic } = chains;
  const sum = organic + inorganic;
  let solved = 0, countries = 0, complete = 0, world = 0, russian = 0, listed = 0;
  const continents = new Set<string>();
  for (const c of contests) {
    const n = Math.min(c.total,papers.get(c.code) || 0);
    if (!n) continue;
    solved += n;
    if (n === c.total) complete++;
    if (c.type === 0) { countries++; continents.add(c.section); }
    if (c.type === 1) russian++;
    if (c.type === 2) listed++;
    if (c.type === 3) world += n;
  }
  function add(group: number, title: string, description: string, value: number, goal: number) {
    if (goal > 0) badges.push({group,title,description,value:Math.min(goal,value),goal,earned:value>=goal});
  }
  add(0,'Первая реакция','Решить первую цепочку',sum,1);
  add(0,'Цепная реакция','Решить 10 цепочек',sum,10);
  add(0,'Полсотни','Решить 50 цепочек',sum,50);
  add(0,'Сотня','Решить 100 цепочек по любой теме',sum,100);
  add(0,'Марафон','Решить 250 цепочек',sum,250);
  add(0,'Равновесие','Решить по 10 цепочек в каждом разделе',Math.min(organic,inorganic),10);
  add(0,'Полная коллекция','Решить все цепочки обоих разделов',sum,catalog.organic.size+catalog.inorganic.size);
  add(1,'Первый синтез','Решить цепочку по органике',organic,1);
  add(1,'Синтетик','Решить 25 органических цепочек',organic,25);
  add(1,'Мастер синтеза','Решить 100 органических цепочек',organic,100);
  add(1,'Вся органика','Решить все органические цепочки',organic,catalog.organic.size);
  add(2,'Новый элемент','Решить цепочку по неорганике',inorganic,1);
  add(2,'Химик-аналитик','Решить 10 неорганических цепочек',inorganic,10);
  add(2,'Знаток элементов','Решить 30 неорганических цепочек',inorganic,30);
  add(2,'Вся неорганика','Решить все неорганические цепочки',inorganic,catalog.inorganic.size);
  add(3,'Дебют','Решить первый вариант из архива',solved,1);
  add(3,'Олимпиадная десятка','Решить 10 вариантов из архива',solved,10);
  add(3,'Сто вариантов','Решить 100 вариантов из архива',solved,100);
  add(3,'Путешественник','Решить варианты пяти разных стран',countries,5);
  add(3,'Вокруг света','Решить по варианту из каждого региона мира',continents.size,regions.length);
  add(3,'Все этапы ВсОШ','Решить по варианту каждого этапа',russian,competitions[0].length);
  add(3,'Широкий кругозор','Решить варианты пяти перечневых олимпиад',listed,5);
  add(3,'Международный класс','Решить 10 международных вариантов',world,10);
  add(3,'От корки до корки','Решить все варианты одной подборки',complete,1);
  add(4,'Искра','Заниматься 3 дня подряд',best,3);
  add(4,'Неделя в ритме','Заниматься 7 дней подряд',best,7);
  add(4,'Мастер постоянства','Заниматься 30 дней подряд',best,30);
  add(4,'Три месяца в ритме','Заниматься 90 дней подряд',best,90);
  add(4,'Год с химией','Заниматься 365 дней подряд',best,365);
  add(4,'Два года с химией','Заниматься 730 дней подряд',best,730);
  const ids = [...new Set(labs)];
  const core=ids.filter(id=>/^(mun-[123]|(reg|final)-(?:[1234]|expert-q-[a-z]+))$/.test(id));
  const stages=['mun','reg','final'];
  const n = stages.map(stage=>core.filter(id=>id.startsWith(stage+'-')).length);
  add(5,'Первая проба','Решить вариант экспериментального тура',ids.length,1);
  add(5,'Серия опытов','Решить три разных экспериментальных варианта',ids.length,3);
  add(5,'От муниципалитета до финала','Решить по варианту каждого этапа',stages.filter(s=>ids.some(id=>id.startsWith(s+'-'))).length,3);
  add(5,'Лаборант','Авторский качественный анализ · муниципальный этап',n[0],3);
  add(5,'Эксперт региона','Авторский качественный анализ · региональный этап',n[1],4);
  add(5,'Мастер финала','Авторский качественный анализ · заключительный этап',n[2],4);
  add(5,'Виртуоз анализа','Решить 11 авторских вариантов качественного анализа',core.length,11);
  return { badges, solved, countries, earned:badges.filter(b=>b.earned).length };
}
