# Compatibility entry point. The Node importer uses the same private pinned source.
from pathlib import Path
from subprocess import run
app = Path(__file__).resolve().parent.parent
run(["node", str(app / "scripts/import-platinum-healthbox-parts.mjs")], cwd=app, check=True)
