import { spawnSync } from 'node:child_process';
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const committedDist = path.join(root, 'dist', 'skill');
const tsconfig = path.join(root, 'tsconfig.build.json');
const tempRoot = mkdtempSync(path.join(root, '.package-dist-check-'));
const generatedDist = path.join(tempRoot, 'skill');

function listFiles(directory, base = directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) return listFiles(absolute, base);
    if (entry.isFile()) return [path.relative(base, absolute).split(path.sep).join('/')];
    return [];
  });
}

function normalizedContent(file, absolutePath) {
  const bytes = readFileSync(absolutePath);
  if (!file.endsWith('.map')) return bytes;

  const sourceMap = JSON.parse(bytes.toString('utf8'));
  const sourceBase = path.resolve(path.dirname(absolutePath), sourceMap.sourceRoot || '');
  sourceMap.sources = sourceMap.sources.map((source) =>
    path.relative(root, path.resolve(sourceBase, source)).split(path.sep).join('/')
  );
  sourceMap.sourceRoot = '';
  return Buffer.from(JSON.stringify(sourceMap));
}

try {
  if (!statSync(root).isDirectory()) throw new Error(`Project root is not a directory: ${root}`);
  try {
    statSync(committedDist);
  } catch {
    throw new Error('dist/skill/ is missing. Build the package before checking distribution freshness.');
  }

  const tsc = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');
  const result = spawnSync(process.execPath, [tsc, '-p', tsconfig, '--outDir', generatedDist], {
    cwd: root,
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`TypeScript package build exited with code ${result.status}.`);

  const expected = listFiles(committedDist).sort();
  const actual = listFiles(generatedDist).sort();
  const expectedSet = new Set(expected);
  const actualSet = new Set(actual);
  const differences = [
    ...expected.filter((file) => !actualSet.has(file)).map((file) => `extra in dist/skill/: ${file}`),
    ...actual.filter((file) => !expectedSet.has(file)).map((file) => `missing from dist/skill/: ${file}`),
  ];

  for (const file of expected.filter((candidate) => actualSet.has(candidate))) {
    const committed = normalizedContent(file, path.join(committedDist, file));
    const generated = normalizedContent(file, path.join(generatedDist, file));
    if (!committed.equals(generated)) differences.push(`stale: ${file}`);
  }

  if (differences.length) {
    console.error('Package distribution is stale:');
    for (const difference of differences) console.error(`- ${difference}`);
    process.exitCode = 1;
  } else {
    console.log(`Package distribution is fresh (${expected.length} files).`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
} finally {
  rmSync(tempRoot, { recursive: true, force: true });
}
