'use strict';

/*
 * POST /api/waitlist
 * Validates a signup and delivers it through api/_mail.js: email to contact@samertall.com when RESEND_API_KEY is set,
 * otherwise a webhook (WAITLIST_WEBHOOK_URL). With neither configured the request is accepted but not stored, and the
 * response says so ({ ok: true, stored: false }), so the page never claims a signup was saved when it was not.
 */

const { EMAIL, limited, readRequest, clientIp, deliver } = require('./_mail.js');

const OS = new Set(['mac', 'win', 'both']);
const PLANS = new Set(['starter', 'pro', 'team']);
module.exports = async function handler(req, res) {
  const body = readRequest(req, res);
  if (!body) return;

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

  if (limited(clientIp(req), 5)) {
    return res.status(429).json({ ok: false, error: 'Too many tries. Wait a minute and try again.' });
  }

  try {
    const out = await deliver({
      subject: '[Tandem] Waitlist signup (' + plan + ', ' + os + ')',
      replyTo: email,
      fields: [['Type', 'Waitlist signup'], ['Email', email], ['Computer', os], ['Plan', plan]],
      source: 'waitlist'
    });
    return res.status(out.delivered ? 200 : 202).json({ ok: true, stored: out.delivered });
  } catch (e) {
    console.error('waitlist delivery failed:', e.message);
    return res.status(502).json({ ok: false, error: 'We could not save your email. Try again in a minute.' });
  }
};
