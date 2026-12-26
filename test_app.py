import os
import tempfile
import unittest
from fastapi.testclient import TestClient

temp = tempfile.TemporaryDirectory()
os.environ.update(
    DB_FILE=os.path.join(temp.name, "test.db"), DEMO="1", RECRUITER_PASSWORD="test-only"
)
for key in ("DATABASE_URL", "OPENAI_API_KEY"):
    os.environ.pop(key, None)
import main


def client():
    return TestClient(main.app, headers={"X-Talent": "1"})


class AppTests(unittest.TestCase):
    def test_application(self):
        admin = client()
        user = client()
        self.assertEqual(
            admin.post("/api/session", json={"password": "bad"}).status_code, 403
        )
        self.assertEqual(
            admin.post("/api/session", json={"password": "test-only"}).status_code, 200
        )
        job = dict(
            kind="job",
            title="API developer",
            name="Engineering",
            description="Build services",
            skills=["SQL", "Python", "Docker"],
        )
        self.assertEqual(user.post("/api/records", json=job).status_code, 403)
        jid = admin.post("/api/records", json=job).json()["id"]
        parsed = user.post(
            "/api/parse",
            files={
                "file": (
                    "resume.txt",
                    b"Jo Smith\nI built SQLite dashboards in Python.",
                )
            },
        ).json()
        self.assertIn("SQL", parsed["skills"])
        p = user.post(
            "/api/records", json=dict(parsed, kind="person", job=jid, title="Developer")
        ).json()
        pid = p["id"]
        self.assertNotIn("owner", p)
        self.assertEqual(client().get("/api/state").json()["people"], [])
        m = user.get("/api/state").json()["people"][0]["matches"][jid]
        self.assertEqual(m["gaps"], ["Docker"])
        self.assertEqual(len(m["questions"]), 3)
        path = "/api/records/" + pid
        self.assertEqual(user.patch(path, json={"stage": "Hired"}).status_code, 403)
        self.assertEqual(
            admin.patch(path, json={"stage": "Shortlisted"}).json()["stage"],
            "Shortlisted",
        )
        self.assertEqual(
            user.get("/api/state").json()["people"][0]["stage"], "Shortlisted"
        )
        self.assertEqual(client().delete(path).status_code, 403)
        self.assertTrue(user.delete(path).json()["ok"])
        admin.post("/api/session", json={"logout": True})
        self.assertEqual(admin.get("/api/state").json()["people"], [])

    def test_search(self):
        c = client()
        self.assertEqual(
            c.post("/api/ask", json=dict(kind="person", q="Python")).status_code, 403
        )
        self.assertEqual(
            c.post("/api/ask", json=dict(kind="job", q="LangGraph")).json()["sources"][
                0
            ]["title"],
            "AI Engineer",
        )

    def test_parse_errors(self):
        self.assertEqual(
            client().post("/api/parse", files={"file": ("x.txt", b"")}).status_code, 400
        )

    def test_demo(self):
        old = main.password
        try:
            main.password = None
            self.assertEqual(len(client().get("/api/state").json()["people"]), 24)
        finally:
            main.password = old
