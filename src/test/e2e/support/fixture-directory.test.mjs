import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

for (const setup of ['backends/create-config-repo.mjs', 'git-ssh/create-ssh-setup.mjs']) {
  test(`${setup} preserves an existing directory supplied by the caller`, t => {
    const directory = mkdtempSync(join(tmpdir(), 'registry-fixture-test-'));
    t.after(() => rmSync(directory, { recursive: true }));
    const file = join(directory, 'existing.txt');
    writeFileSync(file, 'keep me');

    const result = spawnSync(process.execPath, [join(import.meta.dirname, '..', setup), directory], { encoding: 'utf8' });

    assert.equal(result.status, 1);
    assert.match(result.stderr, /Refusing to replace/);
    assert.equal(readFileSync(file, 'utf8'), 'keep me');
  });
}
