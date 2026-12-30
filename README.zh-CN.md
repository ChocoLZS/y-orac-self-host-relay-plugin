# Yet Another Self Host Relay · Orca Plugin

[English](README.md) · [简体中文](README.zh-CN.md)

**用手机或另一台电脑，连回自己的 Orca Desktop。**

[前往 Orca 插件目录](https://orca.dev/plugins/chocolzs/y-orac-self-host-relay-plugin) · [部署自建中继](https://github.com/ChocoLZS/y-orac-self-host-relay)

只需在被控电脑上安装插件。手机用 Orca Mobile 扫码，另一台电脑粘贴配对链接。在主机侧边栏就能查看设备、修改名称或撤销中继访问权限。

![控制端和被控电脑都通过 WSS 主动连接 VPS 上的 HTTP Server](assets/architecture.svg)

两端都通过 WSS 主动连接你的 VPS，Orca 负责端到端加密。无需 VPN、Cloudflare 账号或额外的本地隧道程序。

## 1. 推荐安装方式

在每台被控电脑上使用 Orca Desktop 1.4.248 或更新版本。只负责控制的手机或电脑无需安装插件。

1. 打开 [Orca 社区插件页面](https://orca.dev/plugins/chocolzs/y-orac-self-host-relay-plugin)，点击 **Open in Orca**。
2. 核对插件名 **Y Self Host Relay** 和发布者 `chocolzs`。这是社区插件，页面标记为 **Community · unreviewed**。
3. 检查完整访问权限和指纹后安装并启用。在侧栏打开 **Y Self Host Relay**。

也可以通过内置社区目录安装。第一次执行会列出权限和批准指纹，核对后执行 Orca 返回的批准命令。Linux 请将 `orca` 换成 `orca-ide`，并解锁系统密钥环。

~~~sh
orca plugin install chocolzs.y-orac-self-host-relay --catalog community
~~~

如果目录尚未同步，请在 **Settings → Plugins → Add plugin → From a Git URL…** 粘贴以下地址并选择 **Install**。Orca 会使用最新版本标签。任选一种安装方式即可。

~~~text
https://github.com/ChocoLZS/y-orac-self-host-relay-plugin
~~~

**权限与数据**　插件以当前系统用户身份运行，调用本机 Orca CLI 生成邀请，连接本机 Orca 和指定中继。插件存储保存主机设置和设备备注，Orca 的密钥存储保存主机密钥。电脑访问链接允许使用终端，请仅与可信设备分享。

<details>
<summary>离线安装或无法使用 Git 时下载 ZIP</summary>

下载 [插件 ZIP](https://github.com/ChocoLZS/y-orac-self-host-relay-plugin/releases/latest/download/y-orac-self-host-relay-plugin.zip) 和 [SHA256SUMS](https://github.com/ChocoLZS/y-orac-self-host-relay-plugin/releases/latest/download/SHA256SUMS)，校验后解压到独立目录。在含有 orca-plugin.json 的目录下执行以下命令。Orca Desktop 1.4.248+ 可以直接加载 TypeScript，无需安装 npm 依赖。

~~~sh
orca plugin validate .
orca plugin install .
~~~

Linux 使用 orca-ide 并解锁系统密钥环。Windows 若找不到 orca，可在解压目录打开 PowerShell 执行以下命令。

~~~powershell
$cli = "$env:LOCALAPPDATA\Programs\Orca\resources\bin\orca.exe"
& $cli plugin validate .
& $cli plugin install .
~~~

这是 trusted-worker 插件，会以当前账户的权限调用本机 Orca CLI。确认权限和指纹后，使用 Orca 提示的批准命令。

</details>

## 2. 连接中继

需要一个[兼容的中继服务](https://github.com/ChocoLZS/y-orac-self-host-relay)。面板跟随 Orca 的界面语言，支持简体中文、繁体中文和英文。

1. 在被控电脑的 **Y Self Host Relay** 面板输入管理员提供的 HTTPS 地址，点击 **连接**。
2. 首次登记时，按提示输入管理员提供的**注册令牌**，点击 **注册并连接**。令牌用于授权这台电脑使用中继。请勿把它发给手机或其他控制端。
3. 看到 **已连接** 后即可配对。插件会保存主机密钥，再次连接同一个中继时会复用它。Orca 管理本机监听端口，插件会从当前运行实例自动读取，无需手动指定。

**自动连接**　Orca 加载插件时会自动连接上次启用的中继。连接中断后，插件会在 1 秒后重试，间隔逐步延长至最多 30 秒。点击 **停止中继** 会取消重试并关闭自动连接，直到你点击 **启动** 或重新连接。

## 3. 配对与设备管理

| 控制端 | 在被控电脑生成邀请 | 在控制端连接 |
| --- | --- | --- |
| 手机 | 手机 → 生成二维码和链接 | 在 Orca Mobile 的配对页面扫码，或粘贴链接 |
| 电脑 | 电脑 → 生成电脑访问链接 | 在设置中选择远程 Orca 服务器，添加服务器并粘贴链接 |

两台电脑互控时，分别生成并交换电脑访问链接。新邀请会替换同类未使用的邀请。配对链接五分钟后从面板隐藏，隐藏不会撤销权限。首次配对可能开启局域网监听，请保留防火墙入站限制。

- **改名**　打开 **中继设备 → 改名**，输入名称后保存。留空恢复默认名称。名称仅保存在本机，改名不会断开连接或更换密钥。
- **撤销**　在 **中继设备** 中选择设备，点击 **撤销** 并确认。要取消 Orca 授权，还需在 Orca 内移除对应设备。

## 连接原理

1. 插件用注册令牌登记主机，在 Orca 的 Node 进程中保持一条控制连接。
2. 每份邀请有独立设备密钥。插件调用本机 Orca CLI，生成包含 WSS 地址的手机或电脑配对链接。
3. 中继核对设备密钥后，通知对应插件建立独立的数据连接。
4. 插件检查首帧是否符合 direct v2 握手格式，再连接本机 Orca。身份校验和会话加密由 Orca 完成。图中箭头表示发起连接的方向，数据双向传输。

## 使用范围

手机和电脑使用不同类型的邀请。两台电脑互连需要分别授权。插件不请求桌面自动化权限，但对方可以使用终端，请只授权可信设备。本项目兼容上游协议 3 的主要接口，不提供 Orca Cloud 登录和推送服务。

两台隔离的 Windows Orca Runtime 已通过回环中继完成双向配对。Windows 插件也已通过公网 HTTPS 反代注册到 Linux VPS 并建立 WSS 控制连接。手机扫码、公网端到端会话和 Linux 桌面安装仍需实测。

## 开发和发版

使用 Node.js 26 和本机 Orca CLI。测试默认使用相邻 y-orac-self-host-relay 仓库的 release 构建，也可以用 RELAY_BIN 指向下载后解压的服务端程序。

集成测试会从同一 IP 打开 21 条会话，并验证第一条仍能接收更新。测试 v1.0.0 或 v1.0.1 标签对应的旧服务端时，请设置 `RELAY_TEST_LEGACY_LIMITS=1`，改用 3 条会话以适应旧版 IP 限制。

~~~sh
npm ci
orca plugin types .
npm run typecheck
npm test
npm run build
~~~

[发版流程](https://github.com/ChocoLZS/y-orac-self-host-relay-plugin/blob/main/RELEASING.md) · [GitHub Actions](https://github.com/ChocoLZS/y-orac-self-host-relay-plugin/actions) · [社区上架规则](https://orca.dev/plugins/add/)

MIT 许可。配对辅助代码和二维码渲染参考 [Cloudflare Relay](https://github.com/truongthanhquan/orca-cloudflare-relay-plugin) · [License](LICENSE.upstream) · [QR library](vendor/README.md) · [Diagram inspiration](https://github.com/JonesZeng/orca-relay)
