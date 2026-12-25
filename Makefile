.PHONY: help setup env dev test build api-build api-start
.DEFAULT_GOAL := help

help: ; @printf '%s\n' 'make setup     Install dependencies and create .env if absent' 'make dev       Run the local web app and API' 'make test      Run tests' 'make build     Build the web app and check TypeScript' 'make api-build Build the API' 'make api-start Start the built API'

setup: env ; npm ci
env: ; @if [ -e .env ]; then echo '.env already exists; left unchanged'; else cp .env.example .env && echo 'Created .env; edit MONGODB_URI and JWT_SECRET before use'; fi
dev: ; npm run dev
test: ; npm test
build: ; npm run build
api-build: ; npm run build:api
api-start: ; npm run start:api
