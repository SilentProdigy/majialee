# MajiaLee.com — Node.js website

A source-based conversion of the supplied `MajiaLee.com Website Layout.html` into a conventional server-rendered multi-page website. No design-export runtime, iframe, React runtime, or npm dependencies are required. All eight unique original images are retained as local assets. Original page text and desktop inline layout values are preserved. Inter is loaded through Google Fonts; Source Serif 4 uses the original remote font-face declarations. Internet access is needed for those fonts.

## Run locally

Requires Node.js 22 or later.

```bash
npm install
cp .env.example .env
npm start
```

On Windows PowerShell, use `Copy-Item .env.example .env` in place of `cp`. Open http://localhost:3000. Use `npm run dev` to restart automatically when server code changes. `npm test` runs the automated tests.

## Pages and routing

| Route | Purpose |
| --- | --- |
| `/` | Home (includes Book, About, and Subscribe sections) |
| `/inquiry` | A Lion in a Cage and original research response form |
| `/talks-events` | Upcoming and previous talks and events |
| `/book-preview` | Original Substack publication mockup (reference only) |

Legacy `.dc.html` URLs redirect to the new routes. The homepage's “All posts on Substack” link now leads to the real publication URL already supplied in the original footer. The Book/About navigation on secondary pages points to the corresponding homepage sections. The secondary-page Subscribe buttons lead to the homepage form. No live Substack content, authentication, CMS, or event feed is implemented; the publication mockup remains a static reference.

## Configure Mailchimp

1. In Mailchimp, select or create the intended audience. Locate the audience ID under its settings.
2. Generate a Marketing API key from the account's API keys page. The suffix of the key (for example `us21`) identifies the data center.
3. Set these environment variables on your hosting provider or in the local `.env` file:

```dotenv
MAILCHIMP_API_KEY=your_api_key
MAILCHIMP_SERVER_PREFIX=us21
MAILCHIMP_AUDIENCE_ID=your_audience_id
```

`MAILCHIMP_SERVER_PREFIX` may be left blank when the key has the data-center suffix. Never commit `.env` or expose the API key in browser code. Keep audience merge fields compatible with email-only signup and configure the audience's opt-in confirmation email. If your audience requires additional fields or marketing permissions, adapt the server request and form before launch.

The original newsletter form posts to `POST /api/subscribe`. The server submits a new member with `status: pending`, so Mailchimp sends a confirmation email (double opt-in). Existing contacts are not overwritten or silently re-subscribed. The form reports errors, progress and confirmation instructions without redirecting away from the page. No simulated subscription success is returned if credentials are missing. To confirm a real integration, configure the keys, submit a controlled test email, verify the pending contact, confirm the email, and verify the subscribed status in Mailchimp.

API reference: https://mailchimp.com/developer/marketing/api/lists/members/create-member

## Inquiry and event launch configuration

The original inquiry form is retained, including its existing age/research consent statement. It is deliberately not connected to Mailchimp, and submissions are not accepted until an approved private data destination is configured. It can contain sensitive personal narratives. Set `INQUIRY_WEBHOOK_URL` and `INQUIRY_WEBHOOK_TOKEN` to a private HTTPS receiver that securely accepts the original fields and handles access, retention, privacy, deletion, and backups. The receiver should only return 2xx after durable acceptance. Before collecting responses, approve the research privacy notice, data handling and consent requirements with the site owner. Consent to research is not consent to marketing. No inquiry content is logged or stored by this Node server.

The source webinar registration URL was literally `[REGISTRATION LINK]`. Set `WEBINAR_REGISTRATION_URL` to the confirmed HTTPS destination. Until then the registration route returns a clear unavailable response.

## Deploy

Use a Node-capable web host. Set the start command to `npm start`, configure the environment variables in the host's secret manager, and connect the desired domain and HTTPS. For Replit, import the directory as a Node.js project and configure the same variables in Secrets. Use the host's assigned `PORT`. This is a persistent Node HTTP service, not a static-only deployment or a preconfigured Vercel serverless app. Rate limiting is basic and per-process; add host-level abuse controls and configure a trusted proxy strategy before a high-traffic launch.

## Verification and known differences

- Text extracted from each original page and the new equivalent page was compared programmatically; all four matched exactly before dynamic form messages.
- All original unique images were decoded and deduplicated without image edits.
- Six automated tests passed on Node 22, including page routing, missing configuration, validation, and mocked Mailchimp/inquiry integrations. No real Mailchimp audience was accessed.
- Chromium rendered the extracted static markup at 1280 px and verified all homepage images loaded; 390 px responsive checks found no horizontal document overflow on the four pages. Direct localhost navigation was blocked by the browser environment, so browser checks used intercepted static assets rather than the running HTTP endpoint. Google Fonts could not be verified in that isolated render; exact pixel parity is not claimed. Test the reference at the same viewport with fonts loaded before production sign-off.
- Mobile-specific CSS adds responsive safeguards. The original design board's artificial iframe heights and excess blank canvas are not forced on the real site. The original source has inconsistent references to four vs five inquiry questions; they remain unchanged to preserve supplied copy.
- Original mockup links requiring external content have been routed as documented; no fabricated webinar destination or live research storage has been added.
