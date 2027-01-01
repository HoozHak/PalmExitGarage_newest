const valid = value => typeof value === 'string' && value.length <= 254 &&
  /^[a-z0-9_+.'%-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(value);

function settings() {
  const { BREVO_API_KEY, RESEND_API_KEY, SHOP_EMAIL, SHOP_REPLY_TO } = process.env;
  const provider = BREVO_API_KEY ? 'Brevo' : RESEND_API_KEY ? 'Resend' : null;
  const replyTo = SHOP_REPLY_TO || SHOP_EMAIL;
  return { provider, configured: Boolean(provider && valid(SHOP_EMAIL) && valid(replyTo)),
    sender: SHOP_EMAIL || null, replyTo: replyTo || null };
}

function htmlFor(text) {
  const safe = text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  return `<div style="max-width:580px;margin:auto;font:16px/1.6 Arial,sans-serif;color:#202630">
    <div style="background:#17191c;border-bottom:5px solid #ffd329;color:white;padding:20px;font-size:23px"><b>DH MotorWorks</b></div>
    <div style="padding:20px;border:1px solid #ddd">${safe.replaceAll('\n','<br>')}</div></div>`;
}

async function sendEmail({ to, subject, text, html, attachment }) {
  const { provider, configured, sender, replyTo } = settings();
  if (!configured || !valid(to)) throw new Error('Check the sender and recipient addresses.');
  const brevo = provider === 'Brevo';
  const name = 'DH MotorWorks';
  const content = html || htmlFor(text);
  const payload = brevo ? {
    sender: { name, email: sender }, to: [{ email: to }], replyTo: { email: replyTo },
    subject, textContent: text, htmlContent: content
  } : {
    from: name + ' <' + sender + '>', to: [to], reply_to: replyTo, subject, text, html: content
  };
  if (attachment) {
    const {filename, content} = attachment;
    if (brevo) payload.attachment = [{name:filename,content}];
    else payload.attachments = [{filename,content}];
  }
  const response = await fetch(brevo ? 'https://api.brevo.com/v3/smtp/email' : 'https://api.resend.com/emails', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
    headers: { 'Content-Type': 'application/json', ...(brevo
      ? { 'api-key': process.env.BREVO_API_KEY }
      : { Authorization: 'Bearer ' + process.env.RESEND_API_KEY }) },
    body: JSON.stringify(payload)
  });
  if (response.status >= 400 && response.status < 500) {
    throw Object.assign(new Error('Provider declined the message.'), { declined: true });
  }
  if (!response.ok) throw new Error('Unconfirmed submission.');
  const data = await response.json();
  const id = brevo ? data.messageId : data.id;
  if (!id) throw new Error('Missing submission ID.');
  return id;
}
module.exports = { settings, valid, sendEmail };
