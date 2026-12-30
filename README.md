# Yet Another Self Host Relay · Orca Plugin

[English](README.md) · [Simplified Chinese](README.zh-CN.md)

**Reach your Orca desktop from your phone or another computer.**

[Open the Orca listing](https://orca.dev/plugins/chocolzs/y-orac-self-host-relay-plugin) ? [Set up your relay](https://github.com/ChocoLZS/y-orac-self-host-relay)

Install the plugin only on the computer you want to reach. Scan a QR code with Orca Mobile or paste a pairing link on another desktop. See connected devices, rename them and revoke relay access from the host sidebar.

![Client and desktop connect outbound to the HTTP server on your VPS](assets/architecture.svg)

Both devices connect outbound to your VPS over WSS. Orca encrypts the session end to end. No VPN, Cloudflare account or extra tunnel software required.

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

## 2. Connect to a relay

You need access to a [compatible relay](https://github.com/ChocoLZS/y-orac-self-host-relay). The panel follows Orca's interface language and supports English, Simplified Chinese and Traditional Chinese.

1. In **Y Self Host Relay** on the host computer, enter the HTTPS URL from your relay administrator and click **Connect**.
2. If prompted on first use, enter the **registration token** from the administrator and click **Register and connect**. This authorizes the host computer to use the relay. Keep the token private.
3. Once the panel shows **Connected**, create a pairing invitation. On later connections the plugin reuses its saved host key. Orca manages the local listener and the plugin reads its address from the active Orca profile.

**Automatic connection** — When Orca loads the plugin, it reconnects to your last enabled relay. If the connection drops, retries start after one second and back off to every 30 seconds. **Stop relay** turns off retries and automatic connection until you select **Start** or connect again.

## 3. Pair and manage devices

| Client | Generate on the host | Connect on the client |
| --- | --- | --- |
| Phone | Phone → Create QR code and link | In Orca Mobile → Pair, scan the QR code or paste the link. |
| Desktop | Desktop → Create desktop link | In Settings → Remote Orca Servers → Add Server, paste the link. |

For mutual access, exchange separate desktop invitations. Each new invitation replaces the unused one of the same type. The panel hides links after five minutes. Hiding them does not revoke access. First pairing may enable LAN listening. Keep inbound firewall rules restrictive.

- **Rename** a device in **Relay devices**. Save a local name or leave it blank to restore the default. This keeps the device key and connection intact.
- **Revoke** the key in **Relay devices** to disconnect it. To remove Orca access as well, remove the device in Orca.

## How the relay works

1. The TypeScript worker registers its host, keeps the key in Orca secrets and opens an outbound control socket.
2. The host generates a separate device key for each invitation. The local Orca CLI issues a mobile or runtime link containing the WSS endpoint.
3. When a client connects, the VPS checks its relay key and asks the host for a dedicated data connection.
4. The bridge checks for a direct v2 hello before connecting to Orca on loopback. Orca authenticates and encrypts the session. The HTTP server sees the device token in the request path. Disable URL logging.

## Status and scope

The plugin supports mobile pairing and two-way **Orca Runtime** access. Two-way access requires two independent grants. No desktop automation grant is requested. A runtime client can still open terminals. The relay implements the relevant protocol 3 routes of the Cloudflare Relay plugin. It provides neither Orca Cloud login nor push delivery.

Two Windows runtimes paired in both directions over a loopback relay. A Windows plugin also registered and kept a WSS control connection to a Linux VPS through an HTTPS reverse proxy. Physical phone pairing, end-to-end sessions over public WSS and Linux desktop installation still need testing.

## Development and releases

Use Node.js 26 and the local Orca CLI. Integration tests default to the release build in the adjacent y-orac-self-host-relay checkout. To test with a downloaded binary, set RELAY_BIN to its absolute path.

The integration test opens 21 sessions from one IP and checks that the first still receives updates. For a server built from the v1.0.0 or v1.0.1 tag, set `RELAY_TEST_LEGACY_LIMITS=1` to test three sessions within the old IP limit.

~~~sh
npm ci
orca plugin types .
npm run typecheck
npm test
npm run build
~~~

[Release guide](https://github.com/ChocoLZS/y-orac-self-host-relay-plugin/blob/main/RELEASING.md) · [GitHub Actions](https://github.com/ChocoLZS/y-orac-self-host-relay-plugin/actions) · [Community listing guidelines](https://orca.dev/plugins/add/)

MIT. Pairing helpers and QR rendering adapted from [Cloudflare Relay](https://github.com/truongthanhquan/orca-cloudflare-relay-plugin) · [License](LICENSE.upstream) · [QR library](vendor/README.md) · [Diagram inspiration](https://github.com/JonesZeng/orca-relay)
