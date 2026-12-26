// Direct v2 compatibility and socket roles follow the MIT Cloudflare Relay plugin.
// See LICENSE.upstream. This worker runs in Orca's Node process, never in the panel.
import { localEndpoint } from './orca-runtime.ts'
import type { Target } from './types.ts'
type Host = Target & { key: string }
type Session = { remote: WebSocket; local?: WebSocket; deadline: ReturnType<typeof setTimeout> }
type TransportFrame = string | ArrayBuffer

export function validHello(frame: unknown): frame is string {
  if (typeof frame !== 'string' || frame.length > 4096) return false
  try {
    const m = JSON.parse(frame)
    return (
      m?.type === 'e2ee_hello' &&
      m.v === 2 &&
      typeof m.clientPublicKeyB64 === 'string' &&
      typeof m.clientNonceB64 === 'string' &&
      m.context?.protocol === 'orca-mobile-e2ee' &&
      m.context.transport === 'direct'
    )
  } catch {
    return false
  }
}
function close(ws?: WebSocket, code = 1000) {
  if (ws && ws.readyState < 2) ws.close(code >= 3000 && code <= 4999 ? code : 1000)
}
// Node's extended constructor supports HTTP headers; the browser DOM typings do not.
const NodeSocket = WebSocket as unknown as new (
  url: string,
  init: { headers: { Authorization: string } },
) => WebSocket
function dial(host: Host, path: string) {
  const url = host.origin.replace(/^http/, 'ws') + '/v1/hosts/' + host.host + '/' + path
  return new NodeSocket(url, { headers: { Authorization: 'Bearer ' + host.key } })
}

export function createBridge(setState: (state: string) => void) {
  let target: Host | undefined, control: WebSocket | undefined
  let heartbeat: ReturnType<typeof setInterval> | undefined,
    retry: ReturnType<typeof setTimeout> | undefined
  let failures = 0
  const sessions = new Set<Session>()

  function finish(pair: Session, code = 1000) {
    if (!sessions.delete(pair)) return
    clearTimeout(pair.deadline)
    close(pair.remote, code)
    close(pair.local, code)
  }
  function attach(host: Host, id: string) {
    if (sessions.size >= 16) return
    const remote = dial(host, 'data/' + id)
    remote.binaryType = 'arraybuffer'
    const pair: Session = { remote, deadline: setTimeout(() => finish(pair, 4008), 10000) }
    sessions.add(pair)
    let pendingBytes = 0
    const pending: TransportFrame[] = []
    function forward(socket: WebSocket, data: TransportFrame) {
      if (socket.readyState !== 1 || socket.bufferedAmount > 16 * 1024 * 1024) return finish(pair, 4009)
      try {
        socket.send(data)
      } catch {
        finish(pair)
      }
    }
    remote.onclose = (e) => finish(pair, e.code)
    remote.onerror = () => finish(pair)
    remote.onmessage = ({ data }: MessageEvent<TransportFrame>) => {
      if (!sessions.has(pair)) return
      if (!pair.local) {
        // Both desktop Runtime and mobile direct pairing start with this Orca v2 hello.
        if (!validHello(data)) return finish(pair, 4001)
        const endpoint = localEndpoint()
        if (!endpoint) return finish(pair, 4008)
        const local = new WebSocket(endpoint)
        pair.local = local
        local.binaryType = 'arraybuffer'
        local.onclose = (e) => finish(pair, e.code)
        local.onerror = () => finish(pair)
        local.onmessage = (e) => forward(remote, e.data)
        local.onopen = () => {
          clearTimeout(pair.deadline)
          for (const frame of pending.splice(0)) forward(local, frame)
        }
      }
      if (pair.local.readyState === 0) {
        pendingBytes += typeof data === 'string' ? Buffer.byteLength(data) : data.byteLength
        if (pendingBytes > 1024 * 1024 || pending.length >= 64) return finish(pair, 4009)
        pending.push(data)
      } else forward(pair.local, data)
    }
  }
  function stop() {
    target = undefined
    clearInterval(heartbeat)
    clearTimeout(retry)
    const old = control
    control = undefined
    close(old)
    for (const pair of sessions) finish(pair)
    setState('stopped')
  }
  function connect(host: Host) {
    if (host !== target) return
    const ws = dial(host, 'control')
    control = ws
    let last = Date.now()
    function disconnected() {
      if (control !== ws) return
      control = undefined
      clearInterval(heartbeat)
      close(ws)
      for (const pair of sessions) finish(pair)
      setState('reconnecting')
      retry = setTimeout(() => connect(host), Math.min(30000, 1000 * 2 ** Math.min(failures++, 5)))
    }
    ws.onerror = disconnected
    ws.onclose = disconnected
    ws.onmessage = ({ data }) => {
      if (ws !== control || typeof data !== 'string') return
      last = Date.now()
      if (data === 'pong') return
      let event
      try {
        event = JSON.parse(data)
      } catch {
        return
      }
      if (event?.t === 'hello') {
        failures = 0
        setState('connected')
      }
      if (event?.t === 'open' && typeof event.id === 'string' && /^[\w-]{8,64}$/.test(event.id))
        attach(host, event.id)
    }
    heartbeat = setInterval(() => {
      if (Date.now() - last > 60000) return disconnected()
      if (ws.readyState === 1) ws.send('ping')
    }, 25000)
  }
  return {
    stop,
    start(c: Target, key: string) {
      stop()
      failures = 0
      target = { ...c, key }
      setState('connecting')
      connect(target)
    },
  }
}
