# Mandolin chord patterns — GNU Make frontend.
#
#   make            list all targets
#   make run        start the app in the foreground (emails are printed here)
#   make start      start the app in the background; make stop / status / logs
#   make test       unit + property tests
#
# Settings can be given on the command line (make start PORT=4000) or in an
# untracked file `local.env` / `deploy.env` (VAR = value lines).
# See README.org and PROJECT.org (DEV-*, DEP-*).

-include local.env
-include deploy.env

SHELL        := bash
.SHELLFLAGS  := -eu -o pipefail -c
.DEFAULT_GOAL := help
MAKEFLAGS    += --no-print-directory

# ---------------------------------------------------------------- settings
PORT          ?= 3000
V1_PORT       ?= 8000
# Database for local runs: mem (default, gone on stop) or dev (local transactor).
DB            ?= mem
DB_NAME       ?= mandolin
DATOMIC_HOME  ?= $(HOME)/opt/datomic-pro
TRIALS        ?= 200
BROWSERS      ?= chromium,webkit

RUN_DIR       := .run
PID_FILE      := $(RUN_DIR)/app.pid
LOG_FILE      := $(RUN_DIR)/app.log
TX_PID_FILE   := $(RUN_DIR)/transactor.pid
TX_LOG_FILE   := $(RUN_DIR)/transactor.log
JAR           := target/mandolin.jar
VERSION       := $(shell git describe --always --dirty 2>/dev/null || echo dev)

ifeq ($(DB),mem)
  DB_URI ?= datomic:mem://$(DB_NAME)
else ifeq ($(DB),dev)
  DB_URI ?= datomic:dev://localhost:4334/$(DB_NAME)
else
  $(error DB must be mem or dev, not '$(DB)')
endif

# Local runs never send email: MANDOLIN_ENV=dev selects the console mailer
# (PROJECT.org DEV-2). Only MANDOLIN_ENV=prod on the server sends real mail.
LOCAL_ENV := MANDOLIN_ENV=dev PORT=$(PORT) DB_URI=$(DB_URI)

# VPS (set in deploy.env, never committed)
DEPLOY_HOST   ?=
DEPLOY_USER   ?= mandolin
DEPLOY_DIR    ?= /opt/mandolin
BACKUP_DIR    ?= backups
SSH           := ssh $(DEPLOY_USER)@$(DEPLOY_HOST)

# ---------------------------------------------------------------- guards
# v2 (Clojure) targets need deps.edn; until it exists they explain why they stop.
define require-v2
	@test -f deps.edn || { echo "v2 is not implemented yet (no deps.edn). See PROJECT.org. For the current app: make v1"; exit 1; }
endef
define require-host
	@test -n "$(DEPLOY_HOST)" || { echo "Set DEPLOY_HOST (e.g. in deploy.env)"; exit 1; }
endef
define require-datomic
	@test -x "$(DATOMIC_HOME)/bin/transactor" || { echo "Datomic Pro not found in DATOMIC_HOME=$(DATOMIC_HOME)"; exit 1; }
endef

.PHONY: help
help: ## Show this help
	@awk 'BEGIN {FS = ":.*## "} \
	  /^## / {printf "\n\033[1m%s\033[0m\n", substr($$0, 4); next} \
	  /^[a-zA-Z0-9_-]+:.*## / {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)
	@echo

## Run locally (emails are printed, never sent)

.PHONY: run
run: ## Start the app in the foreground on PORT (Ctrl-C to stop)
	$(require-v2)
	@echo "http://localhost:$(PORT)  db=$(DB_URI)  emails → this console"
	$(LOCAL_ENV) clojure -M:run

.PHONY: start
start: ## Start the app in the background (logs and emails in .run/app.log)
	$(require-v2)
	@mkdir -p $(RUN_DIR)
	@if [ -f $(PID_FILE) ] && kill -0 $$(cat $(PID_FILE)) 2>/dev/null; then \
	  echo "Already running (pid $$(cat $(PID_FILE))) on http://localhost:$(PORT)"; exit 0; fi; \
	$(LOCAL_ENV) nohup clojure -M:run > $(LOG_FILE) 2>&1 & echo $$! > $(PID_FILE); \
	printf "Starting (pid %s) " "$$(cat $(PID_FILE))"; \
	for i in $$(seq 1 60); do \
	  if curl -fsS http://localhost:$(PORT)/health >/dev/null 2>&1; then echo; echo "Running on http://localhost:$(PORT)"; exit 0; fi; \
	  kill -0 $$(cat $(PID_FILE)) 2>/dev/null || { echo; echo "Failed to start, see $(LOG_FILE):"; tail -20 $(LOG_FILE); rm -f $(PID_FILE); exit 1; }; \
	  printf "."; sleep 1; done; \
	echo; echo "Not healthy after 60 s, see $(LOG_FILE)"; exit 1

.PHONY: stop
stop: ## Stop the background app
	@if [ -f $(PID_FILE) ] && kill -0 $$(cat $(PID_FILE)) 2>/dev/null; then \
	  kill $$(cat $(PID_FILE)); \
	  for i in $$(seq 1 20); do kill -0 $$(cat $(PID_FILE)) 2>/dev/null || break; sleep 0.5; done; \
	  echo "Stopped"; else echo "Not running"; fi
	@rm -f $(PID_FILE)

.PHONY: restart
restart: stop start ## Stop and start the background app

.PHONY: status
status: ## Show whether the app and the local transactor are running
	@if [ -f $(PID_FILE) ] && kill -0 $$(cat $(PID_FILE)) 2>/dev/null; then \
	  echo "app:        running (pid $$(cat $(PID_FILE))) http://localhost:$(PORT)"; \
	  else echo "app:        stopped"; fi
	@if [ -f $(TX_PID_FILE) ] && kill -0 $$(cat $(TX_PID_FILE)) 2>/dev/null; then \
	  echo "transactor: running (pid $$(cat $(TX_PID_FILE)))"; \
	  else echo "transactor: stopped"; fi

.PHONY: logs
logs: ## Follow the background app's log (printed emails show up here)
	@test -f $(LOG_FILE) || { echo "No log yet: make start"; exit 1; }
	tail -n 100 -f $(LOG_FILE)

.PHONY: emails
emails: ## Show the emails printed so far (e.g. sign-in links)
	@test -f $(LOG_FILE) || { echo "No log yet: make start"; exit 1; }
	@awk '/^=+ EMAIL/,/^=+ END EMAIL/' $(LOG_FILE)

.PHONY: repl
repl: ## Start a REPL with the dev system (user/go, user/reset)
	$(require-v2)
	$(LOCAL_ENV) clojure -M:dev:test:repl

## Local Datomic (only for DB=dev; DB=mem needs nothing)

.PHONY: datomic-start
datomic-start: ## Start a local Datomic Pro transactor (dev storage in .data/)
	$(require-datomic)
	@mkdir -p $(RUN_DIR) .data
	@if [ -f $(TX_PID_FILE) ] && kill -0 $$(cat $(TX_PID_FILE)) 2>/dev/null; then echo "Already running"; exit 0; fi; \
	sed "s#^data-dir=.*#data-dir=$(CURDIR)/.data#" deploy/transactor.properties.template > $(RUN_DIR)/transactor.properties; \
	nohup "$(DATOMIC_HOME)/bin/transactor" $(RUN_DIR)/transactor.properties > $(TX_LOG_FILE) 2>&1 & echo $$! > $(TX_PID_FILE); \
	echo "Transactor started (pid $$(cat $(TX_PID_FILE))); now: make start DB=dev"

.PHONY: datomic-stop
datomic-stop: ## Stop the local transactor
	@if [ -f $(TX_PID_FILE) ] && kill -0 $$(cat $(TX_PID_FILE)) 2>/dev/null; then kill $$(cat $(TX_PID_FILE)); echo "Stopped"; else echo "Not running"; fi
	@rm -f $(TX_PID_FILE)

## Test and check

.PHONY: test
test: ## Unit + property tests (TRIALS=200 per property)
	$(require-v2)
	MANDOLIN_ENV=test TRIALS=$(TRIALS) clojure -X:test

.PHONY: test-props
test-props: ## Property tests only, with many trials (TRIALS=2000)
	$(require-v2)
	MANDOLIN_ENV=test TRIALS=$(if $(filter 200,$(TRIALS)),2000,$(TRIALS)) clojure -X:test :includes '[:property]'

.PHONY: test-seed
test-seed: ## Re-run a failing property: make test-seed SEED=1234 NS=mandolin.core.song-test
	$(require-v2)
	@test -n "$(SEED)" -a -n "$(NS)" || { echo "Usage: make test-seed SEED=<seed> NS=<namespace>"; exit 1; }
	MANDOLIN_ENV=test SEED=$(SEED) clojure -X:test :nses '[$(NS)]'

.PHONY: ui-test
ui-test: ## Playwright UI tests against a fresh :mem server (BROWSERS=chromium,webkit)
	$(require-v2)
	MANDOLIN_ENV=test BROWSERS=$(BROWSERS) clojure -X:ui-test

.PHONY: ui-install
ui-install: ## Download the Playwright browsers (once)
	$(require-v2)
	clojure -M:ui-test -m mandolin.ui.install

.PHONY: lint
lint: ## clj-kondo, formatting check and the functional-core purity check
	$(require-v2)
	clojure -M:lint
	clojure -M:fmt check
	clojure -X:test :nses '[mandolin.purity-test]'

.PHONY: fmt
fmt: ## Format the Clojure code
	$(require-v2)
	clojure -M:fmt fix

.PHONY: check
check: lint test ui-test ## Everything CI runs

## Data and build

.PHONY: transcription
transcription: ## Regenerate data/CHORD-PATTERNS.org from the transcription
	$(require-v2)
	clojure -X:transcription :out '"data/CHORD-PATTERNS.org"'

.PHONY: chord-data
chord-data: ## Regenerate resources/chord-patterns.edn from the Org file
	$(require-v2)
	clojure -T:build chord-data

.PHONY: uberjar
uberjar: ## Build target/mandolin.jar
	$(require-v2)
	clojure -T:build uberjar :version '"$(VERSION)"'

.PHONY: clean
clean: ## Remove build output and local run files (keeps .data/)
	rm -rf target .cpcache $(RUN_DIR)

## v1 (the current static app)

.PHONY: v1
v1: ## Serve the v1 static app on V1_PORT (Ctrl-C to stop)
	@echo "http://localhost:$(V1_PORT)/"
	jwebserver -o none -p $(V1_PORT) -d "$(CURDIR)" -b 127.0.0.1

.PHONY: v1-data
v1-data: ## Regenerate v1 data with the Python and Node tools (until ported)
	python3 tools/transcription.py data/CHORD-PATTERNS.org
	node tools/build-chord-patterns.js

## Deploy to the VPS (needs deploy.env with DEPLOY_HOST)

.PHONY: datomic-install
datomic-install: ## Install Datomic Pro, systemd units and Caddy config on the VPS
	$(require-v2)
	$(require-host)
	@test -n "$(DATOMIC_ZIP)" || { echo "Set DATOMIC_ZIP to the Datomic Pro zip file"; exit 1; }
	scp "$(DATOMIC_ZIP)" deploy/*.service deploy/*.timer deploy/transactor.properties.template deploy/Caddyfile \
	  $(DEPLOY_USER)@$(DEPLOY_HOST):/tmp/
	$(SSH) 'sudo bash -s' < deploy/install.sh

.PHONY: deploy
deploy: test uberjar ## Test, build, upload, restart, health check (rolls back on failure)
	$(require-host)
	scp $(JAR) $(DEPLOY_USER)@$(DEPLOY_HOST):$(DEPLOY_DIR)/releases/mandolin-$(VERSION).jar
	$(SSH) 'bash -s' -- $(DEPLOY_DIR) $(VERSION) < deploy/activate.sh

.PHONY: rollback
rollback: ## Switch the VPS back to the previous release
	$(require-host)
	$(SSH) 'bash -s' -- $(DEPLOY_DIR) < deploy/rollback.sh

.PHONY: backup
backup: ## Back up the production database and copy it to BACKUP_DIR
	$(require-host)
	@mkdir -p $(BACKUP_DIR)
	$(SSH) 'sudo systemctl start mandolin-backup.service'
	rsync -az $(DEPLOY_USER)@$(DEPLOY_HOST):$(DEPLOY_DIR)/backups/ $(BACKUP_DIR)/

.PHONY: restore
restore: ## Restore a backup on the VPS: make restore BACKUP=<name> (asks first)
	$(require-host)
	@test -n "$(BACKUP)" || { echo "Usage: make restore BACKUP=<name>; available:"; ls $(BACKUP_DIR); exit 1; }
	@read -r -p "Replace the production database with backup $(BACKUP)? Type yes: " a; [ "$$a" = yes ]
	$(SSH) 'bash -s' -- $(DEPLOY_DIR) $(BACKUP) < deploy/restore.sh

.PHONY: vps-status
vps-status: ## Show service status on the VPS
	$(require-host)
	$(SSH) 'systemctl status --no-pager mandolin datomic-transactor; curl -fsS localhost:$(PORT)/health && echo'

.PHONY: vps-logs
vps-logs: ## Follow the app's logs on the VPS
	$(require-host)
	$(SSH) 'journalctl -u mandolin -f'
