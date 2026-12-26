import json, os, sqlite3, uuid, io, re
from contextlib import contextmanager
from datetime import datetime, timezone, timedelta
from fastapi import FastAPI, HTTPException, UploadFile, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from pypdf import PdfReader
import engine
import secrets, time
from fastapi import Response
from contextvars import ContextVar
from tempfile import TemporaryDirectory
from pathlib import Path

demo_mode = os.getenv("PUBLIC_DEMO") == "1"
demo_path = ContextVar("demo_path", default=None)
if demo_mode:
    demo_dir = TemporaryDirectory()
    visitors = {}
    for key in ("OPENAI_API_KEY", "DATABASE_URL", "RECRUITER_PASSWORD"):
        os.environ.pop(key, None)

app = FastAPI(title="TalentMatch AI")
password = os.getenv("RECRUITER_PASSWORD")
sessions = {}


def recruiter(request):
    return not password or sessions.get(request.cookies.get("session"), 0) > time.time()


def owns(request, row):
    return recruiter(request) or bool(
        row.get("owner") and row["owner"] == request.cookies.get("profile_id")
    )


def check(ok):
    if not ok:
        raise HTTPException(403, "Recruiter access required. Refresh and sign in.")


@app.post("/api/session")
def login(request: Request, response: Response, data: dict):
    if data.get("logout"):
        sessions.pop(request.cookies.get("session"), None)
        response.delete_cookie("session")
    else:
        check(
            password
            and secrets.compare_digest(
                str(data.get("password", "")).encode(), password.encode()
            )
        )
        token = secrets.token_urlsafe()
        sessions[token] = time.time() + 28800
        response.set_cookie(
            "session", token, max_age=28800, httponly=True, samesite="strict"
        )
    return {"ok": True}


url = os.getenv("DATABASE_URL")


@contextmanager
def db():
    if url:
        import psycopg

        conn = psycopg.connect(url)
    else:
        conn = sqlite3.connect(demo_path.get() or os.getenv("DB_FILE", "talent.db"))
    try:
        with conn:
            yield conn
    finally:
        conn.close()


def save(c, r):
    stmt = "INSERT INTO records VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data"
    c.execute(stmt.replace("?", "%s") if url else stmt, (r["id"], json.dumps(r)))


def records(c):
    return sorted(
        [json.loads(row[0]) for row in c.execute("SELECT data FROM records")],
        key=lambda r: r["created"],
        reverse=True,
    )


def now(days=0):
    return (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()


roles = [
    (
        "Senior Product Designer",
        "Design",
        "Figma,UI Design,UX Research,Prototyping,Design Systems",
        "Own the design of a collaborative workspace from discovery through launch.",
    ),
    (
        "Frontend Engineer",
        "Engineering",
        "React,TypeScript,JavaScript,CSS,REST APIs",
        "Build responsive React dashboards and accessible components.",
    ),
    (
        "AI Engineer",
        "Engineering",
        "Python,LLMs,RAG,LangGraph,Prompt Engineering",
        "Build intelligent matching systems and evaluate LLM workflows.",
    ),
    (
        "Backend Engineer",
        "Engineering",
        "Python,FastAPI,SQL,REST APIs,Docker",
        "Build scalable REST APIs and transactional services.",
    ),
    (
        "Data Analyst",
        "Data",
        "SQL,Python,Excel,Tableau,Analytics",
        "Create dashboards and analyze product adoption.",
    ),
    (
        "Product Manager",
        "Product",
        "Agile,Analytics,UX Research,SQL",
        "Own the product roadmap and prioritize customer requests.",
    ),
]
names = "Olivia Bennett,Ethan Carter,Priya Sharma,Lucas Martin,Sophia Chen,Arjun Mehta,Mia Foster,Noah Patel,Ava Brooks,Amelia Shah,Liam Parker,James Wilson,Emma Davis,Leo Singh,Harper Kim,Grace Adams,Henry Reed,Chloe Roy,Daniel Scott,Nora Evans,Ella Khan,Aiden Clark,Lily Baker,Ryan Kapoor".split(
    ","
)
work = [
    "Built a component library for 12 product teams and tested prototypes with customers.",
    "Reduced dashboard load times by 35% using code splitting and caching.",
    "Evaluated retrieval quality for a document assistant using 300 annotated questions.",
    "Implemented database locking to prevent duplicate bookings under concurrent requests.",
    "Tracked weekly activation and retention across three product lines.",
    "Led roadmap planning for a mobile checkout release.",
]


def seed(c):
    for i, (title, dept, skills, desc) in enumerate(roles):
        save(
            c,
            dict(
                kind="job",
                id=str(i),
                title=title,
                name=dept,
                skills=skills.split(","),
                description=desc,
                created=now(i * 3 + 1),
                location=["Remote", "Bengaluru", "Remote"][i % 3],
                active=True,
            ),
        )
    for i, name in enumerate(names):
        j = i % 6
        title, _, skills, _ = roles[j]
        skills = skills.split(",")[: 5 - i // 12]
        save(
            c,
            dict(
                kind="person",
                id="p" + str(i),
                name=name,
                title=(
                    title
                    if i < 6
                    else title.replace("Senior ", "").replace("Engineer", "Developer")
                ),
                description=work[j]
                + " "
                + [
                    "Led a cross-functional team.",
                    "Collaborated with engineering.",
                    "Mentored interns.",
                ][i % 3],
                skills=skills + ["Git"] * (i // 6 > 0),
                job=str(j),
                stage=[
                    "Interview",
                    "Shortlisted",
                    "New",
                    "New",
                    "Shortlisted",
                    "New",
                    "New",
                ][i % 7],
                location=["Mumbai", "Bengaluru", "Delhi", "Pune", "Hyderabad"][i % 5],
                created=now((i * i // 29)),
                email="",
            ),
        )


def initialize(c):
    c.execute(
        "CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,data TEXT NOT NULL)"
    )
    if not records(c) and os.getenv("DEMO", "1") == "1":
        seed(c)


if not demo_mode:
    with db() as c:
        initialize(c)


@app.middleware("http")
async def protect(request: Request, call_next):
    if request.method != "GET" and request.headers.get("x-talent") != "1":
        return JSONResponse({"detail": "Missing workspace header"}, 403)
    if not demo_mode or not request.url.path.startswith("/api/"):
        return await call_next(request)
    now_s = time.monotonic()
    root = Path(demo_dir.name)
    for key, expiry in list(visitors.items()):
        if now_s > expiry:
            (root / key).unlink(missing_ok=True)
            visitors.pop(key)
    sid = request.cookies.get("visitor")
    fresh = sid not in visitors
    if fresh:
        if len(visitors) >= 300:
            return JSONResponse({"detail":"Demo busy. Try again later."},503)
        sid = secrets.token_hex(24)
        visitors[sid] = now_s + 3600
    demo_path.set(root / sid)
    if fresh:
        with db() as conn:
            initialize(conn)
    response = await call_next(request)
    response.headers["Cache-Control"] = "private, no-store"
    if fresh:
        response.set_cookie("visitor",sid, max_age=3600,httponly=True,samesite="strict",secure=request.url.scheme=="https")
    return response


@app.exception_handler(engine.httpx.HTTPError)
async def unavailable(request, exc):
    return JSONResponse(
        {"detail": "AI provider unavailable. Check API access or use local mode."}, 502
    )


def public(r):
    return {k: v for k, v in r.items() if k not in ("owner", "vector")}


@app.get("/api/state")
def state(request: Request):
    with db() as c:
        rows = [
            r
            for r in records(c)
            if owns(request, r) or (r["kind"] == "job" and r["active"])
        ]
    jobs = [public(r) for r in rows if r["kind"] == "job"]
    people = []
    for p in rows:
        if p["kind"] == "person":
            matches = {}
            for j in rows:
                if j["kind"] == "job":
                    m = engine.match(j, p)
                    matches[j["id"]] = {**m, "questions": engine.questions(p, m)}
            people.append(dict(public(p), matches=matches))
    return dict(
        locked=bool(password),
        demo=demo_mode,
        recruiter=recruiter(request),
        jobs=jobs,
        people=people,
        ai=bool(os.getenv("OPENAI_API_KEY")),
    )


class Entry(BaseModel):
    kind: str
    title: str = Field(min_length=1, max_length=120)
    name: str = Field(min_length=1, max_length=100)
    description: str = Field(min_length=1, max_length=30000)
    skills: list[str] = Field(max_length=100)
    location: str = ""
    email: str = ""
    job: str = ""


@app.post("/api/records")
def create(data: Entry, request: Request, response: Response):
    check(data.kind == "person" or recruiter(request))
    r = data.model_dump()
    if data.kind not in ("job", "person") or not all(
        x.strip() for x in [data.title, data.name, data.description]
    ):
        raise HTTPException(400, "Complete all required fields.")
    r["skills"] = list(
        dict.fromkeys(x.strip() for x in data.skills if x.strip())
    ) or engine.extract(data.description)
    if not r["skills"]:
        raise HTTPException(400, "Enter at least one skill.")
    if not recruiter(request):
        owner = request.cookies.get("profile_id") or secrets.token_urlsafe()
        response.set_cookie(
            "profile_id", owner, max_age=2592000, httponly=True, samesite="strict"
        )
        r["owner"] = owner
    r.update(
        id=uuid.uuid4().hex,
        created=now(),
        active=True,
        stage="New",
        vector=engine.embed(engine.text_of(r)),
    )
    with db() as c:
        if demo_mode and len(records(c)) >= 50:
            raise HTTPException(400, "Demo limit reached. Start a new browser session.")
        if (
            data.kind == "person"
            and data.job
            and not any(
                j["id"] == data.job and j["kind"] == "job" and j["active"]
                for j in records(c)
            )
        ):
            raise HTTPException(400, "Choose an open job.")
        save(c, r)
    return public(r)


@app.patch("/api/records/{rid}")
def change(rid: str, data: dict, request: Request):
    with db() as c:
        row = next((r for r in records(c) if r["id"] == rid), None)
        if not row:
            raise HTTPException(404, "Record missing")
        check(recruiter(request) or (owns(request, row) and set(data) == {"job"}))
        if row["kind"] == "job" and isinstance(data.get("active"), bool):
            row["active"] = data["active"]
        elif row["kind"] == "person" and data.get("stage") in [
            "Shortlisted",
            "Interview",
            "New",
            "Hired",
            "Declined",
        ]:
            row["stage"] = data["stage"]
        elif row["kind"] == "person" and any(
            j["kind"] == "job" and j["active"] and j["id"] == data.get("job")
            for j in records(c)
        ):
            row.update(job=data["job"], stage="New")
        else:
            raise HTTPException(400, "Invalid change")
        save(c, row)
    return public(row)


@app.delete("/api/records/{rid}")
def remove(rid: str, request: Request):
    with db() as c:
        check(
            any(
                r["id"] == rid and owns(request, r) and r["kind"] == "person"
                for r in records(c)
            )
        )
        c.execute("DELETE FROM records WHERE id=" + ("%s" if url else "?"), (rid,))
    return {"ok": True}


@app.post("/api/parse")
def parse(file: UploadFile):
    raw = file.file.read(5000001)
    if len(raw) > 5000000:
        raise HTTPException(413, "Maximum file size is 5 MB.")
    try:
        if raw.startswith(b"%PDF"):
            pdf = PdfReader(io.BytesIO(raw))
            text = "\n".join(p.extract_text() or "" for p in pdf.pages[:12])
        else:
            text = raw.decode("utf-8-sig")
        text = text.strip()[:30000]
        if len(text) < 10 or "\x00" in text:
            raise ValueError()
    except Exception:
        raise HTTPException(
            400, "Upload a readable text PDF or UTF-8 TXT, or paste the text."
        )
    email = re.search(r"[\w.+-]+@[\w.-]+\.\w+", text)
    return dict(
        name=re.split(r"\s{2,}|\+|\d|[|@]", text.splitlines()[0])[0].strip()[:80],
        email=email[0] if email else "",
        description=text,
        skills=engine.extract(text),
    )


@app.post("/api/ask")
def ask(data: dict, request: Request):
    check(recruiter(request) or data.get("kind") == "job")
    with db() as c:
        rows = [
            r
            for r in records(c)
            if r["kind"] == data.get("kind") and r.get("active", True)
        ]
    answer = engine.assistant.invoke(
        {"q": str(data.get("q", ""))[:500], "records": rows}
    )
    return {k: answer[k] for k in ("answer", "sources")}


if not os.getenv("VERCEL"):
    app.mount("/", StaticFiles(directory="public", html=True), name="ui")
