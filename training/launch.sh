#!/bin/bash
set -e
script="$PWD/training/local.py"
cd "$HOME/may-training"
source .venv/bin/activate
source storage.sh
exec python -u "$script" "$1"
