# Releasing and looking after the repository

## Making a release

A release is a version tag. Pushing the tag runs `.github/workflows/release.yml`, which tests the code, builds the Docker image for Intel/AMD and ARM, publishes it to the GitHub Container Registry, and creates the GitHub release.

1. Make sure `main` is green: the `tests` check on the latest commit, and CodeQL with no open alerts.
2. Update `docs/CHANGELOG.md`, and write the release notes in `docs/release-notes/vX.Y.Z.md` (the workflow uses that file as the release text; without it GitHub generates notes from the commits).
3. Tag and push the tag:
   ```sh
   git tag -a v0.1.0 -m "MediaVault 0.1.0"
   git push github v0.1.0
   ```
4. Watch the run under Actions. It publishes `ghcr.io/abidiomar/mediavault` with the tags `0.1.0`, `0.1` and `latest`.
5. **First release only:** GitHub makes a newly published package private. Open the repository, then Packages on the right, then the package, then Package settings, and set the visibility to **Public**. Otherwise `docker pull` fails for everyone else. Check it from a machine that is not logged in: `docker pull ghcr.io/abidiomar/mediavault:0.1.0`.
6. Version numbers: use `0.x` while things can still change, and bump the minor number for a feature (0.2.0) and the patch number for a fix (0.1.1). Never move or reuse a tag. If a release is bad, publish the next one.

Rolling back a user: `MV_VERSION=0.1.0` in their `.env`, then `docker compose -f docker-compose.image.yml up -d`.

## Repository settings checklist

Under **Settings** on GitHub:

- **Code security**: turn on Dependency graph, Dependabot alerts, Dependabot security updates, **Secret scanning**, **Push protection** (it refuses a push that contains a key) and **Private vulnerability reporting** (the link SECURITY.md points to). CodeQL is already running.
- **Rules, then Rulesets**: add one for `main` that requires a pull request or at least blocks force-pushes and deletion, and requires the status check named `test` to pass. Leave `browser` out until it has been green once.
- **General**: add a description and topics, and set the social preview image if you have one. Under Pull Requests, allow squash merging.
- **Actions, then General**: set the default workflow permissions to read-only (the workflows ask for what they need).
- **Dependabot** opens pull requests weekly for the GitHub Actions and the Dockerfile's base image. Read each one, let CI run, and merge.

## When something is reported

- Security reports arrive privately (Security, then Advisories). Fix them on a private branch if you can, release, then publish the advisory.
- For CodeQL alerts: read the code first. If an alert is a false positive, dismiss it with a reason; `docs/AUDIT.md` has examples.
