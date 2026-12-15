# BloodCount · CWN Final Homework

BloodCount (problem 09, track A) counts RBC, WBC and platelets using YOLO11s. The app uses a PostgreSQL outbox and dispatcher, with NGINX routing requests to either mock services or GPU inference.

## Start from a fresh clone

Install Docker with Compose, then run these three commands from the repository root. No GPU is needed:

```bash
cd hw/app
cp .env.example .env
docker compose up -d --build
```

Open <http://127.0.0.1:3430>. Check readiness with `curl http://127.0.0.1:3430/api/health`; it should return `{"status":"ok"}` within 600 seconds. Mock mode contains `web`, `db`, `nginx`, `mock-ai-0` and `mock-ai-1`. Only web port **3430** is published; NGINX listens on **8080** inside the Compose network and the mock upstreams use **8101** and **8201**. NGINX logs are in `logs/`.

The mock test accounts are `staff1` (U1), `staff2` (U2), `reviewer1` and `admin1`, all with password `Hw-test-pass`.

## Configuration

`.env.example` supplies the mock defaults; `.env` is local and must not be committed. Key variables:

| Variable | Purpose |
| --- | --- |
| `PROBLEM`, `STUDENT_TAG` | Problem `09` and this submission's tag. |
| `AI_MODE`, `AI_BASE_URL`, `AI_API_KEY` | Select mock or GPU inference, its NGINX URL and bearer key. |
| `DATABASE_URL`, `SESSION_SECRET` | PostgreSQL connection and session signing. |
| `ENABLE_TEST_API`, `TEST_KEY`, `BUG_MODE` | Test endpoints and test-only fault injection. Keep `BUG_MODE=0` for normal operation. |
| `MOCK_DELAY_MS`, `DISPATCH_CONCURRENCY` | Mock response delay and dispatcher concurrency. |
| `GIT_COMMIT`, `VAST_INSTANCE_ID` | Build identifier and rented instance metadata. |

## Tests

Run the web unit tests with Node and npm:

```bash
cd hw/app/web
npm ci
npm test
```

Run the Python tests from `hw/app` with Python and pytest installed: `python3 -m pytest ai/tests -q`. Some GPU-specific tests require the corresponding optional Python packages.

For Playwright conformance tests, start the mock stack first, then run:

```bash
cd hw/app/tests/conformance
npm ci
npx playwright install chromium
npm run fixtures
PROBLEM=09 npm test
```

The conformance suite uses the local app and test API and may reset test data or stop and restart mock services. Run it against a disposable mock database.

## GPU serving

See [`ai/box/`](ai/box/) for the GPU-side setup and serving kit. The target is two RTX 4090 GPUs, with FastAPI micro-batch workers on ports 8101–8104 for GPU 0 and 8201–8204 for GPU 1 behind NGINX on port 8080. The serving SLO is p95 latency ≤ 500 ms and errors < 1%. Set `AI_MODE=gpu`, the reachable GPU NGINX `AI_BASE_URL`, and its `AI_API_KEY` in `.env`, then recreate the web service. Keep real credentials out of the repository.

Stop the stack with `docker compose down`; add `-v` only when you intend to delete the database volume.
