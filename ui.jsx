import React, { useState as state, useEffect as effect } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  LayoutDashboard,
  BriefcaseBusiness,
  Users,
  Bookmark,
  CalendarDays,
  Sparkles,
  Settings,
  Menu,
  Search,
  Bell,
  ChevronDown,
  Plus,
  Upload,
  ArrowUpRight,
  ArrowRight,
  ChevronRight,
  X,
  CodeXml,
  PenTool,
  BrainCircuit,
  Database,
  ChartColumn,
  Check,
  MapPin,
  Trash2,
  Send,
  FileText,
  LogOut,
  PanelLeft,
  Building2,
  UserRound,
  SlidersHorizontal,
  Ellipsis,
  CheckCircle2,
  Monitor,
} from "lucide-react";
import "./style.css";
const nav = {
  Overview: LayoutDashboard,
  Jobs: BriefcaseBusiness,
  Candidates: Users,
  Shortlist: Bookmark,
  Interviews: CalendarDays,
  "AI Assistant": Sparkles,
};
const colors = ["teal", "blue", "violet", "orange", "rose"];
const stages = ["New", "Shortlisted", "Interview", "Hired", "Declined"];
const initials = (n) =>
  n
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0])
    .join("")
    .toUpperCase();
const request = async (path, method = "GET", body) => {
  if (window.portfolioRequest)
    return window.portfolioRequest(path, method, body);
  const file = body instanceof FormData;
  const res = await fetch("/api/" + path, {
    method,
    headers: {
      "X-Talent": "1",
      ...(!file && body ? { "Content-Type": "application/json" } : {}),
    },
    body: file ? body : JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok)
    throw Error(
      typeof data.detail === "string"
        ? data.detail
        : "Please check your entries.",
    );
  return data;
};
function Trend({ items }) {
  const points = Array.from(
    { length: 15 },
    (_, i) =>
      items.filter(
        (r) => Date.now() - Date.parse(r.created) < (15 - i) * 86400000,
      ).length,
  ).reverse();
  const coords = points.map((n, i) => [
    i * 6,
    29 - (25 * n) / Math.max(1, items.length),
  ]);
  return (
    <svg className="trend" viewBox="0 0 84 32">
      <path
        d={"M" + coords.join(" L") + " V32 H0Z"}
        fill="currentColor"
        opacity=".09"
      />
      <polyline
        points={coords.join(" ")}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
function JobIcon({ job }) {
  const i = ["Design", "Engineering", "Data", "Product"].indexOf(job.name);
  const n = /\bAI\b/i.test(job.title)
    ? 2
    : /backend/i.test(job.title)
      ? 3
      : ([0, 1, 4, 2][i] ?? 1);
  const Icon = [PenTool, CodeXml, BrainCircuit, Database, ChartColumn][n];
  return (
    <span className={"tile " + ["violet", "blue", "teal", "orange", "rose"][n]}>
      <Icon size={20} />
    </span>
  );
}
function Avatar({ p }) {
  return (
    <span className={"avatar " + colors[p.name.charCodeAt(0) % 5]}>
      {initials(p.name)}
    </span>
  );
}
function App() {
  const [data, set] = state({ jobs: [], people: [] }),
    [page, P] = state("Overview"),
    [modal, M] = state(""),
    [menu, U] = state(false),
    [query, Q] = state(""),
    [role, R] = state(""),
    [stage, S] = state(""),
    [pid, I] = state(""),
    [candidate, C] = state(false),
    [self, B] = state(localStorage.profile || ""),
    [busy, W] = state(false),
    [error, E] = state(""),
    [form, F] = state({}),
    [chat, H] = state([]),
    [question, A] = state(""),
    [toast, T] = state(""),
    [username, N] = state(localStorage.username || "Alex Morgan");
  const { jobs, people, ai } = data,
    active = jobs.filter((j) => j.active),
    me = people.find((p) => p.id === self),
    person = people.find((p) => p.id === pid);
  const selected = jobs.find((j) => j.id === role);
  const home = page === "Overview";
  const load = async () => {
    let d = await request("state");
    if (d.locked) {
      C(!d.recruiter);
      if (!d.recruiter) {
        P((prev) =>
          ["Job matches", "My resume", "AI Assistant"].includes(prev)
            ? prev
            : "Job matches",
        );
        if (!d.people.some((p) => p.id === self)) B(d.people[0]?.id || "");
      }
    }
    set(d);
  };
  effect(() => {
    load().catch((e) => E(e.message));
  }, []);
  effect(() => {
    const fn = (e) => {
      if (e.key === "Escape") {
        M("");
        U(false);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        document.querySelector("#search")?.focus();
      }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, []);
  effect(() => {
    if (toast) {
      let t = setTimeout(() => T(""), 3000);
      return () => clearTimeout(t);
    }
  }, [toast]);
  const go = (page = "Overview", id = "") => {
    P(page);
    R(id);
    Q("");
    S("");
    M("");
    U(false);
    E("");
    window.scrollTo(0, 0);
  };
  const open = (name, fields = {}) => {
    E("");
    F(fields);
    M(name);
    U(false);
  };
  const run = async (f) => {
    E("");
    W(true);
    try {
      await f();
    } catch (e) {
      E(e.message);
    } finally {
      W(false);
    }
  };
  const mutate = (path, method, body, cb) =>
    run(async () => {
      let r = await request(path, method, body);
      await load();
      M("");
      T("Changes saved");
      cb?.(r);
    });
  const patch = (p, body) => mutate("records/" + p.id, "PATCH", body);
  const profile = (p, j) => {
    I(p.id);
    open("Candidate profile", { jid: j?.id || p.job });
  };
  const addJob = () => open("Post a job", { location: "Remote" });
  const upload = () =>
    open("Upload resume", { job: role || active[0]?.id || "" });
  const search = (r) =>
    query
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .every((t) =>
        [r.name, r.description, r.title, r.location, ...r.skills]
          .join(" ")
          .toLowerCase()
          .includes(t),
      );
  const ranked = people
    .filter(
      (p) =>
        search(p) &&
        (!stage || p.stage === stage) &&
        (page !== "Shortlist" || p.stage === "Shortlisted") &&
        (page !== "Interviews" || p.stage === "Interview"),
    )
    .map((p) => {
      let job =
        selected ||
        active.find((j) => j.id === p.job) ||
        active
          .slice()
          .sort((a, b) => p.matches[b.id].score - p.matches[a.id].score)[0];
      return { p, job, m: job && p.matches[job.id] };
    })
    .sort((a, b) => (b.m?.score || 0) - (a.m?.score || 0));
  const stats = [
    ["Open jobs", active, BriefcaseBusiness, "Jobs"],
    ["Total candidates", people, Users, "Candidates"],
    [
      "Shortlisted",
      people.filter((p) => p.stage === "Shortlisted"),
      Bookmark,
      "Shortlist",
    ],
    [
      "Interviews",
      people.filter((p) => p.stage === "Interview"),
      CalendarDays,
      "Interviews",
    ],
  ];
  const links = candidate
    ? {
        "Job matches": BriefcaseBusiness,
        "My resume": FileText,
        "AI Assistant": Sparkles,
      }
    : nav;
  const switchMode = () => {
    C(!candidate);
    go(candidate ? "Overview" : "Job matches");
    H([]);
  };
  const jobOptions = active.map((j) => (
    <option value={j.id} key={j.id}>
      {j.title}
    </option>
  ));
  const showJobs = candidate
    ? active
        .filter(search)
        .sort(
          (a, b) =>
            (me?.matches[b.id].score || 0) - (me?.matches[a.id].score || 0),
        )
    : jobs.filter(search);
  const jobCard = (j) => (
    <button
      key={j.id}
      className="jobrow"
      onClick={() => open("Job details", { jid: j.id })}
    >
      <JobIcon job={j} />
      <span className="grow">
        <b>{j.title}</b>
        <small>
          {candidate
            ? j.name
            : people.filter((p) => p.job === j.id).length + " candidates"}{" "}
          <i>·</i> {j.location} {!j.active && "· Closed"}
        </small>
      </span>
      {candidate && me && <strong>{me.matches[j.id].score}%</strong>}
      <ChevronRight size={16} />
    </button>
  );
  const matches = (
    <section className="panel matches">
      <header>
        <h2>{home ? "Top matches" : ranked.length + " candidates"}</h2>
        <div className="grow" />
        <select
          value={role}
          aria-label="Match against job"
          onChange={(e) => R(e.target.value)}
        >
          <option value="">All jobs</option>
          {jobOptions}
        </select>
        {!home && (
          <select
            value={stage}
            onChange={(e) => S(e.target.value)}
            aria-label="Stage"
          >
            <option value="">All stages</option>
            {stages.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        )}
      </header>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Candidate</th>
              <th>Job role</th>
              <th>Match</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {ranked.slice(0, home ? 5 : undefined).map(({ p, job, m }) => (
              <tr key={p.id} onClick={() => profile(p, job)}>
                <td>
                  <button className="person">
                    <Avatar p={p} />
                    {p.name}
                  </button>
                </td>
                <td>{job?.title || "Unassigned"}</td>
                <td>
                  <strong>{m ? m.score + "%" : "—"}</strong>
                </td>
                <td>
                  <span
                    className={
                      "pill " +
                      ["blue", "teal", "violet", "teal", "rose"][
                        stages.indexOf(p.stage)
                      ]
                    }
                  >
                    {p.stage}
                  </span>
                </td>
                <td>
                  <ChevronRight size={15} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!ranked.length && <p>No candidates found.</p>}
      {home && (
        <button className="foot" onClick={() => go("Candidates", role)}>
          View all candidates <ArrowRight />
        </button>
      )}
    </section>
  );
  const job = jobs.find((j) => j.id === form.jid),
    match = (candidate ? me : person)?.matches[job?.id];
  const field = (key, label, placeholder = "", area = false, req = true) => {
    let Tag = area ? "textarea" : "input";
    return (
      <label>
        {label}
        <Tag
          required={req}
          type={key === "email" ? "email" : "text"}
          placeholder={placeholder}
          value={form[key] || ""}
          onChange={(e) => F({ ...form, [key]: e.target.value })}
        />
      </label>
    );
  };
  const isJob = modal === "Post a job";
  const submit = (e) => {
    e.preventDefault();
    mutate(
      "records",
      "POST",
      {
        ...form,
        kind: isJob ? "job" : "person",
        skills: (form.skills || "")
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
      },
      (r) => {
        if (isJob) go("Jobs");
        else if (candidate) {
          localStorage.profile = r.id;
          B(r.id);
          go("Job matches");
        } else {
          go("Candidates");
          profile(r);
        }
      },
    );
  };
  const ask = (q) =>
    run(async () => {
      const res = await request("ask", "POST", {
        kind: candidate ? "job" : "person",
        q,
      });
      H([{ q, ...res }, ...chat]);
      A("");
    });
  const details = match && (
    <>
      <h3>
        {match.score}% match · {job.title}
      </h3>
      <p>
        80% skill coverage + 20% {match.semantic ? "embedding" : "word"}{" "}
        similarity
      </p>
      {["found", "gaps"].map((k) => (
        <div key={k}>
          <h4>{k === "found" ? "Matched skills" : "Not found in resume"}</h4>
          {match[k].map((s) => (
            <span
              key={s}
              className={"tag " + (k === "found" ? "teal" : "orange")}
            >
              {s}
            </span>
          ))}
          {!match[k].length && "None"}
        </div>
      ))}
      <h3>Interview questions</h3>
      <ol>
        {match.questions.map((q) => (
          <li key={q}>{q}</li>
        ))}
      </ol>
    </>
  );
  const resume = (p) => (
    <>
      <h2>{p.name}</h2>
      <p>
        {p.title} · {p.location} {p.email}
      </p>
      {p.skills.map((s) => (
        <span key={s} className="tag blue">
          {s}
        </span>
      ))}
      <pre>{p.description}</pre>
    </>
  );
  return (
    <div className={menu ? "expanded" : ""}>
      {menu && <div className="shade" onClick={() => U(false)} />}
      <aside>
        <button className="logo" onClick={() => go(Object.keys(links)[0])}>
          <Layers size={31} strokeWidth={2.8} />
          TalentMatch <em>AI</em>
        </button>
        <small className="caption">Workspace</small>
        {Object.entries(links).map(([name, Icon]) => (
          <button
            key={name}
            className={"nav " + (page === name ? "on" : "")}
            onClick={() => go(name)}
          >
            <Icon />
            {name}
            {name === "AI Assistant" && <em>AI</em>}
          </button>
        ))}
        <div className="grow" />
        <button className="nav" onClick={() => open("Settings", { username })}>
          <Settings />
          Settings
        </button>
        <button
          className="account"
          onClick={() => open("Settings", { username })}
        >
          <Avatar p={{ name: username }} />
          <span className="grow">
            <b>{username}</b>
            <small>{candidate ? "Candidate" : "Recruiter"}</small>
          </span>
          <ChevronDown size={16} />
        </button>
      </aside>
      <main>
        <div className="top">
          <button className="hamb" aria-label="Menu" onClick={() => U(true)}>
            <Menu />
          </button>
          <span className="brand">
            <Layers />
            TalentMatch <em>AI</em>
          </span>
          <b>{page}</b>
          <div className="search">
            <Search />
            <input
              id="search"
              value={query}
              placeholder={
                candidate
                  ? "Search jobs..."
                  : page === "Jobs"
                    ? "Search jobs..."
                    : "Search candidates..."
              }
              onChange={(e) => {
                Q(e.target.value);
                if (!["Jobs", "Job matches", "Candidates"].includes(page))
                  P(candidate ? "Job matches" : "Candidates");
              }}
            />
            {query ? (
              <button aria-label="Clear" onClick={() => Q("")}>
                <X />
              </button>
            ) : (
              <kbd>Ctrl K</kbd>
            )}
          </div>
          <button className="mode" onClick={() => open("Switch workspace")}>
            <Building2 />
            {candidate ? "Candidate" : "Recruiter"}
            <ChevronDown size={15} />
          </button>
          <button
            className="bell"
            aria-label="Recent activity"
            onClick={() => open("Recent activity")}
          >
            <Bell />
          </button>
          <button onClick={() => open("Settings", { username })}>
            <Avatar p={{ name: username }} />
          </button>
        </div>
        <article>
          {error && !modal && <p className="error">{error}</p>}
          {home && (
            <>
              <div className="hero">
                <h1>Welcome back, {username.split(" ")[0]}!</h1>
                <p>Here’s what’s happening with your hiring today.</p>
                <div className="actions">
                  <button className="primary" onClick={addJob}>
                    <Plus />
                    Post a job
                  </button>
                  <button className="secondary" onClick={upload}>
                    <Upload />
                    Upload resume
                  </button>
                </div>
              </div>
              <div className="stats">
                {stats.map(([label, list, Icon, path], i) => (
                  <button
                    className={"panel stat " + colors[i]}
                    key={label}
                    onClick={() => go(path)}
                  >
                    <div>
                      <span className="tile">
                        <Icon />
                      </span>
                      {label}
                    </div>
                    <div>
                      <b>{list.length}</b>
                      <Trend items={list} />
                    </div>
                    <small>
                      +
                      {
                        list.filter(
                          (r) => Date.now() - Date.parse(r.created) < 604800000,
                        ).length
                      }{" "}
                      added this week
                    </small>
                  </button>
                ))}
              </div>
              <div className="grid">
                {matches}
                <section className="panel jobs">
                  <header>
                    <h2>Open jobs</h2>
                    <button className="link" onClick={() => go("Jobs")}>
                      View all <ArrowRight />
                    </button>
                  </header>
                  {active.slice(0, 5).map(jobCard)}
                  {!active.length && <p>No open jobs yet.</p>}
                  <button className="foot" onClick={addJob}>
                    <Plus />
                    Post a job
                  </button>
                </section>
              </div>
            </>
          )}
          {!home && (
            <header className="title">
              <h1>{page}</h1>
              {page !== "AI Assistant" && (
                <button
                  className="primary"
                  onClick={page === "Jobs" ? addJob : upload}
                >
                  <Plus />
                  {page === "Jobs" ? "Post a job" : "Upload resume"}
                </button>
              )}
            </header>
          )}
          {["Candidates", "Shortlist", "Interviews"].includes(page) && matches}
          {["Jobs", "Job matches"].includes(page) && (
            <>
              {candidate && (
                <p>
                  {me
                    ? "Matches for " +
                      me.name +
                      " · Select a job to see skill gaps and interview questions."
                    : "Upload your resume to see personalized job matches."}
                </p>
              )}
              <section className="panel">
                {showJobs.map(jobCard)}
                {!showJobs.length && <p>No jobs found.</p>}
              </section>
            </>
          )}
          {page === "My resume" && (
            <section className="panel content">
              {data.locked && people.length > 1 && (
                <label>
                  Saved applications
                  <select
                    value={self}
                    onChange={(e) => {
                      B(e.target.value);
                      localStorage.profile = e.target.value;
                    }}
                  >
                    {people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {p.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {me ? (
                <>
                  {resume(me)}
                  <p>
                    Current application ·{" "}
                    {jobs.find((j) => j.id === me.job)?.title ||
                      "No job selected"}{" "}
                    · {me.stage}
                  </p>
                  <button
                    className="secondary"
                    onClick={() => open("Delete profile", { id: me.id })}
                  >
                    Delete profile
                  </button>
                </>
              ) : (
                "Upload your resume to get started."
              )}
            </section>
          )}
          {page === "AI Assistant" && (
            <section className="panel content">
              <Sparkles color="#008876" />
              <h2>Search your {candidate ? "open jobs" : "talent pool"}</h2>
              <p>
                {ai
                  ? "OpenAI · Questions and matching excerpts are sent to the provider."
                  : "Local search · Find excerpts by skill, title or name. Connect OpenAI for generated answers."}
              </p>
              <form
                className="actions"
                onSubmit={(e) => {
                  e.preventDefault();
                  ask(question);
                }}
              >
                <input
                  required
                  maxLength={500}
                  value={question}
                  onChange={(e) => A(e.target.value)}
                  placeholder={
                    candidate
                      ? "Which jobs need Python?"
                      : "Find candidates with Python and SQL"
                  }
                />
                <button disabled={busy} className="primary">
                  <Send />
                  {busy ? "Searching" : "Ask"}
                </button>
              </form>
              {chat.map((r, i) => (
                <div key={i}>
                  <h3>{r.q}</h3>
                  <p>{r.answer}</p>
                  {r.sources.map((s, i) => (
                    <pre key={i}>
                      <b>
                        {s.name} · {s.title}
                      </b>
                      {"\n" + s.excerpt}
                    </pre>
                  ))}
                </div>
              ))}
            </section>
          )}
        </article>
      </main>
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) M("");
          }}
        >
          <section role="dialog" aria-modal="true" className="dialog">
            <header>
              <h2>{modal}</h2>
              <button disabled={busy} aria-label="Close" onClick={() => M("")}>
                <X />
              </button>
            </header>
            {modal === "Switch workspace" && data.locked && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  mutate(
                    "session",
                    "POST",
                    candidate ? { password: form.password } : { logout: true },
                    () => {
                      H([]);
                      go(candidate ? "Overview" : "Job matches");
                    },
                  );
                }}
              >
                {candidate && (
                  <label>
                    Recruiter password
                    <input
                      required
                      type="password"
                      onChange={(e) => F({ password: e.target.value })}
                    />
                  </label>
                )}
                <button className="primary">
                  {candidate
                    ? "Sign in as recruiter"
                    : "Sign out of recruiter account"}
                </button>
              </form>
            )}
            {modal === "Switch workspace" && !data.locked && (
              <>
                <p>
                  This is a shared demo workspace. Both views use the same data.
                </p>
                <button className="primary" onClick={switchMode}>
                  Switch to {candidate ? "recruiter" : "candidate"}{" "}
                  <ArrowRight />
                </button>
              </>
            )}
            {modal === "Settings" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (form.username.trim()) {
                    localStorage.username = form.username.trim();
                    N(localStorage.username);
                    M("");
                  }
                }}
              >
                {field("username", "Your display name")}
                <p>
                  {ai
                    ? "OpenAI connected"
                    : "Local matching · No external AI requests"}
                </p>
                <button className="primary">Save settings</button>
              </form>
            )}
            {modal === "Recent activity" &&
              [...people, ...jobs]
                .sort((a, b) => b.created.localeCompare(a.created))
                .slice(0, 8)
                .map((r) => (
                  <p key={r.id}>
                    {r.kind === "job" ? r.title + " posted" : r.name + " added"}{" "}
                    · {new Date(r.created).toLocaleDateString()}
                  </p>
                ))}
            {(isJob || modal === "Upload resume") && (
              <form onSubmit={submit}>
                {data.demo && (
                  <p>
                    {window.portfolioRequest
                      ? "Browser demo · Files stay in this tab. Refresh to reset."
                      : "Public demo · Use fictional data only. Your browser session expires after one hour or a server restart."}
                  </p>
                )}
                {!isJob && (
                  <>
                    <label className="drop">
                      <Upload />
                      Choose PDF or TXT · 5 MB max
                      <input
                        type="file"
                        accept=".pdf,.txt"
                        disabled={busy}
                        onChange={(e) => {
                          const file = e.target.files[0];
                          if (file)
                            run(async () => {
                              let fd = new FormData();
                              fd.append("file", file);
                              const d = await request("parse", "POST", fd);
                              F({ ...form, ...d, skills: d.skills.join(", ") });
                            });
                        }}
                      />
                    </label>
                    <label>
                      Apply to
                      <select
                        value={form.job}
                        onChange={(e) => F({ ...form, job: e.target.value })}
                      >
                        <option value="">Talent pool only</option>
                        {jobOptions}
                      </select>
                    </label>
                  </>
                )}
                {field(
                  "title",
                  isJob ? "Job title" : "Professional title",
                  isJob ? "AI Engineer" : "Python Developer",
                )}
                {field("name", isJob ? "Department" : "Full name")}
                {!isJob && field("email", "Email (optional)", "", false, false)}
                {field("location", "Location", "Remote", false, false)}
                {field(
                  "description",
                  isJob ? "Job description" : "Resume text",
                  "Paste or review text here",
                  true,
                )}
                {field(
                  "skills",
                  isJob ? "Required skills" : "Skills",
                  "Python, SQL, FastAPI",
                  false,
                  false,
                )}
                <p>
                  Separate skills with commas or leave blank to detect from
                  text. {ai ? "Text is sent to OpenAI for embeddings." : ""}{" "}
                  {!isJob &&
                    "Saving adds a new profile to this shared workspace."}
                </p>
                <button className="primary" disabled={busy}>
                  {busy ? "Processing…" : isJob ? "Post job" : "Save candidate"}
                </button>
              </form>
            )}
            {modal === "Candidate profile" && person && (
              <>
                {resume(person)}
                <label>
                  Compare against
                  <select
                    value={form.jid}
                    onChange={(e) => F({ jid: e.target.value })}
                  >
                    <option value="">Select job</option>
                    {jobOptions}
                  </select>
                </label>
                {details}
                <label>
                  Stage for{" "}
                  {jobs.find((j) => j.id === person.job)?.title ||
                    "talent pool"}
                  <select
                    value={person.stage}
                    onChange={(e) => patch(person, { stage: e.target.value })}
                  >
                    {stages.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <div className="actions">
                  <button
                    className="primary"
                    onClick={() =>
                      patch(person, {
                        stage:
                          person.stage === "Shortlisted"
                            ? "Interview"
                            : "Shortlisted",
                      })
                    }
                  >
                    {person.stage === "Shortlisted"
                      ? "Move to interview"
                      : "Shortlist"}
                  </button>
                  <button
                    className="secondary"
                    onClick={() => open("Delete profile", { id: person.id })}
                  >
                    <Trash2 />
                    Delete
                  </button>
                </div>
              </>
            )}
            {modal === "Delete profile" && (
              <>
                <p>Permanently remove this resume and its application?</p>
                <button
                  className="primary"
                  onClick={() => mutate("records/" + form.id, "DELETE")}
                >
                  Confirm deletion
                </button>
              </>
            )}
            {modal === "Job details" && job && (
              <>
                <h2>{job.title}</h2>
                <p>
                  {job.name} · {job.location}
                </p>
                <pre>{job.description}</pre>
                {job.skills.map((s) => (
                  <span className="tag teal" key={s}>
                    {s}
                  </span>
                ))}
                {candidate && details}
                <div className="actions">
                  {candidate ? (
                    me ? (
                      <button
                        className="primary"
                        disabled={me.job === job.id}
                        onClick={() => patch(me, { job: job.id })}
                      >
                        {me.job === job.id
                          ? "Applied"
                          : "Switch application to this job"}
                      </button>
                    ) : (
                      <button
                        className="primary"
                        onClick={() => open("Upload resume", { job: job.id })}
                      >
                        Apply with resume
                      </button>
                    )
                  ) : (
                    <>
                      {job.active && (
                        <button
                          className="primary"
                          onClick={() => go("Candidates", job.id)}
                        >
                          Compare candidates
                        </button>
                      )}
                      <button
                        className="secondary"
                        onClick={() => patch(job, { active: !job.active })}
                      >
                        {job.active ? "Close job" : "Reopen job"}
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
            {error && <p className="error">{error}</p>}
          </section>
        </div>
      )}
      {toast && (
        <div className="toast">
          <Check />
          {toast}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
