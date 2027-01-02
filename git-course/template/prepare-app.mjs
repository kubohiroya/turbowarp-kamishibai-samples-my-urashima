// Install only the reviewed CLI tarball, without installing the optional Scratch development stack.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync} from 'node:fs';

const url = 'https://registry.npmjs.org/@kubohiroya/turbowarp-kamishibai-app/-/turbowarp-kamishibai-app-4.0.143.tgz';
const bytes = process.argv[2] ? readFileSync(process.argv[2]) : await download();
async function download() {
  const response = await fetch(url, {signal: AbortSignal.timeout(120000)});
  assert(response.ok, 'App download failed: ' + response.status);
  return Buffer.from(await response.arrayBuffer());
}
assert.equal(createHash('sha256').update(bytes).digest('hex'), 'f004370b23318b2c642a650c04e76c0b84b3cc0efb30edcd0be6f1ca663201b9');
const dir = 'node_modules/@kubohiroya/turbowarp-kamishibai-app';
mkdirSync(dir);
execFileSync('tar', ['-xzf', '-', '--strip-components=1', '-C', dir], {input: bytes});
