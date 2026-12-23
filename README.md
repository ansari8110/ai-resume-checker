# 📄 ShortlistKaro – AI resume checker

Add a resume and a job description. Get a match score, the skills that are missing, and help to fix it. Free, no login.

![Score and the fixes that matter most](docs/screenshots/score.jpg)

![Job description marked up with matched and missing skills](docs/screenshots/skills.jpg)

_Screenshots use a fictional resume and job._

## What it does
- **Reads PDF, DOCX and TXT** in the browser. The file is never uploaded
- **Scores the match out of 100** across skills, experience fit, impact, sections and software readability
- **Sorts the fixes by points**, so you know what to change first
- **Marks up the job description**: highlighted skills are in the resume, underlined ones are missing
- **Knows related skills**: MySQL earns part credit when the job asks for PostgreSQL
- **Checks every bullet point** for weak openings, missing numbers and length
- **Warns about files that hiring software misreads**: scanned PDFs, two-column layouts, broken icon fonts
- **Rescores as you type**, so you can see each edit pay off
- **AI help**: recruiter-style review in English, Hinglish or Hindi, bullet rewrites, a cover letter and likely interview questions
- **Saves a PDF report** and keeps past scores on the device

## How it works
```mermaid
flowchart LR
  A[PDF, DOCX or text] --> B[Read in the browser]
  J[Job description] --> C
  B --> C[Scoring engine in the browser]
  C --> D[Score, fixes, marked-up job]
  D -. only when the user asks .-> E[Name, email, phone and links removed]
  E --> F[Pages Function]
  F --> G[Workers AI]
  G --> H[Answer checked, then shown]
```

The score comes from plain, testable code, not from the AI. The same resume always gets the same score, and it still works if the AI is down.

### How the score is built
| Part | Weight | What it looks at |
|---|---|---|
| Skills match | 50 | 210 skills with their other names. Required skills count 3 times as much as nice-to-have ones |
| Impact | 17 | Bullets that start with an action verb and include a number |
| Sections and contact | 13 | Email, phone, LinkedIn, summary, experience, education, skills |
| Experience fit | 10 | Years, degree and job title compared with the job |
| Readable by software | 10 | Real text, single column, length, broken characters |

Without a job description, the skills and fit parts are left out and the rest is scaled to 100. The score is an estimate, because each company's hiring software works differently.

### Keeping the AI honest
- Any number in a rewrite that is not in the resume is replaced with `[X]` for the user to fill in
- A suggested rewrite is dropped if its original line is not really in the resume
- Text inside the resume or job description is treated as data, not as instructions
- If one model fails or answers badly, the next one is tried

## Privacy
The resume stays in the browser unless the user presses an AI button. Then the text goes to Cloudflare Workers AI after the name, email, phone number and links are removed. This app does not store resumes. Past scores (job title and number only) stay in the browser.

## Tech stack
| Part | Tech |
|---|---|
| Front end | HTML, CSS and JavaScript modules, no build step |
| File reading | [PDF.js](https://github.com/mozilla/pdf.js), [mammoth.js](https://github.com/mwilliamson/mammoth.js) |
| API | Cloudflare Pages Functions, limited to 15 AI requests per visitor per hour |
| AI | Cloudflare Workers AI (Gemma 4, with Llama 3.3 70B and GLM 4.7 Flash as fallbacks) |
| Tests | Node's built-in test runner |

## Project structure
```
public/js/skills.js   skill dictionary and matching
public/js/engine.js   parsing and scoring (no DOM, fully tested)
public/js/reader.js   PDF, DOCX and TXT reading
public/js/app.js      user interface
functions/api/ai.js   AI endpoint
lib/ai.js             prompts and answer checks
tests/                engine and API tests
```

## Run locally
```bash
npm test                  # no install needed
npx wrangler login        # once, for the AI
npx wrangler pages dev
```

## Deploy your own
Fork this repo, create a Cloudflare Pages project from it, leave the build command empty and set the output folder to `public`. The AI binding is already in `wrangler.toml`, so there is no API key to add.

---
Built by **Mohd Faisal Ansari** ([@ansari8110](https://github.com/ansari8110)). MIT licence.
