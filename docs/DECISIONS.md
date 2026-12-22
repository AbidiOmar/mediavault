# Decisions

Why things are the way they are. Change one only knowing the reason.

- **Standard library only on the server.** Nothing to install or update, and nothing to break between builds.
- **No database.** The library is plain JSON and log files in one folder, so a backup is a file copy and a restore is a file copy.
- **Containers get CPU and memory ceilings.** A runaway job must never starve the rest of the machine. With the AI service, the chat model gets the graphics card and meaning search runs on the processor, so the two models never push each other out of memory.
- **Restore matches by id, never by title.** Two titles can share a name (a book and its game).
- **The server restores backups, not the browser.** It can put back every part of the export in one safe step.
- **Damaged state files stop the server.** An empty copy would be overwritten by the next save, losing the original for good.
- **Unconfirmed edits live on the device.** Phones close apps without warning; a queue in memory is not enough.
- **The app opens from its saved copy.** After a phone restart the VPN may not be up; waiting for the server meant seconds of blank screen.
- **Notification buttons are signed.** Each is bound to one title, one action and the title's last change, expires in 48 hours and works once.
- **Alerts only 08:00 to 20:00 UTC, once each.** No night pings, no repeats. Only the two warnings are on by default.
- **Fonts are Latin-only and self-hosted.** Japanese and Korean use the device's own fonts, which keeps the download small.
- **Local AI, small models, switchable off.** Nothing leaves the machine; removing `OLLAMA_URL` removes the feature.
- **No splitting of `app.js`.** It would not make anything faster, and it adds risk.
