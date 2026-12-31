// Сроки и профили, отсутствующие в сводных карточках либо размеченные неоднозначно.
const titles = {
  '445': ['Открытие регистрации на финал'],
  '5616': ['Последний день выбора города финала', 'Финал · общее окно проведения'],
  '0': ['Химические промтехнологии · Сургут', 'Химические источники тока · Калининград'],
};
function day(d,m) {
  const num = 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ').indexOf(m)+1;
  if (!num || !d || Number(d)>31) return '';
  return String(num).padStart(2,'0')+d.padStart(2,'0');
}
function range(text,mode) {
  const m=text.match(/(\d{1,2}) ([а-я]+) [–—-] (\d{1,2}) ([а-я]+)/);
  if (!m) return;
  const start=day(m[1],m[2]),end=day(m[3],m[4]);
  if (start && end) return {start:mode==='deadline'?end:start,end};
}
function fromOrganizer(id,html,clean) {
  const values=new Map();
  const body=clean(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>/gi,' '));
  if (id==='445') {
    const m=body.match(/с (\d{1,2}) ([а-я]+) 2026 (?:с \1 \2 2026 )?Регистрация на заключительный этап/i);
    const start=m && day(m[1],m[2]);
    if (start) values.set(titles[id][0],{start,end:start});
  }
  if (id==='5616' && body.includes('2026/27 учебном году')) {
    const matches=body.matchAll(/(\d{1,2} [а-я]+ [–—-] \d{1,2} [а-я]+) (Подготовка к заключительному этапу|Заключительный этап)/g);
    for(const [,period,name] of matches) {
      const prep=name.startsWith('Подготовка');
      const dates=range(period,prep?'deadline':'interval');
      if(dates)values.set(titles[id][prep?0:1],dates);
    }
  }
  if (id==='0' && /НТО 2026\s*\/\s*2027/.test(body)) {
    for(const [,group] of html.matchAll(/<tbody class="nto-final-group">([\s\S]*?)<\/tbody>/g)){
      const m=clean(group.match(/<th\b[^>]*>([\s\S]*?)<\/th>/)?.[1]||'').match(/^(\d\d)\.(\d\d) [-–—] (\d\d)\.(\d\d)$/);
      if(!m)continue;
      for(const [,row] of group.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)){
        const key=[...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map(t=>clean(t[1])).join(' · ');
        if(titles[id].includes(key)) values.set(key,{start:m[2]+m[1],end:m[4]+m[3]});
      }
    }
  }
  return values;
}
module.exports={titles,fromOrganizer};
