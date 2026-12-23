import test from "node:test";
import assert from "node:assert/strict";
import { buildMessages, cleanAnswer, maskNewNumbers, parseAnswer, readInput } from "../lib/ai.js";
import { onRequestPost } from "../functions/api/ai.js";
import { SAMPLE_JOB, SAMPLE_RESUME } from "../public/js/samples.js";

const good = {
  verdict: "Good fit.", strengths: ["React work"], gaps: [{ gap: "TypeScript", fix: "Learn it" }], summary: "Built 12 sites and grew sales 300%.",
  rewrites: [
    { before: "Responsible for fixing bugs reported by clients", after: "Fixed 95% of client bugs within a day" },
    { before: "Led a team of ten at Google", after: "Led ten people" },
  ],
  questions: ["Why React?"],
};
const post = (body, env, headers = {}) =>
  onRequestPost({ request: new Request("https://x.test/api/ai", { method: "POST", body: JSON.stringify(body), headers }), env });
const review = { task: "review", resume: SAMPLE_RESUME, job: SAMPLE_JOB };

test("numbers the candidate never wrote become [X]", () => {
  assert.equal(maskNewNumbers("Built 12 sites, saved 1,500 hours", "12 sites"), "Built 12 sites, saved [X] hours");
});

test("invented bullets are dropped and invented numbers are masked", () => {
  const a = cleanAnswer(good, review);
  assert.equal(a.rewrites.length, 1);
  assert.equal(a.rewrites[0].after, "Fixed [X]% of client bugs within a day");
  assert.equal(a.summary, "Built 12 sites and grew sales [X]%.");
});

test("answers wrapped in fences, thinking or raw line breaks still parse", () => {
  assert.deepEqual(parseAnswer({ response: '<think>{x}</think>```json\n{"a":1}\n```' }), { a: 1 });
  assert.deepEqual(parseAnswer({ choices: [{ message: { content: '{"letter":"Dear\n\nMe"}' } }] }), { letter: "Dear\n\nMe" });
  assert.equal(parseAnswer({ response: "Sorry" }), null);
});

test("input checks", () => {
  assert.ok(readInput({ task: "other" }).error);
  assert.ok(readInput({ task: "cover", resume: SAMPLE_RESUME }).error);
  assert.equal(readInput({ ...review, language: "zz" }).input.language, "en");
  assert.match(buildMessages(readInput({ ...review, language: "hinglish" }).input)[0].content, /Hinglish/);
});

test("endpoint: falls back to the next model, then fails politely", async () => {
  const calls = [];
  const env = { AI: { run: async (m) => { calls.push(m); if (calls.length === 1) throw new Error("busy"); return { response: JSON.stringify(good) }; } } };
  const ok = await post(review, env);
  assert.equal(ok.status, 200);
  assert.equal(calls.length, 2);
  assert.equal((await post(review, { AI: { run: async () => ({ response: "no" }) } })).status, 502);
  assert.equal((await post(review, {})).status, 503);
  assert.equal((await post(review, env, { Origin: "https://evil.test" })).status, 403);
});
