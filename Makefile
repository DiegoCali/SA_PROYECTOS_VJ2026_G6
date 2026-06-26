PYTHON ?= python3
COVERAGE_THRESHOLD ?= 75

# ── Coverage (per-service) ──────────────────────────────────────────────────

coverage-node:
	@for svc in api-gateway auth-service catalog-service fx-service notification-service subscription-service watch-party-service; do \
		echo "→ coverage $$svc"; \
		cd src/$$svc && npx jest --coverage --passWithNoTests --silent || exit 1; \
		cd - >/dev/null; \
	done

coverage-python:
	@for svc in rating-service recommendation-service; do \
		echo "→ coverage $$svc"; \
		cd src/$$svc && uv venv .venv --python 3.12 >/dev/null 2>&1 || true; \
		uv pip install --python .venv/bin/python --quiet -r requirements.txt 2>/dev/null; \
		.venv/bin/python -m pytest --cov=app --cov-fail-under=$(COVERAGE_THRESHOLD) -q tests/ || exit 1; \
		cd - >/dev/null; \
	done

coverage-go:
	@echo "→ coverage history-service"; \
	cd src/history-service && go test -coverprofile=coverage.out -covermode=atomic \
		-coverpkg=./internal/config/...,./internal/repository/...,./internal/server/...,./internal/service/... \
		./internal/...

coverage: coverage-node coverage-python coverage-go

# ── Smoke tests ─────────────────────────────────────────────────────────────

SMOKE_BASE_URL ?= http://localhost:3000
SMOKE_CLIENT_URL ?= http://localhost:80

smoke:
	@echo "→ smoke against $(SMOKE_BASE_URL)"
	cd tests/smoke && uv venv .venv --python 3.12 >/dev/null 2>&1 || true
	cd tests/smoke && uv pip install --python .venv/bin/python --quiet -r requirements.txt 2>/dev/null
	cd tests/smoke && PYTHONPATH=. SMOKE_BASE_URL=$(SMOKE_BASE_URL) SMOKE_CLIENT_URL=$(SMOKE_CLIENT_URL) \
		.venv/bin/python -m pytest -m smoke \
			--html=../../reports/smoke/smoke-report.html --self-contained-html \
			--junitxml=../../reports/smoke/junit.xml \
			-v

# ── Load tests (Locust) ─────────────────────────────────────────────────────

TARGET ?= http://localhost:3000
USERS ?= 100
SPAWN_RATE ?= 10
RUN_TIME ?= 3m

load-test:
	@echo "→ load-test target=$(TARGET) users=$(USERS) spawn=$(SPAWN_RATE) time=$(RUN_TIME)"
	bash tests/load/run.sh "$(TARGET)" "$(USERS)" "$(SPAWN_RATE)" "$(RUN_TIME)"

# ── Composite ───────────────────────────────────────────────────────────────

.PHONY: coverage coverage-node coverage-python coverage-go smoke load-test
