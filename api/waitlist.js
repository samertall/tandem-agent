'use strict';

/*
 * POST /api/waitlist
 * Validates a signup and forwards it to WAITLIST_WEBHOOK_URL (Zapier, Make, Slack, Formspree, a Google Apps Script, your own endpoint).
 * With no webhook configured the request is accepted but not stored, and the response says so ({ ok: true, stored: false }),
 * so the page never claims a signup was saved when it was not. Email addresses are never written to the function logs.
 */

const OS = new Set(['mac', 'win', 'both']);
const PLANS = new Set(['starter', 'pro', 'team']);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Best-effort rate limit, per function instance.
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const windowMs = 60 * 1000;
  const max = 5;
  const recent = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 500) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  }
  return recent.length > max;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  }

  const origin = req.headers.origin;
  if (origin) {
    let ok = false;
    try { ok = new URL(origin).host === req.headers.host; } catch (e) { ok = false; }
    if (!ok) return res.status(403).json({ ok: false, error: 'Request not allowed.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { body = null; }
  }
  if (!body || typeof body !== 'object') {
    return res.status(400).json({ ok: false, error: 'Send the form again.' });
  }

  // Honeypot: real people leave this hidden field empty.
  if (typeof body.company === 'string' && body.company.trim() !== '') {
    return res.status(200).json({ ok: true, stored: false });
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !EMAIL.test(email)) {
    return res.status(400).json({ ok: false, error: 'Enter a valid email address.' });
  }
  const os = OS.has(body.os) ? body.os : 'both';
  const plan = PLANS.has(body.plan) ? body.plan : 'pro';

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (limited(ip)) {
    return res.status(429).json({ ok: false, error: 'Too many tries. Wait a minute and try again.' });
  }

  const hook = process.env.WAITLIST_WEBHOOK_URL;
  if (!hook) return res.status(202).json({ ok: true, stored: false });

  try {
    const r = await fetch(hook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, os, plan, source: 'tandem-site', createdAt: new Date().toISOString() }),
      signal: AbortSignal.timeout(8000)
    });
    if (!r.ok) throw new Error('webhook responded ' + r.status);
    return res.status(200).json({ ok: true, stored: true });
  } catch (e) {
    console.error('waitlist webhook failed:', e.message);
    return res.status(502).json({ ok: false, error: 'We could not save your email. Try again in a minute.' });
  }
};
