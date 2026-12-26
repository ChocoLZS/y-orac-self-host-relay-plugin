# Y Self Host Relay · Orca Plugin

[English](README.md) · [简体中文](README.zh-CN.md)

> Connect Orca Mobile or another Orca Desktop through your own Rust relay.

Install a TypeScript plugin on each desktop you want to reach. Clients use the stock Orca app. Both sides dial out over WSS, with no VPN, Cloudflare account, workerd or local tunnel executable.

## 1. Recommended installation

Use Orca Desktop 1.4.248 or newer on each computer you want to reach. A phone or desktop used only as a controller needs no plugin.

1. Open the [Orca community listing](https://orca.dev/plugins/chocolzs/y-orac-self-host-relay-plugin) and click **Open in Orca**.
2. Verify **Y Self Host Relay** by `chocolzs`. The directory labels it **Community · unreviewed**.
3. Review full access and the fingerprint before installing and enabling it. Open **Y Self Host Relay** in the sidebar.

You can also use the built-in community catalog from the CLI. Review the first prompt and run the approval command it prints. On Linux use `orca-ide` and unlock your OS keyring.

~~~sh
orca plugin install chocolzs.y-orac-self-host-relay --catalog community
~~~

If your catalog has not synced, open **Settings → Plugins → Add plugin → From a Git URL…**, paste the address below and choose **Install**. Orca selects the latest release tag. Use just one installation method.

~~~text
https://github.com/ChocoLZS/y-orac-self-host-relay-plugin
~~~

**Access and data**  This trusted worker runs as your OS user, invokes the local Orca CLI to issue invitations and connects to Orca on loopback and your chosen relay. Host settings and device labels use plugin storage. The host key uses Orca secrets. Desktop invitations allow terminal access. Share them privately.

<details>
<summary>Install from a ZIP when Git is unavailable</summary>

Download the [plugin ZIP](https://github.com/ChocoLZS/y-orac-self-host-relay-plugin/releases/latest/download/y-orac-self-host-relay-plugin.zip) and [SHA256SUMS](https://github.com/ChocoLZS/y-orac-self-host-relay-plugin/releases/latest/download/SHA256SUMS). Verify the download, then extract it to its own directory. Run these commands beside orca-plugin.json. Orca Desktop 1.4.248+ loads the TypeScript files directly.

~~~sh
orca plugin validate .
orca plugin install .
~~~

On Linux use orca-ide and unlock your OS keyring. This trusted worker invokes the local Orca CLI as your OS user. Review the requested access and fingerprint, then use the approval command shown by Orca.

</details>

## How it works at a glance

![Client and desktop connect outbound to the HTTP server on your VPS](assets/architecture.svg)

1. The TypeScript worker registers its host, keeps the key in Orca secrets and opens an outbound control socket.
2. The host generates a separate device key for each invitation. The local Orca CLI issues a mobile or runtime link containing the WSS endpoint.
3. When a client connects, the VPS checks its relay key and asks the host for a dedicated data connection.
4. The bridge checks for a direct v2 hello before connecting to Orca on loopback. Orca authenticates and encrypts the session. The HTTP server sees the device token in the request path. Disable URL logging.

## Status and scope

The plugin supports mobile pairing and two-way **Orca Runtime** access. Two-way access requires two independent grants. No desktop automation grant is requested. A runtime client can still open terminals. The relay implements the relevant protocol 3 routes of the Cloudflare Relay plugin. It provides neither Orca Cloud login nor push delivery.

Two Windows runtimes paired in both directions over a loopback relay. A Windows plugin also registered and kept a WSS control connection to a Linux VPS through an HTTPS reverse proxy. Physical phone pairing, end-to-end sessions over public WSS and Linux desktop installation still need testing.

## 2. Download a self-hosted server binary

On a Linux VPS with systemd 249+, use the [one-line installer](https://github.com/ChocoLZS/y-orac-self-host-relay#quick-install-on-linux-recommended). It creates the configuration and starts the service. Enter a token from /etc/y-orac-self-host-relay/relay.toml in the plugin and keep that file private.

For manual deployment, download the archive for the VPS below. In **Y Self Host Relay → 连接服务器 → 首次部署服务端 → 生成配置**, generate a private relay.toml. For an existing deployment, append one independent token per additional desktop.

| Platform | x86_64 | ARM64 |
| --- | --- | --- |
| Linux (musl) | [tar.gz](https://github.com/ChocoLZS/y-orac-self-host-relay/releases/latest/download/y-orac-self-host-relay-linux-x86_64.tar.gz) | [tar.gz](https://github.com/ChocoLZS/y-orac-self-host-relay/releases/latest/download/y-orac-self-host-relay-linux-arm64.tar.gz) |
| Windows | [ZIP](https://github.com/ChocoLZS/y-orac-self-host-relay/releases/latest/download/y-orac-self-host-relay-windows-x86_64.zip) | — |
| macOS | [tar.gz](https://github.com/ChocoLZS/y-orac-self-host-relay/releases/latest/download/y-orac-self-host-relay-macos-x86_64.tar.gz) | [tar.gz](https://github.com/ChocoLZS/y-orac-self-host-relay/releases/latest/download/y-orac-self-host-relay-macos-arm64.tar.gz) |

[SHA256SUMS](https://github.com/ChocoLZS/y-orac-self-host-relay/releases/latest/download/SHA256SUMS) · [All releases](https://github.com/ChocoLZS/y-orac-self-host-relay/releases)

Extract the Linux archive and run `./y-orac-self-host-relay ./relay.toml`. Put an HTTPS server with WebSocket support in front of 127.0.0.1:17689. Disable URL logging because device credentials appear in the request path. The [server guide](https://github.com/ChocoLZS/y-orac-self-host-relay) covers verification, deployment and reverse proxy setup.

## 3. Pair

Enter the HTTPS origin, registration token and local Orca port (usually 6768). Click **注册并启动**, then wait for **已连接**.

| Client | Generate on the host | Connect on the client |
| --- | --- | --- |
| Phone | 手机 → 生成二维码和链接 | In Orca Mobile → Pair, scan or paste the copied link. |
| Desktop | 电脑 → 生成电脑访问链接 | In Settings → Remote Orca Servers → Add Server, paste the access link. |

For mutual access, repeat in the opposite direction using the other host's own runtime link. Keep links private. The panel hides them after five minutes. Hiding does not revoke access. Orca may enable LAN listening on first pairing. Keep the firewall closed to unsolicited inbound connections.

Click **刷新 → 撤销** to revoke the device key, then remove the device authorization in Orca. After restarting Orca, open the panel to confirm that the host is connected.

## Development and releases

Use Node.js 26 and the local Orca CLI. Integration tests default to the release build in the adjacent y-orac-self-host-relay checkout. To test with a downloaded binary, set RELAY_BIN to its absolute path.

~~~sh
npm ci
orca plugin types .
npm run typecheck
npm test
npm run build
~~~

[Release guide](https://github.com/ChocoLZS/y-orac-self-host-relay-plugin/blob/main/RELEASING.md) · [GitHub Actions](https://github.com/ChocoLZS/y-orac-self-host-relay-plugin/actions) · [Community listing guidelines](https://orca.dev/plugins/add/)

MIT. Pairing helpers and QR rendering adapted from [Cloudflare Relay](https://github.com/truongthanhquan/orca-cloudflare-relay-plugin) · [License](LICENSE.upstream) · [QR library](vendor/README.md) · [Diagram inspiration](https://github.com/JonesZeng/orca-relay)