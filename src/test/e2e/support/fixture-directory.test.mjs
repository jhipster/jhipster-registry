import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { prepareFixtureDirectory } from './fixture-directory.mjs';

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

test('a reset of the built-in location that is interrupted can be repeated', t => {
  const name = `fixture-directory-test-${process.pid}`;
  const directory = prepareFixtureDirectory(name);
  const locked = join(directory, 'repo', 'locked');
  t.after(() => {
    if (existsSync(locked)) chmodSync(locked, 0o755);
    rmSync(directory, { recursive: true, force: true });
  });
  mkdirSync(locked, { recursive: true });
  writeFileSync(join(locked, 'file.txt'), 'old');
  chmodSync(locked, 0o555);

  assert.throws(() => prepareFixtureDirectory(name), /EACCES|EPERM|ENOTEMPTY/);
  chmodSync(locked, 0o755);

  assert.equal(prepareFixtureDirectory(name), directory);
  assert.deepEqual(readdirSync(directory), ['.jhipster-registry-e2e']);
});

test('the built-in location without a marker names the command that clears it', t => {
  const name = `fixture-directory-test-unmarked-${process.pid}`;
  const directory = join(import.meta.dirname, '../../../../target', name);
  mkdirSync(join(directory, 'server'), { recursive: true });
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  assert.throws(() => prepareFixtureDirectory(name), /rm -rf .*fixture-directory-test-unmarked/);
  assert.ok(existsSync(join(directory, 'server')));
});
