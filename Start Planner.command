#!/bin/zsh
# Runs the planner on this Mac only, at http://localhost:2027. Close this window to stop it.
cd "${0:A:h}"
(sleep 1; open -a "Brave Browser" http://localhost:2027/) &
exec python3 -m http.server 2027 --bind 127.0.0.1
