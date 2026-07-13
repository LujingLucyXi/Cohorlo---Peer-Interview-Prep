# Cohorlo Project Guide

This is a static Netlify project. It hosts two distinct surfaces:

1. **The Phase 0 validation site** (`index.html`, `app.js`) — deliberately mocked; validates demand and collects waitlist emails.
2. **The real Practice Lab** (`lab.html`, `lab.js`, `questions/*.json`) — genuinely functional; runs Postgres in the browser via PGlite and grades correctness by result-set diff.

## Architecture

### Phase 0 surface (mocked, do not "make real" without explicit approval)

- `index.html` is the landing page and includes the Netlify Forms markup for `cohorlo-waitlist`.
- `app.js` is intentionally small and framework-free. It only controls demo interactions and the AJAX waitlist submission. The Practice, Design, and Mock sections on this page are deliberately mocked UI previews.

### Real Practice Lab (progressive enhancement — /lab)

- `lab.html` is the real Practice Lab. Linked from the landing nav as "Real Lab →".
- `lab.js` loads a question JSON, boots a PGlite Postgres instance in the browser (WASM), runs the user's SQL and the canonical SQL in separate fresh sandboxes, and grades by column-order + row-order + cell-value diff.
- `questions/*.json` is the question bank. One JSON per question: `prompt_markdown`, `schema_sql`, `seed_sql`, `starter_sql`, `canonical_sql`, `canonical_rationale_markdown`, tags, difficulty.

### Shared

- `style.css` owns all layout, visual system, responsive behavior, and component states. Both surfaces reuse it — `lab.html` layers only small in-file tweaks on top.
- `netlify.toml` publishes the repository root as the static site.

## Coding Conventions

- Keep both surfaces framework-free unless a requested feature clearly needs it. PGlite is loaded from `esm.sh` at request time; no build step required.
- Use Netlify Forms for lightweight lead capture instead of adding a custom function or database.
- Never move `/lab` back to a mock. If a change would make the lab less real (regex judges, hardcoded verdicts, deleted sandbox), flag it in the PR description and ask before merging.
- Never make `index.html`'s Practice / Design / Mock sections "real" without explicit approval — those are the Phase 0 validation surface, and their honesty label matters.
- Keep demo labels honest. Mocked sections say so; the Lab hero says "The Practice Lab is real."
- Prefer small, direct edits over introducing a frontend framework.

## Non-Obvious Decisions

- The waitlist form posts to `/` with `application/x-www-form-urlencoded` because this is a static HTML site and Netlify can process the form directly.
- No local persistence is used yet. Waitlist submissions are handled by Netlify Forms; Practice Lab attempts are ephemeral (Supabase persistence ships when auth ships).
- Grading in `lab.js` is deterministic (result-set diff). Efficiency, style, and edge-case commentary from Claude are deferred to Step 2 — a Netlify Function at `netlify/functions/judge.ts`. The `lab.js` verdict card already reserves a slot for that response.
- Adding a question = adding a JSON file under `questions/` and (temporarily) hardcoding its filename in `lab.js`. When the bank grows past a handful, wire a `questions/index.json` and a library page.
