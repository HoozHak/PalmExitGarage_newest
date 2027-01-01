const PDF = require('pdfkit');
const terms = require('./authorization.json');
const money = n => '$' + (n / 100).toFixed(2);
const date = value => new Date(value).toLocaleString('en-US', {
  timeZone: 'America/Los_Angeles', dateStyle: 'medium', timeStyle: 'short'
}) + ' PT';

function validSignature(body) {
  if (typeof body.signature_data !== 'string') return false;
  const bytes=Buffer.from(body.signature_data.split(',')[1] || '', 'base64');
  if (bytes.length<45 || bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a' ||
      bytes.readUInt32BE(16)*bytes.readUInt32BE(20)>4000000) return false;
  return typeof body.customer_signature_name === 'string' && body.customer_signature_name.trim().length > 0 &&
    body.customer_signature_name.length <= 255 && ['typed','drawn'].includes(body.signature_type) &&
    typeof body.signature_data === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(body.signature_data);
}

async function readOrder(client,id) {
  const {rows:[order]} = await client.query(`
    SELECT w.*, concat_ws(' ',c.first_name,c.last_name) AS customer, c.email, c.phone,
      concat_ws(' ',v.year,v.make,v.model) AS vehicle, v.license_plate, v.mileage
    FROM work_orders w JOIN customers c USING(customer_id) JOIN vehicles v ON w.vehicle_id=v.vehicle_id
    WHERE work_order_id=$1`,[id]);
  if (!order) return null;
  if (order.signed_copy) return {...order,...order.signed_copy};
  const {rows:items} = await client.query(`
    SELECT 1 AS section, wp.id, concat_ws(' ',p.brand,p.item,p.part_number) AS label, wp.quantity, wp.cost_cents
    FROM work_order_parts wp JOIN parts p USING(part_id) WHERE wp.work_order_id=$1
    UNION ALL
    SELECT 2, wl.id, l.labor_name, wl.quantity, wl.cost_cents
    FROM work_order_labor wl JOIN labor l USING(labor_id) WHERE wl.work_order_id=$1 ORDER BY 1,2`,[id]);
  return {...order,items};
}

async function freeze(client,id,body) {
  const {customer,email,phone,vehicle,license_plate,mileage,items,total_cents} = await readOrder(client,id);
  if (body.terms && (JSON.stringify(body.terms)!==JSON.stringify(terms) ||
      Number(body.total_cents)!==total_cents || JSON.stringify(body.labels)!==JSON.stringify(items.map(i=>i.label)))) {
    throw Object.assign(new Error('Order details changed. Review the work order again.'),{status:409});
  }
  const copy = {customer,email,phone,vehicle,license_plate,mileage,items,terms:body.terms ? terms : null};
  await client.query('UPDATE work_orders SET signed_copy=$1 WHERE work_order_id=$2',[copy,id]);
}

function render(order) {
  const receipt = order.status === 'completed';
  const doc = new PDF({size:'LETTER',margin:0,autoFirstPage:false,info:{Title:'DH MotorWorks - '+(receipt?'Service receipt #':'Work order #')+order.work_order_id}});
  const ink = '#1b2632', muted = '#475969', gold = '#ffd329';
  let page = 0, y = 0;
  const font = (size,bold) => doc.font(bold ? 'Helvetica-Bold':'Helvetica').fontSize(size);
  const box = (x,top,w,h,color) => doc.rect(x,top,w,h).fill(color);
  const put = (value,x,top,width,size=10,bold=false,color=ink,align='left') =>
    font(size,bold).fillColor(color).text(String(value),x,top,{width,align,lineGap:2});
  const height = (value,width,size=10,bold=false) =>
    font(size,bold).heightOfString(String(value),{width,lineGap:2});
  function start() {
    doc.addPage();
    box(0,0,612,76,ink);
    box(0,76,612,4,gold);
    put('DH MotorWorks',36,24,283,22,true,'white');
    put((receipt?'SERVICE RECEIPT  #':'WORK ORDER  #')+order.work_order_id,306,23,270,14,true,gold,'right');
    put(date(order.completed_at || order.created_at),306,45,270,9,false,'white','right');
    box(36,747,540,1,'#d3dbe1');
    put('DH MotorWorks    /    Work order #'+order.work_order_id,36,758,408,9,true,muted);
    put('Page '+(++page),461,758,115,9,false,muted,'right');
    y=100;
  }
  function room(h) { if (y+h>730) start(); }
  function heading(label) {
    put(label,36,y,540,10,true,muted);
    y+=19;
  }
  start();
  const left = [order.customer,order.email,order.phone].filter(Boolean).join('\n');
  const right = [order.vehicle,order.license_plate && 'Plate  '+order.license_plate,
    order.signed_copy && order.mileage!=null && 'Mileage  '+order.mileage.toLocaleString('en-US')].filter(Boolean).join('\n');
  put('CUSTOMER',36,y,245,9,true,muted);
  put('VEHICLE',316,y,260,9,true,muted);
  y+=16;
  put(left,36,y,250,11); put(right,316,y,260,11);
  y+=Math.max(height(left,250,11),height(right,260,11))+14;
  put('Status   '+order.status.replace('_',' ').toUpperCase(),36,y,540,10,true);
  y+=24;
  let section;
  for (const item of order.items) {
    const h = Math.max(26,height(item.label,288)+12);
    if (section!==item.section || y+h>730) {
      room(h+27);
      section=item.section;
      box(36,y,540,23,'#e8edf1');
      put(section===1?'PARTS':'LABOR',44,y+7,285,9,true);
      for (const [title,x,w] of [['QTY',337,48],['UNIT',388,83],['AMOUNT',474,94]])
        put(title,x,y+7,w,9,true,ink,'right');
      y+=23;
    }
    put(item.label,44,y+7,288);
    put(item.quantity,337,y+7,48,10,false,ink,'right');
    put(money(item.cost_cents),388,y+7,83,10,false,ink,'right');
    put(money(Math.round(item.quantity*item.cost_cents)),474,y+7,94,10,true,ink,'right');
    y+=h;
    box(36,y-1,540,0.6,'#d3dbe1');
  }
  room(90);
  y+=10;
  for (const [label,value] of [['Subtotal',order.subtotal_cents],['Sales tax ('+Number((order.tax_rate*100).toFixed(2))+'%)',order.tax_cents]]) {
    put(label,320,y,150); put(money(value),470,y,98,10,false,ink,'right'); y+=17;
  }
  box(312,y,264,30,gold);
  put('Order total',320,y+8,120,12,true);
  put(money(order.total_cents),436,y+8,132,12,true,ink,'right');
  put('This document does not confirm payment.',36,y+10,268,9,false,muted);
  y+=47;
  const termsHeight=(order.terms||[]).reduce((n,line)=>n+height(line,540,9)+5,0);
  const name=order.customer_signature_name || '';
  const signatureHeight=110+height(name,290,11,true);
  room(termsHeight+signatureHeight+20);
  heading('CUSTOMER AUTHORIZATION');
  for (const line of order.terms||[]) {
    put(line,36,y,540,9,false,muted); y+=height(line,540,9)+5;
  }
  y+=6;
  if (order.signature_data) {
    const bytes=Buffer.from(order.signature_data.split(',')[1]||'','base64');
    if (bytes.length>24 && bytes.readUInt32BE(16)*bytes.readUInt32BE(20)<=4000000) {
      doc.image(bytes,36,y,{fit:[220,67],align:'center',valign:'center'});
    } else throw new Error('Invalid signature image');
    put(name,284,y+8,290,11,true);
    put((order.signature_type==='typed'?'Typed':'Drawn')+' signature',284,y+12+height(name,290,11,true),290,10);
    if(order.signed_date) put(date(order.signed_date),284,y+29+height(name,290,11,true),290,10);
  } else {
    put('No signature recorded',36,y,540,11,false,muted);
    box(36,y+55,315,1,muted); box(385,y+55,191,1,muted);
    put('Customer signature',36,y+62,315,9); put('Date',385,y+62,190,9);
  }
  doc.end();
  return doc;
}

function register(app,db) {
  app.get('/api/authorization', (req,res)=>res.json(terms));
  app.get('/api/work-orders/:id([0-9]+)/pdf',async(req,res)=>{
    try {
      const order=await readOrder(db.pool,req.params.id);
      if (!order) return res.status(404).json({error:'Order not found.'});
      const pdf=render(order);
      res.set('Cache-Control','private, no-store');
      res.attachment('DH-MotorWorks-Work-Order-'+order.work_order_id+'.pdf');
      pdf.on('error',()=>res.destroy()).pipe(res);
    } catch { res.status(500).json({error:'Could not generate this PDF. Check the saved order and signature.'}); }
  });
}
module.exports = { readOrder, register, freeze, validSignature, render };
