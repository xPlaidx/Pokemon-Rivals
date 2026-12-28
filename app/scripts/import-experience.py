"""Import all six EXP tables by evaluating the original pinned Emerald C header.

Usage: python3 scripts/import-experience.py /path/to/pokeemerald
"""
from pathlib import Path
import hashlib
import json
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1]).resolve()
commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=source, text=True).strip()
assert commit == "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881", "Unexpected Emerald revision"
relative = "src/data/pokemon/experience_tables.h"
header = source / relative
with tempfile.TemporaryDirectory(prefix="rivals-exp-") as work:
    work = Path(work)
    program = '#include <stdint.h>\n#include <stdio.h>\ntypedef uint32_t u32;\n#define MAX_LEVEL 100\n'
    program += '#include ' + json.dumps(str(header)) + '\n'
    program += 'int main(void) { for (int g=0; g<6; g++) for (int l=0; l<=100; l++) printf("%u\\n", gExperienceTables[g][l]); }\n'
    (work / "experience.c").write_text(program)
    subprocess.run(["clang", str(work / "experience.c"), "-o", str(work / "experience")], check=True)
    values = list(map(int, subprocess.check_output([str(work / "experience")], text=True).split()))
names = ["medium_fast", "erratic", "fluctuating", "medium_slow", "fast", "slow"]
tables = {name: values[i * 101:(i + 1) * 101] for i, name in enumerate(names)}
assert all(len(t) == 101 and t[1] == 1 for t in tables.values())
result = {
    "repository": "https://github.com/pret/pokeemerald", "commit": commit,
    "source": relative, "inputSha256": hashlib.sha256(header.read_bytes()).hexdigest(),
    "tables": tables,
}
(root / "shared/data/experience.json").write_text(json.dumps(result, indent=2) + "\n")
print("Imported six original Emerald EXP tables, levels 0–100")
