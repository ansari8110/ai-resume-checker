// Scoring engine. Pure functions with no DOM access, so the same code runs in the
// browser and in the Node tests. Nothing here sends data anywhere.
import { SKILLS, findSkill } from "./skills.js";

const SECTION_PATTERNS = {
  summary: /^(professional |career |executive |personal )?(summary|profile|objective|about me|about)$/,
  experience: /^(professional |work |relevant |industry |employment )?(experience|employment|work history|employment history|career history|internships?|experience and internships?)$/,
  education: /^(education|academics?|academic (background|qualifications?|details)|educational (background|qualifications?)|qualifications?|education and (training|certifications?))$/,
  skills: /^(technical |key |core |professional |it )?(skills|competencies|expertise|technologies|tech stack|skills and (tools|expertise|abilities|technologies)|tools and technologies|skill set)$/,
  projects: /^(personal |academic |key |selected |major )?projects?( experience| work)?$/,
  certifications: /^(certifications?|certificates|courses|licenses?|certifications? and (courses|licenses|training)|courses and certifications?|training)$/,
  other: /^(achievements?|awards?|awards and achievements|languages?|hobbies|interests|hobbies and interests|references?|declaration|personal (details|information)|volunteering|volunteer( experience| work)?|publications?|extracurricular( activities)?|activities|strengths|contact)$/,
};

const ACTION_VERBS = new Set(`accelerated achieved acquired adapted administered advised analysed analyzed architected assembled assessed audited authored automated balanced boosted budgeted built calculated campaigned centralised centralized championed closed coached coded collaborated compiled completed conceived conducted configured consolidated constructed consulted converted coordinated created crafted cultivated curated customised customized cut debugged decreased defined delivered deployed designed developed devised diagnosed directed documented doubled drafted drove earned edited eliminated enabled engineered enhanced ensured established evaluated exceeded executed expanded expedited extracted facilitated finalised finalized fixed forecasted forged formulated founded gained generated grew guided halved handled headed hired identified implemented improved increased influenced initiated inspected installed instituted integrated introduced investigated launched led leveraged maintained managed mapped marketed maximised maximized measured mentored merged migrated minimised minimized modelled modeled modernised modernized monitored negotiated onboarded operated optimised optimized orchestrated organised organized overhauled oversaw partnered performed piloted pioneered planned prepared presented prioritised prioritized processed produced programmed promoted proposed prototyped published raised ran rebuilt reconciled recovered recruited redesigned reduced refactored refined remodelled reorganised reorganized replaced reported researched resolved restructured revamped reviewed saved scaled scheduled secured selected served shipped simplified sold solved sourced spearheaded standardised standardized streamlined strengthened structured supervised supplied supported surpassed taught tested tracked trained transformed translated tripled troubleshot unified updated upgraded validated verified won wrote`.split(" "));

const WEAK_OPENERS = [
  [/^(was |were )?responsible for\b/i, "“Responsible for” describes a duty. Start with what you did, like “Managed” or “Built”."],
  [/^(have |had )?worked (on|with|in|as)\b/i, "“Worked on” hides your part. Say what you built, fixed or ran."],
  [/^(helped|assisted)\b/i, "“Helped” makes your part sound small. Name the piece you owned."],
  [/^(was |were )?(involved|participated) in\b/i, "“Involved in” does not show your role. Say what you did."],
  [/^(duties|responsibilities)\b/i, "List results, not duties."],
  [/^(tasked|assigned) (with|to)\b/i, "Skip who assigned it. Start with what you did."],
];

const BULLET_CHARS = /^\s*(?:[•●▪◦‣∙·■□➤➢►▶✓✔★*–—-]|\u{f0b7}|\uf0a7|o(?=\s+[A-Z]))\s*/u;
// A digit that is not part of a tool name such as HTML5 or ES6. Years are removed first.
const NUMBER_RESULT = /(?<![A-Za-z\d.])\d/;
const YEAR_ONLY = /\b(19|20)\d{2}\b/g;

export const normalise = (s) =>
  String(s ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u00a0\u2000-\u200a\u202f]/g, " ")
    .replace(/[\u200b\u200c\u200d\ufeff\u00ad]/g, "")
    .replace(/ﬁ/g, "fi").replace(/ﬂ/g, "fl").replace(/ﬀ/g, "ff").replace(/ﬃ/g, "ffi").replace(/ﬄ/g, "ffl")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const wordCount = (s) => (s.match(/[\p{L}\p{N}][\p{L}\p{N}'’+#./-]*/gu) || []).length;

function headingOf(line) {
  if (line.length > 48) return null;
  const key = line.toLowerCase().replace(/&/g, " and ").replace(/[^a-z ]+/g, " ").replace(/\s+/g, " ").trim();
  // Some PDFs export spaced headings such as "E X P E R I E N C E".
  const joined = /^([a-z] ){3,}[a-z]$/.test(key) ? key.replace(/ /g, "") : key;
  for (const [name, re] of Object.entries(SECTION_PATTERNS)) if (re.test(joined)) return name;
  return null;
}

/** Splits a resume into sections and joins bullets that wrap over several lines. */
export function parseResume(input) {
  const text = normalise(input);
  const lines = text.split("\n");
  const sections = {};
  const bullets = [];
  let section = "header";
  let open = null;
  let previous = "";
  const longest = Math.max(40, ...lines.map((l) => Math.min(l.length, 130)));

  for (const line of lines) {
    if (!line) { open = null; previous = ""; continue; }
    const heading = headingOf(line);
    if (heading) { section = heading; sections[section] ??= ""; open = null; previous = ""; continue; }
    sections[section] = (sections[section] ? sections[section] + "\n" : "") + line;

    const inWork = section === "experience" || section === "projects";
    const isBullet = BULLET_CHARS.test(line);
    const body = line.replace(BULLET_CHARS, "").trim();
    if (isBullet) {
      open = null;
      if (inWork || (section === "header" && wordCount(body) > 5)) {
        open = { text: body, section };
        bullets.push(open);
      }
    } else if (open && (/^[a-z0-9(₹$%]/.test(line) || (previous.length > longest * 0.72 && !/[.!?]$/.test(previous) && !dateRanges(line).length))) {
      open.text += " " + line;
    } else {
      open = null;
      // Resumes without bullet marks: treat sentence-like lines as bullets.
      if (inWork && wordCount(line) >= 8 && !dateRanges(line).length) {
        open = { text: line, section };
        bullets.push(open);
      }
    }
    previous = line;
  }
  return { text, lines, sections, bullets: bullets.filter((b) => wordCount(b.text) >= 3) };
}

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const DATE = "(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?,?\\s*'?|(\\d{1,2})\\s*[/.]\\s*)?((?:19|20)\\d{2})";
const RANGE = new RegExp(`${DATE}\\s*(?:-|–|—|to|till|until)\\s*(?:${DATE}|(present|current|now|today|till date|ongoing))`, "gi");

function dateRanges(text, now = new Date()) {
  const out = [];
  for (const m of text.matchAll(RANGE)) {
    const month = (name, num, fallback) => (name ? MONTHS[name.toLowerCase()] : num ? Math.min(11, Math.max(0, num - 1)) : fallback);
    const start = Number(m[3]) * 12 + month(m[1], m[2], 0);
    // "2019 - 2021" without months is counted as two years, not three.
    const end = m[7] ? now.getFullYear() * 12 + now.getMonth() + 1
      : Number(m[6]) * 12 + (m[4] || m[5] ? month(m[4], m[5], 0) + 1 : 0);
    if (end > start && end - start < 600) out.push([start, end]);
  }
  return out;
}

/** Years of work experience: from the dates in the experience section, or a stated total. */
export function resumeYears(parsed, now = new Date()) {
  const ranges = dateRanges(parsed.sections.experience || "", now).sort((a, b) => a[0] - b[0]);
  let months = 0;
  let edge = -Infinity;
  for (const [start, end] of ranges) {
    months += Math.max(0, end - Math.max(start, edge));
    edge = Math.max(edge, end);
  }
  const intro = `${parsed.sections.header || ""}\n${parsed.sections.summary || ""}`;
  const stated = intro.match(/(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:years?|yrs?)/i);
  const fromDates = Math.round((months / 12) * 10) / 10;
  if (fromDates) return fromDates;
  return stated ? Number(stated[1]) : null;
}

function jdYears(jd) {
  const found = [];
  const re = /(\d{1,2})\s*(?:\+|(?:-|–|to)\s*(\d{1,2})\s*\+?)?\s*(?:years?|yrs?)\b([^.\n]{0,60})/gi;
  for (const m of jd.matchAll(re)) {
    const around = jd.slice(Math.max(0, m.index - 45), m.index) + m[3];
    if (/experience|exp\b|minimum|at least|hands-on|working/i.test(around) && Number(m[1]) <= 25) found.push(Number(m[1]));
  }
  return found.length ? Math.max(...found) : null;
}

const DEGREES = [
  [4, "a PhD", /\b(ph\.?\s?d|doctorate)\b/i],
  [3, "a master's degree", /\b(master'?s?( degree| of)|m\.?\s?tech|m\.?\s?sc|m\.?\s?com|mba|mca|pgdm|post\s?-?graduat\w*)\b/i],
  [2, "a bachelor's degree", /\b(bachelor'?s?|b\.?\s?tech|b\.\s?e\b|b\.?\s?sc|b\.?\s?com|bca|bba|b\.\s?a\b|graduate|graduation|degree in|llb|chartered accountant)\b/i],
  [1, "a diploma", /\b(diploma|iti|polytechnic)\b/i],
];
const resumeDegree = (text) => DEGREES.find(([, , re]) => re.test(text)) || null;
function jdDegree(text) {
  // "Bachelor's or Master's" means the lower one is enough.
  const all = DEGREES.filter(([, , re]) => re.test(text));
  return all.length ? all[all.length - 1] : null;
}

const NICE_HEADING = /^(nice|good)[- ]to[- ]have|^(preferred|bonus|plus points?|desirable|optional)/i;
const MUST_HEADING = /^(.{0,20}requirements?|must[- ]haves?|required|(minimum |basic |key )?qualifications?|what (you|we).{0,25}(need|bring|looking for)|(required |key |technical )?skills|who you are)/i;
const OTHER_HEADING = /^(about|(key |your )?(responsibilities|duties)|what you.{0,6}(do|get)|what we offer|benefits|perks|salary|location|how to apply|the role|job summary|overview|company)/i;
const NICE_LINE = /(nice to have|good to have|preferred|is a plus|a plus\b|bonus|desirable|added advantage|an advantage)/i;
const MUST_LINE = /(must|required|mandatory|essential|strong|proficien|hands[- ]on|expert|solid|minimum|at least)/i;

/** Reads a job description: skills with their importance, years, degree and job title. */
export function parseJob(input) {
  const text = normalise(input);
  const zones = [];
  let mode = "normal";
  let offset = 0;
  for (const line of text.split("\n")) {
    const short = line.length < 60 && !/^[-•*–·]/.test(line) && (/:$/.test(line) || (wordCount(line) <= 6 && !/[.,;]/.test(line)));
    if (short && NICE_HEADING.test(line)) mode = "nice";
    else if (short && MUST_HEADING.test(line)) mode = "must";
    else if (short && (OTHER_HEADING.test(line) || /:$/.test(line))) mode = "normal";
    // Judge each sentence by itself, so "React is a must. Docker is a plus." is read correctly.
    let from = 0;
    for (const part of line.split(/(?<=[.;!?])\s/)) {
      const level = NICE_LINE.test(part) ? "nice" : MUST_LINE.test(part) && mode !== "nice" ? "must" : mode;
      zones.push([offset + from, offset + from + part.length, level]);
      from += part.length + 1;
    }
    offset += line.length + 1;
  }
  const levelAt = (i) => zones.find(([a, b]) => i >= a && i <= b)?.[2] || "normal";

  const skills = [];
  for (const skill of SKILLS) {
    const hits = findSkill(skill, text);
    if (!hits.length) continue;
    const levels = hits.map(([a]) => levelAt(a));
    const level = levels.includes("must") ? "must" : levels.includes("normal") ? "normal" : "nice";
    let weight = { must: 3, normal: 2, nice: 1 }[level] + (hits.length >= 3 ? 1 : 0);
    if (skill.soft) weight = Math.min(1, weight);
    skills.push({ skill, name: skill.name, level, weight, count: hits.length, hits });
  }

  const labelled = text.match(/^(?:job title|title|role|position)\s*[:–-]\s*(.{3,60})$/im);
  const first = text.split("\n").find((l) => l.length > 2) || "";
  const ROLE = /\b(developer|engineer|manager|designer|analyst|executive|accountant|assistant|associate|specialist|consultant|lead|intern|officer|administrator|coordinator|representative|teacher|nurse|writer|marketer|scientist|architect|tester|recruiter|head|director|technician)\b/i;
  let title = labelled?.[1] || (wordCount(first) <= 9 && ROLE.test(first) ? first : "");
  title = title.replace(/\s*[(|,–—].*$/, "").replace(/\s+-\s.*$/, "").replace(/^(hiring|we are hiring|urgent)\s*[:!-]*\s*/i, "").trim();

  return { text, skills, years: jdYears(text), degree: jdDegree(text), title };
}

/** Checks one bullet point and explains what is weak about it. */
export function checkBullet(text) {
  const tips = [];
  const words = wordCount(text);
  const firstWord = (text.match(/[A-Za-z]+/) || [""])[0].toLowerCase();
  const weak = WEAK_OPENERS.find(([re]) => re.test(text));
  const strongVerb = !weak && (ACTION_VERBS.has(firstWord) || (/ly$/.test(firstWord) && ACTION_VERBS.has((text.split(/\s+/)[1] || "").toLowerCase())));
  const hasNumber = NUMBER_RESULT.test(text.replace(YEAR_ONLY, ""));
  if (weak) tips.push(weak[1]);
  else if (!strongVerb) tips.push("Start with an action verb such as Built, Led, Reduced or Increased.");
  if (!hasNumber) tips.push("Add a number if you have one: how many, how much, how fast, or what changed.");
  if (words > 34) tips.push(`This is ${words} words long. Try to keep it under 30.`);
  if (words < 6) tips.push("Too short to show impact. Add what the result was.");
  if (/\b(I|my|me)\b/.test(text)) tips.push("Drop “I” and “my”. Resumes are written without them.");
  const score = (strongVerb ? 45 : weak ? 0 : 15) + (hasNumber ? 40 : 0) + (words >= 6 && words <= 34 ? 15 : 0);
  return { text, score, tips, strongVerb, hasNumber, words, verdict: score >= 85 ? "strong" : score >= 45 ? "okay" : "weak" };
}

export function findContact(text) {
  return {
    email: /[\w.+-]+@[\w-]+\.[\w.]+/.test(text),
    phone: /(?:\+?\d[\s().-]*){10,13}/.test(text),
    linkedin: /linkedin/i.test(text),
    link: /(github|gitlab|behance|dribbble|portfolio|https?:\/\/(?!\S*linkedin)|www\.(?!linkedin))/i.test(text),
  };
}

const pct = (n) => Math.round(Math.max(0, Math.min(1, n)) * 100);
const RELATED_CREDIT = 0.4;

function scoreSkills(job, text) {
  const have = new Map(SKILLS.map((s) => [s.name, findSkill(s, text)]));
  const rows = job.skills.map((row) => {
    const hits = have.get(row.name);
    let status = hits.length ? "match" : "missing";
    let via = "";
    if (!hits.length && row.skill.group) {
      const near = SKILLS.find((s) => s.group === row.skill.group && s.name !== row.name && have.get(s.name).length);
      if (near) { status = "related"; via = near.name; }
    }
    return {
      name: row.name, level: row.level, weight: row.weight, count: row.count, category: row.skill.category,
      soft: row.skill.soft, status, via, inResume: hits.length, jdHits: row.hits, resumeHits: hits,
    };
  });
  const total = rows.reduce((a, r) => a + r.weight, 0);
  const got = rows.reduce((a, r) => a + r.weight * (r.status === "match" ? 1 : r.status === "related" ? RELATED_CREDIT : 0), 0);
  const order = { missing: 0, related: 1, match: 2 };
  rows.sort((a, b) => order[a.status] - order[b.status] || b.weight - a.weight || b.count - a.count);
  return { rows, total, ratio: total ? got / total : null };
}

/**
 * Main entry. `file` is optional information from the file reader:
 * { kind, pages, columns, scanned, images }.
 */
export function analyse(resumeInput, jobInput = "", file = {}, now = new Date()) {
  const resume = parseResume(resumeInput);
  const job = normalise(jobInput) ? parseJob(jobInput) : null;
  const useJob = Boolean(job && job.skills.length);
  const words = wordCount(resume.text);
  const fixes = [];
  const parts = [];
  const add = (key, label, weight, ratio, note) => parts.push({ key, label, weight, ratio, score: pct(ratio), note });

  // 1. Skills match
  let skills = { rows: [], total: 0, ratio: null };
  if (useJob) {
    skills = scoreSkills(job, resume.text);
    const matched = skills.rows.filter((r) => r.status === "match").length;
    add("skills", "Skills match", 50, skills.ratio, `${matched} of ${skills.rows.length} skills from the job are in your resume`);
    for (const row of skills.rows.filter((r) => r.status !== "match" && !r.soft).slice(0, 6)) {
      const gain = (row.weight * (row.status === "related" ? 1 - RELATED_CREDIT : 1)) / skills.total;
      fixes.push({
        part: "skills", gain,
        title: `${row.level === "must" ? "Required skill missing" : "Skill missing"}: ${row.name}`,
        detail: row.status === "related"
          ? `You mention ${row.via}, which is close. If you have also used ${row.name}, name it.`
          : `The job mentions it ${row.count === 1 ? "once" : `${row.count} times`}. If you have used it, add it to Skills and to one bullet. If you have not, leave it out.`,
      });
    }
  }

  // 2. Experience and education fit
  const years = resumeYears(resume, now);
  const fit = [];
  if (useJob) {
    if (job.years) {
      const ratio = years == null ? 0.4 : Math.min(1, years / job.years);
      const ok = years != null && years >= job.years;
      fit.push({ ratio, ok, label: `${job.years}+ years of experience`, detail: years == null ? "No dates or total years found in your resume" : `Your resume shows about ${years} ${years === 1 ? "year" : "years"}` });
      if (years == null) fixes.push({ part: "fit", gain: 0.3, title: "Show your years of experience", detail: "Add start and end dates to each job, like “Jan 2023 – Present”, so the total can be worked out." });
    }
    if (job.degree) {
      const mine = resumeDegree(resume.sections.education || resume.text);
      const ok = Boolean(mine && mine[0] >= job.degree[0]);
      fit.push({ ratio: ok ? 1 : mine ? 0.5 : 0.2, ok, label: `Education: ${job.degree[1]}`, detail: mine ? `Your resume shows ${mine[1]}` : "No degree found in your resume" });
      if (!mine) fixes.push({ part: "fit", gain: 0.3, title: "Add your degree", detail: "The job asks about education. Write the full degree name, college and year." });
    }
    if (job.title) {
      const ok = resume.text.toLowerCase().includes(job.title.toLowerCase());
      const words = job.title.toLowerCase().split(/[^a-z0-9+#.]+/).filter((w) => w.length > 2 && !/^(senior|junior|lead|and|the)$/.test(w));
      const some = words.length ? words.filter((w) => resume.text.toLowerCase().includes(w)).length / words.length : 0;
      fit.push({ ratio: ok ? 1 : some * 0.7, ok, label: `Job title: ${job.title}`, detail: ok ? "The same title appears in your resume" : "This exact title is not in your resume" });
      if (!ok) fixes.push({ part: "fit", gain: (1 - some * 0.7) / 3, title: `Use the job title “${job.title}”`, detail: "If it describes you honestly, put it in your headline or summary. Recruiters often search by title." });
    }
    if (fit.length) add("fit", "Experience fit", 10, fit.reduce((a, f) => a + f.ratio, 0) / fit.length, `${fit.filter((f) => f.ok).length} of ${fit.length} basics met`);
  }

  // 3. Impact of the bullet points
  const bullets = resume.bullets.map((b) => ({ ...checkBullet(b.text), section: b.section }));
  const share = (test) => (bullets.length ? bullets.filter(test).length / bullets.length : 0);
  const verbs = share((b) => b.strongVerb);
  const numbers = share((b) => b.hasNumber);
  const enough = Math.min(1, bullets.length / 5);
  // Numbers in half the bullets already earns full marks: not every line needs one.
  add("impact", "Impact", 17, enough * (0.5 * Math.min(1, numbers / 0.5) + 0.5 * Math.min(1, verbs / 0.85)),
    bullets.length ? `${bullets.filter((b) => b.hasNumber).length} of ${bullets.length} bullet points have a number` : "No bullet points found under experience or projects");
  if (bullets.length < 5) fixes.push({ part: "impact", gain: 0.5, title: bullets.length ? "Add more bullet points" : "Add bullet points to your experience", detail: "Give each job or project 3 to 5 bullets. Say what you did, how, and what changed." });
  if (bullets.length && numbers < 0.5) {
    const need = Math.ceil(bullets.length * 0.5) - bullets.filter((b) => b.hasNumber).length;
    fixes.push({ part: "impact", gain: 0.5 * enough * (1 - numbers / 0.5), title: `Add numbers to ${need} more bullet ${need === 1 ? "point" : "points"}`, detail: "Team size, users, money, time saved or percentage. Use only real figures you can explain in an interview." });
  }
  if (bullets.length && verbs < 0.85) fixes.push({ part: "impact", gain: 0.5 * enough * (1 - verbs / 0.85), title: "Start bullets with action verbs", detail: "Replace openings like “Responsible for” with Built, Led, Reduced or Managed. See the Bullets tab." });

  // 4. Sections and contact details
  const contact = findContact(resume.text);
  const has = (name) => Boolean(resume.sections[name]?.trim());
  const checks = [
    ["Email address", contact.email, 2, "Recruiters need it to reach you. Put it at the top as plain text."],
    ["Phone number", contact.phone, 2, "Add a 10-digit number with country code at the top."],
    ["LinkedIn link", contact.linkedin, 1, "Add your LinkedIn profile URL near your email."],
    ["Portfolio or GitHub link", contact.link, 0.5, "Optional for many roles, but useful for tech and design."],
    ["Summary", has("summary"), 1, "Add 2 or 3 lines on who you are and what you are looking for."],
    ["Experience or projects", has("experience") || has("projects"), 3, "Add a section with the heading “Experience” or “Projects”."],
    ["Education", has("education"), 2, "Add a section with the heading “Education”."],
    ["Skills", has("skills"), 2, "Add a section with the heading “Skills” and list your tools by name."],
  ].map(([label, ok, weight, tip]) => ({ label, ok, weight, tip }));
  const checkTotal = checks.reduce((a, c) => a + c.weight, 0);
  add("sections", "Sections and contact", 13, checks.reduce((a, c) => a + (c.ok ? c.weight : 0), 0) / checkTotal, `${checks.filter((c) => c.ok).length} of ${checks.length} found`);
  for (const c of checks) if (!c.ok && c.weight >= 1) fixes.push({ part: "sections", gain: c.weight / checkTotal, title: `Missing: ${c.label}`, detail: c.tip });

  // 5. Can software read the file?
  const format = [];
  const rule = (ok, label, detail, cost) => format.push({ ok, label, detail, cost });
  if (file.kind === "pdf" || file.kind === "docx") rule(!file.scanned, "Text can be read", file.scanned ? "This looks like a scanned image, so software sees almost no text. Export a PDF from Word or Google Docs instead." : "Your file has real, selectable text.", 1);
  if (file.kind === "pdf") rule(!file.columns, "Single column layout", file.columns ? "Side-by-side columns were found. Some systems read across them and mix up the lines." : "Lines read from top to bottom without mixing.", 0.35);
  if (file.pages) rule(file.pages <= 2, "Length in pages", `${file.pages} ${file.pages === 1 ? "page" : "pages"}. ${file.pages <= 2 ? "Good for most roles." : "Try to cut it to 2."}`, 0.2);
  rule(words >= 200 && words <= 1100, "Word count", `${words} words. ${words < 200 ? "This is thin. Aim for 300 to 800." : words > 1100 ? "This is long. Aim for 300 to 800." : "Within a normal range."}`, words < 100 ? 0.6 : 0.3);
  const odd = (resume.text.match(/[\ufffd\ue000-\uf0a6\uf0a8-\uf0b6\uf0b8-\uf8ff]/gu) || []).length;
  rule(odd < 5, "Characters", odd < 5 ? "No broken symbols found." : `${odd} unreadable symbols found, usually from icon fonts. Replace icons with plain words.`, 0.25);
  const longLines = bullets.filter((b) => b.words > 34).length;
  rule(longLines <= 2, "Bullet length", longLines <= 2 ? "Bullets are a comfortable length." : `${longLines} bullets are longer than 34 words.`, 0.2);
  add("format", "Readable by software", 10, 1 - Math.min(1, format.reduce((a, f) => a + (f.ok ? 0 : f.cost), 0)), format.every((f) => f.ok) ? "No problems found" : `${format.filter((f) => !f.ok).length} to fix`);
  for (const f of format) if (!f.ok) fixes.push({ part: "format", gain: Math.min(1, f.cost), title: `Fix: ${f.label.toLowerCase()}`, detail: f.detail });

  const weightTotal = parts.reduce((a, p) => a + p.weight, 0);
  const exact = parts.reduce((a, p) => a + p.weight * p.ratio, 0) / weightTotal;
  const score = file.scanned ? Math.min(20, pct(exact)) : pct(exact);
  for (const f of fixes) f.points = Math.round((parts.find((p) => p.key === f.part).weight * f.gain * 100) / weightTotal);
  fixes.sort((a, b) => b.points - a.points);

  return {
    score, band: band(score), parts, fixes: fixes.filter((f) => f.points >= 1), skills: skills.rows, bullets, checks, format, fit,
    contact, words, years, hasJob: useJob, jobTooThin: Boolean(job && !job.skills.length), jobTitle: job?.title || "", job, resume,
  };
}

export function band(score) {
  if (score >= 80) return { key: "strong", label: "Strong match", line: "Ready to send. Polish the last few points if you have time." };
  if (score >= 65) return { key: "good", label: "Good match", line: "A few edits can make this clearly stronger." };
  if (score >= 45) return { key: "partial", label: "Partial match", line: "Fix the top items below before you apply." };
  return { key: "low", label: "Needs work", line: "Start with the first three fixes. They move the score the most." };
}

/** Removes personal details before any text is sent to the AI. */
export function redact(input) {
  const text = normalise(input);
  const first = text.split("\n")[0] || "";
  const name = /^[\p{L}.'’ -]{3,40}$/u.test(first) && wordCount(first) <= 4 && wordCount(first) >= 2 && !headingOf(first) && !/resume|curriculum/i.test(first) ? first : "";
  let out = text
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]")
    .replace(/\b(?:https?:\/\/|www\.)\S+|\b(?:linkedin|github)\.com\/\S+/gi, "[link]")
    .replace(/(?<!\d)\(?\+?\d(?:[ ().-]{0,2}\d){9,12}(?!\d)/g, "[phone]");
  if (name) out = out.replace(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "[Candidate]");
  return { text: out, name };
}
