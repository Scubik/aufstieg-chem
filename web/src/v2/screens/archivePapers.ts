export type Doc = { kind: string; label: string; url: string };
export type Entry = [grades: number[], region: string, kind: string, round: string, url: string];
export type Group = { region: string; grade: number; docs: Doc[]; urls: string[] };

// Keep page anchors for papers stored in a common PDF. Pair solutions only when unambiguous.
function questionUrls(docs: Doc[]) {
  const tasks = docs.filter(d => /^Задания|^Подготовительные/.test(d.kind));
  return docs.map(d => {
    if (d.kind === 'Задания' || d.kind.startsWith('Подготовительные')) return d.url;
    if (!/^Задания|^Решения|^Ответы|^Критерии/.test(d.kind)) return '';
    const matches = tasks.filter(t => t.label === d.label && t.kind === 'Задания');
    if (matches.length === 1) return matches[0].url;
    if (tasks.includes(d)) return d.url;
    const same = tasks.filter(t => t.label === d.label);
    return same.length === 1 ? same[0].url : tasks.length === 1 && !d.label ? tasks[0].url : '';
  });
}


export function group(docs: Doc[], region = '', grade = 0): Group {
  return { region, grade, docs, urls: questionUrls(docs) };
}

// Scope pairing to the same region and grade, even for papers shared by several grades.
export function competitionGroups(rows: Entry[]): Group[] {
  const regions = [...new Set(rows.map(r => r[1]).filter(Boolean))];
  return (regions.length ? regions : ['']).flatMap(region => {
    const local = rows.filter(r => !r[1] || r[1] === region);
    const grades = [...new Set(local.flatMap(r => r[0]))].sort((a,b) => b-a);
    return (grades.length ? grades : [0]).map(grade => group(local
      .filter(r => !r[0].length || r[0].includes(grade))
      .map(([, , kind, label, url]) => ({ kind, label, url })), region, grade));
  });
}

export function variantUrls(groups: Group[]) {
  return [...new Set(groups.flatMap(g => g.urls).filter(Boolean))];
}
