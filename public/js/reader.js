// Reads PDF, DOCX and TXT files inside the browser. The file is never uploaded.
const MAX_BYTES = 8 * 1024 * 1024;
let pdfjs;

export class ReadError extends Error {}

export async function readFile(file) {
  if (file.size > MAX_BYTES) throw new ReadError("This file is larger than 8 MB. Export a smaller PDF and try again.");
  const ext = file.name.split(".").pop().toLowerCase();
  if (ext === "pdf" || file.type === "application/pdf") return readPdf(await file.arrayBuffer());
  if (ext === "docx") return readDocx(await file.arrayBuffer());
  if (ext === "txt" || ext === "md" || file.type === "text/plain") return { text: await file.text(), kind: "txt" };
  if (ext === "doc") throw new ReadError("Old .doc files can't be read here. Open it in Word or Google Docs and save it as PDF or DOCX.");
  if (/^(png|jpe?g|webp|heic)$/.test(ext)) throw new ReadError("This is a picture of a resume. Upload the PDF or DOCX, or paste the text.");
  throw new ReadError("Upload a PDF, DOCX or TXT file, or paste the text.");
}

async function readPdf(buffer) {
  if (!pdfjs) {
    pdfjs = await import("/vendor/pdf.min.js");
    pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.js";
  }
  let doc;
  try {
    doc = await pdfjs.getDocument({ data: buffer, isEvalSupported: false }).promise;
  } catch (e) {
    if (e?.name === "PasswordException") throw new ReadError("This PDF has a password. Save a copy without one and try again.");
    throw new ReadError("This PDF could not be opened. Export it again, or paste the text.");
  }
  const pages = [];
  let columns = false;
  for (let n = 1; n <= Math.min(doc.numPages, 12); n++) {
    const page = await doc.getPage(n);
    const { items } = await page.getTextContent();
    const lines = toLines(items);
    columns ||= hasColumns(lines, page.getViewport({ scale: 1 }).width);
    pages.push(lines.map((l) => l.text).join("\n"));
  }
  const text = pages.join("\n");
  const result = { text, kind: "pdf", pages: doc.numPages, columns, scanned: text.replace(/\s/g, "").length < 80 * doc.numPages };
  doc.loadingTask?.destroy?.();
  return result;
}

/** Joins PDF text pieces into lines, in the same order that most resume software reads them. */
export function toLines(items) {
  const lines = [];
  let line = null;
  for (const it of items) {
    if (typeof it.str !== "string") continue;
    const [x, y] = [it.transform[4], it.transform[5]];
    const size = Math.abs(it.transform[3]) || it.height || 10;
    if (!line || Math.abs(line.y - y) > size * 0.5) {
      if (!it.str.trim()) continue;
      const gap = line ? line.y - y : 0;
      if (line && gap > size * 2.4) lines.push({ text: "", x: 0, end: 0, y });
      line = { text: it.str, x, y, end: x + it.width };
      lines.push(line);
    } else {
      const space = x - line.end;
      line.text += (space > size * 0.18 && !/\s$/.test(line.text) && !/^\s/.test(it.str) ? " " : "") + it.str;
      line.end = Math.max(line.end, x + it.width);
    }
  }
  return lines;
}

/** Two columns: many lines start in the right part of the page, level with lines on the left. */
export function hasColumns(lines, width) {
  const real = lines.filter((l) => l.text.trim().length > 8);
  const right = real.filter((l) => l.x > width * 0.3 && l.x < width * 0.75);
  if (right.length < 8) return false;
  const starts = {};
  for (const l of right) { const k = Math.round(l.x / 6); starts[k] = (starts[k] || 0) + 1; }
  const aligned = Math.max(...Object.values(starts));
  const left = real.filter((l) => l.x < width * 0.25 && l.end < width * 0.72);
  return aligned >= 6 && left.length >= 5;
}

async function readDocx(buffer) {
  if (!window.mammoth) await loadScript("/vendor/mammoth.browser.min.js");
  let html;
  try {
    html = (await window.mammoth.convertToHtml({ arrayBuffer: buffer }, { convertImage: window.mammoth.images.imgElement(async () => ({ src: "" })) })).value;
  } catch {
    throw new ReadError("This DOCX could not be opened. Save it again in Word or Google Docs, or paste the text.");
  }
  // Parsed as an inert document, so nothing inside the file can run or load.
  const body = new DOMParser().parseFromString(html, "text/html").body;
  body.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
  const lines = [];
  body.querySelectorAll("p, h1, h2, h3, h4, h5, h6, li").forEach((el) => {
    if (el.tagName === "P" && el.closest("li")) return;
    const own = el.cloneNode(true);
    own.querySelectorAll("ul, ol").forEach((n) => n.remove());
    const text = own.textContent.trim();
    if (text) lines.push((el.tagName === "LI" ? "• " : "") + text);
  });
  const text = lines.join("\n");
  return { text, kind: "docx", scanned: text.replace(/\s/g, "").length < 80 };
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new ReadError("The file reader did not load. Check your internet and try again."));
    document.head.append(s);
  });
}
