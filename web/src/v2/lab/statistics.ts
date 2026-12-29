import type { Entry, Practical, prepare } from './variants.ts'
import { labels, normal, sub } from './reagents.ts'

export const categories = {
  substance: 'Вещества', equation: 'Уравнения', sample: 'Пробы',
  titrant: 'Титранты', indicator: 'Индикаторы',
}
export type Category = keyof typeof categories
export const categoryKeys = Object.keys(categories) as Category[]
export type RecordSet = { files: Entry[]; task?: Practical; items: string[] }
type Archive = ReturnType<typeof prepare>
const idsByName = new Map(Object.entries(labels).map(([id, name]) => [name, id]))

// A mixture is one unknown. Swapping the order of its components doesn't change it.
function sample(value: string) {
  return value.split(/\s*\+\s*/).map(part => idsByName.get(part) || part).sort().join(' + ')
}

export function buildIndex({ volumes, eqs, practicals, paperOf }: Archive) {
  const sources = new Map<string, string[]>()
  for (const { formula, refs } of eqs) {
    for (const key of refs) {
      if (!sources.has(key)) sources.set(key, [])
      sources.get(key)!.push(formula)
    }
  }
  const index: Record<Category, RecordSet[]> = {
    substance: [], equation: [], sample: [], titrant: [], indicator: [],
  }
  // Volumes combine the questions, solutions and marking scheme of the same paper.
  for (const files of volumes) {
    const substances = new Set(files.flatMap(d => d.hits))
    const equations = new Set(files.flatMap(d => sources.get(d.key) || []))
    if (substances.size) index.substance.push({ files, items: [...substances] })
    if (equations.size) index.equation.push({ files, items: [...equations] })
  }
  for (const task of practicals) {
    const files = task.source && paperOf.get(task.source)
    if (!files) continue
    if ('list' in task) {
      index.sample.push({ files, task, items: [...new Set(task.list.map(sample))] })
    } else if ('titrant' in task) {
      const titrant = task.titrant.split(' · ')[0].trim()
      const indicator = task.indicator.replace(/^Крахмал перед концом титрования$/, 'Крахмал')
      index.titrant.push({ files, task, items: [titrant] })
      index.indicator.push({ files, task, items: [indicator] })
    }
  }
  return index
}

export function formatItem(id: string) {
  if (id.includes('→')) return id.split('→').map(side => side.split('+').map(term =>
    term.replace(/^(\d*)(.*)$/, (_, coeff, body) => coeff + sub(body))
  ).join(' + ')).join(' → ')
  if (id === 'ФФ' || id === 'МО') return labels[id]
  // Keep the coefficient before H₂O in hydrates and digits in organic names on the baseline.
  return id.split(' + ').map(part => /[а-яё]/i.test(part) ? part :
    part.replace(/([A-Za-z)\]])(\d+)/g, (_, atom, count) => atom + sub(count))
  ).join(' + ')
}

export type Filters = { stage: string; year: string; grade: string }
export const noFilters: Filters = { stage: '', year: '', grade: '' }
export function matches(d: Entry, { stage, year, grade }: Filters) {
  return (!stage || d.stage === stage) && (!year || d.year === year) && (!grade || d.grades.includes(+grade))
}

export function rankItems(records: RecordSet[]) {
  const hits = new Map<string, RecordSet[]>()
  for (const row of records) {
    for (const id of row.items) {
      if (!hits.has(id)) hits.set(id, [])
      hits.get(id)!.push(row)
    }
  }
  return Array.from(hits, ([id, rows]) => {
    const counts = { mun: 0, reg: 0, final: 0 }
    for (const { files: [d] } of rows) {
      if (d.stage === 'mun' || d.stage === 'reg' || d.stage === 'final') counts[d.stage]++
    }
    const label = formatItem(id)
    return { id, label, rows, counts, search: normal(id + ' ' + label + ' ' + (labels[normalFormula(id)] || '')) }
  }).sort((a, b) => b.rows.length - a.rows.length || a.label.localeCompare(b.label, 'ru'))
}

export const normalFormula = (id: string) => id.replace(/[₀-₉]/g, c => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(c)))

export function breakdown(records: RecordSet[], selected: RecordSet[]) {
  const totals = new Map<string, number>(), hits = new Map<string, number>()
  for (const { files: [d] } of records) totals.set(d.year, (totals.get(d.year) || 0) + 1)
  for (const { files: [d] } of selected) hits.set(d.year, (hits.get(d.year) || 0) + 1)
  return [...totals].sort(([a], [b]) => Number(a) - Number(b))
    .map(([year, total]) => ({ year, total, count: hits.get(year) || 0 }))
}
