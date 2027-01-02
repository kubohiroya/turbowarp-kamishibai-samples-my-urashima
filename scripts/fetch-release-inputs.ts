import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

import {fetchPinnedFiles} from '@kubohiroya/turbowarp-kamishibai-work-tools/fetch-pinned-files';
import {readSb3Manifest} from '@kubohiroya/turbowarp-kamishibai-work-tools/sb3-assets';
import {commandRunner} from '@kubohiroya/turbowarp-kamishibai-work-tools/work-repository';
import {appBaseRelativePath, projectRoot, readAppRelease, work} from './app-dependency.ts';
import {missingFiles} from './release-files.ts';
import {urashima3Package, urashima4Package} from './urashima-packages.ts';

const parent = JSON.parse(await readFile(path.join(projectRoot, 'parent-inputs.json'), 'utf8')) as {
  repository: string;
  commit: string;
};
assert.match(parent.commit, /^[0-9a-f]{40}$/u);
assert.match(parent.repository, /^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/u);

function run(command: string, args: string[], cwd: string, input?: Buffer): Buffer {
  const result = spawnSync(command, args, {cwd, input, maxBuffer: 64 * 1024 * 1024});
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr.toString());
  return result.stdout;
}

const mirror = await mkdtemp(path.join(tmpdir(), 'my-urashima-parent-'));
try {
  run('git', ['init', '--quiet'], mirror);
  run('git', [
    'fetch', '--quiet', '--depth=1', '--no-tags',
    `https://github.com/${parent.repository}.git`, parent.commit,
  ], mirror);
  assert.equal(run('git', ['rev-parse', 'FETCH_HEAD^{commit}'], mirror).toString().trim(), parent.commit);
  const inputs = run('git', ['archive', parent.commit, urashima3Package, urashima4Package], mirror);
  run('tar', ['-xf', '-'], projectRoot, inputs);
} finally {
  await rm(mirror, {recursive: true, force: true});
}
/** Without `--skip-unpublished`, every recorded SB3 must already be published. */
const {files} = await readSb3Manifest(work);
const unpublished = process.argv.includes('--skip-unpublished')
  ? (await missingFiles(files, commandRunner(projectRoot))).flatMap((release) => release.files) : [];
const app = await readAppRelease();
const inputs = [
  ...files.filter((file) => !unpublished.includes(file)),
  {path: appBaseRelativePath(app.version), url: app.artifact.url, size: app.artifact.size, sha256: app.artifact.sha256},
];
await fetchPinnedFiles(projectRoot, inputs);
process.stdout.write(`Verified ${inputs.length} pinned release inputs.\n`);
