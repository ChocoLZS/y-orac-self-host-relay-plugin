import type { OrcaWorkerApi } from 'orca/worker'
import type { Target, Registration } from './types.ts'
import { randomBytes, createHash } from 'node:crypto'
import { createBridge } from './bridge.ts'
import { RelayError } from './i18n.ts'
const random = (bytes = 32) => randomBytes(bytes).toString('base64url')
export function normalize(raw: string) {
  let u: URL
  try {
    u = new URL(raw.trim())
  } catch {
    throw new RelayError('invalidUrl')
  }
  if (
    u.username ||
    u.password ||
    u.search ||
    u.hash ||
    u.pathname !== '/' ||
    !(u.protocol === 'https:' || (u.protocol === 'http:' && u.hostname === '127.0.0.1'))
  )
    throw new RelayError('invalidUrl')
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
  }).catch(() => {
    throw new RelayError('unreachable')
  })
  if (!response.ok) throw new RelayError('http', String(response.status))
  return response.json().catch(() => {
    throw new RelayError('incompatible')
  }) as Promise<T>
}
export function createConnection(orca: OrcaWorkerApi) {
  let state = 'stopped',
    generation = 0
  let restoreTimer: ReturnType<typeof setTimeout> | undefined
  const bridge = createBridge((next) => {
    state = next
  })
  function stop() {
    generation++
    clearTimeout(restoreTimer)
    bridge.stop()
    state = 'stopped'
  }
  async function active(): Promise<Target | null> {
    const saved = (await orca.storage.get('active')) as Target | null
    return saved ? { host: saved.host, origin: saved.origin } : null
  }
  const secret = (id: string) => orca.secrets.get('host-' + id)
  const api = async <T = unknown>(c: Target, path: string, method?: string, body?: unknown) =>
    request<T>(c.origin, '/v1/hosts/' + c.host + path, await secret(c.host), method, body)
  async function start(current: number, restoring = false) {
    const c = await active()
    if (!c) throw new RelayError('noRelay')
    const key = await secret(c.host)
    if (!key) throw new RelayError('missingKey')
    if (current !== generation) return false
    // Cancel pending recovery only after the replacement credentials are ready.
    if (!restoring) stop()
    bridge.start(c, key)
    return true
  }
  async function configure({ url, token }: Registration) {
    const attempt = generation
    const origin = normalize(url)
    if (token && !/^[A-Za-z0-9_-]{32,256}$/.test(token)) throw new RelayError('invalidToken')
    if (
      orca.host.has?.('secrets.protection') &&
      (await orca.host.call('secrets.protection', {})).status === 'unavailable'
    )
      throw new RelayError('keyring')
    const health = await request<{ implementation: string; protocol: number }>(origin, '/health')
    if (health?.implementation !== 'y-orac-self-host-relay' || health.protocol !== 3)
      throw new RelayError('incompatible')
    const slot = 'id-' + createHash('sha256').update(origin).digest('hex').slice(0, 20)
    const existing = await orca.storage.get(slot)
    const host = typeof existing === 'string' ? existing : random(18)
    const key = typeof existing === 'string' ? await secret(host) : null
    let authorized = false
    if (key) {
      try {
        await request(origin, '/v1/hosts/' + host + '/phones', key)
        authorized = true
      } catch (error) {
        if (!(
          error instanceof RelayError &&
          error.key === 'http' &&
          ['401', '403', '404'].includes(error.detail)
        ))
          throw error
      }
    }
    if (!authorized) {
      if (!token) return { needsToken: true, origin }
      const newKey = key || random()
      try {
        await request(origin, '/v1/hosts/' + host + '/register', token, 'POST', { key: newKey })
      } catch (error) {
        if (error instanceof RelayError && error.key === 'http' && error.detail === '403')
          throw new RelayError('invalidToken', '(HTTP 403)')
        throw error
      }
      await orca.secrets.set('host-' + host, newKey)
      await orca.storage.set(slot, host)
    }
    const current = await active()
    if (authorized && current?.host === host && current.origin === origin && state === 'connected')
      return null
    await orca.storage.set('active', { host, origin })
    if (attempt === generation) await enable()
    return null
  }
  async function enable() {
    if (await start(generation)) await orca.storage.set('enabled', true)
  }
  async function disable() {
    stop()
    await orca.storage.set('enabled', false)
  }
  async function restore(current = generation, delay = 1000) {
    if (current !== generation) return
    try {
      const enabled = await orca.storage.get('enabled')
      if (current !== generation) return
      if (!enabled) {
        state = 'stopped'
        return
      }
      await start(current, true)
    } catch (error) {
      if (current !== generation) return
      if (error instanceof RelayError && error.key === 'noRelay') {
        state = 'error'
        return
      }
      // Storage and the OS keyring can become available after the worker starts.
      state = error instanceof RelayError && error.key === 'missingKey' ? 'missingKey' : 'reconnecting'
      restoreTimer = setTimeout(() => void restore(current, Math.min(delay * 2, 30000)), delay)
    }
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
  }
}
