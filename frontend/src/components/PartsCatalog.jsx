import { useRef, useState } from 'react'
import {money, searchParts} from '../utils/parts.js'
import './Parts.css'

const dollars = n => n == null ? '' : (n / 100).toFixed(2)
const cents = v => v === '' ? null : Math.round(Number(v) * 100)
const blank = {brand:'',item:'',part_number:'',category:'',description:'',unit:'each',quantity_on_hand:0}

function Reference({part}) {
  return part.reference_cents == null ? '—' :
    <a href={part.source_url} target="_blank" rel="noopener noreferrer" title={'Reviewed '+part.reviewed_on+' · Check the current price and vehicle fit'}>
      {money(part.reference_cents)} ↗
    </a>
}

export default function PartsCatalog({parts,reload,error,loading}) {
  const [query,setQuery] = useState('')
  const [category,setCategory] = useState('')
  const [draft,setDraft] = useState(null)
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState('')
  const top = useRef(null)
  const categories = [...new Set(parts.map(p=>p.category).filter(Boolean))].sort()
  const results = searchParts(parts,query).filter(p=>!category || p.category===category)
  const original = draft?.part_id && parts.find(p=>p.part_id===draft.part_id)
  const edit = part => {
    setDraft({...part, codes:(part.aliases || []).join(', '), cost:dollars(part.cost_paid_cents),
      price:dollars(part.cost_charged_cents ?? part.cost_cents)})
    setMessage('')
    top.current.scrollIntoView({block:'start'})
  }
  const field = name => ({name, value:draft[name] ?? '', onChange:e=>setDraft({...draft,[name]:e.target.value})})
  const save = async remove => {
    if(remove && !window.confirm('Remove '+draft.brand+' '+draft.item+' from inventory?')) return
    setBusy(true)
    try {
      const response = await fetch('/api/parts'+(draft.part_id ? '/'+draft.part_id : ''), {
        method:remove?'DELETE':draft.part_id?'PUT':'POST',
        headers:{'Content-Type':'application/json'},
        body:remove ? undefined : JSON.stringify({
          brand:draft.brand,item:draft.item,part_number:draft.part_number,category:draft.category,
          unit:draft.unit,description:draft.description,aliases:draft.codes.split(','),
          quantity_on_hand:Number(draft.quantity_on_hand),cost_paid_cents:cents(draft.cost),
          cost_charged_cents:cents(draft.price),updated_at:draft.updated_at
        })
      })
      const data = await response.json()
      if(!response.ok) {setMessage(data.error || 'Unable to save changes.');return}
      setMessage(remove?'Part removed.':draft.item+' saved.')
      if(!draft.part_id){setQuery(draft.part_number || draft.item);setCategory('')}
      setDraft(null)
      await reload()
    } catch {setMessage('Unable to connect. Check your connection and try again.')}
    finally {setBusy(false)}
  }
  if (loading) return <p>Loading parts…</p>
  if (error) return <p role="alert">Couldn’t load parts. <button onClick={reload}>Try again</button></p>
  return <section className="catalog" ref={top}>
    {draft ? <form onSubmit={e=>{e.preventDefault();save(false)}}>
      <h2>{draft.part_id?'Edit part':'Add a part'}</h2>
      {draft.reference_cents != null && <p>O’Reilly reference for {draft.line_code} #{original.part_number} · <Reference part={draft}/> per {original.unit} · Reviewed {draft.reviewed_on}</p>}
      <div className="part-fields">
        <label>Part number<input {...field('part_number')} placeholder="As printed on the box" maxLength={100}/></label>
        <label>Brand<input {...field('brand')} required maxLength={100} placeholder="e.g. WIX"/></label>
        <label>Part name<input {...field('item')} required maxLength={255} placeholder="e.g. Engine oil filter"/></label>
        <label>Category<input {...field('category')} list="part-categories" maxLength={100}/></label>
        <datalist id="part-categories">{categories.map(c=><option key={c}>{c}</option>)}</datalist>
        <label>Other numbers, separated by commas<input {...field('codes')} placeholder="e.g. BKR5EIX-11"/></label>
        <label>Description<input {...field('description')} placeholder="Size, type or position"/></label>
        <label>Sold by<input {...field('unit')} required maxLength={30} placeholder="each, pair, set"/></label>
        <label>On hand<input {...field('quantity_on_hand')} type="number" required min="0" step="1"/></label>
        <label>Our cost ($)<input {...field('cost')} type="number" placeholder="Leave blank if unknown" min="0" step="0.01"/></label>
        <label>Customer price ($)<input {...field('price')} type="number" required min="0" step="0.01"/></label>
      </div>
      <p>Profit per unit · {draft.cost === '' || draft.price === '' ? 'Enter cost and price to calculate' : money(cents(draft.price)-cents(draft.cost))}</p>
      {message && <p role="alert">{message}</p>}
      <div className="part-tools">
        <button disabled={busy} className="primary">Save part</button>
        <button type="button" disabled={busy} onClick={()=>{setDraft(null);setMessage('')}}>Cancel</button>
        {draft.part_id && <button className="danger" type="button" disabled={busy} onClick={()=>save(true)}>Remove part</button>}
      </div>
    </form> : <>
      <div className="part-tools">
        <input type="search" aria-label="Search parts" placeholder="Part #, brand or name — try 51348 or NGK" value={query} onChange={e=>setQuery(e.target.value)}/>
        <select aria-label="Category" value={category} onChange={e=>setCategory(e.target.value)}>
          <option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}
        </select>
        <button className="primary" onClick={()=>edit(blank)}>+ Add part</button>
      </div>
      {message && <p role="status">{message}</p>}
      <p>Showing {results.length} of {parts.length} parts · Prices before tax. O’Reilly prices are public references, not live quotes. Open a price to confirm local pricing and vehicle fit.</p>
      {!results.length ? <p>No parts found. Try a shorter number or another category.</p> :
      <div className="parts-scroll"><table>
        <thead><tr>{['Part # / Brand','Part / Description','On hand','Our cost','O’Reilly ↗','Customer price',''].map(label=><th key={label}>{label}</th>)}</tr></thead>
        <tbody>{results.map(p=><tr key={p.part_id}>
          <td><b>{p.part_number || 'No number'}</b><small>{p.brand}</small>{p.aliases?.length>0 && <small>{p.aliases.join(', ')}</small>}</td>
          <td>{p.item}<small>{p.description}</small></td>
          <td data-label="On hand">{p.quantity_on_hand}<small>{p.unit}</small></td>
          <td data-label="Our cost">{money(p.cost_paid_cents)}</td>
          <td data-label="O’Reilly"><Reference part={p}/>{p.reviewed_on && <small>{p.reviewed_on}</small>}</td>
          <td data-label="Customer price"><b>{money(p.cost_charged_cents)}</b>{p.reference_cents != null && <small>{p.reference_cents===p.cost_charged_cents?'Same price':money(Math.abs(p.cost_charged_cents-p.reference_cents))+(p.cost_charged_cents>p.reference_cents?' higher':' lower')}</small>}</td>
          <td><button onClick={()=>edit(p)} aria-label={'Edit '+p.brand+' '+(p.part_number || p.item)}>Edit</button></td>
        </tr>)}</tbody>
      </table></div>}
    </>}
  </section>
}
