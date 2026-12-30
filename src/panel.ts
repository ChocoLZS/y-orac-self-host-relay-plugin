import { translator, type Message } from './i18n.ts'
import type { Scope, Invitation, Results } from './types.ts'

type Elements = {
  url: HTMLInputElement
  token: HTMLInputElement
  name: HTMLInputElement
  setup: HTMLDetailsElement
  link: HTMLTextAreaElement
}
type Field<K extends string> = K extends keyof Elements
  ? Elements[K]
  : K extends 'mobile' | 'runtime' | 'start' | 'stop' | 'pair' | 'copy' | 'list' | 'save'
    ? HTMLButtonElement
    : HTMLElement
function el<K extends string>(id: K) {
  return document.getElementById(id) as Field<K>
}
let scope: Scope = 'mobile',
  activeId: string | undefined,
  pending = false,
  online = false,
  invitation: Invitation | null = null,
  timer: ReturnType<typeof setTimeout> | undefined
const locale = orca.locale || navigator.language || 'en'
const t = translator(locale)
document.documentElement.lang = locale
document.querySelectorAll<HTMLElement>('[data-text]').forEach((node) => {
  node.textContent = t(node.dataset.text as Message)
})
el('choices').setAttribute('aria-label', t('kind'))
el('link').setAttribute('aria-label', t('manual'))
const states: Record<string, string> = {
  connecting: t('connecting'),
  connected: t('connected'),
  stopped: t('stopped'),
  reconnecting: t('reconnecting'),
  error: t('error'),
  missingKey: t('waitingKey'),
}
async function call<K extends keyof Results>(
  name: K,
  input: Record<string, string | number> = {},
): Promise<Results[K]> {
  const r = (await orca.plugin.request(name, { ...input, locale }, { timeoutMs: 45000 }).catch(() => {
    throw Error(t('failed'))
  })) as {
    error?: string
    result: Results[K]
  }
  if (r.error) throw Error(r.error)
  return r.result
}
function hide() {
  clearTimeout(timer)
  invitation = null
  el('invite').hidden = true
  el('qr').replaceChildren()
  el('link').value = ''
  el('link').hidden = true
  el('copied').textContent = ''
}
function renderButtons() {
  el('pair').disabled = !online || pending
  el('mobile').disabled = el('runtime').disabled = pending
  el('start').disabled = online || pending
  el('stop').disabled = pending
}
function select(kind: Scope) {
  if (scope !== kind) hide()
  scope = kind
  const mobile = scope === 'mobile'
  el('mobile').setAttribute('aria-pressed', String(mobile))
  el('runtime').setAttribute('aria-pressed', String(!mobile))
  el('name').placeholder = t(mobile ? 'phoneExample' : 'desktopExample')
  el('help').textContent = t(mobile ? 'phoneHelp' : 'desktopHelp')
  el('pair').textContent = t(mobile ? 'phonePair' : 'desktopPair')
}
async function refresh() {
  const { active, state } = await call('status')
  online = state === 'connected'
  el('status').textContent = active ? states[state] || t('checking') : t('newHost')
  el('setupTitle').textContent = t(active ? 'changeRelay' : 'setupTitle')
  el('status').dataset.online = String(online)
  el('actions').hidden = !active
  el('server').textContent = active?.origin || ''
  if (!online) hide()
  if (active && activeId !== active.host) {
    hide()
    activeId = active.host
    el('url').value = active.origin
    resetRegistration()
    el('setup').open = false
    await devices()
  }
  renderButtons()
}
function bind(btn: HTMLButtonElement, fn: () => Promise<void>) {
  btn.onclick = async () => {
    if (pending) return
    pending = true
    btn.disabled = true
    renderButtons()
    el('error').textContent = ''
    try {
      await fn()
    } catch (e) {
      el('error').textContent = e instanceof Error ? e.message : t('failed')
    } finally {
      pending = false
      btn.disabled = false
      renderButtons()
    }
  }
}
async function devices() {
  const host = activeId
  const list = await call('devices')
  if (host !== activeId) return
  el('devices').replaceChildren()
  if (!list.length) el('devices').textContent = t('empty')
  for (const d of list) {
    const row = document.createElement('div')
    row.className = 'device'
    const info = document.createElement('strong')
    const kind = t(d.scope === 'runtime' ? 'runtime' : 'mobile')
    info.textContent = d.name || kind + ' · ' + d.id
    const detail = document.createElement('small')
    detail.textContent =
      (d.name ? kind + ' · ' + d.id + ' · ' : '') +
      t(d.connected ? 'online' : d.firstSeen ? 'offline' : 'unused')
    const actions = document.createElement('div')
    actions.className = 'row'
    function button(label: Message) {
      const btn = document.createElement('button')
      btn.textContent = t(label)
      return btn
    }
    const edit = button('rename'),
      revoke = button('revoke')
    revoke.className = 'danger'
    actions.append(edit, revoke)
    let confirming = false
    function resetRevoke() {
      confirming = false
      revoke.textContent = t('revoke')
    }
    bind(revoke, async () => {
      if (!confirming) {
        confirming = true
        revoke.textContent = t('confirm')
        setTimeout(resetRevoke, 4000)
        return
      }
      await call('remove', { id: d.id })
      if (invitation?.id === d.id) hide()
      await devices()
    })
    edit.onclick = () => {
      if (pending) return
      resetRevoke()
      const input = document.createElement('input')
      input.value = d.name
      input.maxLength = 48
      input.setAttribute('aria-label', t('deviceName'))
      const hint = document.createElement('small')
      hint.textContent = t('clearLabel')
      const save = button('save'),
        cancel = button('cancel')
      const buttons = document.createElement('div')
      buttons.className = 'row'
      buttons.append(save, cancel)
      row.replaceChildren(info, input, hint, buttons)
      cancel.onclick = () => {
        if (!pending) row.replaceChildren(info, detail, actions)
      }
      bind(save, async () => {
        await call('rename', { id: d.id, name: input.value.trim() })
        await devices()
      })
      input.onkeydown = (event) => {
        if (event.isComposing) return
        if (event.key === 'Enter') save.click()
        if (event.key === 'Escape') cancel.click()
      }
      input.focus()
      input.select()
    }
    row.append(info, detail, actions)
    el('devices').append(row)
  }
}
function resetRegistration() {
  el('registration').hidden = true
  el('token').value = ''
  el('save').textContent = t('connect')
}
el('url').oninput = resetRegistration
bind(el('save'), async () => {
  const url = el('url').value.trim()
  const token = el('registration').hidden ? '' : el('token').value.trim()
  if (!el('registration').hidden && !token) throw Error(t('invalidToken'))
  el('url').disabled = true
  el('token').disabled = true
  try {
    const response = await call('configure', token ? { url, token } : { url })
    if (response?.needsToken) {
      el('url').value = response.origin
      el('registration').hidden = false
      el('save').textContent = t('register')
      return
    }
    hide()
    resetRegistration()
    el('setup').open = false
    await refresh()
  } finally {
    el('url').disabled = el('token').disabled = false
    if (!el('registration').hidden) el('token').focus()
  }
})
for (const name of ['start', 'stop'] as const)
  bind(el(name), async () => {
    hide()
    await call(name)
    await refresh()
  })
for (const kind of ['runtime', 'mobile'] as const) el(kind).onclick = () => select(kind)
bind(el('list'), devices)
bind(el('pair'), async () => {
  hide()
  const offer = await call('pair', { scope, name: el('name').value.trim() })
  if (!online || offer.scope !== scope) return
  invitation = offer
  el('name').value = ''
  el('qr').innerHTML = offer.svg || ''
  el('invite').hidden = false
  timer = setTimeout(hide, 300000)
  await devices()
})
el('hide').onclick = hide
el('copy').onclick = async () => {
  const offer = invitation
  if (!offer) return
  try {
    await navigator.clipboard.writeText(offer.link)
    if (invitation === offer) el('copied').textContent = t('copied')
  } catch {
    if (invitation !== offer) return
    const box = el('link')
    box.value = offer.link
    box.hidden = false
    box.focus()
    box.select()
    el('copied').textContent = t('clipboard')
  }
}
select('mobile')

const poll = () => {
  if (!pending)
    refresh().catch((e) => (el('error').textContent = e instanceof Error ? e.message : t('failed')))
}
poll()
setInterval(poll, 3000)
