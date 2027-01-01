import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './CustomerEmail.css';

async function request(path, data) {
  const response = await fetch('/api/email/' + path, data ? {
    method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data)
  } : {cache:'no-store'});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Check the connection and reopen email.');
  return result;
}

export function MailSettings() {
  const [config, setConfig] = useState(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { request('status').then(setConfig).catch(() => setNotice('Unable to check email setup.')); }, []);
  async function toggle() {
    const enabled = !config.automatic;
    if (enabled && !window.confirm('Email customers when work is approved, signed, started, completed or cancelled? Only future changes will send email.')) return;
    setBusy(true);
    try {
      setConfig(await request('automatic',{enabled}));
      setNotice(enabled?'Automatic customer emails are on.':'Automatic customer emails are off.');
    } catch (err) { setNotice(err.message); }
    finally { setBusy(false); }
  }
  async function test() {
    setBusy(true);
    try { setNotice((await request('test', {})).message); }
    catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }
  return <section className="shop-mail">
    <h3>Customer email</h3>
    {config && (config.configured ? <>
      <strong>Automatic emails are {config.automatic?'on':'off'} · {config.provider}</strong>
      <p>From {config.sender} · Replies go to {config.replyTo}</p>
      <div className="mail-actions">
        <button type="button" disabled={busy} onClick={test}>Send test to shop</button>
        <button type="button" className="primary" disabled={busy} onClick={toggle}>
          Turn {config.automatic?'off':'on'} automatic emails
        </button>
      </div>
    </> : <>
      <strong>Automatic emails are off. Connect a sender to turn them on.</strong>
      <p>Open a work order, choose Email customer and review the message. Open the draft in your email app and press Send there.</p>
      <details><summary>Set up direct sending</summary>
        <p>Verify the shop inbox with Brevo. Have the site administrator add BREVO_API_KEY and SHOP_EMAIL privately in Render. After deployment, send a test here.</p>
      </details>
    </>)}
    <p>When enabled, customers get a PDF when work is approved or signed, an update when repairs start or are cancelled, and an itemized receipt when work is complete. Draft estimates stay private.</p>
    <div role="status">{notice}</div>
  </section>;
}

const states = {accepted:'Accepted by provider', declined:'Not sent', pending:'Submitting', unknown:'Unconfirmed'};
export default function CustomerEmail({id, initialKind='document', close}) {
  const dialog = useRef(null);
  const [kind, setKind] = useState(initialKind);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [revision, refresh] = useState(0);
  const path = 'orders/' + id + '/' + kind;
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    let current = true;
    setDraft(null);
    request(path).then(value => { if (current) setDraft(value); })
      .catch(err => { if (current) setNotice(err.message); });
    return () => { current = false; };
  }, [path,revision]);

  async function submit() {
    if (!window.confirm('Send “' + draft.subject + '” to ' + draft.to + '?')) return;
    setBusy(true);
    try {
      const {state} = await request(path, {key:draft.key});
      setNotice(state === 'accepted' ? 'Accepted for sending. Delivery is still unconfirmed.' :
        state === 'declined' ? 'Provider declined the email. Check sender setup or open a draft instead.' :
        'Send unconfirmed. Check the provider’s activity before retrying.');
    } catch (err) { setNotice(err.message + ' Check history before retrying.'); }
    finally { refresh(v => v + 1); setBusy(false); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(draft.text); setNotice('Message copied. Paste it into your email app.'); }
    catch { setNotice('Select the message below and copy it manually.'); }
  }
  const link = draft?.valid && 'mailto:' + encodeURIComponent(draft.to).replace('%40','@') +
    '?subject=' + encodeURIComponent(draft.subject) + '&body=' + encodeURIComponent(draft.text.replaceAll('\n','\r\n'));
  const repeated = draft?.history.some(row => row.subject === draft.subject && row.recipient === draft.to && row.state !== 'declined');
  return createPortal(<dialog className="shop-mail" ref={dialog} aria-label="Email customer"
    onCancel={event => { event.preventDefault(); if (!busy) close(); }}>
    <div className="mail-actions"><h3>Email customer</h3><button disabled={busy} onClick={close}>Close</button></div>
    <div role="status">{notice || (!draft && 'Loading preview…')}</div>
    {draft && <>
      <div className="mail-actions">{Object.entries(draft.options).map(([key,label]) =>
        <button key={key} disabled={busy} aria-pressed={kind === key}
          onClick={() => { setKind(key); setNotice(''); }}>{label}</button>)}</div>
      <p>To <strong>{draft.valid ? draft.to : 'Update the customer’s email address first'}</strong></p>
      <strong>{draft.subject}</strong>
      {draft.pdf && <p>{draft.config.configured?'Direct sending includes a PDF. ':''}For an email draft, attach the downloaded PDF yourself.</p>}
      <pre>{draft.text}</pre>
      {draft.config.configured && draft.valid ?
        <p>Sending from {draft.config.sender} · Replies go to {draft.config.replyTo}</p> :
        <p>Open a draft, then press Send in your email app. If it doesn’t open, copy the message instead.</p>}
      {repeated && <p>Check recent activity before sending another copy.</p>}
      <div className="mail-actions">
        {draft.config.configured && draft.valid && <button className="primary" disabled={busy || draft.history[0]?.state === 'pending'}
          onClick={submit}>{busy ? 'Sending…' : repeated ? 'Send another copy' : 'Send email'}</button>}
        {link && link.length < 1800 && !busy && <a href={link}>Open email draft</a>}
        <button disabled={busy} onClick={copy}>Copy message</button>
      </div>
      {link && link.length >= 1800 && <p>This message is long. Copy it into your email app to keep every line.</p>}
      {draft.history.length > 0 && <><h4>Recent direct emails</h4>
        {draft.history.map(row => <p key={row.id}>{row.auto_event && 'Automatic · '}{row.subject} · {row.recipient}<br/>
          <strong>{states[row.state]}</strong> · {row.provider} · {new Date(row.created_at).toLocaleString()}</p>)}</>}
    </>}
  </dialog>, document.body);
}

export function emailNotice(state) {
  if (state==='accepted') return 'Email accepted for sending. Delivery is not yet confirmed.';
  if (state==='declined') return 'Saved, but email was not sent. Check the address and email settings.';
  if (state) return 'Saved. Email is unconfirmed. Check Email customer and the provider before retrying.';
  return '';
}
