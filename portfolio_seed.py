"""Export only synthetic records for GitHub Pages, never the local database."""
import json
import os
import sqlite3
from pathlib import Path

os.environ["PUBLIC_DEMO"] = "1"
import main

with sqlite3.connect(":memory:") as conn:
    main.initialize(conn)
    rows = main.records(conn)
Path("sample.json").write_text(json.dumps(dict(rows=rows, aliases=main.engine.aliases, skills=main.engine.vocab)),encoding="utf8")
