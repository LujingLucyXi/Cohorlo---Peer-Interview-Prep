# Cohorlo V0

Cohorlo is a web-first waitlist and product validation site for a data, analytics, strategy, and product interview prep network. The page presents the Phase 0 product wedge: target-matched cohorts, a mock Practice Lab, peer and mentor pairing, a private proficiency rating, and an early-access waitlist.

## Key Technologies

- Static HTML, CSS, and vanilla JavaScript
- Netlify static hosting
- Netlify Forms for the early-access waitlist
- Google Fonts for the Cohorlo visual identity

## Run Locally

Open `index.html` in a browser from the project root. No build step is required.

For Netlify feature emulation, run the site with Netlify CLI on port 8889:

```bash
/opt/buildhome/node-deps/node_modules/.bin/netlify dev --port 8889
```

## Project Files

- `index.html` contains the landing page content and Netlify waitlist form.
- `style.css` defines the responsive visual system and component styles.
- `app.js` powers the Practice Lab demo, lobby mock interactions, and AJAX form submission.
- `netlify.toml` configures the static publish directory and baseline security headers.

