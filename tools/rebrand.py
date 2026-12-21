#!/usr/bin/env python3
"""KAI rebrand. Replaces product branding (Jiwa/Opensky -> KAI) while protecting
upstream attribution. Idempotent. Run from repo root."""
import re, sys, pathlib

ROOT = pathlib.Path(".")
SCAN = ["app", "scripts", "test", "docs", "packaging", ".github", "package.json",
        "README.md", "SECURITY.md", "TESTING.md", "ANALYTICS.md", "releases"]
EXT = {".js", ".json", ".html", ".css", ".md", ".yml", ".yaml", ".ps1", ".py", ".svg", ".plist", ".txt"}
SKIP_FILES = {"package-lock.json", "LICENSE", "LICENSE_AND_ATTRIBUTION.md", "language-guides.test.js", "reference-data.js"}
# Paths inside the pinned upstream Opensky snapshot keep their original names.
PINNED = [r"docs/demo/opensky\.gif", r"packaging/omarchy/opensky\.lua", r"opensky\.gif", r"opensky\.lua"]

# Upstream references that MUST survive (attribution + provenance).
PROTECT = [
    r"https://github\.com/AryaBandhu/jiwa(?:\.git)?",
    r"git\+https://github\.com/AryaBandhu/jiwa\.git",
    r"https://github\.com/saadkamal/opensky[\w/\.\-]*",
    r"AryaBandhu/jiwa",
    r"Aryabandhu and Yashu Developer(?: \(Jiwa\))?",
    r"Saad Kamal and Opensky contributors",
    r"opensky-review",
    r"@aru_code", r"@yashudeveloper",
] + PINNED
prot_re = re.compile("|".join(PROTECT))

# Ordered, case-aware replacements for product branding.
RULES = [
    (r"\bapp\.jiwa\.desktop\b", "app.kai.desktop"),
    (r"\bJIWA_", "KAI_"),
    (r"\bOPENSKY_", "KAI_"),
    (r"\bJIWA\b", "KAI"),
    (r"\bHey Jiwa\b", "Hey KAI"),
    (r"\bhey jiwa\b", "hey kai"),
    (r"Jiwa", "KAI"),
    (r"jiwa", "kai"),
    (r"Opensky", "KAI"),
    (r"opensky", "kai"),
]
comp = [(re.compile(a), b) for a, b in RULES]

def transform(text: str) -> str:
    holds = []
    def stash(m):
        holds.append(m.group(0)); return f"\u0000P{len(holds)-1}\u0000"
    text = prot_re.sub(stash, text)
    for rx, rep in comp:
        text = rx.sub(rep, text)
    return re.sub(r"\u0000P(\d+)\u0000", lambda m: holds[int(m.group(1))], text)

def files():
    for s in SCAN:
        p = ROOT / s
        if p.is_file(): yield p
        elif p.is_dir():
            for f in p.rglob("*"):
                if f.is_file() and f.suffix in EXT and f.name not in SKIP_FILES: yield f

changed = 0
for f in files():
    try: t = f.read_text(encoding="utf-8")
    except Exception: continue
    n = transform(t)
    if n != t:
        f.write_text(n, encoding="utf-8"); changed += 1
print("files changed:", changed)
