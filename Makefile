VENV := backend/.venv
PY   := $(VENV)/bin/python3
PIP  := $(VENV)/bin/pip

.PHONY: install dev backend frontend clean ollama

$(VENV)/bin/activate:
	python3 -m venv $(VENV)

install: $(VENV)/bin/activate
	@if ! command -v ollama > /dev/null 2>&1; then \
		echo "Installing Ollama..."; \
		brew install ollama; \
	else \
		echo "Ollama already installed."; \
	fi
	@if ! curl -s http://localhost:11434/api/tags > /dev/null 2>&1; then \
		echo "Starting Ollama..."; \
		ollama serve > /dev/null 2>&1 & \
		sleep 3; \
	fi
	@echo "Pulling required models (skips if already present)..."
	ollama pull nomic-embed-text
	ollama pull qwen2.5:0.5b-instruct
	$(PIP) install -r backend/requirements.txt
	cd frontend && npm install

backend:
	cd backend && ../$(PY) -m uvicorn app:app --host 127.0.0.1 --port 8000 --reload

frontend:
	cd frontend && npm run dev

ollama:
	@if ! curl -s http://localhost:11434/api/tags > /dev/null 2>&1; then \
		echo "Starting Ollama..."; \
		ollama serve > /dev/null 2>&1 & \
		sleep 2; \
	else \
		echo "Ollama already running."; \
	fi

dev: ollama
	@echo "Starting backend and frontend..."
	@make backend & make frontend

clean:
	rm -rf $(VENV)
	rm -rf frontend/node_modules frontend/dist frontend/.vite
