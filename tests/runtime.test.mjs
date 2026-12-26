import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { localEndpoint } from '../src/orca-runtime.ts'
test('uses only the current Orca profile WebSocket and follows port changes', (t) => {
  const profile = mkdtempSync(join(tmpdir(), 'relay-runtime-'))
  t.after(() => rmSync(profile, { recursive: true, force: true }))
  const path = join(profile, 'orca-runtime.json')
  const set = (endpoint) =>
    writeFileSync(
      path,
      JSON.stringify({
        authToken: 'private',
        transports: [
          { kind: 'named-pipe', endpoint: 'unused' },
          { kind: 'websocket', endpoint },
        ],
      }),
    )
  assert.equal(localEndpoint(profile), null)
  writeFileSync(path, '{')
  assert.equal(localEndpoint(profile), null)
  for (const invalid of [
    'ws://remote.example:6768',
    'ws://127.0.0.1:0',
    'ws://127.0.0.1:65536',
    'ws://localhost:1234/?key=private',
  ]) {
    set(invalid)
    assert.equal(localEndpoint(profile), null)
  }
  set('ws://0.0.0.0:6768')
  assert.equal(localEndpoint(profile), 'ws://127.0.0.1:6768')
  set('ws://localhost:47654/')
  assert.equal(localEndpoint(profile), 'ws://127.0.0.1:47654')
  set('ws://[::]:12345')
  assert.equal(localEndpoint(profile), 'ws://[::1]:12345')
})
