# Y Self Host Relay · Orca Plugin

[English](README.md) · [简体中文](README.zh-CN.md)

> 通过自己的 Rust 中继，让手机或另一台电脑连接 Orca Desktop。

每台**被控电脑**安装 TypeScript 插件。只作为控制端的手机或电脑使用原版 Orca 即可。两端都主动连接 VPS，无需安装本地转发程序、VPN、frpc 或 workerd。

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

## 一图看懂

![控制端和被控电脑都通过 WSS 主动连接 VPS 上的 HTTP Server](assets/architecture.svg)

1. 插件用注册令牌登记主机，在 Orca 的 Node 进程中保持一条控制连接。
2. 每份邀请有独立设备密钥。插件调用本机 Orca CLI，生成包含 WSS 地址的手机或电脑配对链接。
3. 中继核对设备密钥后，通知对应插件建立独立的数据连接。
4. 插件检查首帧是否符合 direct v2 握手格式，再连接本机 Orca。身份校验和会话加密由 Orca 完成。图中箭头表示发起连接的方向，数据双向传输。

## 使用范围

手机和电脑使用不同类型的邀请。两台电脑互连需要分别授权。插件不请求桌面自动化权限，但对方可以使用终端，请只授权可信设备。本项目兼容上游协议 3 的主要接口，不提供 Orca Cloud 登录和推送服务。

两台隔离的 Windows Orca Runtime 已通过回环中继完成双向配对。Windows 插件也已通过公网 HTTPS 反代注册到 Linux VPS 并建立 WSS 控制连接。手机扫码、公网端到端会话和 Linux 桌面安装仍需实测。

## 2. 下载自建服务端二进制

使用 systemd 249+ 的 Linux VPS 推荐[一键安装](https://github.com/ChocoLZS/y-orac-self-host-relay/blob/main/README.zh-CN.md#linux-一键安装推荐)。脚本会生成配置并启动服务。在私密终端查看 /etc/y-orac-self-host-relay/relay.toml，把注册令牌填入插件。

手动部署可下载下表中的安装包。在侧栏 **Y Self Host Relay → 连接服务器 → 首次部署服务端 → 生成配置** 获取私有 relay.toml。已有服务时，为每台新增的被控电脑在原数组中追加独立令牌。

| 系统 | x86_64 | ARM64 |
| --- | --- | --- |
| Linux (musl) | [tar.gz](https://github.com/ChocoLZS/y-orac-self-host-relay/releases/latest/download/y-orac-self-host-relay-linux-x86_64.tar.gz) | [tar.gz](https://github.com/ChocoLZS/y-orac-self-host-relay/releases/latest/download/y-orac-self-host-relay-linux-arm64.tar.gz) |
| Windows | [ZIP](https://github.com/ChocoLZS/y-orac-self-host-relay/releases/latest/download/y-orac-self-host-relay-windows-x86_64.zip) | — |
| macOS | [tar.gz](https://github.com/ChocoLZS/y-orac-self-host-relay/releases/latest/download/y-orac-self-host-relay-macos-x86_64.tar.gz) | [tar.gz](https://github.com/ChocoLZS/y-orac-self-host-relay/releases/latest/download/y-orac-self-host-relay-macos-arm64.tar.gz) |

[SHA256SUMS](https://github.com/ChocoLZS/y-orac-self-host-relay/releases/latest/download/SHA256SUMS) · [所有版本](https://github.com/ChocoLZS/y-orac-self-host-relay/releases)

Linux 解压后运行 `./y-orac-self-host-relay ./relay.toml`。用支持 WebSocket 的 HTTP Server 提供 HTTPS，转发到 127.0.0.1:17689。设备密钥包含在 URL 中，请关闭请求路径日志。完整的校验、启动与反代示例见 [服务端部署指南](https://github.com/ChocoLZS/y-orac-self-host-relay/blob/main/README.zh-CN.md)。

## 3. 注册和配对

在插件填入 HTTPS 根地址，例如 `https://orca.example.com`、该电脑对应的注册令牌，以及本地 Orca WebSocket 端口（通常为 6768）。点击 **注册并启动**。等到显示 **已连接**。

| 控制端 | 在被控端生成邀请 | 在控制端连接 |
| --- | --- | --- |
| 手机 | 手机 → 生成二维码和链接 | 在 Orca Mobile 的 Pair 页面扫码，或粘贴复制的链接 |
| 电脑 | 电脑 → 生成电脑访问链接 | 在 Settings → Remote Orca Servers → Add Server 粘贴链接 |

两台电脑互控时，A、B 都要注册主机。A 将自己的电脑访问链接交给 B，B 再生成自己的链接交给 A。两个方向可分别撤销。可选设备备注只保存在被控端。

首次网络配对可能让 Orca 开启局域网监听。保持防火墙入站限制，无需向公网开放 6768。二维码和链接五分钟后从面板隐藏，隐藏不会撤销权限，重新生成会替换待使用的邀请。切换服务器后要重新配对。

撤销时在插件面板点击 **刷新 → 撤销**，再到 Orca 移除该设备的授权。重启 Orca 后打开面板，确认主机已连接。

## 开发和发版

使用 Node.js 26 和本机 Orca CLI。测试默认使用相邻 y-orac-self-host-relay 仓库的 release 构建，也可以用 RELAY_BIN 指向下载后解压的服务端程序。

~~~sh
npm ci
orca plugin types .
npm run typecheck
npm test
npm run build
~~~

[发版流程](https://github.com/ChocoLZS/y-orac-self-host-relay-plugin/blob/main/RELEASING.md) · [GitHub Actions](https://github.com/ChocoLZS/y-orac-self-host-relay-plugin/actions) · [社区上架规则](https://orca.dev/plugins/add/)

MIT 许可。配对辅助代码和二维码渲染参考 [Cloudflare Relay](https://github.com/truongthanhquan/orca-cloudflare-relay-plugin) · [License](LICENSE.upstream) · [QR library](vendor/README.md) · [Diagram inspiration](https://github.com/JonesZeng/orca-relay)