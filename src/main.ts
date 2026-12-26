import { describe, RelayError } from './i18n.ts'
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
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new RelayError('invalid')
  return input
}
export default function activate(orca: OrcaWorkerApi) {
  deactivate()
  const connection = createConnection(orca)
  current = connection
  const { devices, pair, remove, rename } = createPairing(connection, orca.storage)
  const ready = connection.restore().catch(() => connection.fail())
  let busy = false
  async function exclusive(fn: () => unknown) {
    if (busy) throw new RelayError('busy')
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
      const { url, token } = fields(input)
      if (typeof url !== 'string' || (token !== undefined && typeof token !== 'string'))
        throw new RelayError('invalid')
      return connection.configure({ url, token })
    },
    pair(input) {
      const { scope, name } = fields(input)
      if ((scope !== 'mobile' && scope !== 'runtime') || typeof name !== 'string')
        throw new RelayError('invalid')
      return pair({ scope, name })
    },
    rename(input) {
      const { id, name } = fields(input)
      if (typeof id !== 'string' || typeof name !== 'string') throw new RelayError('invalid')
      return rename({ id, name })
    },
    remove(input) {
      const { id } = fields(input)
      if (typeof id !== 'string') throw new RelayError('invalid')
      return remove({ id })
    },
  }
  const handlers: Record<string, Handler> = {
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
        const locale = input && typeof input === 'object' && !Array.isArray(input) ? input.locale : null
        return { error: describe(e, typeof locale === 'string' ? locale : undefined) }
      }
    })
  }
  for (const name of ['start', 'stop'])
    orca.commands.register('y-orac-self-host-relay.' + name, () =>
      exclusive(() => mutations[name](undefined)),
    )
}
