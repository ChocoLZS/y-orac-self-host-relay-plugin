import type { OrcaWorkerApi } from 'orca/worker'
import type { Target, Registration } from './types.ts'
import { randomBytes, createHash } from 'node:crypto'
import { createBridge } from './bridge.ts'
const random = (bytes = 32) => randomBytes(bytes).toString('base64url')
export function normalize(raw: string) {
  const u = new URL(raw.trim())
  if (
    u.username ||
    u.password ||
    u.search ||
    u.hash ||
    u.pathname !== '/' ||
    !(u.protocol === 'https:' || (u.protocol === 'http:' && u.hostname === '127.0.0.1'))
  )
    throw Error('请输入 HTTPS 根地址，本机测试可使用 http://127.0.0.1:17689')
  return u.origin
}
async function request<T = unknown>(
  origin: string,
  path: string,
  token?: string | null,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  const response = await fetch(origin + path, {
    method,
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  if (!response.ok) throw Error('中继返回 HTTP ' + response.status)
  return response.json() as Promise<T>
}
export function createConnection(orca: OrcaWorkerApi) {
  let state = 'stopped',
    generation = 0
  const bridge = createBridge((next) => {
    state = next
  })
  function stop() {
    generation++
    bridge.stop()
    state = 'stopped'
  }
  const active = () => orca.storage.get('active') as Promise<Target | null>
  const secret = (id: string) => orca.secrets.get('host-' + id)
  const api = async <T = unknown>(c: Target, path: string, method?: string, body?: unknown) =>
    request<T>(c.origin, '/v1/hosts/' + c.host + path, await secret(c.host), method, body)
  async function start() {
    stop()
    const current = generation
    const c = await active()
    if (!c) throw Error('请先添加中继')
    const key = await secret(c.host)
    if (!key) throw Error('找不到主机密钥，请重新注册')
    if (current !== generation) return
    state = 'connecting'
    bridge.start(c, key)
  }
  async function configure({ url, token, port }: Registration) {
    const origin = normalize(url)
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('端口无效')
    if (!/^[A-Za-z0-9_-]{32,256}$/.test(token)) throw Error('注册令牌格式错误')
    if (
      orca.host.has?.('secrets.protection') &&
      (await orca.host.call('secrets.protection', {})).status === 'unavailable'
    )
      throw Error('请先启用系统密钥环')
    const health = await request<{ implementation: string; protocol: number }>(origin, '/health')
    if (health.implementation !== 'y-orac-self-host-relay' || health.protocol !== 3)
      throw Error('中继版本不兼容')
    const slot = 'id-' + createHash('sha256').update(origin).digest('hex').slice(0, 20)
    const existing = await orca.storage.get(slot)
    const host = typeof existing === 'string' ? existing : random(18)
    const key = (await secret(host)) || random()
    await request(origin, '/v1/hosts/' + host + '/register', token, 'POST', { key })
    await orca.secrets.set('host-' + host, key)
    await orca.storage.set(slot, host)
    await orca.storage.set('active', { host, origin, port })
    await enable()
  }
  async function enable() {
    await start()
    await orca.storage.set('enabled', true)
  }
  async function disable() {
    stop()
    await orca.storage.set('enabled', false)
  }
  async function restore() {
    if (await orca.storage.get('enabled')) await start()
  }
  return {
    active,
    api,
    configure,
    enable,
    disable,
    stop,
    restore,
    get state() {
      return state
    },
    get generation() {
      return generation
    },
    fail() {
      state = 'error'
    },
  }
}
