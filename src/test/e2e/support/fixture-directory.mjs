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
    if (destination !== undefined || !lstatSync(marker, { throwIfNoEntry: false })?.isDirectory()) {
      throw new Error(`Refusing to replace ${directory}. Choose an empty directory or move the existing files first.`);
    }
    rmSync(directory, { recursive: true });
    mkdirSync(directory);
  }
  if (destination === undefined) {
    mkdirSync(marker);
  }
  return directory;
}
