# TalentMatch AI

A local recruiting portfolio app with a React UI, FastAPI endpoints and a LangGraph retrieval workflow. The prebuilt UI lives in public. Use synthetic data for demos.

## Portfolio demo

[Launch TalentMatch AI](https://shiva-9006.github.io/TalentMatch-AI/) on GitHub Pages. This interactive version runs in your browser. PDF.js extracts text locally, and portfolio.js implements skill matching, search and stage changes. Refresh to restore the sample dataset. The Pages build does not run the Python backend or call an LLM.

To rebuild the Pages version after installing dependencies, run `python portfolio_seed.py`, `npm run build` and `node pages.mjs`. Publish the docs directory.

## Python server demo mode

With PUBLIC_DEMO=1 each browser gets a separate temporary SQLite workspace with fictional examples. Use sample data only. Access expires after an hour or on restart. The next API request clears expired files. The hosted demo uses local matching and excerpt retrieval without external AI services.

## Open locally

Open http://127.0.0.1:8766 after starting the server. Use Ctrl+C in the server terminal to stop. Interactive API docs are at /docs. Mutating requests need the X-Talent header set to 1.

On a fresh machine use Python 3.13 in a virtual environment. From the extracted folder run these commands in PowerShell.

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m unittest -v
.\.venv\Scripts\python -m uvicorn main:app --port 8766
```

The UI is precompiled. To change ui.jsx or style.css install Node 24 and run `npm ci` followed by `npm run build`. Refresh the browser.

## Two-minute demo

1. Open Top matches and select AI Engineer. Click a candidate to review matched skills, gaps and interview prompts.
2. Open Jobs and post a role with required skills Python, FastAPI, SQL and Docker.
3. Use the Recruiter menu to switch to Candidate. Upload a text-based PDF or paste a fictional resume. Review the fields and choose the new job before saving.
4. Open Job matches. Inspect the skill breakdown. Each profile has one current application. Switching it resets its stage.
5. Return to Recruiter, search by name and shortlist the candidate. Use AI Assistant to search for Python and SQL. Shortlist and Interviews show stages, not scheduled meetings.
6. Click a profile and choose Delete to remove its data. Closing a job preserves applications.

## Configuration

Set environment variables before starting Python. No .env loader is used outside Compose.

- Default demo mode shares all records between views. Set RECRUITER_PASSWORD to a strong secret to require recruiter sign-in via the workspace menu. Candidate ownership uses a 30-day browser cookie. Clearing it loses candidate access. Recruiter sessions are in memory for eight hours. Use one server worker.
- DB_FILE defaults to talent.db. This workspace lives under OneDrive and may sync. For private testing choose a local path outside synced folders. DEMO=0 skips sample data in an empty database. Existing data is preserved.
- For PostgreSQL set DATABASE_URL or use Docker Compose. In a private .env set DB_PASSWORD to a random alphanumeric password and RECRUITER_PASSWORD to a different strong secret. Stop the local server and run `docker compose up --build`. Compose persists PostgreSQL in a named volume.
- OPENAI_API_KEY enables remote embeddings for new records and generated answers. CHAT_MODEL defaults to gpt-4o-mini. This sends profile and job text, search queries and retrieved evidence to OpenAI and can incur charges. Only enable it with permission. Existing records and sample data have no embeddings. Create both a job and a profile after enabling it to test vector matching.

## How it works

Local matching combines 80% coverage of required skills (including aliases) and 20% cosine similarity of word counts. If both records have embeddings, embedding cosine replaces word similarity. Scores estimate text overlap, not suitability or a hiring probability. Review the original evidence. A skill missing from the text may still be known. Local extraction uses a vocabulary and patterns, reads up to 12 PDF pages and 30,000 characters and has no OCR. Questions are templates based on the profile and gaps.

LangGraph runs retrieval followed by an evidence response. The local mode shows up to four text excerpts. With an API key it adds vector relevance and generates a grounded answer. Records are stored as JSON in SQLite or PostgreSQL. Matching runs in Python across the workspace without a vector index.

This is a portfolio prototype for local use. Before public use add verified candidate accounts, TLS, rate limits, upload isolation, data retention controls, evaluation with labeled queries and appropriate privacy review. No automated hiring decisions are made.

