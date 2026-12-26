import test from 'node:test'
import assert from 'node:assert/strict'
import { createPairing } from '../src/pairing.ts'
import { createOffer } from '../src/orca-runtime.ts'

function fixture(issue) {
  const keys = new Map(),
    storage = new Map()
  const api = async (c, path, method, body) => {
    if (method === 'PUT') keys.set(path, body.secret)
    if (method === 'DELETE') keys.delete(path)
    return { phones: [...keys.keys()].map((path) => ({ id: path.split('/').pop() })) }
  }
  const conn = {
    active: async () => ({ host: 'host', origin: 'https://relay.example.com' }),
    state: 'connected',
    api,
  }
  return { keys, storage, ...createPairing(conn, storage, issue) }
}
for (const scope of ['mobile', 'runtime']) {
  test(scope + ' invitation keeps exact origin and scope, with local device metadata only', async () => {
    const f = fixture(({ endpoint, scope }) =>
      createOffer({
        endpoint,
        scope,
        cli: 'test',
        run: async (_, args) => {
          assert.equal(args.includes('--mobile'), scope === 'mobile')
          assert.equal(args.includes('--grant-desktop-control'), false)
          assert.equal(args[args.indexOf('--address') + 1], endpoint)
          assert(args.includes('--rotate'))
          assert.match(endpoint, /^wss:\/\/relay\.example\.com\/v1\/c\/host\//)
          return {
            code: 0,
            stdout: JSON.stringify({
              result: { available: true, scope, endpoint, pairingUrl: 'orca://pair?code=credential' },
            }),
          }
        },
      }),
    )
    const offer = await f.pair({ scope, name: ' Laptop ' })
    assert.equal(offer.link, 'orca://pair?code=credential')
    assert.equal(Boolean(offer.svg), scope === 'mobile')
    assert.deepEqual(await f.devices(), [{ id: offer.id, name: 'Laptop', scope }])
    assert(!JSON.stringify([...f.storage]).includes('credential'))
    await f.remove({ id: offer.id })
    assert.equal(f.keys.size, 0)
    assert.equal(f.storage.size, 0)
  })
}
test('wrong scope rejects the invitation and rolls back the new key', async () => {
  const f = fixture(({ endpoint, scope }) =>
    createOffer({
      endpoint,
      scope,
      cli: 'test',
      run: async () => ({
        code: 0,
        stdout: JSON.stringify({
          available: true,
          endpoint,
          scope: 'mobile',
          pairingUrl: 'orca://pair?code=secret',
        }),
      }),
    }),
  )
  await assert.rejects(f.pair({ scope: 'runtime' }), (e) => !e.message.includes('secret'))
  assert.equal(f.keys.size, 0)
  assert.equal(f.storage.size, 0)
})
test('CLI diagnostics never echo the pairing link', async () => {
  await assert.rejects(
    createOffer({
      cli: 'test',
      scope: 'mobile',
      endpoint: 'ws://127.0.0.1',
      run: async () => ({ code: 2, stdout: 'orca://pair?secret' }),
    }),
    (e) => !e.message.includes('secret'),
  )
})

test('rename changes only this host’s local label, preserving scope and credentials', async () => {
  const f = fixture(async () => 'orca://pair?code=test')
  const { id } = await f.pair({ scope: 'runtime', name: 'Old' })
  const before = [...f.keys]
  await f.rename({ id, name: '  工作电脑  ' })
  assert.deepEqual(await f.devices(), [{ id, scope: 'runtime', name: '工作电脑' }])
  await assert.rejects(f.rename({ id, name: 'x'.repeat(49) }))
  await assert.rejects(f.rename({ id: 'nonexistent', name: 'Missing' }))
  await f.rename({ id, name: '  ' })
  assert.deepEqual(await f.devices(), [{ id, scope: 'runtime', name: '' }])
  assert.deepEqual([...f.keys], before)
  await f.remove({ id })
  assert.equal(f.storage.size, 0)
})
