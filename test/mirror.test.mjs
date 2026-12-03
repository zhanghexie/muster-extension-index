import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildExtensionCenterMirror } from '../scripts/build-extension-center-mirror.mjs';

test('固定来源、原始字节、规范路径、构建失败关闭和部署前校验', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'index-mirror-'));
  try {
    const bytes = Buffer.from('{"schemaVersion":1}\n');
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const ref = 'a'.repeat(40);
    const source = `https://api.github.com/repos/zhanghexie/muster-extension-demo/contents/releases/1.0.0.json?ref=${ref}`;
    const release = { packageKey: 'muster/demo', publisherId: 'muster', extensionId: 'demo', version: '1.0.0',
      sha256, fingerprint: `package-extension:${'b'.repeat(64)}`, packageUrl: source };
    const site = path.join(root, 'site');
    const options = { catalog: { schemaVersion: 1, releases: [release] }, destination: site,
      baseUrl: 'https://mirror.example', preferRaw: true, fetchImpl: async (url, init) => {
        assert.equal(url.href, `https://raw.githubusercontent.com/zhanghexie/muster-extension-demo/${ref}/releases/1.0.0.json`);
        assert.equal(init.headers.Authorization, undefined);
        assert.equal(init.redirect, 'error');
        return new Response(bytes);
      } };
    const [mirrored] = await buildExtensionCenterMirror(options);
    assert.equal(mirrored.sourcePackageUrl, source);
    assert.equal(mirrored.packageUrl, `https://mirror.example/packages/muster/demo/1.0.0/${sha256}.json`);
    const verify = () => spawnSync(process.execPath, ['scripts/verify-extension-center-mirror.mjs',
      'https://mirror.example', path.join(site, 'catalog.json'), site], { encoding: 'utf8' });
    const valid = verify();
    assert.equal(valid.status, 0, valid.stderr);
    await fs.writeFile(path.join(site, 'packages/muster/demo/1.0.0', `${sha256}.json`), 'changed');
    assert.notEqual(verify().status, 0);
    await assert.rejects(buildExtensionCenterMirror({ ...options, destination: path.join(root, 'bad'),
      fetchImpl: async () => new Response('changed') }), /SHA-256 mismatch/);
    await assert.rejects(fs.stat(path.join(root, 'bad')), { code: 'ENOENT' });
    await assert.rejects(buildExtensionCenterMirror({ ...options, catalog: { schemaVersion: 1,
      releases: [{ ...release, packageUrl: source.replace(ref, 'main') }] } }), /must be pinned/);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});
