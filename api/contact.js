'use strict';

/*
 * POST /api/contact
 * One endpoint for every form that is not the waitlist: general contact, partner applications, investor enquiries,
 * press and support. Every message goes to CONTACT_TO (default contact@samertall.com). See api/_mail.js for delivery.
 *
 * Responses: 200 { ok, delivered:true }, 202 { ok, delivered:false } when no delivery channel is configured,
 * 400 invalid input, 403 other origin, 405 wrong method, 429 too many tries, 502 delivery failed.
 */

const { EMAIL, limited, readRequest, clientIp, line, text, deliver } = require('./_mail.js');

const KINDS = {
  contact: 'General',
  partner: 'Partner application',
  investor: 'Investor enquiry',
  press: 'Press',
  support: 'Support'
};
const PARTNER_TYPES = new Set(['technology', 'channel', 'implementation', 'research', 'design']);
const INVESTOR_TYPES = new Set(['angel', 'vc', 'strategic', 'grant', 'other']);
const RANGES = new Set(['', 'under-50k', '50k-250k', '250k-1m', 'over-1m']);

module.exports = async function handler(req, res) {
  const body = readRequest(req, res);
  if (!body) return;

  // Honeypot: real people leave this hidden field empty.
  if (typeof body.company_site === 'string' && body.company_site.trim() !== '') {
    return res.status(200).json({ ok: true, delivered: false });
  }

  const kind = Object.prototype.hasOwnProperty.call(KINDS, body.kind) ? body.kind : 'contact';
  const name = line(body.name, 120);
  const email = line(body.email, 254).toLowerCase();
  const org = line(body.org, 160);
  const website = line(body.website, 200);
  const message = text(body.message, 4000);

  if (name.length < 2) return res.status(400).json({ ok: false, error: 'Enter your name.' });
  if (!EMAIL.test(email)) return res.status(400).json({ ok: false, error: 'Enter a valid email address.' });
  if (message.length < 10) return res.status(400).json({ ok: false, error: 'Write a few words about what you need.' });
  if (kind === 'partner' && !org) return res.status(400).json({ ok: false, error: 'Enter your company or organisation.' });

  const partnerType = PARTNER_TYPES.has(body.partnerType) ? body.partnerType : '';
  const investorType = INVESTOR_TYPES.has(body.investorType) ? body.investorType : '';
  const range = RANGES.has(body.range) ? body.range : '';

  if (limited(clientIp(req), 4)) {
    return res.status(429).json({ ok: false, error: 'Too many tries. Wait a minute and try again.' });
  }

  const fields = [
    ['Type', KINDS[kind]],
    ['Name', name],
    ['Email', email],
    ['Organisation', org],
    ['Website', website],
    ['Partner type', partnerType],
    ['Investor type', investorType],
    ['Typical cheque size', range],
    ['Message', '\n' + message]
  ];
  const subject = '[Tandem] ' + KINDS[kind] + ': ' + name + (org ? ' (' + org + ')' : '');

  try {
    const out = await deliver({ subject, replyTo: email, fields, source: kind });
    return res.status(out.delivered ? 200 : 202).json({ ok: true, delivered: out.delivered });
  } catch (e) {
    console.error('contact delivery failed:', e.message);
    return res.status(502).json({ ok: false, error: 'We could not send your message. Email contact@samertall.com directly.' });
  }
};
