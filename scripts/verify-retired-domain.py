#!/usr/bin/env python3
"""Prevent retired trial-host references from re-entering active tracked files."""

from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
# Build the hostname marker in pieces so this guard does not match itself.
HOST = "saddlebrown-" + "guanaco-" + "454061"
SUFFIX = "hostinger" + "site" + ".com"
ARCHIVE = "docs/ci-archive/"


def main():
    scan = subprocess.run(
        ["git", "grep", "-n", "-I", "-i", "-E", f"{HOST}|{SUFFIX}", "--", "."],
        cwd=ROOT,
        text=True,
        capture_output=True,
        check=False,
    )
    if scan.returncode not in (0, 1):
        print(scan.stderr, file=sys.stderr)
        return scan.returncode
    historical = []
    active = []
    for line in scan.stdout.splitlines():
        path = line.split(":", 1)[0]
        (historical if path.startswith(ARCHIVE) else active).append(line)
    if active:
        print("Retired trial host references in active tracked files:", file=sys.stderr)
        for line in active:
            print(line, file=sys.stderr)
        return 1
    print(f"Retired trial host check passed; {len(historical)} archived reference(s) retained.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
