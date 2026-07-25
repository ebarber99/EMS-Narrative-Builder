# Narrative Assist

A click-to-build EMS narrative tool. The narrative is 10 section blocks, always in the
same order: Dispatch → Arrival & Presentation → History of Event & Complaint → Initial
Assessment → Vitals & Monitoring → Treatments → Extrication & Movement → Reassessment &
Transport → Hospital Notification → Arrival & Transfer of Care.

## What's in here
- `index.html`, `style.css`, `app.js` — the site itself. All data (run data, section
  text, teach-me rules, style examples, archive) is saved in your browser's local
  storage, per device.
- `netlify/functions/draft.js` — expands shorthand notes into a full narrative using the
  Anthropic API.
- `netlify/functions/review.js` — reviews a finished narrative against your teach-me
  rules and a standard completeness checklist, returning specific gaps as questions.
- `netlify/functions/reorganize.js` — powers the "Reorganize sections" button: relocates
  existing sentences into their correct section, never rewords or drops anything, and
  flags anything ambiguous instead of guessing.
- `netlify.toml` — Netlify config.

All three functions run server-side so your API key is never exposed in the browser.

## How it works

**Each tab builds one section, not the whole narrative.** Toggle buttons, dropdowns, and
short text fields assemble a live preview at the bottom of the tab. Buttons are true
on/off toggles — click again to deselect — so nothing duplicates from a stray second
click. When you're happy with the preview, **Insert/Update this section** writes it into
that section's block. Clicking Insert/Update again on the same tab *replaces* that
section's block rather than adding a second copy; if the block looks like you've hand-
edited it since the last auto-generation, you'll get a confirmation before it's
overwritten.

**Auto-pull.** Responding units, mutual aid company, and hospital/facility name are
captured once (on Dispatch, Reassessment, Notification, or Disposition — whichever you
fill in first) and offered back everywhere else that references them, shown at the top
of the page in the run-data strip.

**Repeatable entries.** A few builders (unit actions on arrival, reported history,
treatments given) let you click **Add** more than once — each addition becomes its own
line item you can remove individually, and they all combine into that section's
paragraph in order.

**Manual entry.** Every tab has a "type your own sentence" box that appends directly to
that section — the button system is a shortcut, not a requirement. You can also just
type straight into any section block in the Narrative panel on the right; it's a normal
editable text box.

**Draft with AI.** Turns shorthand notes into prose in a separate scratch area — it does
not auto-insert into your sections. Copy the pieces you want into the right section
blocks by hand, so nothing lands somewhere you didn't choose.

**Reorganize sections.** For text that's landed in the wrong place (hand-typed edits, or
pasted-in AI drafts), this relocates existing sentences to their correct section —
copying them verbatim, never rewording — and shows you a before/after per section to
approve individually or all at once. Anything genuinely ambiguous (conflicting or
duplicate-seeming sentences) is listed separately rather than moved automatically.

**Review before submitting.** Checks the full narrative against a standard EMS
completeness checklist plus your teach-me rules. Nothing is inserted automatically —
each gap is a short question with a field for your answer, a section picker for where it
should go, and an **Add** button.

**Archive.** Save a finished report with a label, browse past ones, reload, or delete.
Stored locally in your browser only.

**Toasts instead of pop-ups.** Clicking "Add" or "Insert/Update" without filling in the
required fields shows a brief message near the bottom of the screen that fades on its
own — no extra tap to dismiss, since that would work against reducing clicks overall.

**Scene type + scene-specific sub-location (Tab 2).** Pick where the incident happened
(private residence, street/roadway, workplace, health care office, and a long tail via
dropdown), and the room/area options that follow change to match — a residence offers
"kitchen/bedroom," a roadway offers "travel lane/shoulder," and so on.

**Motor vehicle collision block (Tab 2).** Toggle "This is a motor vehicle collision" to
reveal vehicles involved, pt's role, vehicle type, restraint, ejection-or-extrication
details, damage/airbags/intrusion/entrapment, estimated speed, and a free "paint the
picture" box for anything else — deliberately allowed to overlap with Assessment
findings, since that's how a scene size-up narrative is meant to read.

**Head-to-toe Assessment (Tab 4).** Skin (color/moisture/temperature + a PWD one-click
preset), Head/Face and Speech & Neuro Screen (each with a "normal" preset plus
multi-select findings), Eyes (independent left/right pupil size and reactivity, PERRLA
preset, auto-collapses to one clause when both sides match). Remaining regions (Neck,
Chest/Lungs, Cardiac, Abdomen, Back, Extremities, Perfusion, Neuro, General) still use
simple normal-finding toggles as placeholders for a later detail pass.

**Chest pain follow-up (Tab 3).** One combined sentence covering radiation, pain scale,
onset, duration-or-since-time, and relief-with-which-medication, matching the way you'd
actually write it rather than several short separate sentences.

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

- ⚙ → **Teach me**: your explicit rules — add, remove, edit by deleting and re-adding.
- ⚙ → **Style examples**: paste past narratives so AI drafting matches your voice.
- 🗂 **Archive**: browse, reload, or delete saved reports.
- The button/dropdown wording for each tab now lives directly in `app.js` (in the
  `SECTION_DEFS` object) rather than an in-app editor, since each tab's layout is custom-
  built rather than generated from a generic template list. Ask for wording or option
  changes and they'll be edited directly in code — that's the "later pass" already
  flagged as still open for several tabs.

## A note on patient data

Avoid entering real patient identifiers into the shorthand notes, the AI review/drafting
fields, or the archive. All local data (including the archive) sits unencrypted in this
browser's storage — treat it as a working scratchpad, not a secure record, and confirm
this tool fits your department's policy on third-party software before using it with real
PHI. De-identify notes if you're unsure, and clear archive entries once a report is filed
in your actual PCR system.
