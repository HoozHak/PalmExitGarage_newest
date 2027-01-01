const test = require('node:test');
const assert = require('node:assert/strict');
const {deliver} = require('../services/automaticEmail');

test('Brevo submits PDFs and status changes only to the intended recipient',async t=>{
  const recipient='test@example.invalid';
  const sender='shop@example.invalid';
  const env=process.env;
  process.env={...env,BREVO_API_KEY:'test',SHOP_EMAIL:sender,SHOP_REPLY_TO:sender};
  t.after(()=>{process.env=env;});
  const calls=[];
  t.mock.method(global,'fetch',async (url,options)=>{
    calls.push({url,...JSON.parse(options.body)});
    return new Response(JSON.stringify({messageId:'example'}),{status:201});
  });
  let event, sentTo=recipient;
  const db={pool:{async query(sql) {
    if (sql.includes('RETURNING *')) return {rows:[{auto_event:event,work_order_id:7,recipient:sentTo,
      provider:'Brevo',subject:'Example',created_at:new Date()}]};
    if (sql.includes('FROM shop_email_settings')) return {rows:[{provider:'Brevo',enabled:true,sender,reply_to:sender}]};
    if (sql.includes('FROM work_orders')) return {rows:[{work_order_id:7,status:event==='signed'?'approved':event,
      created_at:new Date(),notes:'internal only',total_cents:1000,tax_rate:0,tax_cents:0,subtotal_cents:1000,
      signed_copy:{customer:'Example',email:recipient,vehicle:'Car',items:[]}}]};
    assert.match(sql,/SET state/);
    return {rows:[]};
  }}};
  for (event of ['signed','in_progress','completed','cancelled']) {
    assert.equal((await deliver(db,7)).email_state,'accepted');
  }
  assert.equal(calls.length,4);
  assert(calls.every(c=>c.url==='https://api.brevo.com/v3/smtp/email' && c.to[0].email===recipient && c.replyTo.email===sender));
  assert(!JSON.stringify(calls).includes('internal only'));
  assert.equal(Buffer.from(calls[0].attachment[0].content,'base64').subarray(0,5).toString(),'%PDF-');
  assert.match(calls[2].attachment[0].name,/Service-Receipt/);
  assert.equal(calls[1].attachment,undefined);
  assert.equal(calls[3].attachment,undefined);
  sentTo='changed@example.invalid';
  event='completed';
  assert.equal((await deliver(db,7)).email_state,'declined');
  assert.equal(calls.length,4);
});
