import { memo } from 'react';
import './authorNotes.css';

type Block = string | string[][];

function blocks(notes: string, page: number | null): Block[] {
  // The book export interleaves running page numbers with wrapped text.
  const lines = notes.split(/\r?\n/).map(s => s.trim()).filter(s =>
    s && !(page != null && /^\d+$/.test(s) && +s >= page && +s <= page + 3));
  const result: Block[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Two six-column colour tables were exported one cell per line.
    if (line === 'Ln' && /^(?:\[Ln|X27$)/.test(lines[i+1])) {
      let end = i+1;
      while (end < lines.length && !/^(?:Ln$|Полезно знать:)/.test(lines[end])) end++;
      const cells = lines.slice(i,end).join('\n').replace(/([а-яё]-)\n(?=[а-яё])/gi,'$1').split('\n');
      if (cells.length % 6 === 0) {
        result.push(Array.from({length:cells.length/6},(_,r)=>cells.slice(r*6,r*6+6)));
      } else result.push(...cells);
      i = end-1;
      continue;
    }
    const last = result[result.length-1];
    if (typeof last !== 'string' || /^(?:- |\d+\) |Тривиальные названия:|Полезно знать:|Внимание!)/.test(line) ||
        /[.;!]$/.test(last)) {
      result.push(line);
    } else result[result.length-1] = last + ' ' + line;
  }
  return result.flatMap<Block>(block => typeof block === 'string'
    ? block.split(/(?<=;)\s*/).filter(Boolean) : [block]);
}

// Keep bracketed formulae, synonyms and qualifiers such as "X4, раствор" intact.
function entries(text: string) {
  const items: string[] = [];
  let depth = 0, start = 0;
  for (let i = 0; i < text.length; i++) {
    if ('([{'.includes(text[i])) depth++;
    if (')]}'.includes(text[i])) depth--;
    if (!depth && text[i] === ',' && !/^X\d+,$/.test(text.slice(start,i+1).trim())) {
      items.push(text.slice(start,i+1).trim());
      start = i+1;
    }
  }
  items.push(text.slice(start).trim());
  return items;
}

function Note({text}:{text:string}) {
  const marker = text.match(/^(-|\d+\))\s+/);
  const body = text.slice(marker?.[0].length ?? 0);
  const heading = body.match(/^(.+): (X\d+(?:, X\d+)+[.;]?)$/) ?? body.match(/^(Тривиальные названия|минералы?(?: [^:]+)?|псевдогалоген[^:]*):\s+(.+)$/i);
  const items = heading ? entries(heading[2]) : [];
  const title = body.endsWith(':') || !!heading;
  return <div className={'note-line'+(marker && marker[1]!=='-'?' numbered':'')}>
    {marker && <span className="note-marker">{marker[1]} </span>}
    <div>
      {title ? <strong>{heading ? heading[1]+':' : body}</strong> : body}
      {heading && <ul>{items.map((item,i)=><li key={i}>{item}</li>)}</ul>}
    </div>
  </div>;
}

export const AuthorNotes = memo(function AuthorNotes({notes,page}:{notes:string;page:number|null}) {
  const parts = blocks(notes || '',page);
  if (!parts.length) return null;
  return <section className="author-notes">
    <span className="v2-prop-label">Примечания автора к схеме</span>
    {parts.map((part,i)=>typeof part==='string' ? <Note key={i} text={part}/> :
      <div className="note-colours" key={i}>
        <table>
          <thead><tr>{part[0].map((cell,j)=><th key={j} scope="col">{cell}</th>)}</tr></thead>
          <tbody>{part.slice(1).map(([element,...cells])=><tr key={element}>
            <th scope="row">{element}</th>{cells.map((cell,j)=><td key={j}>{cell}</td>)}
          </tr>)}</tbody>
        </table>
      </div>)}
  </section>;
});
