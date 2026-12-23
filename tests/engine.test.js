import test from "node:test";
import assert from "node:assert/strict";
import { analyse, checkBullet, parseJob, parseResume, redact, resumeYears } from "../public/js/engine.js";
import { findSkill, SKILLS } from "../public/js/skills.js";
import { SAMPLE_JOB, SAMPLE_RESUME } from "../public/js/samples.js";

const NOW = new Date("2026-12-23");
const found = (text) => SKILLS.filter((s) => findSkill(s, text).length).map((s) => s.name);
const run = (r, j, f) => analyse(r, j, f, NOW);

test("similar skill names are not confused", () => {
  assert.deepEqual(found("Java"), ["Java"]);
  assert.deepEqual(found("JavaScript"), ["JavaScript"]);
  assert.deepEqual(found("Node.js."), ["Node.js"]);
  assert.deepEqual(found("C++ and C#"), ["C++", "C#"]);
  assert.deepEqual(found("React Native"), ["React Native"]);
});

test("everyday words are not read as skills", () => {
  assert.deepEqual(found("You will excel here, react quickly, go to market, take rest and express ideas"), []);
  assert.deepEqual(found("We are hiring!"), []);
  assert.deepEqual(found("Excel, Go, REST"), ["Go", "REST API", "Excel"]);
});

test("every dictionary entry matches its own name", () => {
  for (const s of SKILLS) assert.ok(findSkill(s, `Knows ${s.name}.`).length, s.name);
  assert.equal(new Set(SKILLS.map((s) => s.name)).size, SKILLS.length);
});

test("job description: importance, years, degree and title", () => {
  const job = parseJob(SAMPLE_JOB);
  const level = Object.fromEntries(job.skills.map((s) => [s.name, s.level]));
  assert.equal(level.TypeScript, "must");
  assert.equal(level["REST API"], "must");
  assert.equal(level.Git, "must");
  assert.equal(level["Next.js"], "nice");
  assert.equal(level["Web accessibility"], "nice");
  assert.equal(job.years, 2);
  assert.equal(job.degree[1], "a bachelor's degree");
  assert.equal(job.title, "Frontend Developer");
});

test("importance is judged per sentence", () => {
  const level = Object.fromEntries(parseJob("We build shops. React is a must. Docker is a plus.").skills.map((s) => [s.name, s.level]));
  assert.deepEqual(level, { React: "must", Docker: "nice" });
});

test("short lines without bullets do not end the requirements list", () => {
  const job = parseJob("Requirements\nReact and Redux\nDocker preferred\nMySQL basics\nBenefits:\nExcel training");
  const level = Object.fromEntries(job.skills.map((s) => [s.name, s.level]));
  assert.deepEqual(level, { React: "must", Redux: "must", Docker: "nice", MySQL: "must", Excel: "normal" });
});

test("overlapping jobs are not counted twice and education dates are ignored", () => {
  const r = parseResume("Experience\nA\nJan 2020 - Dec 2021\nB\nJun 2021 – Dec 2022\nEducation\nB.Com 2014 - 2017");
  assert.equal(resumeYears(r, NOW), 3);
  assert.equal(resumeYears(parseResume("Work Experience\nA 03/2024 - Present"), NOW), 2.8);
});

test("wrapped bullets are joined", () => {
  const r = parseResume("EXPERIENCE\nDev, Acme\n• Built a billing system for wholesale shops that prints\ninvoices and tracks stock\n• Led 4 people on delivery");
  assert.equal(r.bullets.length, 2);
  assert.match(r.bullets[0].text, /prints invoices and tracks stock$/);
});

test("bullet verdicts", () => {
  assert.equal(checkBullet("Reduced checkout time by 40% by caching product data").verdict, "strong");
  assert.equal(checkBullet("Responsible for handling clients").verdict, "weak");
  assert.equal(checkBullet("Reduced load time from 5.1s to 1.9s by splitting code").hasNumber, true);
  assert.equal(checkBullet("Built pages with HTML5 and ES6 for clients").hasNumber, false);
  assert.equal(checkBullet("Built internal tools for the support team in 2023").hasNumber, false);
});

test("sample gives a believable score with useful fixes", () => {
  const a = run(SAMPLE_RESUME, SAMPLE_JOB);
  assert.ok(a.score >= 50 && a.score <= 78, `score ${a.score}`);
  const status = Object.fromEntries(a.skills.map((s) => [s.name, s.status]));
  assert.equal(status.React, "match");
  assert.equal(status.TypeScript, "missing");
  assert.equal(status.MongoDB, "related");
  assert.ok(a.fixes.some((f) => f.title.includes("TypeScript")));
});

test("adding a missing skill raises the score by about the promised points", () => {
  const before = run(SAMPLE_RESUME, SAMPLE_JOB);
  const promised = before.fixes.find((f) => f.title.includes("TypeScript")).points;
  const after = run(SAMPLE_RESUME.replace("Skills\nJavaScript", "Skills\nTypeScript, JavaScript"), SAMPLE_JOB);
  assert.ok(Math.abs(after.score - before.score - promised) <= 1);
});

test("works without a job description, with empty text and with scanned files", () => {
  const a = run(SAMPLE_RESUME, "");
  assert.equal(a.hasJob, false);
  assert.ok(!a.parts.some((p) => p.key === "skills"));
  assert.ok(run("", "").score < 30);
  assert.ok(run(SAMPLE_RESUME, "", { kind: "pdf", pages: 1, scanned: true }).score <= 20);
  assert.equal(run(SAMPLE_RESUME, "Come and join our lovely office").jobTooThin, true);
});

test("personal details are removed before AI use", () => {
  const { text, name } = redact(SAMPLE_RESUME);
  assert.equal(name, "Riya Mehta");
  assert.doesNotMatch(text, /riya|90000|github\.com/i);
  assert.match(text, /Jul 2024 – Present/);
  assert.match(text, /2020 - 2024/);
});
