import { RelayError } from './i18n.ts'
import type { OrcaWorkerApi } from 'orca/worker'
import type { DeviceKey, Label, Invitation } from './types.ts'
import type { createConnection } from './connection.ts'
import { randomBytes } from 'node:crypto'
import { createOffer, localEndpoint } from './orca-runtime.ts'
import { qrSvg } from './qr.ts'

const random = (n: number) => randomBytes(n).toString('base64url')
const labelKey = (host: string, id: string) => 'device-' + host + '-' + id

// "phones" is the upstream wire name. Both invitation scopes use the same opaque data tunnel.
// Keep human-readable device labels local to the plugin.
export function createPairing(
  connection: ReturnType<typeof createConnection>,
  storage: OrcaWorkerApi['storage'],
  issue = async (args: Pick<Parameters<typeof createOffer>[0], 'scope' | 'endpoint'>) => {
    const link = await createOffer(args)
    if (!localEndpoint()) throw new RelayError('localUnavailable')
    return link
  },
) {
  const { api } = connection
  async function active() {
    const c = await connection.active()
    if (!c) throw new RelayError('noRelay')
    return c
  }
  async function devices() {
    const c = await active()
    const { phones } = await api<{ phones: DeviceKey[] }>(c, '/phones')
    return Promise.all(
      phones
        .sort((a, b) => b.addedAt - a.addedAt)
        .map(async (d) => {
          const local = (await storage.get(labelKey(c.host, d.id))) as Label | null
          return { ...d, scope: local?.scope ?? 'mobile', name: local?.name ?? '' }
        }),
    )
  }
  async function rename({ id, name }: { id: string; name: string }) {
    if (!/^[A-Za-z0-9_-]{8,32}$/.test(id)) throw new RelayError('deviceMissing')
    if (name.length > 48 || /[\u0000-\u001f\u007f]/.test(name)) throw new RelayError('invalidName')
    const c = await active()
    const { phones } = await api<{ phones: DeviceKey[] }>(c, '/phones')
    if (!phones.some((d) => d.id === id)) throw new RelayError('deviceMissing')
    const key = labelKey(c.host, id)
    const prior = (await storage.get(key)) as Label | null
    await storage.set(key, { scope: prior?.scope ?? 'mobile', name: name.trim() })
  }
  async function remove({ id }: { id: string }) {
    if (!/^[A-Za-z0-9_-]{8,32}$/.test(id)) throw new RelayError('deviceMissing')
    const c = await active()
    const result = await api<{ removed: boolean }>(c, '/phones/' + id, 'DELETE')
    await storage.delete(labelKey(c.host, id))
    return result
  }
  async function pair({ scope = 'mobile', name = '' }: Partial<Label> = {}): Promise<Invitation> {
    if (!['mobile', 'runtime'].includes(scope)) throw new RelayError('invalid')
    if (typeof name !== 'string' || name.length > 48) throw new RelayError('invalidName')
    if (connection.state !== 'connected') throw new RelayError('waiting')
    const generation = connection.generation
    const c = await active(),
      id = random(9),
      secret = random(16)
    const endpoint = c.origin.replace(/^http/, 'ws') + '/v1/c/' + c.host + '/' + id + '.' + secret
    const path = '/phones/' + id
    await api(c, path, 'PUT', { secret })
    try {
      const link = await issue({ scope, endpoint })
      if (connection.generation !== generation || connection.state !== 'connected')
        throw new RelayError('changed')
      const svg = scope === 'mobile' ? qrSvg(link) : null
      await storage.set(labelKey(c.host, id), { name: name.trim(), scope })
      return { id, scope, link, svg }
    } catch (error) {
      try {
        await api(c, path, 'DELETE')
      } catch {
        throw new RelayError('cleanup', id)
      }
      throw error
    }
  }
  return { pair, devices, remove, rename }
}
