# Narrative Assist

A click-to-build EMS narrative tool, structured around your 11-step narrative order:
Dispatch → Arrival & Presentation → History of Event → Complaint & Medical History →
Initial Assessment → Vitals & Monitoring → Treatments → Extrication & Movement →
Reassessment & Transport → Hospital Notification → Arrival & Transfer of Care.

## What's in here
- `index.html`, `style.css`, `app.js` — the site itself. All data (templates, teach-me
  rules, style examples, archive, current draft) is saved in your browser's local
  storage, per device.
- `netlify/functions/draft.js` — serverless function that expands shorthand notes into
  a full narrative using the Anthropic API. Runs server-side so your API key is never
  exposed in the browser.
- `netlify/functions/review.js` — serverless function that reviews a finished narrative
  against your teach-me rules and a standard completeness checklist, returning specific
  gaps as questions (never auto-inserted facts).
- `netlify.toml` — Netlify config.

## Features

**Click-to-build templates.** Each of the 11 sections has fill-in-the-blank sentences —
click buttons, pick from dropdowns, or type short values — that assemble and insert into
your draft. Multi-field templates (like IV gauge + site, or ECG rhythm + rate) need a
final "Insert" click; single-button and zero-field "quick phrase" templates insert
immediately on click. Every section also has a plain "type your own sentence" box as an
escape hatch.

**Teach me.** Settings → Teach me. Explicit rules you write yourself, stored and shown
back exactly as typed — never reworded or summarized by the app. These are sent as hard
constraints to both the AI drafting and review features. Seeded with the rule set you
provided; edit or delete freely.

**Draft narrative with AI.** Turns shorthand notes into full prose, following your
teach-me rules and matching the phrasing/structure of your saved style examples. Only
uses facts you actually typed.

**Review before submitting.** Checks your draft against a standard EMS completeness
checklist (missing vitals, pain scores, med dose/route/response, extrication/transfer
method, notification details, clarity issues, etc.) plus your teach-me rules. Nothing is
inserted automatically — each gap shows up as a short question with a field for your
answer and an **Add** button, so only facts you supply make it into the narrative. If
nothing's missing, it says so plainly.

**Archive.** Save a finished narrative with a label, browse past reports, reload one back
into the draft, or delete it. Stored locally in your browser only.

## Deploying to Netlify

1. **Get an Anthropic API key** (only needed for "Draft narrative with AI" and "Review
   narrative" — the click-to-build templates work with no key at all):
   - Go to [console.anthropic.com](https://console.anthropic.com), sign in, generate an
     API key. This is billed separately from any Claude.ai subscription — API usage is
     pay-as-you-go.

2. **Push this folder to a GitHub repo** (or skip to step 3b for a no-git option).

3a. **Deploy via Git (recommended):**
   - In Netlify: **Add new site → Import an existing project** → connect your repo.
   - Build settings: leave build command blank, publish directory `.` (already set in
     `netlify.toml`).
   - After the first deploy, go to **Site configuration → Environment variables** and add
     `ANTHROPIC_API_KEY` = your key from step 1.
   - Redeploy (Netlify → Deploys → Trigger deploy) so the functions pick up the variable.

3b. **Deploy via drag-and-drop (no git):**
   - In Netlify: **Add new site → Deploy manually**, drag the whole project folder in.
   - Add the `ANTHROPIC_API_KEY` environment variable as above, then trigger a redeploy.

4. Visit your new `*.netlify.app` URL. Add a custom domain later under
   **Domain management** if you want one.

## Testing locally (optional)

With Node.js and the Netlify CLI:
```
npm install -g netlify-cli
netlify dev
```
Create a `.env` file in this folder with `ANTHROPIC_API_KEY=sk-ant-...` — don't commit it.

## Customizing

- ⚙ → **Templates**: add new click-to-fill sentences to any section — pick a section,
  write the sentence with `{fieldKey}` placeholders, add fields one at a time. Leave
  fields empty to create a one-click quick phrase instead.
- ⚙ → **Teach me**: your explicit rules — add, remove, edit by deleting and re-adding.
- ⚙ → **Style examples**: paste past narratives so AI drafting matches your voice.
- 🗂 **Archive**: browse, reload, or delete saved reports.

## A note on patient data

Avoid entering real patient identifiers into the shorthand notes, the AI review/drafting
fields, or the archive. All local data (including the archive) sits unencrypted in this
browser's storage — treat it as a working scratchpad, not a secure record, and confirm
this tool fits your department's policy on third-party software before using it with real
PHI. De-identify notes if you're unsure, and clear archive entries once a report is filed
in your actual PCR system.
