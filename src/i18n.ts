// Columns are English, Simplified Chinese and Traditional Chinese.
const copy = {
  heading: ['Self-hosted relay', '自建中继', '自架中繼'],
  checking: ['Checking…', '检查中…', '檢查中…'],
  newHost: ['Not registered', '尚未注册', '尚未註冊'],
  connecting: ['Connecting…', '连接中…', '連線中…'],
  connected: ['Connected · Auto-connect on', '已连接 · 自动连接已开启', '已連線 · 自動連線已開啟'],
  waitingKey: ['Waiting for host key…', '正在等待主机密钥…', '正在等待主機金鑰…'],
  reconnecting: ['Reconnecting…', '正在重连…', '正在重新連線…'],
  stopped: ['Stopped · Auto-connect off', '已停止 · 自动连接已关闭', '已停止 · 自動連線已關閉'],
  error: ['Connection failed', '连接失败', '連線失敗'],
  setupTitle: ['Connect to a relay', '连接中继', '連線至中繼'],
  changeRelay: ['Change relay', '更换中继', '更換中繼'],
  address: ['Relay URL', '中继地址', '中繼網址'],
  tokenLabel: ['Registration token', '注册令牌', '註冊權杖'],
  tokenHint: [
    'Ask the relay administrator for this token. It authorizes this computer on first use.',
    '首次注册此电脑需要中继管理员提供的令牌。',
    '首次註冊此電腦需要中繼管理員提供的權杖。',
  ],
  connect: ['Connect', '连接', '連線'],
  register: ['Register and connect', '注册并连接', '註冊並連線'],
  start: ['Start', '启动', '啟動'],
  stop: ['Stop relay', '停止中继', '停止中繼'],
  add: ['Pair a device', '添加控制端', '新增控制端'],
  kind: ['Device type', '控制端类型', '控制端類型'],
  mobile: ['Phone', '手机', '手機'],
  runtime: ['Desktop', '电脑', '電腦'],
  deviceName: ['Device name', '设备名称', '裝置名稱'],
  localOnly: ['Only on this computer', '仅保存在本机', '僅儲存在本機'],
  phoneExample: ['Optional, e.g. My phone', '可选，例如我的手机', '選填，例如我的手機'],
  desktopExample: ['Optional, e.g. Work laptop', '可选，例如办公电脑', '選填，例如辦公電腦'],
  phoneHelp: [
    'In Orca Mobile, open Pair and scan the QR code or paste the link.',
    '在 Orca Mobile 的配对页面扫码或粘贴链接。',
    '在 Orca Mobile 的配對頁面掃碼或貼上連結。',
  ],
  desktopHelp: [
    'On the other computer, paste the link in Settings → Remote Orca Servers → Add Server. This grants terminal access.',
    '在另一台电脑的设置中打开远程 Orca 服务器，添加服务器并粘贴链接。对方可使用本机终端。',
    '在另一台電腦的設定中開啟遠端 Orca 伺服器，新增伺服器並貼上連結。對方可使用本機終端機。',
  ],
  phonePair: ['Create QR code and link', '生成二维码和链接', '產生 QR 碼和連結'],
  desktopPair: ['Create desktop link', '生成电脑访问链接', '產生電腦存取連結'],
  copy: ['Copy pairing link', '复制配对链接', '複製配對連結'],
  hide: ['Hide', '隐藏', '隱藏'],
  manual: ['Copy pairing link manually', '手动复制配对链接', '手動複製配對連結'],
  copied: [
    'Link copied. Paste it on the other device.',
    '已复制，请在控制端粘贴。',
    '已複製，請在控制端貼上。',
  ],
  clipboard: [
    'Copy the selected link manually.',
    '请手动复制选中的完整链接。',
    '請手動複製選取的完整連結。',
  ],
  private: [
    'Only share with trusted devices. Hiding the link does not revoke access.',
    '仅发给受信任的设备。隐藏链接不会撤销权限。',
    '僅傳給信任的裝置。隱藏連結不會撤銷權限。',
  ],
  pairingNote: [
    'A new invitation replaces the unused one of the same type. First pairing may enable LAN access.',
    '新邀请会替换同类待用邀请。首次配对可能开启局域网监听。',
    '新邀請會取代同類未使用的邀請。首次配對可能開啟區域網路存取。',
  ],
  devices: ['Relay devices', '中继设备', '中繼裝置'],
  refresh: ['Refresh', '刷新', '重新整理'],
  empty: ['No device keys yet.', '尚未生成设备密钥', '尚未產生裝置金鑰'],
  online: ['Online', '在线', '在線'],
  offline: ['Offline', '离线', '離線'],
  unused: ['Never connected', '尚未连接', '尚未連線'],
  rename: ['Rename', '改名', '重新命名'],
  save: ['Save', '保存', '儲存'],
  cancel: ['Cancel', '取消', '取消'],
  clearLabel: [
    'Leave blank to restore the default name.',
    '留空可恢复默认名称。',
    '留空可還原預設名稱。',
  ],
  revoke: ['Revoke', '撤销', '撤銷'],
  confirm: ['Confirm revoke', '确认撤销', '確認撤銷'],
  revokeNote: [
    'Revoking a key disconnects that device from the relay. Remove its pairing in Orca separately.',
    '撤销会断开此设备的中继连接。要取消 Orca 授权，请同时在 Orca 中移除设备。',
    '撤銷會中斷此裝置的中繼連線。如要取消 Orca 授權，請同時在 Orca 中移除裝置。',
  ],
  invalid: ['Check the input and try again.', '请检查输入后重试。', '請檢查輸入後再試。'],
  busy: ['Wait for the current action to finish.', '请等待当前操作完成。', '請等候目前操作完成。'],
  invalidUrl: [
    'Enter the HTTPS origin without a path, query or credentials.',
    '请输入 HTTPS 根地址，不要附加路径、参数或凭据。',
    '請輸入 HTTPS 網址，不要附加路徑、參數或憑證。',
  ],
  invalidToken: ['Check the registration token.', '请检查注册令牌。', '請檢查註冊權杖。'],
  noRelay: ['Connect to a relay first.', '请先连接中继。', '請先連線至中繼。'],
  missingKey: [
    'Host key missing. Register this computer again.',
    '找不到主机密钥，请重新注册。',
    '找不到主機金鑰，請重新註冊。',
  ],
  keyring: ['Unlock your system keyring first.', '请先解锁系统密钥环。', '請先解鎖系統鑰匙圈。'],
  incompatible: [
    'Incompatible relay. Check the URL and server version.',
    '中继不兼容，请检查地址和服务端版本。',
    '中繼不相容，請檢查網址和伺服器版本。',
  ],
  http: ['Relay returned HTTP', '中继返回 HTTP', '中繼回傳 HTTP'],
  unreachable: [
    'Could not reach the relay. Check its URL and TLS certificate.',
    '无法连接中继，请检查地址和证书。',
    '無法連線至中繼，請檢查網址與憑證。',
  ],
  deviceMissing: [
    'Device not found. Refresh the list.',
    '找不到设备，请刷新列表。',
    '找不到裝置，請重新整理清單。',
  ],
  invalidName: [
    'Use up to 48 characters for the device name.',
    '设备名最多 48 个字符。',
    '裝置名稱最多 48 個字元。',
  ],
  waiting: ['Wait for the relay to connect.', '请等待中继连接。', '請等候中繼連線。'],
  changed: [
    'Connection changed. Create another invitation.',
    '连接已变化，请重新生成邀请。',
    '連線已變更，請重新產生邀請。',
  ],
  cleanup: [
    'Pairing failed. Revoke this key in the device list',
    '配对失败，请在设备列表撤销密钥',
    '配對失敗，請在裝置清單撤銷金鑰',
  ],
  cliMissing: [
    'Orca CLI not found. Check the installation.',
    '找不到 Orca CLI，请检查安装路径。',
    '找不到 Orca CLI，請檢查安裝路徑。',
  ],
  offerFailed: [
    'Could not create an invitation. Check that Orca is running and supports this pairing type.',
    '无法生成邀请，请检查 Orca 是否已启动并支持此配对类型。',
    '無法產生邀請，請檢查 Orca 是否已啟動並支援此配對類型。',
  ],
  mismatch: [
    'Orca returned a different pairing type or address. Invitation rejected.',
    '配对类型或地址不匹配，已拒绝邀请。',
    '配對類型或網址不符，已拒絕邀請。',
  ],
  localUnavailable: [
    'No local Orca WebSocket found. Check the running Orca profile and retry.',
    '找不到本机 Orca 监听地址，请检查当前 Orca 实例后重试。',
    '找不到本機 Orca 監聽位址，請檢查目前的 Orca 執行個體後再試。',
  ],
  failed: ['Action failed. Please try again.', '操作失败，请重试。', '操作失敗，請再試一次。'],
} as const satisfies Record<string, readonly [string, string, string]>

export type Message = keyof typeof copy
export function translator(locale = 'en') {
  const lang = locale.toLowerCase().replaceAll('_', '-')
  const column = /^zh(?:-|$)/.test(lang) ? (/(?:^|-)(hant|tw|hk|mo)(?:-|$)/.test(lang) ? 2 : 1) : 0
  return (key: Message): string => copy[key][column]
}

export class RelayError extends Error {
  key: Message
  detail: string
  constructor(key: Message, detail = '') {
    super([translator()(key), detail].filter(Boolean).join(' '))
    this.key = key
    this.detail = detail
  }
}

export function describe(error: unknown, locale?: string) {
  const t = translator(locale)
  if (!(error instanceof RelayError)) return t('failed')
  return [t(error.key), error.detail].filter(Boolean).join(' ')
}
