#!/bin/bash
# Restart only the current user's iCloud Photos agent on macOS.
set -euo pipefail

case "${1:-}" in
    ""|--status) ;;
    *) echo "Usage: $0 [--status]" >&2; exit 2 ;;
esac

service="gui/$UID/com.apple.cloudphotod"
daemon_pid() {
    launchctl print "$service" | awk '$1 == "pid" && $2 == "=" {print $3}'
}

# A cancelled session also logs "is done". Look for a successful sync instead.
last_sync() {
    /usr/bin/log show --style compact --start "$1" --predicate \
        "processIdentifier == $2 AND category == \"engine.scheduler\" AND eventMessage == \"Updating last successful sync date\"" |
        awk '/Updating last successful sync date/ {stamp = $1 " " $2} END {print stamp}'
}

if [[ ${1:-} == --status ]]; then
    pid=$(daemon_pid)
    if [[ -z $pid ]]; then echo "cloudphotod is idle."; exit 0; fi
    echo "cloudphotod is running (PID $pid)."
    sync=$(last_sync "$(date -v-1H '+%F %T')" "$pid")
    echo "Last successful sync for this process: ${sync:-none logged in the past hour}"
    exit 0
fi

# Prevent two simultaneous invocations from stopping consecutive processes.
lock="${TMPDIR:-/tmp}/restart-icloud-photos-$UID.lock"
mkdir "$lock" || { echo "Restart already in progress or lock unavailable." >&2; exit 1; }
trap 'rmdir "$lock"' EXIT

old=$(daemon_pid)
if [[ -n $old ]]; then
    elapsed=$(ps -p "$old" -o etime= | tr -d ' ')
    if [[ $elapsed =~ ^0?[0-9]:[0-9][0-9]$ ]]; then
        echo "cloudphotod started $elapsed ago (mm:ss). Wait until it has run for 10 minutes to avoid a cooldown." >&2
        exit 1
    fi
fi

started=$(date '+%F %T')
if [[ -n $old ]]; then
    echo "Stopping cloudphotod gracefully…"
    launchctl kill SIGTERM "$service"
    for ((i=0; i<15; i++)); do
        [[ $(daemon_pid) != "$old" ]] && break
        sleep 1
    done
    if [[ $(daemon_pid) == "$old" ]]; then
        echo "Still stopping. Leaving it alone." >&2
        exit 1
    fi
fi

# Without -k, kickstart leaves an automatically relaunched agent running.
launchctl kickstart "$service"
open -a Photos
pid=$(daemon_pid)
if [[ -z $pid ]]; then echo "cloudphotod did not start." >&2; exit 1; fi
echo "cloudphotod started (PID $pid). Checking sync for up to two minutes…"
caffeinate -i -w "$$" &
deadline=$((SECONDS + 120))
while (( SECONDS < deadline )); do
    sleep 5
    sync=$(last_sync "$started" "$pid")
    if [[ -n $sync ]]; then
        echo "iCloud Photos logged a successful sync at $sync."
        exit 0
    fi
done
echo "Sync unconfirmed. Check the bottom of Photos → Library or run $0 --status." >&2
exit 1
