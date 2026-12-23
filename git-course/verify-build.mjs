import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {unzipSync, zipSync} from 'fflate';
import {parse} from 'yaml';

const [base, appRoot, output, mode = 'plus'] = process.argv.slice(2);
assert(base && appRoot, 'Usage: node git-course/verify-build.mjs BASE.sb3 APP_ROOT [NEW.sb3] [plus|folder-test]');
assert(['plus', 'folder-test'].includes(mode));
const app = resolve(appRoot);
const version = '4.0.124';
assert.equal(JSON.parse(readFileSync(join(app, 'package.json'))).version, version);
const sha = data => createHash('sha256').update(data).digest('hex');
const bytes = readFileSync(base);
assert.equal(sha(bytes), '470acb67ca8f3dd968951e5f497fe5252484afe459f20e215285d422de8fd98b');
const entries = unzipSync(bytes);
const readProject = files => JSON.parse(Buffer.from(files['project.json']).toString());
const project = readProject(entries);
const manifest = project.turboWarpPlus;
const [extension] = manifest.extensions;
const runtime = readFileSync(join(app, 'dist/builder/generated/dsl4-narrative-authoring-runtime-extension.js'));
assert.equal(sha(runtime), extension.sha256);
// The builder checks the local Standard runtime's capabilities. Only the temporary input embeds JS.
project.extensionURLs[extension.id] = 'data:application/javascript;base64,' + runtime.toString('base64');
delete project.turboWarpPlus;
// Keep the seven reviewed inputs only. The regular workshop has additional third-party media.
const {media} = JSON.parse(readFileSync(new URL('./inputs.json', import.meta.url)));
const allowed = new Map(media.map(m => [m.name, m.sha256]));
const keep = new Set(['project.json', 'tw-plus/workspace.json']);
project.targets = project.targets.filter(t => t.isStage || ['Urashima', 'Princess'].includes(t.name));
for (const target of project.targets) {
  for (const group of ['costumes', 'sounds']) {
    target[group] = target[group].filter(item => allowed.has(item.name));
    for (const item of target[group]) {
      assert.equal(sha(entries[item.md5ext]), allowed.get(item.name), item.name);
      keep.add(item.md5ext);
    }
  }
  target.currentCostume = 0;
}
assert.equal(keep.size, 9);
for (const name of Object.keys(entries)) if (!keep.has(name)) delete entries[name];
entries['project.json'] = Buffer.from(JSON.stringify(project));

function checkAssets(text, files) {
  const {targets} = readProject(files);
  const stage = targets.find(t => t.isStage);
  for (const [name, kind] of Object.entries(parse(text).assets)) {
    const target = kind.startsWith('costume:') ? targets.find(t => t.name === kind.slice(8)) : stage;
    const item = target?.[kind === 'sound' ? 'sounds' : 'costumes'].find(a => a.name === name);
    assert(item && files[item.md5ext]?.length, 'Missing ' + kind + ': ' + name);
  }
}

const dir = mkdtempSync(join(tmpdir(), 'urashima-'));
const cli = join(app, 'bin/turbowarp-kamishibai.mjs');
function build(text) {
  const source = 'story.kamishibai.yaml';
  writeFileSync(join(dir, source), text);
  checkAssets(text, entries);
  const dest = join(dir, 'lesson.sb3');
  rmSync(dest, {force: true});
  execFileSync(process.execPath, [cli, 'build-dsl4', '--project-root', dir, '--base', join(dir, 'base.sb3'),
    '--source', source, '--output', dest, '--channel', 'bundled', '--control-profile', 'production',
    '--distribution-profile', 'source', '--runtime-binding', 'remote-cacheable',
    '--runtime-version', version, '--disable-root-binary-entries', '--replace-existing'], {stdio: 'pipe'});
  const result = readFileSync(dest);
  const files = unzipSync(result);
  checkAssets(text, files);
  assert.deepEqual(new Set(Object.keys(files)), keep);
  for (const name of keep) if (name !== 'project.json') assert.equal(sha(files[name]), sha(entries[name]));
  const p = readProject(files);
  assert.equal(p.kamishibaiRuntime.version, version);
  assert.equal(p.kamishibaiRuntime.binding, 'remote-cacheable');
  assert(!p.extensionURLs?.[extension.id]);
  assert.deepEqual(files['tw-plus/workspace.json'], entries['tw-plus/workspace.json']);
  const component = p.extensionStorage[extension.id].components.kubohiroyakamishibairuntime4;
  assert.equal(component.source.text, text);
  // A raw runtime contract requires a host adapter. Use the original pinned Plus manifest in Editor.
  assert.equal(component.assets.formatVersion, 1);
  assert.equal(p.kamishibaiRuntime.extensionId, extension.id);
  delete p.kamishibaiRuntime;
  if (mode === 'plus') {
    p.turboWarpPlus = manifest;
  } else {
    // Compatibility probe only. Legacy extensionURLs does not carry the Plus integrity field.
    assert.equal(extension.source.url, 'https://cdn.jsdelivr.net/npm/@kubohiroya/turbowarp-kamishibai-app@' +
      version + '/dist/builder/generated/dsl4-narrative-authoring-runtime-extension.js');
    p.extensionURLs[extension.id] = extension.source.url;
  }
  files['project.json'] = Buffer.from(JSON.stringify(p));
  const playable = zipSync(files, {level: 0, mtime: new Date(1980, 0, 1)});
  const reopened = readProject(unzipSync(playable));
  assert.deepEqual(reopened, p);
  console.log('OK', parse(text).titleScreen.title, Buffer.byteLength(text), sha(playable));
  return playable;
}

try {
  writeFileSync(join(dir, 'base.sb3'), zipSync(entries, {level: 0}));
  const load = name => readFileSync(new URL('./' + name + '.kamishibai.yaml', import.meta.url), 'utf8');
  const story = load('story');
  const lesson = build(story);
  build(load('solution'));
  assert.throws(() => build(story.replace('scenes:', 'scenes: [')), /YAMLParseError/);
  assert.throws(() => build(story.replace('  welcome:', '  welcome:\n    - goto: nonexistent')), /Unknown reference.*nonexistent/);
  assert.throws(() => build(story.replaceAll('Dragon Castle', 'UnknownCastle')), /Missing backdrop: UnknownCastle/);
  assert.throws(() => build(story.replaceAll('Gong', 'UnknownGong')), /Missing sound: UnknownGong/);
  console.log('OK syntax, scene, backdrop, sound');
  if (output) writeFileSync(output, lesson, {flag: 'wx'});
} finally {
  rmSync(dir, {recursive: true, force: true});
}
