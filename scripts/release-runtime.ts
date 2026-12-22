// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {runtimeReference} from './kamishibai-loader.ts';
import assets from '../runtime-assets.json' with {type: 'json'};

type Profile = keyof typeof assets;

export function pinnedRuntime(version: string, profile: Profile) {
  const asset = assets[profile];
  const spec = runtimeReference(version, profile, asset.sha256);
  assert.equal(asset.url, spec.source.url, 'The runtime lock does not match the selected App release');
  return spec;
}

// The App release SB3 embeds the narrative runtime without its capability comments. Only accept
// the verified byte pairs: each embedded runtime equals its published file minus those lines.
const verifiedEmbeddedRuntimes = new Map([
  // App 4.0.103
  ['84a662387c5557aaa4d3276271de59044cf5400c7b62717326b8ee62ddf24a8b',
    '6c8e375f627edc85d6b19cf46c56808d38ca25172f052e7d1af0463d8a34c666'],
  // App 4.0.116
  ['d6976275e456d1954078324329c225fe9d04af7ae82349a4fffca42085a9226a',
    'dd2c6efd724b233dcb5638a2ea06ef70afca151d95e8b0e045ce711421ad0961'],
  // App 4.0.124
  ['325583edc0c013c3160cf86bb1791d27558a571f1e5f1c047efc7dc395af5c4c',
    'c3297782d56ea32228bce7c0f549b931843bace9431e1f7b605e4ff481e924d5'],
]);

export function identifyRuntime(version: string, hash: string) {
  for (const profile of Object.keys(assets) as Profile[]) {
    const spec = pinnedRuntime(version, profile);
    if (spec.sha256 === hash || verifiedEmbeddedRuntimes.get(hash) === spec.sha256) return spec;
  }
  throw new Error('Unrecognised App build');
}

export async function readRuntime(root: string, version: string, profile: Profile) {
  const spec = pinnedRuntime(version, profile);
  const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.name, '@kubohiroya/turbowarp-kamishibai-app');
  assert.equal(pkg.version, version);
  const file = spec.source.url.split('@' + version + '/')[1]!;
  const bytes = await readFile(path.join(root, file));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), spec.sha256);
  return {spec, source: bytes.toString('utf8'), record: {profile, size: bytes.length, sha256: spec.sha256, url: spec.source.url}};
}
