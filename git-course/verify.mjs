import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {unzipSync} from 'fflate';
import {parse} from 'yaml';

const read = path => readFileSync(new URL('../' + path, import.meta.url));
const yaml = path => parse(read(path).toString());
const pin = JSON.parse(read('git-course/inputs.json'));
assert.deepEqual(pin.parent, JSON.parse(read('parent-inputs.json')));
for (const file of [...pin.sources, ...pin.media]) {
  assert.equal(createHash('sha256').update(read(file.path)).digest('hex'), file.sha256, file.path);
}
const archive = process.argv[2] ? unzipSync(readFileSync(process.argv[2])) : null;
const project = archive && JSON.parse(Buffer.from(archive['project.json']));
const assets = yaml('stories/my-urashima/project-assets-dsl4.yml').assets;
const parent = 'packages/turbowarp-kamishibai-samples-urashima-4/';
for (const {name, path, license} of pin.media) {
  const asset = assets[name];
  const source = asset.file.startsWith('../urashima/')
    ? asset.file.replace('../urashima/', parent) : 'stories/my-urashima/' + asset.file;
  assert.equal(path, source);
  assert.equal(license, name === 'Princess' ? 'CC-BY-SA-4.0' : 'MPL-2.0');
  if (!project) continue;
  const target = project.targets.find(t => asset.target ? t.name === asset.target : t.isStage);
  const item = target[asset.kind === 'sound' ? 'sounds' : 'costumes'].find(x => x.name === name);
  assert(item && archive[item.md5ext], 'missing ' + name);
  assert(read(path).equals(archive[item.md5ext]), name);
}
for (const variant of ['story', 'solution']) {
  const script = yaml('git-course/' + variant + '.kamishibai.yaml');
  assert.equal(script.kamishibai, '4.0');
  assert.deepEqual(Object.keys(script.scenes), ['welcome', 'ending']);
  assert.deepEqual(Object.keys(script.assets).sort(), pin.media.map(m => m.name).sort());
  for (const [name, ref] of Object.entries(script.assets)) {
    const {kind, target} = assets[name];
    assert.equal(ref, kind === 'costume' ? 'costume:' + target : kind);
  }
  assert(!script.recognition);
  const actions = Object.values(script.scenes).flat();
  for (const action of actions) {
    for (const [key, value] of Object.entries(action)) {
      if (key === 'stage' || key === 'sound') {
        assert.equal(script.assets[value], key === 'stage' ? 'backdrop' : 'sound');
      } else {
        assert.match(key, /^(Princess|Urashima)\.(show|say|setTransparency)$/);
        if (key.endsWith('.show')) assert.equal(script.assets[value.skin], 'costume:' + key.split('.')[0]);
      }
    }
  }
  const end = script.scenes.ending;
  assert.equal(end.at(-2)['Urashima.show'].skin, variant === 'story' ? 'Urashima-open-3' : 'Urashima-box-1');
}
console.log('2 scripts and 7 pinned assets verified' + (archive ? ' including SB3 media' : ''));
