import test from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { createConnection } from '../src/connection.ts'

function fixture(t) {
  const saved = new Map([
    ['active', { origin: 'https://relay.example', host: 'test' }],
    ['enabled', true],
  ])
  const api = { storage: saved, secrets: new Map([['host-test', 'key']]) }
  const sockets = []
  const original = globalThis.WebSocket
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] })
  globalThis.WebSocket = class {
    readyState = 1
    constructor() {
      sockets.push(this)
    }
    close() {
      this.readyState = 3
    }
    hello() {
      this.onmessage({ data: '{"t":"hello"}' })
    }
    send() {
      throw Error('offline')
    }
  }
  const connection = createConnection(api)
  t.after(() => {
    connection.stop()
    globalThis.WebSocket = original
  })
  return {
    api,
    sockets,
    connection,
    tick: async (ms) => {
      t.mock.timers.tick(ms)
      await setImmediate()
    },
  }
}

test('activation restores an enabled host once the keyring becomes available', async (t) => {
  const { api, sockets, connection, tick } = fixture(t)
  api.secrets.clear()
  await connection.restore()
  assert.equal(connection.state, 'missingKey')
  await assert.rejects(connection.enable())
  api.secrets.set('host-test', 'key')
  await tick(1000)
  assert.equal(sockets.length, 1)
  sockets[0].hello()
  assert.equal(connection.state, 'connected')
  await connection.disable()
  await connection.restore()
  await tick(60000)
  assert.equal(sockets.length, 1)
  assert.equal(connection.state, 'stopped')
})

test('stop cancels pending startup retries and in-flight reads', async (t) => {
  const { api, sockets, connection, tick } = fixture(t)
  const get = api.storage.get.bind(api.storage)
  api.storage.get = async () => {
    throw Error('storage offline')
  }
  await connection.restore()
  api.storage.get = get
  connection.stop()
  await tick(30000)
  const pending = connection.restore()
  connection.stop()
  await pending
  assert.equal(sockets.length, 0)
})

test('missing hello, heartbeat failure and duplicate close recover with one retry', async (t) => {
  const { sockets, connection, tick } = fixture(t)
  await connection.restore()
  sockets[0].onmessage({ data: 'pong' })
  await tick(15000)
  assert.equal(connection.state, 'reconnecting')
  await tick(1000)
  sockets[1].hello()
  await tick(25000)
  assert.equal(connection.state, 'reconnecting')
  sockets[1].onclose()
  await tick(1000)
  assert.equal(sockets.length, 3)
  sockets[2].hello()
  sockets[2].onclose()
  await connection.disable()
  await tick(60000)
  assert.equal(sockets.length, 3)
  assert.equal(connection.state, 'stopped')
})
