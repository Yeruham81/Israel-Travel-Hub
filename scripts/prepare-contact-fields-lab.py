#!/usr/bin/env python3
"""Disposable experiment: resolve exactly the contact form's existing class merges at build time."""
import json
import re
import subprocess
from pathlib import Path

path = Path("src/components/HomeContactForm.tsx")
s = path.read_text()
for component, name, overrides, count in [
    ("Input", "input", "mt-2 h-11 bg-background", 3),
    ("Textarea", "textarea", "mt-2 bg-background", 1),
]:
    ui = Path("src/components/ui/" + name + ".tsx").read_text()
    base = re.findall(r'cn\(\s*"([^"]+)",\s*className,\s*\)', ui)
    assert len(base) == 1, (name, base)
    # Use the actual locked production dependency, not an approximation.
    classes = subprocess.check_output([
        "bun", "-e", "import {twMerge} from 'tailwind-merge'; console.log(twMerge(...JSON.parse(process.argv[1])))",
        json.dumps([base[0], overrides])
    ], text=True).strip()
    assert classes and overrides in classes, classes
    imp = f'import {{ {component} }} from "@/components/ui/{name}";\n'
    assert s.count(imp) == 1
    s = s.replace(imp, "")
    pattern = r"<" + component + r"\b[\s\S]*?/>"
    def replace(match):
        field = match.group()
        old = 'className="' + overrides + '"'
        assert field.count(old) == 1
        return field.replace("<" + component, "<" + name, 1).replace(old, 'className="' + classes + '"')
    s, n = re.subn(pattern, replace, s)
    assert n == count, (component, n)
    print("CONTACT_FIELD_CLASSES", json.dumps({"component":component,"count":n,"classes":classes}), flush=True)
path.write_text(s)
