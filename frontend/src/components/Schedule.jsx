import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useShopData } from '../useShopData'
import './Schedule.css'

const today = () => new Date().toLocaleDateString('sv-SE', {timeZone:'America/Los_Angeles'})
const dateLabel = (date, options) => new Date(date).toLocaleDateString('en-US', {timeZone:'UTC', ...options})
const pad = n => String(n).padStart(2,'0')
function clock(time) {
  const hour = Number(time.slice(0,2))
  return (hour%12 || 12) + time.slice(2) + (hour<12?' AM':' PM')
}

function Editor({entry, close}) {
  const dialog = useRef(null)
  const [draft,setDraft] = useState(entry)
  const [allDay,setAllDay] = useState(entry.start === null)
  const [issue,setIssue] = useState({})
  const [busy,setBusy] = useState(false)
  const customers = useShopData('/api/customers')
  useEffect(()=>{
    const el = dialog.current
    el.showModal()
    return () => el.close()
  },[])
  function change(values) {
    setIssue({})
    setDraft({...draft,...values})
  }
  async function save(remove=false) {
    if (busy || (remove && !window.confirm('Remove “'+entry.title+'” from the schedule?'))) return
    setBusy(true)
    try {
      const {day,start,finish,title,notes,blocked,customer_id,revision} = draft
      const response = await fetch('/api/schedule'+(entry.id?'/'+entry.id:''),{
        method:remove?'DELETE':entry.id?'PUT':'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(remove?{revision}:{
          day,title,notes,blocked,revision,customer_id:blocked?null:customer_id,
          start:allDay?null:start,finish:allDay?null:finish,overlaps:issue.overlaps
        })
      })
      const result = await response.json()
      if (!response.ok) setIssue(result)
      else close(remove?entry.day:day)
    } catch {
      setIssue({error:'Save could not be confirmed. Refresh the schedule before trying again.'})
    } finally { setBusy(false) }
  }
  return <dialog ref={dialog} aria-labelledby="schedule-heading" onCancel={e=>{e.preventDefault(); if(!busy) close()}}>
    <form onSubmit={e=>{e.preventDefault();save()}}>
      <h3 id="schedule-heading">{entry.id?'Edit entry':'Add to schedule'}</h3>
      <fieldset disabled={busy}>
        <div className="sched-pair">{['Appointment','Time off'].map((name,i)=>
          <button key={name} type="button" aria-pressed={draft.blocked===Boolean(i)}
            onClick={()=>change({blocked:Boolean(i)})}>{name}</button>)}</div>
        <label>{draft.blocked?'Reason':'What’s the job?'}
          <input required maxLength={160} value={draft.title} onChange={e=>change({title:e.target.value})}
            placeholder={draft.blocked?'Lunch, vacation…':'Oil change, brake inspection…'}/></label>
        {!draft.blocked && <label>Customer (optional)
          <select value={draft.customer_id??''} disabled={!customers.data}
            onChange={e=>change({customer_id:Number(e.target.value)||null})}>
            <option value="">{customers.error?'Customers unavailable':customers.data?'Choose a customer':'Loading…'}</option>
            {customers.data?.map(c=><option value={c.customer_id} key={c.customer_id}>{c.last_name}, {c.first_name} {c.phone}</option>)}
          </select></label>}
        <label>Date (Pacific time)<input type="date" required min="1900-01-01" max="2199-12-31"
          value={draft.day} onChange={e=>change({day:e.target.value})}/></label>
        <label className="sched-check"><input type="checkbox" checked={allDay}
          onChange={e=>{setAllDay(e.target.checked);change({start:draft.start||'09:00',finish:draft.finish||'10:00'})}}/>All day</label>
        {!allDay && <div className="sched-pair">
          <label>Start<input type="time" required value={draft.start} onChange={e=>change({start:e.target.value})}/></label>
          <label>End<input type="time" required value={draft.finish} onChange={e=>change({finish:e.target.value})}/></label>
        </div>}
        <label>Notes (optional)<textarea rows="2" maxLength={2000} value={draft.notes} placeholder="Vehicle, phone or reminders"
          onChange={e=>change({notes:e.target.value})}/></label>
        {issue.error && <div role="alert">{issue.error}</div>}
        <div className="sched-pair">
          <button type="button" onClick={()=>close()}>Cancel</button>
          <button className="sched-primary" type="submit">{busy?'Saving…':issue.overlaps?'Save anyway':entry.id?'Save changes':'Save'}</button>
        </div>
        {entry.id && <button type="button" className="sched-remove" onClick={()=>save(true)}>Remove entry</button>}
      </fieldset>
    </form>
  </dialog>
}

export default function Schedule() {
  const [day,setDay] = useState(today)
  const [editing,setEditing] = useState(null)
  const month = day.slice(0,7)
  const {data,error,retry} = useShopData('/api/schedule?month='+month,true)
  const first = new Date(month+'-01')
  const offset = first.getUTCDay()
  const move = delta => new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+delta,1)).toISOString().slice(0,10)
  const count = new Date(Date.parse(move(1))-86400000).getUTCDate()
  const current = today()
  const entries = {}
  for (const row of data || []) (entries[row.day] ??= []).push(row)
  useEffect(()=>{
    if (window.location.hash==='#schedule') document.getElementById('schedule')?.scrollIntoView()
  },[])
  function close(savedDay) {
    setEditing(null)
    if (savedDay) {setDay(savedDay);retry()}
  }
  return <section id="schedule" className="schedule" aria-label="Shop schedule">
    <h2>Shop schedule</h2>
    <div className="sched-panel">
      <div>
        <div className="sched-bar">
          <button aria-label="Previous month" disabled={month==='1900-01'} onClick={()=>setDay(move(-1))}>‹</button>
          <h3>{dateLabel(first,{month:'long',year:'numeric'})}</h3>
          <button aria-label="Next month" disabled={month==='2199-12'} onClick={()=>setDay(move(1))}>›</button>
          <button onClick={()=>setDay(today())}>Today</button>
        </div>
        <div className="sched-grid">
          {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=><span key={d}>{d}</span>)}
          {Array.from({length:count},(_,i)=>{
            const date = month+'-'+pad(i+1)
            const items = entries[date] || []
            return <button key={date} style={i===0?{gridColumnStart:offset+1}:undefined}
              aria-label={dateLabel(date,{dateStyle:'full'})+', '+items.length+' scheduled'}
              aria-current={date===current?'date':undefined} aria-pressed={day===date} onClick={()=>setDay(date)}>
              {i+1}<span>{items.some(e=>!e.blocked)&&<i/>}{items.some(e=>e.blocked)&&<i className="off"/>}</span>
            </button>
          })}
        </div>
        <div className="sched-key"><i/> Appointment <i className="off"/> Time off</div>
      </div>
      <div className="sched-agenda">
        <h3 aria-live="polite">{dateLabel(day,{weekday:'long',month:'short',day:'numeric'})}</h3>
        <small>Pacific time</small>
        <button className="sched-primary" onClick={()=>setEditing({day,title:'',notes:'',start:'09:00',finish:'10:00',blocked:false,customer_id:null})}>+ Add appointment</button>
        {error?<div role="alert">Schedule unavailable. <button onClick={retry}>Retry</button></div>:
          !data?<small>Loading schedule…</small>:!entries[day]?<small>Nothing scheduled for this day.</small>:
          entries[day].map(e=><article key={e.id}>
            <button onClick={()=>setEditing(e)}>
              <span><i className={e.blocked?'off':''}/> {e.start?clock(e.start)+' – '+clock(e.finish):'All day'}</span>
              <b>{e.blocked?'Time off · ':''}{e.title}</b>
              {e.customer && <small>{e.customer} {e.phone}</small>}
              {e.notes && <small>{e.notes}</small>}
              <u>Edit</u>
            </button>
            {e.customer_id && <Link to={'/work-orders/new?customer='+e.customer_id}>Create Work Order →</Link>}
          </article>)}
      </div>
    </div>
    {editing && <Editor entry={editing} close={close}/>}
  </section>
}
