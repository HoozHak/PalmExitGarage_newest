import React, {useEffect, useRef, useState} from 'react';
import {NavLink, useLocation} from 'react-router-dom';

const links = [
  ['Home','/'], ['Estimate','/estimate'], ['Work Orders','/work-orders'],
  ['New Customer','/customer/new'], ['Existing Customer','/customer/existing'],
  ['Parts Inventory','/inventory/edit'], ['Vehicles','/vehicles'],
  ['Reports','/reports'], ['Shop Settings','/settings'], ['Help','/help']
];

export default function Navigation() {
  const [open,setOpen] = useState(false);
  const menu = useRef(null);
  const trigger = useRef(null);
  const {pathname} = useLocation();
  useEffect(()=> {
    if (!open) return;
    const outside = event => { if (!menu.current?.contains(event.target)) setOpen(false); };
    const escape = event => {
      if (event.key==='Escape') { setOpen(false); trigger.current.focus(); }
    };
    document.addEventListener('pointerdown',outside);
    document.addEventListener('keydown',escape);
    return ()=> {
      document.removeEventListener('pointerdown',outside);
      document.removeEventListener('keydown',escape);
    };
  },[open]);
  return <nav className="shop-nav" aria-label="Main" ref={menu}>
    <NavLink className="nav-logo" to="/" aria-label="DH MotorWorks home"><b>DH</b>MotorWorks</NavLink>
    <button ref={trigger} type="button" aria-expanded={open} aria-controls="shop-links" onClick={()=>setOpen(!open)}>
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <path d={open?'M4 4L16 16M4 16L16 4':'M2 4H18M2 10H18M2 16H18'} stroke="currentColor" strokeWidth="2"/>
      </svg>{open?'Close':'Menu'}
    </button>
    <div id="shop-links" data-open={open}>
      {links.map(([label,path],i)=><NavLink key={path} to={path}
        className={i>5 && pathname!==path?'compact-only':''} onClick={()=>setOpen(false)}>{label}</NavLink>)}
    </div>
  </nav>;
}
