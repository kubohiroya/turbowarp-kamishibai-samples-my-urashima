import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {parse} from 'yaml';

const [sb3, starter, tarball] = process.argv.slice(2);
assert(sb3 && starter, 'Usage: node git-course/test-template.mjs LESSON.sb3 STARTER_DIR [APP.tgz]');
const work = mkdtempSync(join(tmpdir(), 'course-test-'));
const cwd = join(work, 'practice');
const setup = () => execFileSync(process.execPath, [
  fileURLToPath(new URL('./prepare-template.mjs', import.meta.url)), sb3, starter, cwd,
], {stdio: 'pipe'});
const run = (cmd, ...args) => execFileSync(cmd, args, {cwd, encoding: 'utf8', stdio: 'pipe'});
const path = file => join(cwd, file);
const check = () => run(process.execPath, 'check.mjs');
try {
  setup();
  run('git', '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-m', 'fixture');
  assert.equal(run('git', 'remote'), '');
  assert.deepEqual(Object.keys(parse(readFileSync(path('.github/workflows/publish.yml'), 'utf8')).on), ['workflow_dispatch']);
  assert.equal(parse(readFileSync(path('.github/workflows/check.yml'), 'utf8')).permissions.contents, 'read');
  if (process.env.PREPARED_DEPS) {
    const deps = resolve(process.env.PREPARED_DEPS);
    assert(readFileSync(join(deps, 'package-lock.json')).equals(readFileSync(path('package-lock.json'))));
    cpSync(join(deps, 'node_modules'), path('node_modules'), {recursive: true});
  } else {
    run('npm', 'ci', '--ignore-scripts', '--no-audit', '--no-fund', '--prefer-offline');
  }
  run(process.execPath, 'prepare-app.mjs', ...(tarball ? [resolve(tarball)] : []));
  assert.match(check(), /Checked/);
  assert.equal(run('git', 'status', '--porcelain'), '');
  const saved = readFileSync(path('dist/lesson.sb3'));
  const sound = path('assets/953ecfbb79d1974cf8a510922f3cc97d.mp3');
  const bytes = readFileSync(sound);
  rmSync(sound);
  assert.throws(check, /ENOENT.*953ec/);
  writeFileSync(sound, bytes);
  writeFileSync(path('story.kamishibai.yaml'), 'my own draft');
  assert.throws(check, /Two scripts/);
  assert.throws(setup, /EEXIST/);
  assert.equal(readFileSync(path('story.kamishibai.yaml'), 'utf8'), 'my own draft');
  assert(saved.equals(readFileSync(path('dist/lesson.sb3'))));
  console.log('OK: independent Git, checks, manual Pages, missing sound, competing script, no overwrite');
} finally {
  rmSync(work, {recursive: true, force: true});
}
