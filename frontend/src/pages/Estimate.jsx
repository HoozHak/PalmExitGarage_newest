import PartPicker from '../components/PartPicker.jsx'
import { useSalesTax, partsTax } from '../utils/useSalesTax.js'
import SalesTaxNote from '../components/SalesTaxNote.jsx'
import React, { useEffect, useState } from 'react'
import Navigation from '../components/Navigation.jsx'

const API = '/api'
const YELLOW = '#FFD329'
const BTN = {
  backgroundColor:'#333', color:YELLOW, padding:'10px 14px', border:'none', borderRadius:8, fontWeight:'bold', cursor:'pointer'
}

export default function Estimate(){
  const [parts, setParts] = useState([])
  const [labor, setLabor] = useState([])

  const [partRows, setPartRows] = useState([])   // {part_id, qty}
  const [laborRows, setLaborRows] = useState([]) // {labor_id, qty}
  const salesTax = useSalesTax()
  const [notes, setNotes] = useState('')

  // load catalogs
  useEffect(() => {
    Promise.all([
      fetch(`${API}/parts`).then(r=>r.json()),
      fetch(`${API}/labor`).then(r=>r.json()),
    ]).then(([p,l]) => { setParts(p); setLabor(l) })
    .catch(err => {
      console.error('Error loading data:', err);
      setParts([]);
      setLabor([]);
    });
  }, [])

  const addPartRow = () => setPartRows([...partRows, { part_id:'', qty:1 }])
  const addLaborRow = () => setLaborRows([...laborRows, { labor_id:'', qty:1 }])

  const removePartRow = i => setPartRows(partRows.filter((_,idx)=>idx!==i))
  const removeLaborRow = i => setLaborRows(laborRows.filter((_,idx)=>idx!==i))

  const cents = n => Math.round(n)
  const sumPartsCents = Math.round(partRows.reduce((acc, row) => {
    const p = parts.find(x => String(x.part_id) === String(row.part_id))
    const q = Number(row.qty || 0)
    return acc + (p ? cents(p.cost_cents) * q : 0)
  }, 0))

  const sumLaborCents = Math.round(laborRows.reduce((acc, row) => {
    const L = labor.find(x => String(x.labor_id) === String(row.labor_id))
    const q = Number(row.qty || 0)
    return acc + (L ? cents(L.labor_cost_cents) * q : 0)
  }, 0))

  const subtotalCents = sumPartsCents + sumLaborCents
  const taxCents = partsTax(sumPartsCents, salesTax.rate)
  const totalCents = subtotalCents + taxCents

  const money = c => `$${(c/100).toFixed(2)}`

  const clearForm = () => {
    setPartRows([])
    setLaborRows([])
    setNotes('')
  }

  return (
    <div style={{ background:'black', minHeight:'100vh', color:YELLOW }}>
      <Navigation />
      <div className="form-panel" style={{ padding:'24px' }}>
        <div className="flow-row" style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16}}>
          <h1 style={{margin:0, color:YELLOW}}>Quick Estimate</h1>
        </div>
        <p style={{color:'#999', marginBottom:24, fontStyle:'italic'}}>💡 For walk-in customers requesting quick price estimates</p>

      {/* Parts */}
      <section style={{border:'1px solid #444', borderRadius:12, padding:16, marginBottom:16}}>
        <div className="flow-row" style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
          <h2 style={{margin:0, color:YELLOW}}>Parts</h2>
          <button style={BTN} onClick={addPartRow}>+ Add Part</button>
        </div>
        {partRows.length === 0 && <div style={{opacity:0.7, marginTop:8}}>No parts yet.</div>}
        {partRows.map((row, i) => (
          <div className="estimate-line" key={i} style={{display:'grid', gridTemplateColumns:'2fr 1fr 1fr', gap:12, marginTop:12}}>
            <PartPicker parts={parts} value={row.part_id}
              onChange={id=>setPartRows(rows=>rows.map((part,index)=>index===i?{...part,part_id:id}:part))} />
            <label className="qty-field"><span>Quantity</span><input aria-label="Quantity" type="number" min="1" value={row.qty} onChange={e=>{
              const next=[...partRows]; next[i]={...row, qty:e.target.value}; setPartRows(next)
            }} style={{background:'#111', color:YELLOW, padding:10, borderRadius:8, border:'1px solid #333'}}/></label>
            <button style={{...BTN, backgroundColor:'#552'}} onClick={()=>removePartRow(i)}>Remove</button>
          </div>
        ))}
      </section>

      {/* Labor */}
      <section style={{border:'1px solid #444', borderRadius:12, padding:16, marginBottom:16}}>
        <div className="flow-row" style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
          <h2 style={{margin:0, color:YELLOW}}>Labor</h2>
          <button style={BTN} onClick={addLaborRow}>+ Add Labor</button>
        </div>
        {laborRows.length === 0 && <div style={{opacity:0.7, marginTop:8}}>No labor yet.</div>}
        {laborRows.map((row, i) => (
          <div className="estimate-line" key={i} style={{display:'grid', gridTemplateColumns:'2fr 1fr 1fr', gap:12, marginTop:12}}>
            <select value={row.labor_id} onChange={e=>{
              const next=[...laborRows]; next[i]={...row, labor_id:e.target.value}; setLaborRows(next)
            }} style={{width:'100%', background:'#111', color:YELLOW, padding:10, borderRadius:8, border:'1px solid #333'}}>
              <option value="">Select labor…</option>
              {labor.map(L => (
                <option key={L.labor_id} value={L.labor_id}>{`${L.labor_name} (${money(L.labor_cost_cents)})`}</option>
              ))}
            </select>
            <label className="qty-field"><span>Hours</span><input aria-label="Hours" type="number" step="0.25" min="0.25" value={row.qty} onChange={e=>{
              const next=[...laborRows]; next[i]={...row, qty:e.target.value}; setLaborRows(next)
            }} style={{background:'#111', color:YELLOW, padding:10, borderRadius:8, border:'1px solid #333'}}/></label>
            <button style={{...BTN, backgroundColor:'#552'}} onClick={()=>removeLaborRow(i)}>Remove</button>
          </div>
        ))}
      </section>

      {/* Notes & Totals */}
      <section style={{border:'1px solid #444', borderRadius:12, padding:16, marginBottom:16}}>
        <div className="field-grid" style={{display:'grid', gridTemplateColumns:'1fr 300px', gap:24}}>
          <div>
            <label style={{display:'block', marginBottom:'8px', fontWeight:'bold'}}>Notes</label>
            <textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={8} style={{width:'100%', background:'#111', color:YELLOW, padding:10, borderRadius:8, border:'1px solid #333', resize:'vertical'}} />
          </div>
          <div style={{minWidth:0}}>
            <SalesTaxNote {...salesTax} />

            <div style={{marginTop:16, borderTop:'1px solid #333', paddingTop:12, background:'#111', padding:'12px', borderRadius:8}}>
              <div className="flow-row" style={{display:'flex', justifyContent:'space-between', marginBottom:8}}><span>Parts:</span><strong>{money(sumPartsCents)}</strong></div>
              <div className="flow-row" style={{display:'flex', justifyContent:'space-between', marginBottom:8}}><span>Labor:</span><strong>{money(sumLaborCents)}</strong></div>
              <div className="flow-row" style={{display:'flex', justifyContent:'space-between', marginBottom:8}}><span>Subtotal:</span><strong>{money(subtotalCents)}</strong></div>
              <div className="flow-row" style={{display:'flex', justifyContent:'space-between', marginBottom:8}}><span>Sales tax on parts:</span><strong>{salesTax.rate == null ? "—" : money(taxCents)}</strong></div>
              <div className="flow-row" style={{display:'flex', justifyContent:'space-between', fontSize:22, marginTop:8, borderTop:'1px solid #333', paddingTop:8}}><span>Total:</span><strong style={{color:'#FFD329'}}>{salesTax.rate == null ? "—" : money(totalCents)}</strong></div>
            </div>
          </div>
        </div>
      </section>

      {/* Actions */}
      <div className="flow-row" style={{display:'flex', gap:12, flexWrap:'wrap'}}>
        <button disabled={salesTax.rate == null} style={BTN} onClick={()=>window.print()}>🖨️ Print Estimate</button>
        <button 
          style={{...BTN, backgroundColor:'#c54545'}} 
          onClick={() => {
            const confirmed = confirm('Are you sure you want to clear the entire form?')
            if (confirmed) clearForm()
          }}
        >
          🗑️ Clear Form
        </button>
      </div>
      </div>
    </div>
  )
}