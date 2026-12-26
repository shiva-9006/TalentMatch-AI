import { rows, aliases, skills } from "./sample.json";
const has = (s, t) =>
  new RegExp(
    "(?<!\\w)(?:" +
      s.replace(/[.*+?^$()|[\]\\]/g, "\\$&") +
      "|" +
      (aliases[s] || "(?!)") +
      ")(?!\\w)",
    "i",
  ).test(t);
const detect = (t) => skills.filter((s) => has(s, t));
const body = (r) => [r.title, r.description, ...r.skills].join(" ");
function words(t) {
  const counts = new Map();
  for (const s of t.toLowerCase().match(/[\w+#]{2,}/g) || [])
    counts.set(s, (counts.get(s) || 0) + 1);
  return counts;
}
function cosine(a, b) {
  const x = words(a),
    y = words(b);
  let n = 0;
  for (const [k, v] of x) n += v * (y.get(k) || 0);
  return n / (Math.hypot(...x.values()) * Math.hypot(...y.values()) || 1);
}
function match(p, j) {
  const found = j.skills.filter((s) => has(s, body(p)));
  const gaps = j.skills.filter((s) => !found.includes(s));
  const score = Math.round(
    (80 * found.length) / j.skills.length + 20 * cosine(body(p), body(j)),
  );
  const questions = [
    "How did you use " + (found[0] || "your skills") + " as a " + p.title + "?",
    "What did you measure to evaluate your work?",
    "How would you apply " +
      (gaps[0] || j.skills[0]) +
      " in the " +
      j.title +
      " role?",
  ];
  return { found, gaps, score, questions };
}
async function parse(file) {
  if (file.size > 5000000)
    throw Error("File too large. Choose a file below 5 MB.");
  let text = "";
  if (file.name.toLowerCase().endsWith(".pdf")) {
    const pdf = await import("./pdf.min.mjs");
    pdf.GlobalWorkerOptions.workerSrc = "./pdf.worker.min.mjs";
    const doc = await pdf.getDocument({
      data: await file.arrayBuffer(),
      isEvalSupported: false,
    }).promise;
    for (let i = 1; i <= Math.min(12, doc.numPages); i++) {
      const page = await doc.getPage(i);
      text +=
        (await page.getTextContent()).items
          .map((x) => (x.str || "") + (x.hasEOL ? "\n" : " "))
          .join("") + "\n";
    }
    await doc.destroy();
  } else text = await file.text();
  text = text.trim().slice(0, 30000);
  if (!text) throw Error("Paste resume text or choose a readable PDF.");
  return {
    name: text
      .split(/[\n|+0-9]/)[0]
      .trim()
      .slice(0, 80),
    description: text,
    skills: detect(text),
    email: text.match(/[\w.+-]+@[\w.-]+\.\w+/)?.[0] || "",
  };
}
const offset = Date.now() - Math.max(...rows.map((r) => Date.parse(r.created)));
for (const r of rows)
  r.created = new Date(Date.parse(r.created) + offset).toISOString();
window.portfolioRequest = async (path, method, data) => {
  if (path === "parse") return parse(data.get("file"));
  if (path === "ask") {
    const terms = detect(data.q);
    const sources = rows
      .filter((r) => r.kind === data.kind && r.active !== false)
      .map((r) => ({
        ...r,
        excerpt: r.description.slice(0, 450),
        rank:
          cosine(data.q, r.name + " " + body(r)) +
          terms.filter((s) => has(s, body(r))).length,
      }))
      .filter((r) => r.rank > 0.05)
      .sort((a, b) => b.rank - a.rank)
      .slice(0, 4);
    return {
      sources,
      answer: sources.length
        ? "Closest text matches with supporting excerpts."
        : "No matching text found. Try a skill or job title.",
    };
  }
  if (path === "state") {
    const jobs = rows.filter((r) => r.kind === "job");
    const people = rows
      .filter((r) => r.kind === "person")
      .map((p) => ({
        ...p,
        matches: Object.fromEntries(jobs.map((j) => [j.id, match(p, j)])),
      }));
    return { jobs, people, ai: false, demo: true };
  }
  if (method === "POST") {
    if (!data.skills.length) data.skills = detect(data.description);
    if (!data.skills.length) throw Error("Enter at least one skill.");
    const row = {
      ...data,
      id: crypto.randomUUID(),
      stage: "New",
      active: true,
      created: new Date().toISOString(),
    };
    rows.unshift(row);
    return row;
  }
  const i = rows.findIndex((r) => r.id === path.split("/")[1]);
  if (i < 0) throw Error("Record no longer available.");
  if (method === "DELETE") return rows.splice(i, 1)[0];
  if (data.job) data.stage = "New";
  return Object.assign(rows[i], data);
};
