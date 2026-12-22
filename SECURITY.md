# Security

## What MediaVault is built to defend against

MediaVault is a personal tool with **no accounts and no login**. Its protection is the network it runs on: by default it listens on `127.0.0.1` only, and the intended way to reach it from other devices is a private network such as [Tailscale](https://tailscale.com).

Given that, it defends against:

- **Other websites driving it from your browser.** Every API call needs an `X-MV` header, which forces a browser pre-flight that the server never grants, and the `Host` must be on `ALLOWED_HOSTS` (which stops DNS rebinding). Optionally `ALLOWED_TS_USERS` restricts the API to named Tailscale logins.
- **Script injection.** Text from your library, imports and metadata providers is escaped before it is shown, and the Content-Security-Policy allows no inline scripts and no third-party scripts, fonts or frames.
- **Server-side request forgery.** The server only fetches from a fixed list of provider hosts, over https, with redirects re-checked and sizes capped. Cover images must be JPEG, PNG, WebP or GIF, and are never served as SVG.
- **Damage from a bad save.** Writes are atomic, edits are validated, and the server refuses to start on a damaged state file rather than overwrite it.
- **A compromised container.** It runs as a non-root user with a read-only filesystem, no Linux capabilities and memory and process limits.

## What it does **not** defend against

- **Anyone who can reach the port.** There is no authentication. If you expose MediaVault to the internet, port-forward it, or use a public tunnel (such as Tailscale Funnel) without putting a login in front of it, anyone can read, change or delete your library, spend your provider API keys and, if you enabled it, keep your AI model busy. **Don't.** If you need access from outside your own network, use a VPN or an authenticating reverse proxy.
- **Other people on the same private network**, unless you set `ALLOWED_TS_USERS` or otherwise restrict who may connect.
- **A malicious `.env` or compose file**, or a compromised host: those hold your keys.

## Reporting a vulnerability

Please report problems privately, not in a public issue: on GitHub use **Security, then Report a vulnerability** on this repository. Include what you found, how to reproduce it, and the version or commit. This is a hobby project run by one person, so I can't promise a timeline, but I will read it and say thanks.

## Hardening checklist for your own install

- Keep `MV_BIND=127.0.0.1` (the default).
- Set `ALLOWED_HOSTS` to the names you really use.
- Keep `.env` out of version control and readable only by you (`chmod 600 .env`).
- Pin the images you rely on by digest if you want reproducible builds.
- Back up `data/` (see `backup/README.md`) and test a restore.
