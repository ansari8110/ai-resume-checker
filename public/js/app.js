import { analyse, normalise, redact } from "./engine.js";
import { readFile, ReadError } from "./reader.js";
import { SAMPLE_JOB, SAMPLE_RESUME } from "./samples.js";

const $ = (id) => document.getElementById(id);
const HISTORY_KEY = "shortlistkaro.history";
const AI_LIMITS = { resume: 9000, job: 6000 };
const TABS = [["fix", "Fix first"], ["skills", "Skills"], ["bullets", "Bullets"], ["checks", "Checks"], ["ai", "AI help"], ["edit", "Edit resume"]];

const state = { file: {}, resume: "", job: "", result: null, first: null, tab: "fix", language: "en", review: null, cover: null, options: new Map() };

/** Builds an element. Text always goes in as text, never as HTML. */
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}
function svg(box, d, props = {}) {
  const ns = "http://www.w3.org/2000/svg";
  const el = document.createElementNS(ns, "svg");
  el.setAttribute("viewBox", box);
  el.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", d);
  for (const [k, v] of Object.entries(props)) path.setAttribute(k, v);
  el.append(path);
  return el;
}
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const level = (score) => (score >= 65 ? "good" : score >= 45 ? "partial" : "low");

let toastTimer;
function toast(text) {
  $("toast").textContent = text;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2600);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast("Copied"); } catch { toast("Copy did not work. Select the text and copy it."); }
}

/* Input */

function showError(text) {
  $("form-error").textContent = text || "";
  $("form-error").hidden = !text;
}

async function takeFile(file) {
  if (!file) return;
  showError("");
  $("file-note").textContent = `Reading ${file.name}…`;
  try {
    const { text, ...info } = await readFile(file);
    $("resume").value = normalise(text);
    state.file = { ...info, text: $("resume").value };
    $("file-note").textContent = info.scanned ? `${file.name} has almost no readable text` : `${file.name} is ready. Check the text below.`;
    if (info.scanned) showError("This file looks like a scanned picture, so hiring software can't read it either. Export a PDF from Word or Google Docs, or paste your resume text.");
  } catch (e) {
    $("file-note").textContent = "or drop it here, or paste the text below";
    showError(e instanceof ReadError ? e.message : "This file could not be read. Paste the text instead.");
    if (!(e instanceof ReadError)) console.error(e);
  } finally {
    $("file").value = "";
  }
}

function check() {
  const resume = normalise($("resume").value);
  if (resume.length < 80 && !state.file.scanned) {
    showError(resume ? "This is too short to check. Paste your full resume." : "Add your resume first: upload a file or paste the text.");
    $("resume").focus();
    return;
  }
  showError("");
  // Layout facts from the file only hold while its text is still broadly the same.
  if (state.file.text && !resume.includes(state.file.text.slice(0, 60))) state.file = {};
  Object.assign(state, { resume, job: normalise($("job").value), review: null, cover: null, tab: "fix" });
  state.options.clear();
  state.result = analyse(state.resume, state.job, state.file);
  state.first = state.result.score;
  remember(state.result);
  $("start").hidden = true;
  $("results").hidden = false;
  renderResults();
  window.scrollTo({ top: 0, behavior: "instant" });
  $("score-title").focus({ preventScroll: true });
}

/** Recalculates after an edit. */
function rescore(resume, { keepEditor = false } = {}) {
  state.resume = normalise(resume);
  $("resume").value = state.resume;
  state.result = analyse(state.resume, state.job, state.file);
  renderScore();
  renderPanels(keepEditor);
}

/* Results */

function renderResults() {
  const tabs = h("div", { class: "tabs", role: "tablist", "aria-label": "Result sections" },
    TABS.map(([key, label]) => h("button", { type: "button", role: "tab", id: `tab-${key}`, "aria-controls": `panel-${key}`, onclick: () => openTab(key), onkeydown: tabKeys }, label)));
  $("results").replaceChildren(
    h("aside", { class: "sheet scorecard", id: "scorecard" }),
    h("div", { class: "sheet" }, tabs, TABS.map(([key]) => h("div", { class: "panel", role: "tabpanel", id: `panel-${key}`, "aria-labelledby": `tab-${key}`, tabindex: "0" }))),
  );
  renderScore(true);
  renderPanels();
  openTab(state.tab);
}

function openTab(key, focus = false) {
  state.tab = key;
  for (const [k] of TABS) {
    const tab = $(`tab-${k}`);
    tab.setAttribute("aria-selected", String(k === key));
    tab.tabIndex = k === key ? 0 : -1;
    $(`panel-${k}`).hidden = k !== key;
  }
  const tab = $(`tab-${key}`);
  if (focus) tab.focus();
  const bar = tab.parentElement;
  bar.scrollLeft = tab.offsetLeft - bar.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2;
}
function tabKeys(e) {
  const i = TABS.findIndex(([k]) => k === state.tab);
  const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  openTab(TABS[(to + TABS.length) % TABS.length][0], true);
}

function renderScore(animate = false) {
  const r = state.result;
  const diff = r.score - state.first;
  $("scorecard").replaceChildren(
    h("div", { class: "marks" },
      h("div", { class: `ring ${r.band.key}${animate ? " draw" : ""}` },
        svg("0 0 176 122", "M104 9C52 1 9 24 8 63c-1 36 42 53 88 50 44-3 74-25 72-56C166 24 122 6 70 14", { pathLength: 1 }),
        h("span", { class: "num" }, String(r.score), h("small", {}, "/100"))),
      h("h2", { id: "score-title", tabindex: "-1" }, h("span", { class: "visually-hidden" }, `Score ${r.score} out of 100. `), r.hasJob ? r.band.label : { strong: "Strong resume", good: "Good resume", partial: "Getting there", low: "Needs work" }[r.band.key]),
      diff !== 0 && h("span", { class: `delta ${diff > 0 ? "up" : "down"}` }, `${diff > 0 ? "+" : "−"}${Math.abs(diff)} since your first check`),
      h("p", { class: "note" }, r.hasJob ? (r.jobTitle ? `For ${r.jobTitle}` : r.band.line) : "General check, without a job description")),
    h("ul", { class: "parts" }, r.parts.map((p) => {
      const fill = h("i", { class: level(p.score) });
      fill.style.width = `${p.score}%`;
      return h("li", {}, h("div", { class: "head" }, h("span", {}, p.label), h("span", {}, `${p.score}%`)), h("div", { class: "bar" }, fill), h("p", { class: "note" }, p.note));
    })),
    h("div", { class: "row" },
      h("button", { class: "button quiet small", type: "button", onclick: startOver }, "Check another job"),
      h("button", { class: "button quiet small", type: "button", onclick: () => window.print() }, "Save as PDF")),
  );
}

function startOver() {
  $("results").hidden = true;
  $("start").hidden = false;
  window.scrollTo({ top: 0, behavior: "instant" });
  $("job").focus({ preventScroll: true });
}

function renderPanels(keepEditor = false) {
  const fill = (key, ...nodes) => $(`panel-${key}`).replaceChildren(...nodes.flat(Infinity).filter(Boolean));
  fill("fix", fixPanel());
  fill("skills", skillsPanel());
  fill("bullets", bulletsPanel());
  fill("checks", checksPanel());
  renderAi();
  if (!keepEditor) fill("edit", editPanel());
}

function fixPanel() {
  const { fixes, band, jobTooThin, hasJob } = state.result;
  return [
    h("h2", {}, fixes.length ? "Fix these first" : "Nothing big left to fix"),
    h("p", { class: "note" }, fixes.length ? "Sorted by how much each one can add to your score." : band.line),
    jobTooThin && h("p", { class: "error" }, "No skills were found in the job description. Paste the full text, including the requirements."),
    h("ol", { class: "fixes" }, fixes.slice(0, 10).map((f) => h("li", {}, h("span", { class: "points" }, `+${f.points}`, h("small", {}, f.points === 1 ? "point" : "points")), h("div", {}, h("b", {}, f.title), h("span", { class: "note" }, f.detail))))),
    h("div", { class: "row" },
      h("button", { class: "button", type: "button", onclick: () => openTab("ai", true) }, "Get AI suggestions"),
      h("button", { class: "button quiet", type: "button", onclick: () => openTab("edit", true) }, "Edit and rescore")),
    !hasJob && !jobTooThin && h("p", { class: "note" }, h("br"), "Add a job description to see which skills you are missing for that job."),
  ];
}

function skillsPanel() {
  const { skills, hasJob, job } = state.result;
  if (!hasJob) return [h("h2", {}, "Skills match"), h("p", { class: "note" }, "Add a job description to compare skills."), h("button", { class: "button", type: "button", onclick: startOver }, "Add a job description")];
  const group = (status, title, note) => {
    const rows = skills.filter((s) => s.status === status);
    return rows.length ? [h("h3", {}, `${title} (${rows.length})`), note && h("p", { class: "note" }, note),
      h("ul", { class: "chips" }, rows.map((s) => h("li", { class: status }, s.name, " ", h("small", {}, status === "related" ? `you have ${s.via}` : s.level === "must" ? "required" : s.level === "nice" ? "nice to have" : ""))))] : [];
  };
  return [
    h("h2", {}, "Skills in this job"),
    h("p", { class: "note" }, "Add a skill only if you have really used it. Interviewers will ask."),
    group("missing", "Not in your resume"), group("related", "Close, but not named"), group("match", "Found in your resume"),
    h("h3", {}, "The job description, marked up"),
    h("p", { class: "note" }, "Highlighted skills are in your resume. Underlined ones are not."),
    markUp(job.text, skills),
  ];
}

function markUp(text, skills) {
  const spans = skills.flatMap((s) => s.jdHits.map(([a, b]) => ({ a, b, s }))).sort((x, y) => x.a - y.a || y.b - x.b);
  const out = [];
  let at = 0;
  for (const { a, b, s } of spans) {
    if (a < at) continue;
    const label = { match: "in your resume", missing: "not in your resume", related: `you have ${s.via}` }[s.status];
    out.push(text.slice(at, a), h("mark", { class: s.status, title: `${s.name}: ${label}` }, text.slice(a, b)));
    at = b;
  }
  return h("div", { class: "marked", tabindex: "0", role: "region", "aria-label": "Marked job description" }, out, text.slice(at));
}

function withPlaceholders(text) {
  return text.split(/(\[X\])/).map((p) => (p === "[X]" ? h("span", { class: "x", title: "Put your real number here" }, p) : p));
}

function bulletsPanel() {
  const { bullets } = state.result;
  if (!bullets.length) return [h("h2", {}, "Bullet points"), h("p", { class: "note" }, "No bullet points were found under Experience or Projects. Add 3 to 5 for each job: what you did, how, and what changed."), h("button", { class: "button", type: "button", onclick: () => openTab("edit", true) }, "Edit resume")];
  const order = { weak: 0, okay: 1, strong: 2 };
  const weak = bullets.filter((b) => b.verdict !== "strong").length;
  return [
    h("h2", {}, "Your bullet points"),
    h("p", { class: "note" }, weak ? `${weak} of ${bullets.length} can be stronger. A good bullet starts with an action and shows a result.` : "All of them start with an action and show a result."),
    h("ul", { class: "bullets" }, [...bullets].sort((a, b) => order[a.verdict] - order[b.verdict]).map(bulletItem)),
  ];
}

function bulletItem(b) {
  const slot = h("div", { class: "options-slot" });
  slot.style.width = "100%";
  const show = (options) => slot.replaceChildren(h("ul", { class: "options" }, options.map((o) => h("li", {}, h("span", {}, withPlaceholders(o)), h("button", { class: "button quiet small", type: "button", onclick: () => useRewrite(b.text, o) }, "Use this")))));
  if (state.options.has(b.text)) show(state.options.get(b.text));
  const ask = async (e) => {
    const button = e.currentTarget;
    button.disabled = true;
    button.textContent = "Writing…";
    try {
      const { options } = await askAi({ task: "bullet", bullet: redact(b.text).text });
      state.options.set(b.text, options);
      show(options);
      button.textContent = "Try again";
    } catch (err) {
      slot.replaceChildren(h("p", { class: "error" }, err.message));
      button.textContent = "Improve with AI";
    }
    button.disabled = false;
  };
  return h("li", {},
    h("span", { class: `tag ${b.verdict}` }, { weak: "Weak", okay: "Okay", strong: "Strong" }[b.verdict]),
    h("p", {}, b.text),
    b.tips.length > 0 && h("ul", { class: "tips" }, b.tips.map((t) => h("li", {}, t))),
    b.verdict !== "strong" && h("button", { class: "button quiet small", type: "button", onclick: ask }, state.options.has(b.text) ? "Try again" : "Improve with AI"),
    slot);
}

/** Swaps a bullet in the resume text. The old one may be wrapped over several lines. */
function useRewrite(before, after) {
  const pattern = before.trim().split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+");
  const next = state.resume.replace(new RegExp(pattern), () => after);
  if (next === state.resume) { copy(after); return; }
  const was = state.result.score;
  rescore(next);
  const now = state.result.score;
  toast(after.includes("[X]") ? "Added. Now replace [X] with your real number in Edit resume." : now > was ? `Added. Your score is now ${now}.` : "Added to your resume text.");
}

function checksPanel() {
  const { checks, format, fit } = state.result;
  const TICK = "m4 12 5 5L20 6";
  const CROSS = "M6 6l12 12M18 6 6 18";
  const stroke = { fill: "none", stroke: "currentColor", "stroke-width": 3, "stroke-linecap": "round", "stroke-linejoin": "round" };
  const list = (rows) => h("ul", { class: "checks" }, rows.map((c) => h("li", { class: c.ok ? "ok" : "no" }, svg("0 0 24 24", c.ok ? TICK : CROSS, stroke), h("div", {}, h("b", {}, c.label), h("span", { class: "visually-hidden" }, c.ok ? " passed" : " needs work"), c.detail && h("p", { class: "note" }, c.detail)))));
  return [
    h("h2", {}, "Checks"),
    fit.length > 0 && [h("h3", {}, "What the job asks for"), list(fit)],
    h("h3", {}, "Can hiring software read it?"), list(format),
    h("h3", {}, "Sections and contact details"), list(checks.map((c) => ({ ...c, detail: c.ok ? "" : c.tip }))),
  ];
}

function editPanel() {
  let timer;
  const box = h("textarea", { id: "editor", spellcheck: "true", "aria-label": "Resume text", oninput: () => { clearTimeout(timer); timer = setTimeout(() => rescore(box.value, { keepEditor: true }), 350); } });
  box.value = state.resume;
  return [
    h("h2", {}, "Edit and watch your score"),
    h("p", { class: "note" }, "The score updates as you type. When you are happy, copy the changes into your real resume file."),
    box,
    h("div", { class: "row" },
      h("button", { class: "button", type: "button", onclick: () => copy(box.value) }, "Copy text"),
      h("button", { class: "button quiet", type: "button", onclick: () => download("resume.txt", box.value) }, "Download .txt")),
  ];
}

function download(name, text) {
  const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "text/plain" })), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* AI */

async function askAi(extra) {
  const { text, name } = redact(state.resume);
  let res;
  try {
    res = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resume: text, job: redactJob(state.job), language: state.language, ...extra }) });
  } catch {
    throw new Error("No connection. Check your internet and try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error || "The AI did not answer. Please try again in a minute.");
  return JSON.parse(JSON.stringify(data).replaceAll("[Candidate]", JSON.stringify(name || "[Your name]").slice(1, -1)));
}
const redactJob = (job) => job.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]");

function renderAi() {
  const panel = $("panel-ai");
  const slot = h("div", { id: "ai-answer", "aria-live": "polite" });
  const buttons = [];
  const run = (task, busyText) => async () => {
    buttons.forEach((b) => (b.disabled = true));
    slot.replaceChildren(h("p", { class: "busy" }, busyText));
    try {
      state[task] = await askAi({ task });
      renderAi();
    } catch (e) {
      slot.replaceChildren(h("p", { class: "error" }, e.message));
    }
    buttons.forEach((b) => (b.disabled = false));
  };
  const select = h("select", { id: "language", onchange: (e) => (state.language = e.target.value) },
    [["en", "English"], ["hinglish", "Hinglish"], ["hi", "हिंदी"]].map(([v, t]) => h("option", { value: v, selected: v === state.language }, t)));
  buttons.push(
    h("button", { class: "button", type: "button", onclick: run("review", "Reading your resume like a recruiter…") }, state.review ? "Review again" : "Review my resume"),
    h("button", { class: "button quiet", type: "button", onclick: run("cover", "Writing your cover letter…") }, state.cover ? "Write another cover letter" : "Write a cover letter"));
  const long = state.resume.length > AI_LIMITS.resume || state.job.length > AI_LIMITS.job;
  panel.replaceChildren(
    h("h2", {}, "Ask the AI recruiter"),
    h("p", { class: "note" }, "Get an honest review, a new summary, rewritten bullets and likely interview questions."),
    h("div", { class: "ai-box" },
      h("div", { class: "row" }, h("label", { for: "language" }, "Explain in"), select),
      h("div", { class: "row" }, buttons),
      h("p", { class: "note" }, "This sends your resume text to an AI service run by Cloudflare. Your name, email, phone and links are removed first, and this site does not save the text."),
      long && h("p", { class: "note" }, `Your text is long, so the AI reads only the first ${AI_LIMITS.resume} characters of the resume and ${AI_LIMITS.job} of the job.`)),
    slot);
  panel.classList.toggle("empty", !state.review && !state.cover);
  if (state.review || state.cover) slot.replaceChildren(h("div", { class: "answer" }, state.cover && coverView(state.cover), state.review && reviewView(state.review)));
}

function coverView({ letter }) {
  return h("section", {}, h("h3", {}, "Cover letter"), h("div", { class: "block" }, withPlaceholders(letter)), h("div", { class: "row" }, h("button", { class: "button quiet small", type: "button", onclick: () => copy(letter) }, "Copy letter")));
}

function reviewView(a) {
  const section = (title, ...body) => h("section", {}, h("h3", {}, title), ...body);
  const nodes = [h("p", { class: "verdict" }, a.verdict)];
  if (a.strengths.length) nodes.push(section("What works", h("ul", {}, a.strengths.map((s) => h("li", {}, s)))));
  if (a.gaps.length) nodes.push(section("Gaps and how to close them", h("ul", {}, a.gaps.map((g) => h("li", {}, h("b", {}, g.gap), g.fix && h("div", { class: "note" }, g.fix))))));
  if (a.summary) nodes.push(section("New summary for the top", h("div", { class: "block" }, withPlaceholders(a.summary)), h("button", { class: "button quiet small", type: "button", onclick: () => copy(a.summary) }, "Copy summary")));
  if (a.rewrites.length) nodes.push(section("Rewritten bullets", h("p", { class: "note" }, "[X] means: put your real number there, or remove it."), a.rewrites.map((r) => h("div", { class: "pair" }, h("del", {}, r.before), h("p", {}, withPlaceholders(r.after)), h("button", { class: "button quiet small", type: "button", onclick: () => useRewrite(r.before, r.after) }, "Use this")))));
  if (a.questions.length) nodes.push(section("Interview questions to prepare", h("ol", {}, a.questions.map((q) => h("li", {}, q)))));
  nodes.push(h("p", { class: "note" }, "AI can be wrong. Check every line is true before you use it."));
  return h("div", { class: "answer" }, nodes);
}

/* Past scores: titles and numbers only */

function past() {
  try { const v = JSON.parse(localStorage.getItem(HISTORY_KEY)); return Array.isArray(v) ? v : []; } catch { return []; }
}
function remember(r) {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify([{ at: Date.now(), title: r.jobTitle || (r.hasJob ? "Untitled job" : "General check"), score: r.score }, ...past()].slice(0, 30))); } catch { /* storage can be blocked */ }
}
function openHistory() {
  const rows = past();
  $("history-list").replaceChildren(rows.length
    ? h("ul", {}, rows.map((r) => h("li", {}, h("span", {}, String(r.title), h("br"), h("span", { class: "note" }, new Date(r.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }))), h("b", { class: level(r.score) }, String(r.score)))))
    : h("p", {}, "No scores yet. Check a resume and it will show here."));
  $("history-clear").hidden = !rows.length;
  if (!$("history").open) $("history").showModal();
}

/* Events */

$("form").addEventListener("submit", (e) => { e.preventDefault(); check(); });
$("file").addEventListener("change", (e) => takeFile(e.target.files[0]));
$("sample").addEventListener("click", () => { state.file = {}; $("resume").value = SAMPLE_RESUME; $("job").value = SAMPLE_JOB; check(); });
for (const type of ["dragenter", "dragover"]) $("drop").addEventListener(type, () => $("drop").classList.add("over"));
for (const type of ["dragleave", "drop"]) $("drop").addEventListener(type, () => $("drop").classList.remove("over"));
// Dropping a file anywhere works, and never makes the browser leave the page.
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => { e.preventDefault(); if (!$("start").hidden) takeFile(e.dataTransfer?.files?.[0]); });
$("history-open").addEventListener("click", openHistory);
$("history-close").addEventListener("click", () => $("history").close());
$("history-clear").addEventListener("click", () => { try { localStorage.removeItem(HISTORY_KEY); } catch { /* ignore */ } openHistory(); });
