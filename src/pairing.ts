import type { OrcaWorkerApi } from 'orca/worker'
import type { DeviceKey, Label, Invitation } from './types.ts'
import type { createConnection } from './connection.ts'
import { randomBytes } from 'node:crypto'
import { createOffer } from './orca-runtime.ts'
import { qrSvg } from './qr.ts'

const random = (n: number) => randomBytes(n).toString('base64url')
const labelKey = (host: string, id: string) => 'device-' + host + '-' + id

// "phones" is the upstream wire name. Both invitation scopes use the same opaque data tunnel.
// Keep human-readable device labels local to the plugin.
export function createPairing(
  connection: ReturnType<typeof createConnection>,
  storage: OrcaWorkerApi['storage'],
  issue = createOffer,
) {
  const { api } = connection
  async function active() {
    const c = await connection.active()
    if (!c) throw Error('No active relay')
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
  async function remove({ id }: { id: string }) {
    if (!/^[A-Za-z0-9_-]{8,32}$/.test(id)) throw Error('无效设备')
    const c = await active()
    const result = await api<{ removed: boolean }>(c, '/phones/' + id, 'DELETE')
    await storage.delete(labelKey(c.host, id))
    return result
  }
  async function pair({ scope = 'mobile', name = '' }: Partial<Label> = {}): Promise<Invitation> {
    if (!['mobile', 'runtime'].includes(scope)) throw Error('请选择手机或电脑')
    if (typeof name !== 'string' || name.length > 48) throw Error('设备名最多 48 个字符')
    if (connection.state !== 'connected') throw Error('请等待中继连接')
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
        throw Error('连接已变化，请重新生成')
      const svg = scope === 'mobile' ? qrSvg(link) : null
      await storage.set(labelKey(c.host, id), { name: name.trim(), scope })
      return { id, scope, link, svg }
    } catch (error) {
      try {
        await api(c, path, 'DELETE')
      } catch {
        throw Error('生成失败，无法清理密钥，请在设备列表撤销 ' + id)
      }
      throw error
    }
  }
  return { pair, devices, remove }
}
