const { createHash } = require('node:crypto');
const mail = require('./emailService');
const money = cents => '$' + (Number(cents) / 100).toFixed(2);
const messages = {
  estimate: ['Estimate ready', 'Your estimate is ready. Please contact us to discuss the work before we begin.'],
  approved: ['Work approved', 'We’ve recorded approval for your repair.'],
  in_progress: ['Repair started', 'We’ve started work on your vehicle. We’ll let you know when it’s ready.'],
  completed: ['Ready for pickup', 'Your vehicle is ready for pickup. Please contact us to arrange collection.'],
  cancelled: ['Work order cancelled', 'This work order has been cancelled. Please contact us if you have any questions.']
};

async function preview(db, id, kind) {
  const { rows: [order] } = await db.pool.query(`
    SELECT w.*, c.first_name, c.email, concat_ws(' ',v.year,v.make,v.model) AS vehicle
    FROM work_orders w JOIN customers c USING(customer_id) JOIN vehicles v ON v.vehicle_id=w.vehicle_id
    WHERE w.work_order_id=$1`, [id]);
  if (!order) return null;
  const { rows: history } = await db.pool.query(`
    SELECT id, subject, recipient, provider, created_at,
      CASE WHEN state='pending' AND created_at < now()-interval '1 minute' THEN 'unknown' ELSE state END AS state
    FROM customer_email_log WHERE work_order_id=$1 ORDER BY id DESC LIMIT 5`, [id]);
  const config = mail.settings();
  const [update, intro] = messages[order.status];
  const document = order.status === 'estimate' ? 'Estimate' :
    order.status === 'completed' ? 'Service receipt' : 'Work order copy';
  const options = { document, update };
  const title = options[kind];
  const date = new Date(order.completed_at || order.created_at).toLocaleDateString('en-US',
    { timeZone: 'America/Los_Angeles', month: 'short', day: 'numeric', year: 'numeric' });
  const lines = ['Hello ' + order.first_name + ',', '',
    kind === 'update' || order.status === 'cancelled' ? intro : 'Here is your ' + document.toLowerCase() + '.',
    '', order.vehicle, 'Work order #' + id + ' · ' + date];
  if (kind === 'document') {
    const { rows } = await db.pool.query(`
      SELECT 1 AS position, wp.id, concat_ws(' ',p.brand,p.item,p.part_number) AS label, wp.quantity, wp.cost_cents
      FROM work_order_parts wp JOIN parts p USING(part_id) WHERE wp.work_order_id=$1
      UNION ALL
      SELECT 2, wl.id, l.labor_name, wl.quantity, wl.cost_cents
      FROM work_order_labor wl JOIN labor l USING(labor_id) WHERE wl.work_order_id=$1 ORDER BY 1,2`, [id]);
    for (const [section, name] of [[1,'PARTS'],[2,'LABOR']]) {
      const items = rows.filter(row => row.position === section);
      if (items.length) lines.push('',name);
      for (const row of items) lines.push(row.label + ' · ' + Number(row.quantity) + ' × ' +
        money(row.cost_cents) + ' = ' + money(Math.round(row.quantity * row.cost_cents)));
    }
    lines.push('', 'Subtotal  ' + money(order.subtotal_cents), 'Sales tax  ' + money(order.tax_cents),
      'Total  ' + money(order.total_cents), '', 'This summary does not confirm payment.');
  }
  lines.push('', 'Thank you,', 'DH MotorWorks');
  const message = { to: order.email.trim(), subject: title + ' · DH MotorWorks #' + id, text: lines.join('\n') };
  const key = createHash('sha256').update(JSON.stringify([message, config, order.status, history[0]?.id])).digest('hex');
  return { ...message, key, history, options, config, valid: mail.valid(message.to) };
}

module.exports = function register(app, db) {
  app.get('/api/email/status', (req,res) => res.json(mail.settings()));
  app.post('/api/email/test', async (req,res) => {
    const { configured, replyTo } = mail.settings();
    if (!configured) return res.status(409).json({error:'Direct sending is off.'});
    try {
      await mail.sendEmail({ to:replyTo, subject:'DH MotorWorks email check', text:'Your shop email test reached this inbox.' });
      res.json({message:'Test submitted. Check the shop inbox and spam folder.'});
    } catch { res.status(502).json({error:'Test could not be confirmed. Check the email provider’s activity log and sender settings.'}); }
  });

  const route = '/api/email/orders/:id([0-9]+)/:kind(document|update)';
  app.route(route).get(handle).post(handle);
  async function handle(req,res) {
    const { id, kind } = req.params;
    try {
      const draft = await preview(db,id,kind);
      if (!draft) return res.status(404).json({error:'Order not found.'});
      if (req.method === 'GET') return res.json(draft);
      if (req.method !== 'POST') return res.sendStatus(405);
      if (!draft.config.configured || !draft.valid) return res.status(409).json({error:'Check the customer address and email setup.'});
      if (draft.key !== req.body?.key || draft.history[0]?.state === 'pending')
        return res.status(409).json({error:'This preview changed or a send is underway. Reopen the message to check history.'});
      const { rows: [entry] } = await db.pool.query(`
        INSERT INTO customer_email_log(work_order_id,subject,recipient,provider,preview_key,state)
        VALUES ($1,$2,$3,$4,$5,'pending') ON CONFLICT DO NOTHING RETURNING id`,
        [id,draft.subject,draft.to,draft.config.provider,draft.key]);
      if (!entry) return res.status(409).json({error:'Already submitted. Check history.'});
      let state, providerId;
      try {
        providerId = await mail.sendEmail(draft);
        state = 'accepted';
      } catch (err) { state = err.declined ? 'declined' : 'unknown'; }
      await db.pool.query('UPDATE customer_email_log SET state=$1,provider_id=$2 WHERE id=$3',[state,providerId,entry.id]);
      res.json({state});
    } catch {
      res.status(500).json({error:'Could not confirm email activity. Check history before retrying.'});
    }
  }
};
