# Tandem site

Marketing site for **Tandem**, an AI agent that does tasks in your apps on Windows and macOS.
Static HTML, CSS and JavaScript with one Vercel serverless function. No build step, no dependencies.

## What is in it

- A scripted desktop demo that switches between macOS and Windows and runs four tasks (files, invoices to a spreadsheet, calendar and chat, system settings). It has pause, speed, take over and undo controls.
- Permission switches that change what the demo is allowed to do.
- A plan preview that turns any typed task into steps and marks the ones that need approval. It is rule based and calls no model.
- Role tabs, a "why not a macro" comparison, pricing with a monthly and yearly toggle, an FAQ and a waitlist form.
- Light and dark themes, keyboard and screen reader support, reduced-motion support, phone layout.
- SEO and sharing: canonical URLs, Open Graph and Twitter cards, JSON-LD (software application and FAQ), sitemap, robots, share image, icons.
- Security headers including a strict Content Security Policy (`vercel.json`).

## Run it

```
npm run dev      # http://localhost:3000, with the same headers as production and a working /api/waitlist
npm run check    # links, anchors, CSP-safe markup, FAQ matches structured data
```

## Deploy

Vercel serves the repo root. Pushing to `main` deploys to production.

1. Set the public URL once you know it, then commit:
   `npm run set-url -- https://your-domain.com`
2. Optional, to store waitlist signups: add `WAITLIST_WEBHOOK_URL` in Vercel under Project Settings, Environment Variables. The function posts `{ email, os, plan, source, createdAt }` as JSON to it. Zapier, Make, Slack, Formspree and Google Apps Script webhooks all work. Without it the form says plainly that nothing was saved.
3. Optional: add your domain under Project Settings, Domains.

## Before you launch

The copy describes a product. Check each of these against what you actually ship.

- [ ] Product claims: what leaves the computer, offline support, Windows administrator behaviour, Esc-twice stop, the undo log.
- [ ] Pricing, plan limits, "cancel any time" and "no card for Starter".
- [ ] System requirements (Windows 10 and 11, macOS 13 or later).
- [ ] Name and trademark search for "Tandem" in your category and markets.
- [ ] Legal pages in `privacy.html` and `terms.html` are plain-language starting points. Have a lawyer review them and add a real contact email.
- [ ] The privacy page says no analytics and no cookies. Update it if you add either.
- [ ] Add `RESEND_API_KEY` in Vercel (and verify your domain with Resend, then set `CONTACT_FROM`) so every form reaches contact@samertall.com. Until then the forms say nothing was sent.
- [ ] Waitlist storage: set `WAITLIST_WEBHOOK_URL` and submit a test signup.

## Files

```
index.html            home page
privacy.html          privacy policy
terms.html            terms of use
404.html              not found page
api/waitlist.js       POST /api/waitlist
assets/css/styles.css all styles
assets/js/demo.js     desktop simulation
assets/js/site.js     theme, menu, tabs, pricing, plan preview, form
assets/js/theme.js    sets the saved theme before first paint
design/og.html        source for assets/og.png
scripts/              dev server, checks, set-url
vercel.json           headers and clean URLs
```

To regenerate the share image, open `design/og.html` at 1200 by 630 and screenshot it to `assets/og.png`.


## Forms and email

All forms post to the functions in `api/`. Delivery order (see `api/_mail.js`):

1. `RESEND_API_KEY` set: email via Resend to `CONTACT_TO` (default `contact@samertall.com`). Set `CONTACT_FROM` to an address on a domain you verified with Resend. The default sender `onboarding@resend.dev` only delivers to the Resend account owner's own address.
2. `CONTACT_WEBHOOK_URL` or `WAITLIST_WEBHOOK_URL` set: the message is POSTed as JSON.
3. Neither set: nothing is sent, the API answers 202, and the page tells the visitor and offers a mail link.

Endpoints: `POST /api/waitlist` and `POST /api/contact` (kinds: contact, support, press, partner, investor).
