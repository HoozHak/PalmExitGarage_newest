import {emailNotice} from './CustomerEmail.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './WorkOrderSignature.css';

const money = n => '$' + (n / 100).toFixed(2);

export function DownloadOrder({ id }) {
  const [busy,setBusy] = useState(false);
  async function download() {
    setBusy(true);
    try {
      const response = await fetch('/api/work-orders/'+id+'/pdf',{cache:'no-store'});
      if (!response.ok || !response.headers.get('content-type')?.startsWith('application/pdf')) throw new Error();
      const file = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = file;
      link.download = 'DH-MotorWorks-Work-Order-'+id+'.pdf';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(file),60000);
    } catch { alert('PDF download failed. Check the connection and the saved work order, then try again.'); }
    finally { setBusy(false); }
  }
  return <button type="button" className="order-action" disabled={busy} onClick={download}>{busy?'Preparing PDF…':'Download PDF'}</button>;
}

export default function WorkOrderSignature({ data, cancel, done }) {
  const { workOrder:order, parts, labor } = data;
  const id = order.work_order_id;
  const dialog = useRef(null);
  const canvas = useRef(null);
  const stroke = useRef(null);
  const inkHeight = useRef(0);
  const [terms,setTerms] = useState([]);
  const [name,setName] = useState('');
  const [typed,setTyped] = useState(false);
  const [drawn,setDrawn] = useState(false);
  const [agreed,setAgreed] = useState(false);
  const [saving,setSaving] = useState(false);
  const [saved,setSaved] = useState(null);
  const [error,setError] = useState('');
  const items = [
    ...parts.map(p=>({...p,label:[p.brand,p.item,p.part_number].filter(v=>v!=null).join(' ')})),
    ...labor.map(l=>({...l,label:l.labor_name}))
  ];

  useEffect(()=>{
    const el=dialog.current;
    el.showModal();
    fetch('/api/authorization').then(r=>r.json()).then(setTerms)
      .catch(()=>setError('Could not load the terms. Close and try again.'));
    return ()=>el.close();
  },[]);

  function point(e) {
    const c=e.currentTarget, r=c.getBoundingClientRect();
    return [(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height];
  }
  function start(e) {
    if (!e.isPrimary || e.button!==0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (!inkHeight.current) inkHeight.current=Math.round(1000 * e.currentTarget.clientHeight / e.currentTarget.clientWidth);
    stroke.current=point(e);
  }
  function move(e) {
    if (!stroke.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const ctx=e.currentTarget.getContext('2d');
    const next=point(e);
    if (Math.hypot(next[0]-stroke.current[0],next[1]-stroke.current[1])<2) return;
    ctx.beginPath();
    ctx.moveTo(...stroke.current);
    ctx.lineTo(...next);
    ctx.lineWidth=5;
    ctx.lineCap='round';
    ctx.stroke();
    stroke.current=next;
    setDrawn(true);
  }
  function clear() {
    canvas.current?.getContext('2d').clearRect(0,0,1000,260);
    stroke.current=null;
    inkHeight.current=0;
    setDrawn(false);
  }
  async function save() {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const image=document.createElement('canvas');
      image.width=1000;
      image.height=typed ? 260 : inkHeight.current;
      const ctx=image.getContext('2d');
      ctx.fillStyle='white';
      ctx.fillRect(0,0,1000,image.height);
      if (typed) {
        ctx.font='italic 84px Georgia,serif';
        ctx.fillStyle='#182636';
        ctx.fillText(name.trim(),30,160,940);
      } else ctx.drawImage(canvas.current,0,0,1000,image.height);
      const response=await fetch(id ? '/api/work-orders/'+id+'/signature' : '/api/work-orders',{
        method:id?'PUT':'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          ...(id ? {} : {...order,parts,labor}),status:'approved',total_cents:order.total_cents,
          labels:items.map(item=>item.label), terms, signature_type:typed?'typed':'drawn',
          signature_data:image.toDataURL('image/png'),customer_signature_name:name.trim()
        })
      });
      const result=await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to save the signature.');
      setSaved(result);
      dialog.current.scrollTop=0;
    } catch (err) { setError(err.message+' Check Work Orders before retrying if the connection was lost.'); }
    finally { setSaving(false); }
  }

  function close() {
    if (saving) return;
    if (saved) done(saved);
    else cancel();
  }
  return createPortal(<dialog ref={dialog} className="order-sign" aria-label="Customer authorization"
    onCancel={e=>{e.preventDefault();close();}}>
    {saved ? <>
      <h2>Work order #{saved.work_order_id} signed</h2>
      <p>{emailNotice(saved.email_state) || 'Download the signed PDF to email it manually.'}</p>
      <div className="sign-row"><DownloadOrder id={saved.work_order_id}/><button onClick={close}>Done</button></div>
    </> : <>
      <div className="sign-row"><h2>Review and sign</h2><button disabled={saving} onClick={close}>Back</button></div>
      <strong>{order.customer_name}</strong>
      <p>{order.vehicle_desc}{order.license_plate && ' · '+order.license_plate}{order.current_mileage!=null && ' · '+order.current_mileage+' miles'}</p>
      {items.map((item,i)=><div className="sign-line" key={i}><span>{item.label} · {item.quantity} × {money(item.cost_cents)}</span>
        <strong>{money(Math.round(item.quantity*item.cost_cents))}</strong></div>)}
      <div className="sign-line"><span>Sales tax</span><span>{money(order.tax_cents)}</span></div>
      <div className="sign-line"><strong>Order total</strong><strong>{money(order.total_cents)}</strong></div>
      <h3>Repair authorization</h3>
      {terms.map(term=><p key={term}>{term}</p>)}
      <fieldset disabled={saving}>
        <div className="sign-row">{['Draw signature','Type signature'].map((label,i)=>
          <button type="button" key={label} aria-pressed={typed===Boolean(i)}
            onClick={()=>{clear();setTyped(Boolean(i));setAgreed(false);}}>{label}</button>)}</div>
        <label>Customer’s full name<input type="text" maxLength={120} autoComplete="off" value={name} onChange={e=>setName(e.target.value)}/></label>
        {typed ? <div className="sign-name">{name || 'Type your name above'}</div> : <>
          <canvas width="1000" height="260" aria-label="Draw signature here" ref={canvas}
            onPointerDown={start} onPointerMove={move} onLostPointerCapture={()=>{stroke.current=null;}} />
          <button type="button" onClick={clear}>Clear drawing</button>
        </>}
        <label className="sign-agree"><input type="checkbox" checked={agreed} onChange={e=>setAgreed(e.target.checked)}/>
          I agree to the terms above and authorize this work for {money(order.total_cents)} with my {typed?'typed':'drawn'} signature.</label>
        {error && <p role="alert">{error}</p>}
        <button className="order-action" disabled={!terms.length || !agreed || !name.trim() || (!typed && !drawn)} onClick={save}>
          {saving?'Saving…':'Sign and approve work order'}</button>
      </fieldset>
    </>}
  </dialog>,document.body);
}
