#!/bin/bash
set -e
script="$PWD/training/local.py"
if [[ "${2:-}" == playground ]]; then script="$PWD/training/playground.py"; fi
cd "$HOME/may-training"
source .venv/bin/activate
source storage.sh
exec python -u "$script" "$1"
