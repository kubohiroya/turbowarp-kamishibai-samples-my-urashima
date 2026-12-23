import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {unzipSync} from 'fflate';

const [source, starter, destination] = process.argv.slice(2);
assert(source && starter && destination, 'Usage: node git-course/prepare-template.mjs LESSON.sb3 STARTER_DIR NEW_DIR');
const here = fileURLToPath(new URL('.', import.meta.url));
const read = path => readFileSync(join(here, path));
const pin = JSON.parse(read('inputs.json'));
const hash = data => createHash('sha256').update(data).digest('hex');
const archive = unzipSync(readFileSync(source));
const project = JSON.parse(Buffer.from(archive['project.json']));
const runtime = project.extensionStorage.kubohiroyakamishibai4.components.kubohiroyakamishibairuntime4;
assert.equal(runtime.source.text, read('story.kamishibai.yaml').toString(), 'Use the initial lesson, not an edited student project');
assert.equal(project.turboWarpPlus.extensions[0].sha256, 'c3297782d56ea32228bce7c0f549b931843bace9431e1f7b605e4ff481e924d5');
const media = project.targets.flatMap(target => target.costumes.concat(target.sounds));
assert.deepEqual(media.map(m => m.name).sort(), pin.media.map(m => m.name).sort());
assert.deepEqual(Object.keys(archive).sort(), ['project.json', 'tw-plus/workspace.json', ...media.map(m => m.md5ext)].sort());
for (const item of media) {
  const entry = pin.media.find(m => m.name === item.name);
  assert.equal(hash(archive[item.md5ext]), entry.sha256, item.name);
}
const dir = resolve(destination);
const output = path => join(dir, path);
const run = (...args) => execFileSync('git', args, {cwd: dir, stdio: 'pipe'});
// Reserve the directory ourselves, including when a symlink or empty directory already exists.
mkdirSync(dir);
execFileSync(process.execPath, [resolve(starter, 'dist/cli.js'), 'init', resolve(source),
  '--dir', dir, '--title', '玉手箱の約束', '--lang', 'ja', '--no-commit']);
assert(readFileSync(output('.tw-plus/workspace.json')).equals(archive['tw-plus/workspace.json']), 'Requires Starter #34');
assert.equal(run('remote').toString(), '');
assert.equal(JSON.parse(readFileSync(output('scratch-project.json'))).scratch, null);
for (const file of readdirSync(output('.github/workflows'))) rmSync(output('.github/workflows/' + file));
const files = {
  'check.yml': '.github/workflows/check.yml',
  'publish.yml': '.github/workflows/publish.yml',
  'production.yml': '.github/ISSUE_TEMPLATE/production.yml',
  'review.md': '.github/pull_request_template.md',
  'README.md': 'README.md', 'AGENTS.md': 'AGENTS.md',
  'package-lock.json': 'package-lock.json',
  'prepare-app.mjs': 'prepare-app.mjs',
  'check.mjs': 'check.mjs', 'index.html': 'index.html', 'package.json': 'package.json',
};
for (const [file, path] of Object.entries(files)) copyFileSync(join(here, 'template', file), output(path));
copyFileSync(join(here, '../LICENSE'), output('LICENSE'));
writeFileSync(output('CREDITS.json'), JSON.stringify({
  script: '玉手箱の約束 / my-urashima 改作、MPL-2.0。変更履歴はこのリポジトリを参照。',
  authors: 'Copyright 2026 Hiroya Kubo',
  media: pin.media.map(item => {
    const source = item.name === 'Princess' ? pin.myUrashima : pin.parent;
    return {...item, source: 'https://github.com/' + source.repository + '/blob/' + source.commit + '/' + item.path,
      changes: item.name === 'Princess' ? '原画を720pxに縮小。https://creativecommons.org/licenses/by-sa/4.0/' : '変更なし'};
  }),
}, null, 2) + '\n');
writeFileSync(output('.gitignore'), '\nnode_modules/\n.env\n.env.*\n*.pem\n', {flag: 'a'});
run('add', '--', '.');
run('ls-files', '--error-unmatch', '.tw-plus/workspace.json', 'project.source.json');
console.log('Prepared', dir, 'without a remote or commit. Check the staged files before publishing.');
