# Offsite backup of data/

The server already keeps 30 daily snapshots of `library.json` in `data/backups`, but those sit on the same disk.
This adds a nightly encrypted copy of the whole `data/` folder (library, covers, history, settings) somewhere else.

## Option A: restic (recommended, keeps history)

1. `sudo apt install restic`
2. Copy the files to the server (adjust the folder if yours differs): `~/mediavault/backup/`
3. `cp backup.env.example ~/.config/mediavault-backup.env && chmod 600 ~/.config/mediavault-backup.env`, then edit `DATA_DIR` and `RESTIC_REPOSITORY`.
4. Create the password once and store a copy in your password manager. Without it the backup cannot be restored:
   `openssl rand -base64 32 > ~/.config/mediavault-restic.pass && chmod 600 ~/.config/mediavault-restic.pass`
5. Test by hand: `./mv-backup.sh`, then `./mv-restore-test.sh` (it should print the entry count).
6. Schedule it:
   ```
   sudo cp mediavault-backup.service mediavault-backup.timer /etc/systemd/system/
   sudo systemctl daemon-reload && sudo systemctl enable --now mediavault-backup.timer
   systemctl list-timers mediavault-backup.timer
   ```
   Edit the `ExecStart` path in the .service file and add `User=youruser` if your files live elsewhere or `data/` needs it.

The Backup page in the app shows when the last run finished and warns after 3 days. That relies on the script being able to
write `data/offsite-status.json`; if the data folder is owned by root (Docker), run the timer as root or `chmod` the folder.

## Option B: Syncthing

Share `data/` to your other machine as **Send Only** here and **Receive Only** there, and turn on *Staggered File Versioning*
on the receiving side. Syncthing mirrors deletions, so without versioning it is a second copy, not a backup.
