import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/prune-releases.sh', import.meta.url));

test('release cleanup runs on every fifth release and keeps what it should', () => {
  const root = mkdtempSync(join(tmpdir(), 'rivals-prune-'));
  const make = (...parts) => { const p = join(root, ...parts); mkdirSync(p, { recursive: true }); return p; };
  const has = (...parts) => existsSync(join(root, ...parts));
  try {
    const old = '1.0.0-b10-20260101-000000';
    const current = '1.0.1-b11-20260102-000000';
    const newer = '1.0.2-b12-20260103-000000';
    for (const d of [old, current, newer]) { make(d, 'src'); writeFileSync(join(root, d, 'app.ipa'), ''); }
    make(old, 'server-src');
    make('1.0.1-b11-20260102-000001-dryrun', 'src');
    make('1.0.2-b12-20260103-000001-dryrun', 'src');
    make('snapshots', 'src');
    const run = () => execFileSync('bash', [script, join(root, current)]);

    for (let i = 0; i < 4; i++) run();
    assert.ok(has(old, 'src') && has('1.0.1-b11-20260102-000001-dryrun'));

    run();
    assert.ok(!has(old, 'src') && !has(old, 'server-src') && !has('1.0.1-b11-20260102-000001-dryrun'));
    assert.ok(has(old, 'app.ipa') && has(current, 'src') && has(newer, 'src') && has('snapshots', 'src'));
    assert.ok(has('1.0.2-b12-20260103-000001-dryrun'));

    make(old, 'src');
    run();
    assert.ok(has(old, 'src'), 'the count starts again after a cleanup');
  } finally { rmSync(root, { recursive: true, force: true }); }
});
