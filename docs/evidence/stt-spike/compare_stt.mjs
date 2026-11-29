// BTHOR-2 spike: compare two speech-to-text providers on filler-word retention.
// Usage (from this folder):  node compare_stt.mjs
// Needs: .env with DEEPGRAM_API_KEY and ASSEMBLYAI_API_KEY, audio/answer1..5 (.m4a/.webm/.wav), Hand_Count_Sheet.csv filled in.
// Writes results.json and results.md. Keys are only read from .env and never printed.
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
const TYPES = { webm: "audio/webm", m4a: "audio/mp4", mp4: "audio/mp4", wav: "audio/wav", mp3: "audio/mpeg", ogg: "audio/ogg" };
// Accept answerN with any common audio extension (e.g. Sound Recorder saves .m4a).
const findAudio = (file) => {
  const base = file.replace(/.[^.]+$/, "");
  const hit = readdirSync("audio").find((f) => f.replace(/.[^.]+$/, "").toLowerCase() === base.toLowerCase() && TYPES[f.split(".").pop().toLowerCase()]);
  return hit ? { path: `audio/${hit}`, type: TYPES[hit.split(".").pop().toLowerCase()] } : null;
};
let CURRENT_TYPE = "audio/webm";

process.loadEnvFile(".env");
const DG = process.env.DEEPGRAM_API_KEY;
const AAI = process.env.ASSEMBLYAI_API_KEY;
if (!DG || !AAI) throw new Error("Fill in DEEPGRAM_API_KEY and ASSEMBLYAI_API_KEY in .env first.");

// Only the um/uh family is compared: these are the tokens both providers document as filler words.
const FILLER = /^(u+m+|u+h+|e+r+m*|h+m+|m+h*m+)$/;
const countFillers = (text) =>
  text.toLowerCase().split(/[^a-z']+/).filter((w) => FILLER.test(w)).length;

const deepgramModel = (model) => async (bytes) => {
  const t0 = performance.now();
  const res = await fetch(`https://api.deepgram.com/v1/listen?model=${model}&filler_words=true&punctuate=true`, {
    method: "POST",
    headers: { Authorization: `Token ${DG}`, "Content-Type": CURRENT_TYPE },
    body: bytes,
  });
  if (!res.ok) throw new Error(`Deepgram ${res.status}: ${await res.text()}`);
  const json = await res.json();
  return { text: json.results.channels[0].alternatives[0].transcript, ms: Math.round(performance.now() - t0) };
};

async function assemblyai(bytes) {
  const t0 = performance.now();
  const headers = { authorization: AAI };
  const up = await fetch("https://api.assemblyai.com/v2/upload", {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/octet-stream" },
    body: bytes,
  });
  if (!up.ok) throw new Error(`AssemblyAI upload ${up.status}: ${await up.text()}`);
  const { upload_url } = await up.json();
  const job = await fetch("https://api.assemblyai.com/v2/transcript", {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ audio_url: upload_url, disfluencies: true }),
  }).then((r) => r.json());
  if (!job.id) throw new Error(`AssemblyAI transcript request failed: ${JSON.stringify(job)}`);
  for (;;) {
    await new Promise((r) => setTimeout(r, 2000));
    const t = await fetch(`https://api.assemblyai.com/v2/transcript/${job.id}`, { headers }).then((r) => r.json());
    if (t.status === "completed") return { text: t.text ?? "", ms: Math.round(performance.now() - t0) };
    if (t.status === "error") throw new Error(`AssemblyAI error: ${t.error}`);
  }
}

const rows = readFileSync("Hand_Count_Sheet.csv", "utf8").trim().split(/\r?\n/).slice(1).map((l) => l.split(","));
const results = [];
for (const [file, um, uh] of rows) {
  const found = findAudio(file);
  if (!found) { console.log(`skip ${file} (missing)`); continue; }
  const { path } = found;
  CURRENT_TYPE = found.type;
  const hand = Number(um || 0) + Number(uh || 0);
  const bytes = readFileSync(path);
  const r = { file, hand_um_uh: hand };
  for (const [name, fn] of [["deepgram_nova3", deepgramModel("nova-3")], ["deepgram_nova2", deepgramModel("nova-2")], ["assemblyai", assemblyai]]) {
    try {
      const { text, ms } = await fn(bytes);
      const found = countFillers(text);
      r[name] = { fillers: found, recall: hand ? Math.min(found, hand) / hand : null, latency_ms: ms, text };
    } catch (e) {
      r[name] = { error: String(e.message).slice(0, 300) };
    }
  }
  results.push(r);
  console.log(file, "hand:", hand, "nova-3:", r.deepgram_nova3.fillers ?? "ERR", "nova-2:", r.deepgram_nova2.fillers ?? "ERR", "assemblyai:", r.assemblyai.fillers ?? "ERR");
}

const pct = (x) => (x == null ? "n/a" : `${Math.round(x * 100)}%`);
const P = ["deepgram_nova3", "deepgram_nova2", "assemblyai"];
const avg = (k, f) => { const v = results.map((r) => r[k]?.[f]).filter((x) => typeof x === "number"); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const sum = (k) => results.reduce((a, r) => a + (r[k]?.fillers ?? 0), 0);
const cell = (x) => `${x.fillers ?? "error"} (${pct(x.recall)}, ${x.latency_ms ?? "-"} ms)`;
let md = "| Recording | Hand count (um/uh) | Deepgram nova-3 | Deepgram nova-2 | AssemblyAI |\n|---|---|---|---|---|\n";
for (const r of results) md += `| ${r.file} | ${r.hand_um_uh} | ${P.map((k) => cell(r[k])).join(" | ")} |\n`;
md += `| **Total / average** | ${results.reduce((a, r) => a + r.hand_um_uh, 0)} | ${P.map((k) => `${sum(k)} found, recall ${pct(avg(k, "recall"))}, ${Math.round(avg(k, "latency_ms") ?? 0)} ms`).join(" | ")} |\n`;
writeFileSync("results.json", JSON.stringify(results, null, 2));
writeFileSync("results.md", md);
console.log("\n" + md + "\nSaved results.json and results.md");
