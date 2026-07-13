/* Cohorlo Lab — the real Practice Lab.
   ─────────────────────────────────────────────────────────────
   Runs a real Postgres in the browser via PGlite (WASM).
   Grading is deterministic: execute the canonical SQL in a
   parallel sandbox and diff the result sets.

   Not yet: Claude-graded efficiency / style / edge-case notes.
   Those ship in Step 2 as a Netlify Function at /.netlify/functions/judge.

   Note: this file is intentionally separate from app.js so the
   Phase 0 mocked landing (index.html + app.js) stays untouched.
*/

import { PGlite } from "https://esm.sh/@electric-sql/pglite@0.2";

const QUESTION_URL = "questions/001-top-users-90d.json";

// ─── Element handles ───────────────────────────────────────
const $ = (id) => document.getElementById(id);
const bootStatus = $("boot-status");
const statusLine = $("status-line");
const editor = $("sql-editor");
const runBtn = $("run-btn");
const submitBtn = $("submit-btn");

// ─── Kick off question + database in parallel ─────────────
const questionPromise = fetch(QUESTION_URL).then((r) => {
  if (!r.ok) throw new Error(`Failed to load question: ${r.status}`);
  return r.json();
});

let bootDone = false;
const bootPromise = (async () => {
  const db = new PGlite();
  await db.query("SELECT 1;"); // force lazy init so first Run isn't cold
  bootDone = true;
  bootStatus.textContent =
    "✓ In-browser Postgres ready. Everything below runs locally.";
  statusLine.textContent = "Ready. Hit Run to execute; Submit to grade.";
  return db;
})();

let currentQuestion = null;
questionPromise
  .then((q) => {
    currentQuestion = q;
    hydrateQuestionUI(q);
  })
  .catch((err) => {
    console.error(err);
    bootStatus.textContent = "✗ Couldn't load the question. See console.";
  });

function hydrateQuestionUI(q) {
  $("q-title").textContent = q.title;
  $("q-style").textContent = q.company_style_tag
    ? `${cap(q.company_style_tag)}-style`
    : "Preset";
  $("q-difficulty").textContent = cap(q.difficulty || "medium");
  $("q-prompt").textContent = q.prompt_markdown;
  $("q-seed").textContent = q.seed_sql;
  editor.value = q.starter_sql;

  const tablesEl = $("q-tables");
  tablesEl.innerHTML = q.tables
    .map(
      (t) => `
        <div class="lab-table-card">
          <strong>${escapeHtml(t.name)}</strong>
          ${t.columns
            .map(
              (c) =>
                `<div class="lab-col-row"><span>${escapeHtml(
                  c.name
                )}</span><span class="ttype">${escapeHtml(c.type)}</span></div>`
            )
            .join("")}
        </div>`
    )
    .join("");
}

// ─── Sandbox helpers ───────────────────────────────────────

// Fresh, isolated database per attempt. Schema + seed re-applied every
// call, so a user's DDL / temp tables never leak into the next attempt
// or into the canonical run.
async function freshSandbox() {
  const q = await questionPromise;
  const db = new PGlite();
  await db.exec(q.schema_sql);
  await db.exec(q.seed_sql);
  return db;
}

async function runWithTimeout(db, sql, timeoutMs = 5000) {
  return await Promise.race([
    db.query(sql),
    new Promise((_, reject) =>
      setTimeout(
        () => reject(new Error(`Query exceeded ${timeoutMs}ms timeout`)),
        timeoutMs
      )
    ),
  ]);
}

// Column-order + row-order + cell-value diff. Interview graders read
// output top-to-bottom, so we grade the same way.
function diffResultSets(userRes, canonicalRes) {
  const uRows = userRes.rows || [];
  const cRows = canonicalRes.rows || [];
  const uCols = (userRes.fields || []).map((f) => f.name);
  const cCols = (canonicalRes.fields || []).map((f) => f.name);

  const issues = [];
  if (uCols.join(",") !== cCols.join(",")) {
    issues.push(
      `Column mismatch — expected [${cCols.join(", ")}], got [${uCols.join(", ")}].`
    );
  }
  if (uRows.length !== cRows.length) {
    issues.push(
      `Row count mismatch — expected ${cRows.length}, got ${uRows.length}.`
    );
  }

  const compareTo = Math.min(uRows.length, cRows.length);
  for (let i = 0; i < compareTo; i++) {
    for (const col of cCols) {
      if (!valuesEqual(uRows[i][col], cRows[i][col])) {
        issues.push(
          `Row ${i + 1}, column "${col}": expected ${fmt(
            cRows[i][col]
          )}, got ${fmt(uRows[i][col])}.`
        );
        break;
      }
    }
  }

  return {
    correct: issues.length === 0,
    issues,
    user_row_count: uRows.length,
    canonical_row_count: cRows.length,
    canonical_cols: cCols,
  };
}

function valuesEqual(a, b) {
  if (a === b) return true;
  if (a == null || b == null) return a == b;
  return String(a) === String(b);
}
function fmt(v) {
  if (v == null) return "NULL";
  return typeof v === "string" ? `"${v}"` : String(v);
}

// ─── Result rendering ──────────────────────────────────────
function renderRunResult(res) {
  const wrap = $("run-result");
  const body = $("run-result-body");
  const rows = res.rows || [];
  const cols = (res.fields || []).map((f) => f.name);

  if (!rows.length) {
    body.innerHTML = `<p class="result-empty">Query ran but returned 0 rows.</p>`;
    wrap.hidden = false;
    return;
  }

  const head = `<tr>${cols.map((c) => `<th>${escapeHtml(c)}</th>`).join("")}</tr>`;
  const trs = rows
    .slice(0, 50)
    .map(
      (r) =>
        `<tr>${cols
          .map((c) => `<td>${escapeHtml(fmt(r[c]))}</td>`)
          .join("")}</tr>`
    )
    .join("");
  const truncNote =
    rows.length > 50
      ? `<p class="result-empty">Showing first 50 of ${rows.length} rows.</p>`
      : "";
  body.innerHTML = `<table class="result-table">${head}${trs}</table>${truncNote}`;
  wrap.hidden = false;
}

// ─── Run: execute user SQL, show what came back ────────────
runBtn.addEventListener("click", async () => {
  const sql = editor.value;
  if (!sql.trim()) {
    statusLine.textContent = "Write some SQL first.";
    return;
  }
  statusLine.textContent = "⌛ Running against a fresh sandbox…";
  $("judge-card").hidden = true;

  const t0 = performance.now();
  try {
    const db = await freshSandbox();
    const res = await runWithTimeout(db, sql, 5000);
    const dt = Math.round(performance.now() - t0);
    renderRunResult(res);
    statusLine.textContent = `✓ ${(res.rows || []).length} rows · ${dt}ms`;
  } catch (err) {
    console.error(err);
    $("run-result").hidden = true;
    statusLine.textContent = `✗ ${err.message || String(err)}`;
  }
});

// ─── Submit: run user + canonical in parallel, grade by diff ─
const judgeCard = $("judge-card");
const verdictEl = $("judge-verdict");
const scoreEl = $("judge-score");
const runtimeEl = $("judge-runtime");
const notesEl = $("judge-notes");
const optimalEl = $("optimal");
const optimalWhyEl = $("optimal-why");
const revealBtn = $("reveal-btn");

submitBtn.addEventListener("click", async () => {
  const sql = editor.value;
  if (!sql.trim()) {
    statusLine.textContent = "Write a query before submitting.";
    return;
  }
  statusLine.textContent = "⌛ Grading against canonical solution…";
  judgeCard.hidden = false;
  verdictEl.textContent = "⌛ Judging…";
  verdictEl.style.color = "";
  scoreEl.textContent = "";
  runtimeEl.textContent = "";
  notesEl.innerHTML = "";
  optimalEl.hidden = true;
  optimalWhyEl.hidden = true;

  try {
    const q = await questionPromise;
    // Separate DBs so the user's session can't influence the ground-truth run.
    const [userDb, canonicalDb] = await Promise.all([
      freshSandbox(),
      freshSandbox(),
    ]);
    const tUser0 = performance.now();
    const userRes = await runWithTimeout(userDb, sql, 5000);
    const userRuntimeMs = Math.round(performance.now() - tUser0);
    const canonicalRes = await runWithTimeout(canonicalDb, q.canonical_sql, 5000);

    const verdict = diffResultSets(userRes, canonicalRes);
    verdict.runtime_ms = userRuntimeMs;
    renderVerdict(verdict, q);
    statusLine.textContent = verdict.correct
      ? "✓ Correct — see reveal for the canonical rationale."
      : "✗ Incorrect — see notes and rerun.";
  } catch (err) {
    console.error(err);
    verdictEl.textContent = "❌ Query error";
    verdictEl.style.color = "#C8425C";
    notesEl.innerHTML = `<li>${escapeHtml(err.message || String(err))}</li>`;
    statusLine.textContent = "✗ Query error — see notes.";
  }
});

function renderVerdict(v, q) {
  const correct = v.correct;
  verdictEl.textContent = correct ? "✅ Correct" : "❌ Incorrect";
  verdictEl.style.color = correct ? "#2A8B5F" : "#C8425C";
  scoreEl.textContent = correct ? "100 / 100" : "0 / 100";
  runtimeEl.textContent = `${v.runtime_ms}ms · sandbox: PGlite (in-browser)`;

  const notes = correct
    ? [
        `Row-for-row match against the canonical solution (${v.canonical_row_count} rows, ${v.canonical_cols.length} columns).`,
        "Efficiency, style, and edge-case commentary ship in Step 2 (Netlify Function → Claude).",
      ]
    : v.issues.slice(0, 4);
  notesEl.innerHTML = notes.map((n) => `<li>${escapeHtml(n)}</li>`).join("");

  optimalEl.textContent = q.canonical_sql;
  optimalWhyEl.textContent = q.canonical_rationale_markdown;
  optimalEl.hidden = true;
  optimalWhyEl.hidden = true;
}

revealBtn.addEventListener("click", () => {
  optimalEl.hidden = !optimalEl.hidden;
  optimalWhyEl.hidden = !optimalWhyEl.hidden;
  revealBtn.textContent = optimalEl.hidden
    ? "Reveal optimal solution →"
    : "Hide optimal solution";
});

// ─── Boot-ready UX: disable buttons while PGlite warms up ─
runBtn.disabled = true;
submitBtn.disabled = true;
bootPromise
  .then(() => {
    runBtn.disabled = false;
    submitBtn.disabled = false;
  })
  .catch((err) => {
    console.error(err);
    bootStatus.textContent = "✗ Sandbox failed to boot. Reload the page.";
    statusLine.textContent = "Sandbox unavailable.";
  });

// ─── Helpers ───────────────────────────────────────────────
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
function cap(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}
