#!/usr/bin/env bash
# Regressão visual no container oficial do Playwright (mesma versão do lockfile),
# para que baselines e comparações tenham a mesma renderização (Linux) em
# qualquer máquina e no CI. Uso:
#   scripts/visual-docker.sh            # compara com as baselines
#   scripts/visual-docker.sh --update   # gera/atualiza as baselines
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION=$(node -p "require('./package-lock.json').packages['node_modules/@playwright/test'].version")
IMAGE="mcr.microsoft.com/playwright:v${VERSION}-noble"
EXTRA=()
if [[ "${1:-}" == "--update" ]]; then EXTRA+=(--update-snapshots); fi

# node_modules do container num volume próprio: binários nativos de Linux
# (vite/rolldown) não se misturam com os do macOS e o `npm ci` fica em cache.
docker run --rm --ipc=host --init \
  -v "$PWD":/work \
  -v kurio-visual-node-modules:/work/node_modules \
  -w /work \
  -e CI=1 -e VISUAL=1 \
  "$IMAGE" \
  /bin/bash -c "npm ci --no-audit --no-fund && npx playwright test --grep @visual --project chromium-desktop --project chromium-mobile ${EXTRA[*]:-}"
