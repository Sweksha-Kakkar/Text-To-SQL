"""Web server: the bridge between the React website (web/) and the Python code.

Run from the project folder:  python -m api.server      then open http://localhost:8000
It listens on this computer only (127.0.0.1).
"""
import json
import math
import sys
import threading
import uuid
from collections import OrderedDict
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path
from typing import Literal

import pandas as pd
import psycopg
import sqlglot
import uvicorn
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import config  # noqa: E402
from core import datasets, feedback  # noqa: E402
from core.llm import LLMError  # noqa: E402
from core.pipeline import AskResult, Pipeline  # noqa: E402
from core.schema import load_schema  # noqa: E402

WEBSITE = ROOT / "web" / "dist"  # created by: npm run build (inside web/)
DB_DOWN = "The database is not running. Start it with scripts/start_db.ps1."
MAX_UPLOAD_BYTES = 200 * 1024 * 1024

app = FastAPI(title="TableTalk API", docs_url="/api/docs", openapi_url="/api/openapi.json")
# Refuse requests that reach this server under another host name (DNS rebinding).
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])


@app.middleware("http")
async def only_our_website_may_change_things(request: Request, call_next):
    """Another web page could post a form to localhost. It cannot add a custom header without
    the browser asking this server first, and this server never says yes to other sites."""
    if request.url.path.startswith("/api/") and request.method not in ("GET", "HEAD"):
        if request.headers.get("x-tabletalk") != "1":
            return JSONResponse({"detail": "Request refused."}, status_code=403)
        if int(request.headers.get("content-length") or 0) > MAX_UPLOAD_BYTES + 1_000_000:
            return JSONResponse({"detail": "The files are too large (limit 200 MB)."}, status_code=413)
    return await call_next(request)

_pipeline: Pipeline | None = None
_pipeline_lock = threading.Lock()
# Recent answers, so follow-ups and ratings can refer to them by id instead of sending SQL back.
_answers: "OrderedDict[str, AskResult]" = OrderedDict()
_answers_lock = threading.Lock()
MAX_ANSWERS = 200


def pipeline() -> Pipeline:
    global _pipeline
    with _pipeline_lock:
        if _pipeline is None:
            _pipeline = Pipeline()
        return _pipeline


def find_dataset(name: str) -> datasets.Dataset:
    try:
        return datasets.get_dataset(name)
    except KeyError as e:
        raise HTTPException(404, "That dataset does not exist any more.") from e
    except psycopg.OperationalError as e:
        raise HTTPException(503, DB_DOWN) from e


# ------------------------------------------------------------------ datasets
@app.get("/api/health")
def health() -> dict:
    return {"ok": True}


@app.get("/api/datasets")
def list_datasets() -> list[dict]:
    try:
        found = datasets.list_datasets()
    except psycopg.OperationalError as e:
        raise HTTPException(503, DB_DOWN) from e
    return [{"name": d.name, "title": d.title, "tables": d.tables, "builtin": d.builtin} for d in found]


@app.get("/api/datasets/{name}")
def dataset_detail(name: str) -> dict:
    d = find_dataset(name)
    with psycopg.connect(**config.pg_params("app")) as conn:
        rows = conn.execute(
            "SELECT table_name, column_name FROM information_schema.columns "
            "WHERE table_schema = %s AND table_name = ANY(%s) ORDER BY table_name, ordinal_position",
            (d.schema, d.tables)).fetchall()
    columns: dict[str, list[str]] = {t: [] for t in d.tables}
    for table, column in rows:
        columns[table].append(column)
    return {"name": d.name, "title": d.title, "builtin": d.builtin, "rules": d.rules,
            "tables": [{"name": t, "columns": columns[t]} for t in d.tables]}


@app.get("/api/datasets/{name}/schema")
def dataset_schema(name: str) -> dict:
    """Everything the Database page shows: tables, columns, links and word meanings."""
    d = find_dataset(name)
    with psycopg.connect(**config.pg_params("app")) as conn:
        meta = load_schema(conn, d.tables, d.schema)
        if not d.builtin:  # uploads have no foreign keys, so they are guessed the same way as on upload
            datasets.link_tables(conn, d.schema, meta)
    glossary = []
    if d.builtin:
        words = json.loads((ROOT / "rag" / "knowledge" / "glossary.json").read_text(encoding="utf-8"))
        glossary = [{"term": w["term"], "definition": w["definition"]} for w in words]
    return {
        "builtin": d.builtin,
        "rules": [line.strip() for line in d.rules.splitlines() if line.strip()],
        "glossary": glossary,
        "tables": [{
            "name": t, "rows": meta[t].row_count, "comment": meta[t].comment,
            "columns": [{"name": c.name, "type": c.data_type, "key": c.pk, "comment": c.comment,
                         "links": c.fk[0] if c.fk else None, "values": c.values or []}
                        for c in meta[t].columns],
        } for t in d.tables],
    }


@app.get("/api/results")
def test_results() -> dict:
    """The saved accuracy tests (written by eval/run_eval.py and eval/run_real_eval.py)."""
    def load(file: str) -> dict | None:
        path = ROOT / "eval" / "results" / file
        if not path.exists():
            return None
        data = json.loads(path.read_text(encoding="utf-8"))
        rows = data["rows"]
        return {
            "date": data["run_at"][:10],
            "models": sorted({r["model_used"] for r in rows if r.get("model_used")}),
            "rows": [{"id": r["id"], "question": r["question"], "setup": r.get("setup") or r.get("mode"),
                      "level": r.get("difficulty"), "dataset": r.get("dataset"), "correct": bool(r["correct"]),
                      "sql": pretty(r["sql"]) if r.get("sql") else ""} for r in rows],
        }
    return {"demo": load("latest.json"), "real": load("real.json")}


@app.get("/api/options")
def options() -> dict:
    return {"models": config.SQL_MODELS, "defaultModel": config.DEFAULT_MODEL,
            "thinking": config.THINKING_LEVELS, "defaultThinking": config.DEFAULT_THINKING}


# ------------------------------------------------------------------ uploading
def read_upload(files: list[UploadFile]) -> dict[str, pd.DataFrame]:
    contents = [(f.filename or "data.csv", f.file.read()) for f in files]
    if sum(len(data) for _, data in contents) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "The files are too large (limit 200 MB).")
    try:
        return datasets.read_files(contents)
    except ValueError as e:
        raise HTTPException(400, str(e)) from e
    except Exception as e:  # damaged or unusual files
        raise HTTPException(400, f"Could not read the file: {str(e)[:200]}") from e


@app.post("/api/uploads/preview")
def preview(files: list[UploadFile] = File(...)) -> list[dict]:
    """Show what is in the files before anything is stored."""
    return [{"name": name, "rows": len(df), "columns": [str(c) for c in df.columns],
             "private": [str(c) for c in datasets.sensitive_columns(df.columns)],
             "sample": [[str(v)[:80] for v in row] for row in df.head(5).itertuples(index=False, name=None)]}
            for name, df in read_upload(files).items()]


@app.post("/api/datasets")
def create(files: list[UploadFile] = File(...), title: str = Form(..., max_length=60),
           rules: str = Form("", max_length=4000), drop: str = Form("{}")) -> dict:
    frames = read_upload(files)
    try:
        chosen = json.loads(drop)
        leave_out = {t: [c for c in df.columns if str(c) in set(chosen.get(t, []))] for t, df in frames.items()}
    except (ValueError, TypeError, AttributeError) as e:
        raise HTTPException(422, "The list of columns to leave out is not valid.") from e
    try:
        created, notes = datasets.create_dataset(title, frames, rules, leave_out)
    except psycopg.OperationalError as e:
        raise HTTPException(503, DB_DOWN) from e
    except (ValueError, psycopg.Error) as e:
        raise HTTPException(400, f"Could not create the dataset: {str(e)[:300]}") from e
    return {"name": created.name, "title": created.title, "notes": notes}


class RulesRequest(BaseModel):
    rules: str = Field(max_length=4000)


@app.put("/api/datasets/{name}/rules")
def update_rules(name: str, request: RulesRequest) -> dict:
    if find_dataset(name).builtin:
        raise HTTPException(400, "The demo store has its own rules.")
    datasets.save_rules(name, request.rules)
    return {"saved": True}


@app.delete("/api/datasets/{name}")
def remove(name: str) -> dict:
    if find_dataset(name).builtin:
        raise HTTPException(400, "The demo store cannot be deleted.")
    datasets.delete_dataset(name)
    with _answers_lock:
        for key in [k for k, a in _answers.items() if a.dataset == name]:
            del _answers[key]
    return {"deleted": True}


# ------------------------------------------------------------------- asking
class AskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=600)
    dataset: str = "store"
    history: list[str] = Field(default_factory=list, max_length=20)  # ids of earlier answers
    language: Literal["en", "hi", "hinglish"] = "en"
    explain: bool = True
    allow_clarify: bool = True
    model: str | None = None
    thinking: str | None = None


def plain(value):
    """A database value as something JSON can carry without losing meaning."""
    if value is None or isinstance(value, (bool, str)):
        return value
    if isinstance(value, Decimal):
        value = float(value)
    if hasattr(value, "item"):  # numpy number
        value = value.item()
    if isinstance(value, float):
        return None if math.isnan(value) or math.isinf(value) else value
    if isinstance(value, int):
        return value if abs(value) < 2**53 else str(value)  # JavaScript loses bigger integers
    if value is pd.NaT:
        return None
    if isinstance(value, (datetime, pd.Timestamp)):
        return value.date().isoformat() if value.time() == datetime.min.time() else value.isoformat(" ", "seconds")
    if isinstance(value, date):
        return value.isoformat()
    return str(value)


def table(df: pd.DataFrame, truncated: bool) -> dict:
    columns = [str(c) for c in df.columns]
    kinds = []
    rows = [[plain(v) for v in row] for row in df.itertuples(index=False, name=None)]
    for i in range(len(columns)):
        values = [r[i] for r in rows if r[i] is not None]
        if values and all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in values):
            kinds.append("number")
        elif values and all(isinstance(v, str) and len(v) >= 10 and v[4] == "-" and v[:4].isdigit() for v in values):
            kinds.append("date")
        else:
            kinds.append("text")
    return {"columns": columns, "kinds": kinds, "rows": rows, "truncated": truncated}


def pretty(sql: str) -> str:
    try:
        return sqlglot.transpile(sql, read="postgres", write="postgres", pretty=True)[0]
    except sqlglot.errors.SqlglotError:
        return sql


def error_code(r: AskResult) -> str | None:
    """A short code the website can translate."""
    if r.ok or r.clarification:
        return None
    message = r.error or ""
    if not r.sql and r.explanation:
        return "unanswerable"
    if "free limit" in message:
        return "quota"
    if "did not reply" in message or "reach Gemini" in message:
        return "network"
    if message.startswith(("All models failed", "Embedding failed")):
        return "busy"
    return "query"


@app.post("/api/ask")
def ask(request: AskRequest) -> dict:
    dataset = find_dataset(request.dataset)
    model = request.model or config.DEFAULT_MODEL
    thinking = request.thinking or config.DEFAULT_THINKING
    if model not in config.SQL_MODELS or thinking not in config.THINKING_LEVELS:
        raise HTTPException(422, "Unknown model or thinking level.")
    with _answers_lock:
        history = [(a.question, a.sql) for a in (_answers.get(i) for i in request.history)
                   if a is not None and a.ok and a.dataset == dataset.name]
    try:
        r = pipeline().ask(request.question.strip(), model=model, thinking=thinking, history=history,
                           dataset=dataset, allow_clarify=request.allow_clarify,
                           explain_result=request.explain, language=request.language)
    except psycopg.OperationalError as e:
        raise HTTPException(503, DB_DOWN) from e
    except (LLMError, RuntimeError) as e:
        raise HTTPException(503, str(e)) from e

    answer_id = uuid.uuid4().hex
    with _answers_lock:
        _answers[answer_id] = r
        while len(_answers) > MAX_ANSWERS:
            _answers.popitem(last=False)

    return {
        "id": answer_id,
        "ok": r.ok,
        "errorCode": error_code(r),
        "error": r.error,
        "explanation": r.explanation,
        "summary": r.summary,
        "assumptions": r.assumptions,
        "clarification": r.clarification,
        "options": r.options,
        "sql": pretty(r.sql) if r.sql else "",
        "table": table(r.df, r.truncated) if r.ok else None,
        "emptyNote": r.empty_note,
        "emptyIsCorrect": r.empty_is_correct,
        "alternative": ({"label": r.alternative.label, "sql": pretty(r.alternative.sql),
                         "table": table(r.alternative.df, r.alternative.truncated)}
                        if r.alternative else None),
        "seconds": round(r.total_seconds, 1),
        "attempts": [{"model": a.model, "seconds": round(a.seconds, 1), "error": a.error} for a in r.attempts],
        "tablesUsed": r.context_tables,
        "learned": [q for q, _, _ in r.learned],
    }


class FeedbackRequest(BaseModel):
    id: str
    helpful: bool


@app.post("/api/feedback")
def rate(request: FeedbackRequest) -> dict:
    with _answers_lock:
        r = _answers.get(request.id)
    if r is None or not r.ok:
        raise HTTPException(404, "This answer is too old to rate. Ask the question again.")
    try:
        feedback.save(r.dataset, r.retrieval_query, r.sql, request.helpful, pipeline().llm)
    except psycopg.OperationalError as e:
        raise HTTPException(503, DB_DOWN) from e
    except LLMError as e:
        raise HTTPException(503, str(e)) from e
    return {"saved": True}


# Last, so that /api/... routes are matched first.
if WEBSITE.exists():
    app.mount("/", StaticFiles(directory=WEBSITE, html=True), name="website")


if __name__ == "__main__":
    if not WEBSITE.exists():
        print("The website is not built yet. Run:  cd web; npm install; npm run build")
    uvicorn.run(app, host="127.0.0.1", port=8000)
