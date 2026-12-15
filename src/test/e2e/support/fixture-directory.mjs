import { lstatSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

export function prepareFixtureDirectory(name, destination) {
  const directory = resolve(destination ?? join(import.meta.dirname, '../../../../target', name));
  mkdirSync(directory, { recursive: true });
  if (lstatSync(directory).isSymbolicLink()) {
    throw new Error(`Refusing to write a fixture through a symbolic link: ${directory}`);
  }

  // Only a previous run at the built-in location can authorize a reset.
  const marker = join(directory, '.jhipster-registry-e2e');
  if (readdirSync(directory).length > 0) {
    if (destination !== undefined) {
      throw new Error(`Refusing to replace ${directory}. Choose an empty directory or move the existing files first.`);
    }
    if (!lstatSync(marker, { throwIfNoEntry: false })?.isDirectory()) {
      // for example, Docker Compose created its mount points before this setup ran
      throw new Error(
        `Refusing to replace ${directory}, which this setup did not create. Check its contents, remove it with \`rm -rf ${directory}\`, and run the setup again.`,
      );
    }
    // keep the marker until the rest is gone, so an interrupted reset can be repeated
    for (const entry of readdirSync(directory)) {
      if (join(directory, entry) !== marker) {
        rmSync(join(directory, entry), { recursive: true });
      }
    }
  }
  if (destination === undefined) {
    mkdirSync(marker, { recursive: true });
  }
  return directory;
}
