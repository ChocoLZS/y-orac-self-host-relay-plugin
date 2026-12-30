import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { randomBytes } from 'node:crypto'
import { WebSocketServer, WebSocket } from 'ws'
import activate, { deactivate, normalize } from '../src/main.ts'
import { qrSvg } from '../src/qr.ts'
const delay = (n) => new Promise((resolve) => setTimeout(resolve, n))
const token = () => randomBytes(32).toString('base64url')
test('origin and pairing QR', () => {
  assert.equal(normalize('https://example.com/'), 'https://example.com')
  for (const url of ['http://example.com', 'https://user@host', 'https://example.com/a'])
    assert.throws(() => normalize(url))
  assert.match(qrSvg('orca://pair?fixture'), /^<svg/)
})
test('plugin, real relay, mobile frames and live revocation', { timeout: 20000 }, async (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'y-relay-'))
  const oldProfile = process.env.ORCA_USER_DATA_PATH
  process.env.ORCA_USER_DATA_PATH = tmp
  t.after(() => {
    if (oldProfile === undefined) delete process.env.ORCA_USER_DATA_PATH
    else process.env.ORCA_USER_DATA_PATH = oldProfile
  })
  const owner = token()
  const file = join(tmp, 'test.toml')
  writeFileSync(file, 'listen="127.0.0.1:0"\nstate="db.json"\nowner_tokens=["' + owner + '"]')
  const exe =
    process.env.RELAY_BIN ||
    '../y-orac-self-host-relay/target/release/y-orac-self-host-relay' +
      (process.platform === 'win32' ? '.exe' : '')
  const echo = new WebSocketServer({ host: '127.0.0.1', port: 0 })
  let connections = 0
  echo.on('connection', (ws) => {
    connections++
    ws.on('message', (data, binary) => ws.send(data, { binary }))
  })
  await once(echo, 'listening')
  const handlers = {},
    store = new Map(),
    secrets = new Map()
  let server, client, upstream
  t.after(async () => {
    deactivate()
    upstream?.stop()
    client?.terminate()
    for (const ws of echo.clients) ws.terminate()
    echo.close()
    if (server?.exitCode === null && !server.killed) {
      server.kill()
      await once(server, 'exit')
    }
    rmSync(tmp, { recursive: true, force: true })
  })
  async function boot() {
    server = spawn(exe, [file], { stdio: ['ignore', 'pipe', 'inherit'] })
    const addr = String((await once(server.stdout, 'data'))[0])
      .trim()
      .split(' ')[1]
    return 'http://' + addr
  }
  let url = await boot()
  const workerApi = {
    storage: {
      get: async (k) => store.get(k),
      set: (k, v) => store.set(k, v),
      delete: (k) => store.delete(k),
    },
    secrets,
    host: { has: () => false },
    panels: { handle: (k, v) => (handlers[k] = v) },
    commands: { register() {} },
  }
  activate(workerApi)
  const port = echo.address().port
  assert.equal((await handlers.configure({ url })).result.needsToken, true)
  assert.equal(store.size, 0)
  assert.match((await handlers.configure({ url, token: token() })).error, /403/)
  assert.match((await handlers.configure({ url, token: 'short', locale: 'zh-CN' })).error, /注册令牌/)
  assert.deepEqual(await handlers.configure({ url, token: owner }), { result: null })
  async function waitConnected() {
    for (let i = 0; i < 80; i++) {
      if ((await handlers.status()).result.state === 'connected') return
      await delay(50)
    }
    assert.fail('relay did not connect')
  }
  await waitConnected()
  deactivate()
  activate(workerApi)
  await waitConnected()
  const { host } = store.get('active'),
    key = secrets.get('host-' + host)
  assert.equal(store.get('active').port, undefined)
  assert.equal(JSON.stringify([...store, ...secrets]).includes(owner), false)
  // Model an existing 1.0.1 host with an obsolete port.
  store.get('active').port = 1
  assert.equal((await handlers.configure({ url })).result, null)
  assert.equal((await handlers.status()).result.active.port, undefined)
  assert.equal(secrets.get('host-' + host), key)
  const api = (path, method = 'GET', body, credential = key) =>
    fetch(url + '/v1/hosts/' + host + path, {
      method,
      headers: { Authorization: 'Bearer ' + credential, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    })
  assert.equal((await api('/phones', 'GET', null, token())).status, 401)
  const id = 'phone_1234',
    secret = token()
  assert.equal((await api('/phones/' + id, 'PUT', { secret })).status, 200)
  assert.equal((await api('/phones/' + id, 'PUT', { secret })).status, 409)
  const endpoint = () => url.replace('http', 'ws') + '/v1/c/' + host + '/' + id + '.' + secret
  async function denied(uri) {
    const ws = new WebSocket(uri)
    ws.on('error', () => {})
    const [, res] = await once(ws, 'unexpected-response')
    res.resume()
    ws.terminate()
    assert.equal(res.statusCode, 403)
  }
  await denied(endpoint() + 'x')
  await denied(endpoint().split('/').slice(0, -1).join('/'))
  client = new WebSocket(endpoint())
  await once(client, 'open')
  client.send('not a hello')
  await once(client, 'close')
  assert.equal(connections, 0)
  async function roundtrip() {
    client = new WebSocket(endpoint())
    await once(client, 'open')
    for (const frame of [
      JSON.stringify({
        type: 'e2ee_hello',
        v: 2,
        clientPublicKeyB64: 'fixture',
        clientNonceB64: 'fixture',
        context: { protocol: 'orca-mobile-e2ee', transport: 'direct' },
      }),
      Buffer.from([0, 255, 2, 13]),
      'opaque',
    ]) {
      const received = once(client, 'message')
      client.send(frame)
      const [data, binary] = await received
      assert.equal(binary, Buffer.isBuffer(frame))
      assert.deepEqual(data, Buffer.from(frame))
    }
  }
  writeFileSync(
    join(tmp, 'orca-runtime.json'),
    JSON.stringify({ transports: [{ kind: 'websocket', endpoint: 'ws://0.0.0.0:' + port }] }),
  )
  await roundtrip()
  assert.equal((await handlers.rename({ id, name: ' Phone ' })).result, null)
  assert.equal((await handlers.phones()).result[0].name, 'Phone')
  assert.equal(client.readyState, WebSocket.OPEN)
  assert.equal((await handlers.phones()).result[0].connected, 1)
  // One desktop can open separate sockets for commands, events and subscriptions.
  // Keep the original socket alive while crossing the old IP, rate and bridge limits.
  const first = client
  const extra = []
  const extraCount = process.env.RELAY_TEST_LEGACY_LIMITS === '1' ? 2 : 20
  for (let i = 0; i < extraCount; i++) {
    await roundtrip()
    extra.push(client)
  }
  assert.equal((await handlers.phones()).result[0].connected, 1 + extraCount)
  await Promise.all(extra.map(async ws => {
    const closed = once(ws, 'close')
    ws.close()
    await closed
  }))
  client = first
  const update = once(client, 'message')
  client.send('still subscribed')
  assert.equal((await update)[0].toString(), 'still subscribed')
  if (process.env.ORCA_REFERENCE) {
    const { WorkerRelayBridge } = await import(
      pathToFileURL(join(process.env.ORCA_REFERENCE, 'src/worker-relay-bridge.mjs'))
    )
    const closed = once(client, 'close')
    await handlers.stop()
    await closed
    upstream = new WorkerRelayBridge({ WebSocketImpl: WebSocket })
    upstream.start({ workerUrl: url, hostId: host, hostKey: key, port })
    for (let i = 0; i < 60 && upstream.status.state !== 'connected'; i++) await delay(50)
    assert.equal(upstream.status.state, 'connected')
    await roundtrip()
  }
  const closed = once(client, 'close')
  assert.equal((await handlers.remove({ id })).result.removed, true)
  assert.equal((await closed)[0], 4003)
  await denied(endpoint())
  upstream?.stop()
  deactivate()
  const raw = readFileSync(join(tmp, 'db.json'), 'utf8')
  for (const k of [secret, key, owner]) assert(!raw.includes(k))
  server.kill()
  await once(server, 'exit')
  url = await boot()
  assert.deepEqual((await (await api('/phones')).json()).phones, [])
  await denied(endpoint())
})
