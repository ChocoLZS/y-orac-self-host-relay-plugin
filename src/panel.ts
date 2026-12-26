import type { Scope, Invitation, Results } from './types.ts'

type Elements = {
  url: HTMLInputElement
  token: HTMLInputElement
  port: HTMLInputElement
  name: HTMLInputElement
  setup: HTMLDetailsElement
  config: HTMLTextAreaElement
  link: HTMLTextAreaElement
}
type Field<K extends string> = K extends keyof Elements
  ? Elements[K]
  : K extends 'mobile' | 'runtime' | 'start' | 'stop' | 'pair' | 'copy' | 'list' | 'generate' | 'save'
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
const states: Record<string, string> = {
  starting: '正在连接',
  connecting: '正在连接',
  connected: '已连接',
  stopped: '已停止',
  reconnecting: '重连中',
  error: '连接失败',
  exited: '进程退出',
}
async function call<K extends keyof Results>(
  name: K,
  input: Record<string, string | number> = {},
): Promise<Results[K]> {
  const r = (await orca.plugin.request(name, input, { timeoutMs: 45000 })) as {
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
  el('name').placeholder = mobile ? '可选，例如我的手机' : '可选，例如办公室电脑'
  el('help').textContent = mobile
    ? '在 Orca Mobile 的 Pair 页面扫码或粘贴链接。'
    : '在另一台电脑打开 Settings → Remote Orca Servers → Add Server，粘贴访问链接。对方可使用本机终端，请谨慎授权。'
  el('pair').textContent = mobile ? '生成二维码和链接' : '生成电脑访问链接'
}
async function refresh() {
  const { active, state } = await call('status')
  online = state === 'connected'
  el('status').textContent = active ? states[state] || state : '尚未注册'
  el('status').dataset.online = String(online)
  el('actions').hidden = !active
  el('server').textContent = active?.origin || ''
  if (!online) hide()
  if (active && activeId !== active.host) {
    hide()
    activeId = active.host
    el('url').value = active.origin
    el('port').value = String(active.port)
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
      el('error').textContent = e instanceof Error ? e.message : String(e)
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
  if (!list.length) el('devices').textContent = '尚未生成设备密钥'
  for (const d of list) {
    const row = document.createElement('div'),
      info = document.createElement('div'),
      detail = document.createElement('small'),
      btn = document.createElement('button')
    row.className = 'row'
    const kind = d.scope === 'runtime' ? '电脑' : '手机'
    info.textContent = d.name || kind + ' · ' + d.id
    detail.textContent =
      (d.name ? kind + ' · ' + d.id + ' · ' : '') +
      (d.connected ? '在线' : d.firstSeen ? '离线' : '尚未连接')
    info.append(detail)
    btn.textContent = '撤销'
    bind(btn, async () => {
      if (btn.textContent === '撤销') {
        btn.textContent = '确认撤销'
        setTimeout(() => (btn.textContent = '撤销'), 4000)
        return
      }
      await call('remove', { id: d.id })
      if (invitation?.id === d.id) hide()
      await devices()
    })
    row.append(info, btn)
    el('devices').append(row)
  }
}
bind(el('generate'), async () => {
  const t = await call('generate')
  el('token').value = t
  el('config').hidden = false
  el('config').value =
    'listen = "127.0.0.1:17689"\nstate = "data/hosts.json"\nowner_tokens = ["' + t + '"]'
})
bind(el('save'), async () => {
  hide()
  await call('configure', {
    url: el('url').value,
    token: el('token').value.trim(),
    port: Number(el('port').value),
  })
  el('config').hidden = true
  el('config').value = ''
  el('token').value = ''
  el('setup').open = false
  await refresh()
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
    if (invitation === offer) el('copied').textContent = '已复制，请在控制端粘贴。'
  } catch {
    if (invitation !== offer) return
    const box = el('link')
    box.value = offer.link
    box.hidden = false
    box.focus()
    box.select()
    el('copied').textContent = '无法直接访问剪贴板，请复制已选中的完整链接。'
  }
}
select('mobile')

const poll = () => {
  if (!pending)
    refresh().catch((e) => (el('error').textContent = e instanceof Error ? e.message : String(e)))
}
poll()
setInterval(poll, 3000)
