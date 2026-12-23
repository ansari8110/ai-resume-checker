import { buildMessages, cleanAnswer, MAX_TOKENS, parseAnswer, readInput } from "../../lib/ai.js";

// Tried in order. If a model is busy, retired or answers badly, the next one is used.
const MODELS = [
  "@cf/google/gemma-4-26b-a4b-it",
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  "@cf/zai-org/glm-4.7-flash",
];
const MAX_PER_HOUR = 15;
const MAX_BODY = 40_000;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });

/** Counts requests per visitor in Cloudflare's edge cache. Only a hash of the IP is used, for one hour. */
async function overLimit(request) {
  if (typeof caches === "undefined" || !caches.default) return false;
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const hour = Math.floor(Date.now() / 3_600_000);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`resume-checker:${hour}:${ip}`));
  const id = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const key = new Request(new URL(`/__limit/${id}`, request.url));
  const count = Number(await (await caches.default.match(key))?.text()) || 0;
  if (count >= MAX_PER_HOUR) return true;
  await caches.default.put(key, new Response(String(count + 1), { headers: { "Cache-Control": "max-age=3600" } }));
  return false;
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return json({ error: "Not allowed." }, 403);

  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({ error: "The text is too long." }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: "Invalid request." }, 400); }

  const { input, error } = readInput(body);
  if (error) return json({ error }, 400);
  if (!env.AI) return json({ error: "AI is not connected on this site. Your score and fixes still work." }, 503);
  if (await overLimit(request)) return json({ error: "You have used the AI many times this hour. Please try again later. Your score and fixes still work." }, 429);

  const messages = buildMessages(input);
  for (const model of MODELS) {
    try {
      const out = await env.AI.run(model, { messages, max_tokens: MAX_TOKENS[input.task], temperature: 0.4 });
      const answer = cleanAnswer(parseAnswer(out), input);
      if (answer) return json({ ...answer, model });
      console.log(`${model}: unusable answer`);
    } catch (e) {
      console.log(`${model}: ${e.message}`);
    }
  }
  return json({ error: "The AI is busy right now. Try again in a minute. Your score and fixes still work." }, 502);
}

export function onRequestGet() {
  return json({ error: "Use POST." }, 405);
}
