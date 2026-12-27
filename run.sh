#!/usr/bin/env bash
PORT="${PORT:-12000}"
exec python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$(dirname "$0")/app"
