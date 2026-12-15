'use strict';

/*
 * Shared helpers for the form endpoints. Files that start with an underscore are not served as functions.
 *
 * Delivery order for every message:
 *   1. RESEND_API_KEY set  -> email through Resend to CONTACT_TO (default contact@samertall.com).
 *   2. CONTACT_WEBHOOK_URL (or WAITLIST_WEBHOOK_URL) set -> POST the message as JSON.
 *   3. Neither set -> nothing is stored, and the endpoint says so, so the page never claims a message was sent.
 * Message contents and addresses are never written to the function logs.
 */

const TO_DEFAULT = 'contact@samertall.com';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const hits = new Map();
function limited(ip, max = 5) {
  const now = Date.now();
  const windowMs = 60 * 1000;
  const recent = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 500) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  }
  return recent.length > max;
}

/** Common request checks. Returns the parsed body, or null after sending an error response. */
function readRequest(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ ok: false, error: 'Method not allowed.' });
    return null;
  }
  const origin = req.headers.origin;
  if (origin) {
    let same = false;
    try { same = new URL(origin).host === req.headers.host; } catch (e) { same = false; }
    if (!same) { res.status(403).json({ ok: false, error: 'Request not allowed.' }); return null; }
  }
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { body = null; }
  }
  if (!body || typeof body !== 'object') {
    res.status(400).json({ ok: false, error: 'Send the form again.' });
    return null;
  }
  return body;
}

function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
}

/** Single-line text with control characters removed and a length cap. */
function line(v, max) {
  return typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

/** Multi-line text with control characters (except newlines) removed and a length cap. */
function text(v, max) {
  return typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').replace(/\r\n?/g, '\n').trim().slice(0, max) : '';
}

/**
 * Deliver a message. fields is an ordered list of [label, value] pairs.
 * Returns { delivered: boolean, via: 'email' | 'webhook' | 'none' } and throws when a configured channel fails.
 */
async function deliver({ subject, replyTo, fields, source }) {
  const to = process.env.CONTACT_TO || TO_DEFAULT;
  const key = process.env.RESEND_API_KEY;
  const hook = process.env.CONTACT_WEBHOOK_URL || process.env.WAITLIST_WEBHOOK_URL;
  const body = fields.filter(([, v]) => v).map(([k, v]) => k + ': ' + v).join('\n');

  if (key) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM || 'Tandem site <onboarding@resend.dev>',
        to: [to],
        reply_to: replyTo,
        subject: line(subject, 200),
        text: body + '\n\n--\nSent from the Tandem website (' + source + ').'
      }),
      signal: AbortSignal.timeout(10000)
    });
    if (!r.ok) throw new Error('email provider responded ' + r.status);
    return { delivered: true, via: 'email' };
  }

  if (hook) {
    const payload = { source: 'tandem-site:' + source, to, subject, createdAt: new Date().toISOString() };
    fields.forEach(([k, v]) => { payload[k.toLowerCase().replace(/[^a-z0-9]+/g, '_')] = v; });
    const r = await fetch(hook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000)
    });
    if (!r.ok) throw new Error('webhook responded ' + r.status);
    return { delivered: true, via: 'webhook' };
  }

  return { delivered: false, via: 'none' };
}

module.exports = { EMAIL, TO_DEFAULT, limited, readRequest, clientIp, line, text, deliver };
