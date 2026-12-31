import {useState} from 'react'
import {money,searchParts} from '../utils/parts.js'
import './Parts.css'

export default function PartPicker({parts,value,onChange}) {
  const [query,setQuery] = useState('')
  const matches = searchParts(parts,query)
  const selected = parts.find(p => String(p.part_id) === String(value))
  return <div className="part-picker">
    {selected ? <div className="picked">
      <div><b>{selected.part_number} · {selected.brand}</b> {selected.item} · {money(selected.cost_cents)} / {selected.unit}
        <small>{selected.description}<span className="part-stock"> · {selected.quantity_on_hand} on hand</span></small></div>
      <button type="button" onClick={()=>{setQuery('');onChange('')}}>Change</button>
    </div> : <>
      <input type="search" aria-label="Find a part" placeholder="Type a part #, brand or name" value={query}
        onChange={event=>setQuery(event.target.value)} />
      <select aria-label="Select a matching part" value="" onChange={e=>{setQuery('');onChange(e.target.value)}}>
        <option value="" disabled>{matches.length ? 'Choose a part ('+matches.length+')' : 'No matching parts'}</option>
        {matches.map(p=><option key={p.part_id} value={p.part_id}>
          {p.part_number || 'No #'} · {p.brand} {p.item} · {p.description} · {money(p.cost_cents)} / {p.unit} · {p.quantity_on_hand} on hand
        </option>)}
      </select>
    </>}
  </div>
}
