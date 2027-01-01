const mail = require('./emailService');
const paperwork = require('./paperwork');

const events = {
  signed: ['Signed work order', 'Your signed work order is attached.'],
  approved: ['Work order', 'Your approved work order is attached.'],
  in_progress: ['Repair started', 'We’ve started work on your vehicle. We’ll let you know when it’s ready.'],
  completed: ['Service receipt', 'Your vehicle is ready for pickup. Your itemized service receipt is attached. Please reply to arrange pickup.'],
  cancelled: ['Work order cancelled', 'This work order has been cancelled. Please reply if you have any questions.']
};

async function settings(client) {
  const config = mail.settings();
  const {rows:[row]} = await client.query('SELECT * FROM shop_email_settings WHERE id=1');
  return {...config, automatic:config.configured && row.enabled && row.sender===config.sender &&
    row.provider===config.provider && row.reply_to===config.replyTo};
}

function register(app,db) {
  app.get('/api/email/status',async(req,res,next)=>{
    try { res.json(await settings(db.pool)); } catch (error) { next(error); }
  });
  app.post('/api/email/automatic',async(req,res,next)=>{
    const {configured,sender,provider,replyTo} = mail.settings();
    const enabled = req.body?.enabled;
    if (typeof enabled!=='boolean') return res.status(400).json({error:'Choose on or off.'});
    if (enabled && !configured) return res.status(409).json({error:'Set up the sender first.'});
    try {
      await db.pool.query('UPDATE shop_email_settings SET enabled=$1,sender=$2,provider=$3,reply_to=$4 WHERE id=1',
        [enabled,sender,provider,replyTo]);
      res.json(await settings(db.pool));
    } catch (error) { next(error); }
  });
}

// Record each milestone once, in the same transaction as the work order.
async function queue(client,id,event) {
  if (!events[event] || !mail.settings().configured) return null;
  const config = await settings(client);
  if (!config.automatic) return null;
  const {rows:[entry]} = await client.query(`
    INSERT INTO customer_email_log(work_order_id,recipient,provider,subject,preview_key,state,auto_event)
    SELECT w.work_order_id,trim(c.email),$2,$3,$4,'pending',$5
    FROM work_orders w JOIN customers c USING(customer_id) WHERE w.work_order_id=$1
    ON CONFLICT(preview_key) DO NOTHING RETURNING id`,
    [id,config.provider,events[event][0]+' · DH MotorWorks #'+id,'auto:'+id+':'+event,event]);
  return entry?.id;
}

async function attachment(order) {
  const chunks = [];
  for await (const chunk of paperwork.render(order)) chunks.push(chunk);
  const type = order.status==='completed'?'Service-Receipt':'Work-Order';
  return {filename:'DH-MotorWorks-'+type+'-'+order.work_order_id+'.pdf',content:Buffer.concat(chunks).toString('base64')};
}

async function deliver(db,id) {
  if (!id) return {};
  try {
    const {rows:[row]} = await db.pool.query(`UPDATE customer_email_log SET claimed_at=now()
      WHERE id=$1 AND state='pending' AND auto_event IS NOT NULL AND claimed_at IS NULL RETURNING *`,[id]);
    if (!row) return {email_state:'pending'};
    let state='declined', providerId=null;
    const config = await settings(db.pool);
    const order = await paperwork.readOrder(db.pool,row.work_order_id);
    const event = row.auto_event;
    // Never redirect signed paperwork to an address changed since authorization.
    if (config.automatic && config.provider===row.provider && order?.status===(event==='signed'?'approved':event) &&
        mail.valid(row.recipient) && row.recipient===order.email.trim() &&
        Date.now()-new Date(row.created_at).getTime()<60*60*1000) {
      const document = event==='signed' || event==='approved' || event==='completed';
      const text = ['Hello '+order.customer+',','',events[event][1],'',order.vehicle,
        'Work order #'+order.work_order_id,
        ...(document?['Total  $'+(order.total_cents/100).toFixed(2),'This document does not confirm payment.']:[]),
        '','Thank you,','DH MotorWorks'].join('\n');
      const file = document ? await attachment(order) : undefined;
      try {
        providerId=await mail.sendEmail({to:row.recipient,subject:row.subject,text,attachment:file});
        state='accepted';
      } catch (err) { state=err.declined?'declined':'unknown'; }
    }
    await db.pool.query('UPDATE customer_email_log SET state=$1,provider_id=$2 WHERE id=$3',[state,providerId,id]);
    return {email_state:state,email_sent:state==='accepted'};
  } catch {
    // The work is already saved. An uncertain provider response must never trigger a duplicate send.
    console.error('Customer email could not be confirmed for log entry',id);
    return {email_state:'unknown',email_sent:false};
  }
}

async function recover(db) {
  const {rows}=await db.pool.query(`SELECT id FROM customer_email_log
    WHERE state='pending' AND auto_event IS NOT NULL AND claimed_at IS NULL ORDER BY id`);
  for (const row of rows) await deliver(db,row.id);
}

module.exports = {register,queue,deliver,recover,attachment};
