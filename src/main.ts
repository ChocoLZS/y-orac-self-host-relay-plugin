import { randomBytes } from 'node:crypto'
import type { OrcaWorkerApi, JsonValue } from 'orca/worker'
import { createConnection } from './connection.ts'
import { createPairing } from './pairing.ts'
export { normalize } from './connection.ts'

let current: ReturnType<typeof createConnection> | null = null
export function deactivate() {
  current?.stop()
  current = null
}
function fields(input: JsonValue | undefined) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('请检查输入')
  return input
}
export default function activate(orca: OrcaWorkerApi) {
  deactivate()
  const connection = createConnection(orca)
  current = connection
  const { devices, pair, remove } = createPairing(connection, orca.storage)
  const ready = connection.restore().catch(() => connection.fail())
  let busy = false
  async function exclusive(fn: () => unknown) {
    if (busy) throw Error('正在处理上一个操作，请稍候')
    busy = true
    try {
      await ready
      return await fn()
    } finally {
      busy = false
    }
  }
  type Handler = (input: JsonValue | undefined) => unknown
  const mutations: Record<string, Handler> = {
    start: connection.enable,
    stop: connection.disable,
    configure(input) {
      const { url, token, port } = fields(input)
      if (typeof url !== 'string' || typeof token !== 'string' || typeof port !== 'number')
        throw Error('请检查中继设置')
      return connection.configure({ url, token, port })
    },
    pair(input) {
      const { scope, name } = fields(input)
      if ((scope !== 'mobile' && scope !== 'runtime') || typeof name !== 'string')
        throw Error('请检查配对类型和备注')
      return pair({ scope, name })
    },
    remove(input) {
      const { id } = fields(input)
      if (typeof id !== 'string') throw Error('请选择要撤销的设备')
      return remove({ id })
    },
  }
  const handlers: Record<string, Handler> = {
    generate: () => randomBytes(32).toString('base64url'),
    status: async () => ({ active: (await connection.active()) ?? null, state: connection.state }),
    devices,
    phones: devices,
    ...mutations,
  }
  for (const [name, fn] of Object.entries(handlers)) {
    orca.panels.handle(name, async (input) => {
      try {
        return {
          result:
            (await (Object.hasOwn(mutations, name) ? exclusive(() => fn(input)) : fn(input))) ?? null,
        }
      } catch (e) {
        return { error: e instanceof Error ? e.message : '操作失败' }
      }
    })
  }
  for (const name of ['start', 'stop'])
    orca.commands.register('y-orac-self-host-relay.' + name, () =>
      exclusive(() => mutations[name](undefined)),
    )
}
