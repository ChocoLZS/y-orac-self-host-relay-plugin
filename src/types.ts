export type Scope = 'mobile' | 'runtime'
export type Registration = { url: string; port: number; token: string }
export type Target = { host: string; port: number; origin: string }
export type Label = { scope: Scope; name: string }
export type DeviceKey = {
  id: string
  addedAt: number
  firstSeen: number | null
  lastSeen: number | null
  connected: number
}
export type Invitation = { id: string; link: string; scope: Scope; svg: string | null }
export type Results = {
  configure: null
  start: null
  stop: null
  generate: string
  status: { active: Target | null; state: string }
  pair: Invitation
  devices: (DeviceKey & Label)[]
  remove: { removed: boolean }
}
