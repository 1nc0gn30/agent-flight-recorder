<div align="center">

# Agent Flight Recorder `v2.8.0`

Record, scrub, verify, and export AI agent execution telemetry on `127.0.0.1:8104`.

![Agent Flight Recorder Hero Banner](assets/hero-banner.svg)

![version](https://img.shields.io/badge/version-2.8.0-blue?style=flat-square)
![license](https://img.shields.io/badge/license-MIT-green?style=flat-square)
![python](https://img.shields.io/badge/python-3.10%2B-yellow?style=flat-square)
![port](https://img.shields.io/badge/port-8104-lightgrey?style=flat-square)

| Endpoint | Storage | Runtime | License |
| :--- | :--- | :--- | :--- |
| `http://127.0.0.1:8104` | SQLite WAL (`flight_recorder.db`) + SHA-256 chain | Python 3.10+ stdlib only | MIT |

[Zoth Studio Dossier](https://zoth.nullai.tech/tools/agent-flight-recorder) · [Repository](https://github.com/1nc0gn30/agent-flight-recorder) · `http://127.0.0.1:8104`

</div>

---

## 30-Second Quickstart

```bash
git clone https://github.com/1nc0gn30/agent-flight-recorder.git
cd agent-flight-recorder

# Start the local loopback daemon on 127.0.0.1:8104
python3 server.py --host 127.0.0.1 --port 8104
```

Open `http://127.0.0.1:8104` in a browser (append `?theme=light`, `?theme=dark`, or `?embed=1` as needed).

```bash
# Record a command, then verify and export it
agent-flight-recorder record --title "Repo Audit Run" -- python3 my_agent.py
agent-flight-recorder verify --session <session_id> --json
agent-flight-recorder export --session <session_id> --output incident-report.html
```

---

## What It Does

- **Process & stream recording (`SessionRecorder`)**: wraps agent commands (`agent-flight-recorder record -- <cmd>`), capturing timestamped `stdout`/`stderr`, child CPU/RSS telemetry (`os.wait4` + `/proc`), wall duration, and exit status. Proxy env injection is opt-in only (`--with-proxy` sets `HTTP_PROXY=:8096`, `OPENAI_BASE_URL=:8099`).
- **SHA-256 append-only hash chain (`storage.py`)**: each event computes `event_hash = sha256(canonical_json({session_id, seq, offset_ms, event_type, payload, prev_hash}))` in SQLite WAL mode with `PRAGMA foreign_keys=ON`. Tampering is flagged by `GET /api/verify/<session_id>`, CLI `verify`, or Model Context Protocol tool `flight_recorder_verify`.
- **Cross-daemon ingestion (`POST /api/ingest`)**: receives structured telemetry from sibling local daemons (prompt firewall `:8098`, egress sentinel `:8095`, capsule jail `:8105`, mock twin `:8097`) and auto-creates parent session rows so events never orphan.
- **Live SSE cockpit & dual-theme UI**: subscribes to `/api/stream`, scrubs millisecond-by-millisecond, filters event types in the Raw Event Inspector, with light mode and dark mode (`?theme=light|dark`, `?embed=1`).
- **Multi-format exports**: self-contained XSS-escaped offline HTML replay bundles, JSON, spreadsheet-formula-safe CSV, and Markdown incident reports.

---

## How It Works

```mermaid
flowchart LR
    A["Agent process / sibling daemons<br/>:8095, :8098, :8105, :8097"] --> B["CLI wrapper SessionRecorder<br/>os.wait4 rusage"]
    A --> C["POST /api/ingest<br/>Origin + Host + 1 MiB guard"]
    A --> D["Stdio MCP server<br/>agent-flight-recorder mcp"]
    B --> S["FlightStorage<br/>SQLite WAL + SHA-256 chain"]
    C --> S
    D --> S
    S --> E["FlightDeckServer 127.0.0.1:8104"]
    E --> F["Live SSE /api/stream"]
    E --> G["Scrub & verify /api/scrub /api/verify"]
    E --> H["Export HTML JSON CSV Markdown"]
```

---

## CLI, TUI & Model Context Protocol

```bash
# Daemon & storage telemetry
agent-flight-recorder --version
agent-flight-recorder --status
agent-flight-recorder --json

# Record an agent execution session into SQLite (default db: flight_recorder.db)
agent-flight-recorder record --title "Repo Audit Run" -- python3 my_agent.py

# Verify a session's SHA-256 hash chain (exit 0 valid, exit 2 tampered)
agent-flight-recorder verify --session <session_id> --json

# Export a standalone XSS-safe HTML incident bundle
agent-flight-recorder export --session <session_id> --output incident-report.html

# Live terminal forensics TUI (queries :8104 with offline SQLite fallback)
agent-flight-recorder-tui --once
agent-flight-recorder-tui --json

# Run the JSON-RPC 2.0 stdio Model Context Protocol server
agent-flight-recorder mcp --db flight_recorder.db
```

| MCP tool | Purpose |
| :--- | :--- |
| `flight_recorder_scrub` | Reconstruct terminal output, egress nodes, engrams, threats, capsule runs, and chain head at `offset_ms` |
| `flight_recorder_sessions` | List recorded sessions and SQLite storage metrics |
| `flight_recorder_ingest` | Append a SHA-256 hash-chained event (auto-creating missing sessions) |
| `flight_recorder_verify` | Verify a session's append-only SHA-256 hash chain |

---

## REST API Reference (`127.0.0.1:8104`)

All API endpoints enforce loopback `Host` header validation, local/Studio `Origin` validation with `Vary: Origin`, a `1 MiB` POST body cap (`413`), and JSON schema validation (`400`).

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Time-scrubbing flight deck (`public/index.html`) |
| `GET` | `/health`, `/api/health` | Service health (`status`, bound `port`, `version: "2.8.0"`) |
| `GET` | `/api/stats` | Session count, event count, total recorded duration, DB size |
| `GET` | `/api/sessions?limit=50` | Recent recorded sessions (`limit` 1..500) |
| `GET` | `/api/events?session_id=&event_type=&q=&limit=100` | Filtered raw timeline events |
| `GET` | `/api/session/<id>` | Metadata and SHA-256 chain summary for one session |
| `GET` | `/api/timeline/<id>` | Ordered hash-chained event list for `<id>` |
| `GET` | `/api/scrub/<id>?offset_ms=1500` | Forensic state snapshot up to `offset_ms` |
| `GET` | `/api/verify/<id>` | Verify SHA-256 chain (`valid`, `event_count`, `head_hash`, `broken_at_event_id`) |
| `GET` | `/api/briefing/<id>` | Incident briefing summary for `<id>` |
| `GET` | `/api/stream`, `/api/events/stream` | Server-Sent Events (SSE) telemetry stream |
| `POST` | `/api/ingest` | Ingest an event (`session_id`, `event_type`, `severity`, `payload`) |
| `GET` / `POST` | `/api/export/bundle` | Self-contained, XSS-escaped offline HTML replay bundle |
| `GET` | `/api/export/json` | Structured JSON export with SHA-256 verification metadata |
| `GET` | `/api/export/csv` | Formula-injection-safe CSV event export |
| `GET` | `/api/export/markdown` | Markdown post-mortem incident report |

---

## Testing & Verification

```bash
PYTHONPATH=src python3 -m pytest -q tests
```

---

<details>
<summary>Repository tree</summary>

```text
agent-flight-recorder/
├── assets/hero-banner.svg
├── bin/
│   ├── agent-flight
│   ├── agent-flight-recorder
│   └── agent-flight-recorder-tui
├── electron/main.cjs
├── prompts/motion_graphics_showreel.md
├── public/
│   ├── index.html
│   ├── flight_deck.js
│   ├── session_share.js
│   └── wave.css
├── scripts/verify_ui.py
├── server.py                  # daemon entry: --host 127.0.0.1 --port 8104 --db flight_recorder.db
├── src/agent_flight_recorder/
│   ├── cli.py                 # record, serve, export, verify, mcp, status
│   ├── server.py              # FlightDeckServer + REST + SSE
│   ├── storage.py             # SQLite WAL + SHA-256 chain
│   ├── recorder.py            # SessionRecorder
│   ├── ingestion.py           # sibling-daemon bridges (:8098, :8095, :8097)
│   ├── exporter.py            # HTML, JSON, CSV, Markdown
│   └── mcp_server.py          # stdio Model Context Protocol server
└── tests/
```

</details>

---

## Support & License

Free and open-source software under the MIT License.

- Optional support (Stripe): [Buy Us a Coffee](https://buy.stripe.com/3cIfZg27PdKo2D64Ocfw40X)
- Optional support (Solana): `GG2eQbVh8ut1BK6j1A2tz7pSySdLpD38BgyEhGcxdXoK` (`solana:GG2eQbVh8ut1BK6j1A2tz7pSySdLpD38BgyEhGcxdXoK`)
- Engineered by **Neal Frazier Tech** (`@1nc0gn30`) • **NullAI Platform** ([https://nullai.tech](https://nullai.tech))
