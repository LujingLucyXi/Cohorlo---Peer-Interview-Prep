# Cohorlo Project Guide

This is a static Netlify project for Cohorlo's Phase 0 validation site.

## Architecture

- `index.html` is the main page and includes the Netlify Forms markup for `cohorlo-waitlist`.
- `style.css` owns all layout, visual system, responsive behavior, and component states.
- `app.js` is intentionally small and framework-free. It only controls demo interactions and the AJAX waitlist submission.
- `netlify.toml` publishes the repository root as the static site.

## Coding Conventions

- Keep the project static unless a requested feature clearly needs server-side behavior.
- Use Netlify Forms for lightweight lead capture instead of adding a custom function or database.
- Preserve the Phase 0 scope: this site is for validation and waitlist collection, not the full app.
- Keep demo labels honest. The Practice Lab and Lobby are mocked UI previews, while the waitlist form submits for real through Netlify Forms.
- Prefer small, direct edits to the existing files over introducing a frontend framework.

## Non-Obvious Decisions

- The form posts to `/` with `application/x-www-form-urlencoded` because this is a static HTML site and Netlify can process the form directly.
- No local persistence is used. Waitlist submissions are handled by Netlify Forms.
- The attached product brief describes later database, AI, sandbox, and marketplace systems, but those are intentionally out of scope for this V0.

