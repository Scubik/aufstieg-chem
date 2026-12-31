// Node.js 20+. Read-only audit for the 2026/27 season. No credentials or writes to the site.
const fs=require('node:fs'),path=require('node:path'),links=require('./bindings.json');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const {titles,fromOrganizer}=require('./organizers.cjs');
const offline=process.argv.includes('--offline');
const get=async url=>{
 const r=await fetch(url,{headers:{'User-Agent':'Aufstieg chemistry calendar monitor/1.0'},signal:AbortSignal.timeout(18000)});
 if(!r.ok) throw Error('HTTP '+r.status);
 return r.text();
};
const months='янв фев мар апр май июн июл авг сен окт ноя дек'.split(' ');
const clean=s=>s.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/\s+/g,' ').trim();
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function parse(s){
 const m=/^(до )?(\d{1,2})(?: ([а-я]{3})\.?)?(?:\.\.\.(\d{1,2}) ([а-я]{3})\.?)?$/i.exec(s);
 if(!m)return null;
 function day(d,mon){
  const n=1+months.indexOf(mon);if(!n||+d<1||+d>new Date(Date.UTC(n>=8?2026:2027,n,0)).getUTCDate())return null;
  return String(n).padStart(2,'0')+d.padStart(2,'0');
 }
 const end=day(m[4]||m[2],m[5]||m[3]),start=day(m[2],m[3]||m[5]);
 return start&&end?{start:m[1]?null:start,end}:null;
}
const fmt=d=>d.slice(2)+'.'+d.slice(0,2)+(d>='0801'?'.2026':'.2027');
const url=id=>'https://olimpiada.ru/activity/'+id;
async function main(){
 const source=offline?read('season.ts'):process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):await get('https://raw.githubusercontent.com/Scubik/aufstieg-chem/main/web/src/v2/screens/season.ts');
 if(!source.includes('2026/27')||!source.includes("'2027'"))throw Error('Сезон изменился. Проверьте соответствие этапов.');
 const contests=Array.from(source.matchAll(/^  (\d+):\['([^']+)',\d+,\d+,'(https:\/\/[^']+)'/gm),([,id,name,site])=>({id,name,site}));
 const entries=Array.from(source.matchAll(/^  \[(\d+),(\d),'(\d{4})','([^']+)'(?:,'(\d*)')?/gm),([,id,k,date,label,end])=>({id,date,end:end||date,label}));
 if(!entries.length||!contests.length||entries.length!==(source.match(/^\s*\[\d+,/gm)||[]).length||entries.some(e=>!contests.some(c=>c.id===e.id)))throw Error('Изменился формат календаря.');
 const rows=[],seen=new Set();let qty=0,parsed=0,stop=false,official=0;
 for(const {id,name,site} of contests){
  const local=entries.filter(e=>e.id===id);
  function add(status,event,own,external,officialPage=false){
    rows.push({status,name,event,own,external,site,ref:officialPage?site:id==='0'?'':url(id),officialPage});
  }
  let reason='Нет однозначной пары';
  if(id!=='0'&&!stop)try{
   if(!offline)await new Promise(r=>setTimeout(r,1400));
   let page=offline?read(id+'.html'):await get(url(id));
   let block=page.match(/<table class="events_for_activity">([\s\S]*?)<\/table>/)?.[1];
   if(!block||!block.includes('event_name'))throw Error('Нет расписания');
   let events=[...block.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].map(m=>m[1]).filter(x=>x.includes('event_name'));
   if(!events.length)throw Error('Изменилась разметка');
   qty++;
   for(let tr of events){
    let label=clean(tr.match(/class="event_name">([\s\S]*?)<\/div>/)?.[1]||''),event=tr.match(/\/events\/(\d+)/)?.[1];
    let when=clean([...tr.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].at(-1)?.[1]||'');
    const remote=parse(when),binding=links[id+'/'+event];parsed++;
    if(!binding){add('Проверить',label||'Неизвестный этап','Нет привязки',when);continue}
    for(const [key,mode] of binding){
     let matches=local.filter(e=>e.label===key);
     if(matches.length!==1){add('Проверить',label,'Проверьте название',when);continue}
     let e=matches[0];seen.add(e);
     const ok=remote&&(mode==='end'?e.end===remote.end:mode==='start'?e.date===remote.start:e.date===remote.start&&e.end===remote.end);
     add(ok?'Совпало':remote?'Расхождение':'Проверить',key,fmt(e.date)+(e.end===e.date?'':' — '+fmt(e.end)),when);
    }
   }
  }catch(e){reason='Ошибка источника · '+e.message;if(/HTTP (429|403)/.test(e.message))stop=true}
  else reason=stop?'Проверка остановлена':'Отдельный график НТО';
  if(titles[id])try{
    const fixture={'445':'spbu','5616':'urfuhome','0':'0'}[id];
    const page=offline?read(fixture+'.html'):await get(site);
    const values=fromOrganizer(id,page,clean);
    let used=0;
    for(const e of local){
      const remote=values.get(e.label);
      if(!remote || seen.has(e))continue;
      seen.add(e);used++;official++;parsed++;
      const dateText=(start,end)=>fmt(start)+(start===end?'':' — '+fmt(end));
      add(e.date===remote.start&&e.end===remote.end?'Совпало':'Расхождение',e.label,dateText(e.date,e.end),dateText(remote.start,remote.end),true);
    }
    if(id==='0'&&used)qty++;
    if(used<titles[id].length)reason='Проверить график организатора';
  }catch(error){reason='Ошибка сайта организатора · '+error.message}
  for(let e of local)if(!seen.has(e))add('Вручную',e.label,fmt(e.date)+(e.end===e.date?'':' — '+fmt(e.end)),reason);
 }
 const priority=['Расхождение','Проверить','Вручную','Совпало'];
 rows.sort((a,b)=>priority.indexOf(a.status)-priority.indexOf(b.status)||a.name.localeCompare(b.name,'ru'));
 const equal=rows.filter(r=>r.status==='Совпало').length;
 const stats={sources:qty,official,events:parsed,calendar:entries.length,matched:equal,manual:entries.length-seen.size,unlinked:rows.filter(r=>r.own==='Нет привязки').length};
 console.log(stats);
 const view=rows.map(({status,name,event,own,external,site,ref,officialPage})=>'<tr data-kind="'+status+'"><td><b>'+status+'</b></td><td><a href="'+esc(site)+'">'+esc(name)+'</a><br>'+esc(event)+'</td><td>'+esc(own)+'</td><td>'+esc(external)+(ref?'<br><a href="'+esc(ref)+'">'+(officialPage?'Организатор':'Olimpiada.ru')+' ↗</a>':'')+'</td></tr>').join('');
 const template=read('template.html');
 const report=template.replace('ROWS_HERE',()=>view).replace('DATE_HERE',new Date().toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow'})).replace('STATS_HERE',()=>[ [qty+' / '+contests.length,'расписаний прочитано'],[equal+' / '+entries.length,'дат совпало'],[entries.length-seen.size,'событий без сверки'],[stats.unlinked,'строк без привязки']].map(([n,k])=>'<article><strong>'+n+'</strong>'+k+'</article>').join(''));
 fs.writeFileSync('calendar-review.html',report);
 const issues=rows.filter(r=>r.status!=='Совпало');
 if(process.env.GITHUB_STEP_SUMMARY){
  const summary=[
    '## Календарь олимпиад по химии · 2026/27',
    'Сверено расписаний — '+qty+' из '+contests.length+'. Совпало дат — '+equal+' из '+entries.length+'.',
    'Сверяются только календарные дни. Проверьте часы, регион и статус этапа на сайте организатора. Даты на сайте автоматически не меняются.',
    '### Что проверить',
    '| Статус | Олимпиада | Этап | В календаре | Источник |',
    '|---|---|---|---|---|',
  ];
  const md=v=>esc(v).replace(/[^\p{L}\p{N}., /():·«»—–-]/gu,' ').slice(0,200);
  for(const r of issues){
   const ref=r.ref?'['+md(r.external)+']('+r.ref+')':md(r.external);
   summary.push('| '+[md(r.status),md(r.name),md(r.event),md(r.own),ref].join(' | ')+' |');
  }
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary.join('\n')+'\n');
 }
 if(qty<contests.length || official<Object.values(titles).flat().length){
  console.warn('Часть расписаний недоступна. Подробности в отчёте.');
  process.exitCode=2;
 }
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
