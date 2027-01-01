import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Navigation from '../components/Navigation';
import AddCustomer from '../components/AddCustomer';
import AddVehicle from '../components/AddVehicle';
import WorkOrderForm from '../components/WorkOrderForm';
import { useShopData } from '../useShopData';
import './NewWorkOrder.css';

const start = '/work-orders/new';
const customerPath = id => start + '?customer=' + id;
const fullName = c => c.first_name + ' ' + c.last_name;

function LoadError({retry}) {
  return <p role="alert">Couldn’t load records. <button onClick={retry}>Try again</button></p>;
}

function ChooseCustomer() {
  const {data,error,retry} = useShopData('/api/customers');
  const [query,setQuery] = useState('');
  const [limit,setLimit] = useState(20);
  const terms = query.trim().toLowerCase().split(/\s+/);
  const digits = query.replace(/\D/g,'');
  const matches = data?.filter(c => {
    const text = [fullName(c),c.email,c.phone,c.customer_id].join(' ').toLowerCase();
    return terms.every(term=>text.includes(term)) ||
      (digits && !/[a-z]/i.test(query) && c.phone.replace(/\D/g,'').includes(digits));
  });
  return <section className="choice-panel">
    <div className="choice-title">
      <h2>Choose a customer</h2>
      <Link className="add-record" to="?customer=new">+ New Customer</Link>
    </div>
    <label>Find an existing customer
      <input type="search" value={query} placeholder="Name, phone, email or ID"
        onChange={e=>{setQuery(e.target.value);setLimit(20);}}/>
    </label>
    {error ? <LoadError retry={retry}/> : !data ? <p>Loading customers…</p> :
      matches.length===0 ? <p>{data.length ? 'No matches. Try another search or add a new customer.' : 'Choose New Customer to get started.'}</p> :
      matches.slice(0,limit).map(c=><Link className="choice" key={c.customer_id} to={customerPath(c.customer_id)}>
        <span><strong>{fullName(c)}</strong><small>{c.phone} · #{c.customer_id}</small><small>{c.email}</small></span>
        <span aria-hidden="true">›</span>
      </Link>)}
    {matches?.length>limit && <button onClick={()=>setLimit(limit+20)}>Show more customers</button>}
  </section>;
}

function CustomerJob({id,vehicleId}) {
  const navigate = useNavigate();
  const customer = useShopData('/api/customers/'+id);
  const vehicles = useShopData('/api/customers/'+id+'/vehicles');
  const owner = customer.data;
  const path = customerPath(id);
  const target = key => path+'&vehicle='+key;
  const vehicle = vehicles.data?.find(v=>String(v.vehicle_id)===vehicleId);
  return <>
    <div className="choice-title">
      <strong>{owner && fullName(owner)}</strong>
      <Link to={vehicleId ? path : start}>← {vehicleId ? 'Change vehicle' : 'Change customer'}</Link>
    </div>
    {customer.error || vehicles.error ? <LoadError retry={()=>{customer.retry();vehicles.retry();}}/> :
      !owner || !vehicles.data ? <p>Loading vehicles…</p> :
      vehicleId==='new' ? <AddVehicle customerId={owner.customer_id}
        onCreated={key=>navigate(target(key),{replace:true})}/> :
      vehicle ? <WorkOrderForm key={vehicle.vehicle_id} customerId={owner.customer_id}
        customerData={owner} vehicleId={vehicle.vehicle_id} vehicleData={vehicle}
        title={[vehicle.year,vehicle.make,vehicle.model,vehicle.license_plate].filter(Boolean).join(' ')}
        onCancel={()=>navigate(path,{replace:true})}
        onWorkOrderCreated={()=>navigate('/work-orders?status=open',{replace:true})}/> :
      <section className="choice-panel">
        <div className="choice-title">
          <h2>Choose a vehicle</h2>
          <Link className="add-record" to={target('new')}>+ Add Vehicle</Link>
        </div>
        {vehicleId && <p role="alert">That vehicle isn’t on this customer’s file. Choose another vehicle.</p>}
        {!vehicles.data.length && <p>No vehicles on file yet. Add the customer’s vehicle to continue.</p>}
        {vehicles.data.map(v=><Link className="choice" key={v.vehicle_id} to={target(v.vehicle_id)}>
          <span><strong>{v.year} {v.make} {v.model}</strong>
            <small>{[v.color,v.license_plate && 'Plate '+v.license_plate,v.vin && 'VIN …'+v.vin.slice(-6),'#'+v.vehicle_id].filter(Boolean).join(' · ')}</small>
          </span><span aria-hidden="true">›</span>
        </Link>)}
      </section>}
  </>;
}

export default function NewWorkOrder() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const customer = params.get('customer');
  const vehicle = params.get('vehicle');
  const existing = /^[1-9]\d*$/.test(customer);
  const step = existing ? (vehicle && vehicle!=='new' ? 3 : 2) : 1;
  useEffect(()=>{window.scrollTo(0,0);},[customer,vehicle]);
  return <div className="new-job">
    <Navigation/>
    <main>
      <h1>Create Work Order</h1>
      <ol aria-label="Work order steps">
        {['Customer','Vehicle','Repairs'].map((label,i)=><li key={label} aria-current={step===i+1?'step':undefined}>
          {i+1}. {label}</li>)}
      </ol>
      {customer==='new' ? <>
        <Link to={start}>← Choose an existing customer</Link>
        <AddCustomer onCreated={id=>navigate(customerPath(id),{replace:true})}/>
      </> : existing ? <CustomerJob key={params.toString()} id={customer} vehicleId={vehicle}/> : <ChooseCustomer/>}
    </main>
  </div>;
}
