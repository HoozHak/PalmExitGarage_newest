import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadTimeSettings } from '../utils/timeSettings'
import './Home.css'

const createOrder = ['wrench', 'Create Work Order', 'Choose a customer and vehicle', '/work-orders/new']
const actions = [
  ['quote', 'Create Estimate', 'Calculate and print a quote', '/estimate'],
  ['jobs', 'Work Orders', 'Review estimates and track repairs', '/work-orders'],
  ['people', 'Customers', 'Find a customer or add a new one', '/customer/existing'],
  ['car', 'Vehicles', 'Find a vehicle or add one to a customer', '/vehicles'],
  ['box', 'Parts & Inventory', 'Check stock and update prices', '/inventory/edit'],
  ['chart', 'Sales & Reports', 'Review sales, profit and tax', '/reports'],
  ['gear', 'Shop Settings', 'Manage tax and time', '/settings'],
  ['help', 'Help', 'Get step-by-step instructions', '/help'],
]

const icons = {
  quote: 'M14 2H5v20h14V7l-5-5v5h5M8 11h8M8 15h5M8 18h3',
  jobs: 'M8 5H4v17h16V5h-4M8 3h8v4H8zM8 12l1 1 2-2m2 1h3M8 17l1 1 2-2m2 1h3',
  people: 'M14 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 3a4 4 0 0 1 0 8m1 3a6 6 0 0 1 5 6v1',
  car: 'M2 12l3-2 2-6h10l2 6 3 2v6H2zM5 10h14M5 14h2m10 0h2M4 18v3m16-3v3',
  box: 'M12 2l10 5v10l-10 5-10-5V7zM2 7l10 5 10-5M12 12v10M7 4.5l10 5V14',
  chart: 'M3 3v18h19M8 16v-4m5 4V8m5 8V4',
  gear: 'M9.5 2h5l.6 2.7 2 .9 2.5-1.1 2.4 4-2.1 2v3l2.1 2-2.4 4-2.5-1.1-2 .9-.6 2.7h-5l-.6-2.7-2-.9-2.5 1.1-2.4-4 2.1-2v-3L2 8.5l2.4-4 2.5 1.1 2-.9zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.3q-2 1-2 2.7m0 3h.01',
  arrow: 'M9 6l6 6-6 6',
  wrench: 'M21 7a6 6 0 0 1-7.7 7L6 21.3a2.4 2.4 0 0 1-3.4-3.4l7.3-7.3a6 6 0 0 1 7-7.7l-4 4 4.1 4.1z',
  calendar: 'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4',
  check: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12l3 3 7-7'
}
function Icon({name}) {
  return <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]} /></svg>
}

export function useShopData(url, refresh = false) {
  const [result, setResult] = useState({})
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(url, { signal: controller.signal })
        if (!response.ok) throw new Error()
        const data = await response.json()
        if (!controller.signal.aborted) setResult({data})
      } catch {
        if (!controller.signal.aborted) setResult({error:true})
      }
    }
    load()
    const timer = refresh && setInterval(load, 60000)
    if (refresh) window.addEventListener('focus', load)
    return () => {
      controller.abort()
      clearInterval(timer)
      window.removeEventListener('focus', load)
    }
  }, [url, attempt, refresh])
  return {...result, retry: () => { setResult({}); retry(n => n + 1) }}
}

function Frame({title, children}) {
  const zone = loadTimeSettings().timezone
  return <div className="shop">
    <header><div className="shop-width">
      <Link to="/" className="brand" aria-label="DH MotorWorks home"><span><Icon name="wrench" /></span>DH <em>MotorWorks</em></Link>
      {title ? <Link className="back" to="/">← Home</Link> :
        <div className="shop-date"><Icon name="calendar" />{new Date().toLocaleDateString('en-US',{timeZone:zone, weekday:'long',month:'long',day:'numeric'})}</div>}
    </div></header>
    <main className="shop-width">
      <h1>{title || 'Shop dashboard'}</h1>
      {children}
    </main>
  </div>
}

const metrics = [
  ['open','Open jobs','wrench','open'],
  ['pending','Pending estimates','quote','Estimate'],
  ['finished','Completed today','check','today']
]
export default function Home() {
  const {data,error,retry} = useShopData('/api/dashboard?zone=' + encodeURIComponent(loadTimeSettings().timezone), true)
  return <Frame>
    <nav className="shop-actions" aria-label="Shop tasks">
      {[createOrder, ...actions].map(([icon,name,detail,path]) =>
        <Link key={path} to={path}>
          <span className="tile-icon"><Icon name={icon} /></span>
          <span><strong>{name}</strong><small>{detail}</small></span>
          <Icon name="arrow" />
        </Link>)}
    </nav>
    <section aria-label="Daily overview">
      <h2>Daily overview</h2>
      {error ? <p role="alert">Couldn’t load job counts. <button onClick={retry}>Try again</button></p> :
        <div className="shop-counts">{metrics.map(([key,name,icon,status]) =>
          <Link key={key} to={'/work-orders?status=' + status}>
            <Icon name={icon} /><b>{data?.[key] ?? '…'}</b><span>{name}</span><Icon name="arrow" />
          </Link>)}</div>}
    </section>
  </Frame>
}

export function Vehicles() {
  const {data,error,retry} = useShopData('/api/vehicles')
  const [search,setSearch] = useState('')
  const terms = search.toLowerCase().trim().split(/\s+/)
  const matches = data?.filter(v => {
    const text = [v.year,v.make,v.model,v.license_plate,v.vin,v.customer_name].join(' ').toLowerCase()
    return terms.every(term => text.includes(term))
  })
  return <Frame title="Vehicles">
    <div className="vehicle-tools">
      <input type="search" aria-label="Search vehicles" placeholder="Plate, VIN, car or owner" value={search} onChange={e=>setSearch(e.target.value)} />
      <Link className="shop-button" to="/customer/add-vehicle">+ Add Vehicle</Link>
    </div>
    {error ? <p role="alert">Couldn’t load vehicles. <button onClick={retry}>Try again</button></p> : !data ? <p>Loading vehicles…</p> :
      !data.length ? <p>No vehicles yet. <Link to="/customer/new">Add a new customer</Link> or use Add Vehicle for an existing customer.</p> :
      !matches.length ? <p>No matching vehicles. Try a different plate or name.</p> :
      <><p>Choose a vehicle to open its owner’s file.</p>
        {matches.map(v => <Link className="vehicle-row" key={v.vehicle_id} to={'/customer/existing?id='+v.customer_id}>
          <Icon name="car" /><span><strong>{v.year} {v.make} {v.model}</strong>
          <small>{[v.customer_name,v.license_plate,v.vin].filter(Boolean).join(' · ')}</small></span><Icon name="arrow" />
        </Link>)}</>}
  </Frame>
}

const tips = [
  ['How do I print a quick quote?', 'Choose parts and labor, check the tax rate, then select Print Estimate. Quick quotes aren’t saved. To keep a record, choose Create Work Order on the dashboard.',actions[0]],
  ['How do I create a work order?', 'Choose Create Work Order. Find the customer or add a new one, then choose or add their vehicle. Enter mileage, parts and labor. Choose Review and sign work order for customer approval. Download the PDF or select Done to see open jobs.',createOrder],
  ['Where do I find a car by its plate?', 'Enter the plate or VIN in Vehicles. Select a result to open the customer’s file and see their vehicles and repair history.',actions[3]],
  ['Which jobs are still open?', 'Open jobs includes approved repairs and repairs marked Started. Pending estimates are waiting for approval. Completed today counts jobs marked Complete today. Select a count on the dashboard to see the matching work orders.',actions[1]],
  ['How do I update stock?', 'Search by number, brand or name, then choose Edit. Enter the count on your shelf and the price to charge. Leave cost blank until you know what you paid. Save part to update the catalog. Approving an order deducts stock.',actions[4]],
  ['How do I check sales?', 'Choose a date range and the reports you need, then generate the report.',actions[5]],
  ['Where can I change the sales tax?', 'In Shop Settings, enter the combined percentage under Sales Tax and save. The shop applies it to parts, excluding ordinary repair labor and installation on used vehicles.',actions[6]]
]
export function Help() {
  return <Frame title="Help">{tips.map(([question,answer,action]) =>
    <details key={question}><summary>{question}</summary><p>{answer}</p>
      <Link to={action[3]}>{action[1]} →</Link></details>)}</Frame>
}
