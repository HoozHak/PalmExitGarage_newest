const key = value => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')

export function searchParts(parts, query) {
  const needle = key(query)
  if (!needle) return parts
  const terms = query.toLowerCase().split(/\s+/).map(key).filter(Boolean)
  return parts.map(part => {
    const codes = [part.part_number, ...(part.aliases || [])].map(key).filter(Boolean)
    const prefixed = [part.brand, part.line_code].filter(Boolean).flatMap(prefix => codes.map(code => key(prefix) + code))
    const text = [part.brand, part.item, part.description, part.category, part.line_code, part.unit, ...codes].map(key)
    let rank = 5
    if (codes.includes(needle) || prefixed.includes(needle)) rank = 0
    else if (codes.some(code => code.startsWith(needle))) rank = 1
    else if (codes.some(code => code.includes(needle))) rank = 2
    else if (terms.every(term => text.some(field => field.includes(term)))) rank = 3
    else if (text.some(field => field.includes(needle)) || prefixed.some(code=>code.startsWith(needle))) rank = 4
    return {part,rank}
  }).filter(x=>x.rank<5).sort((a,b)=>a.rank-b.rank).map(x=>x.part)
}

export const money = cents => cents == null ? '—' : (cents/100).toLocaleString('en-US',{style:'currency',currency:'USD'})
