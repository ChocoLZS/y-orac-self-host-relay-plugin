export type Scope = 'mobile' | 'runtime'
export type Registration = { url: string; token?: string }
export type Target = { host: string; origin: string }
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
  configure: null | { needsToken: true; origin: string }
  start: null
  stop: null
  rename: null
  status: { active: Target | null; state: string }
  pair: Invitation
  devices: (DeviceKey & Label)[]
  remove: { removed: boolean }
}
