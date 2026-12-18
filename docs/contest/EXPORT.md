# Export and publication (T15)

How to turn the private clean copy into the public repository. The copy lives in `C:/Github/Rastro-contest` and has no remote. Alan runs these commands; the agent never does.

## 1. Before publishing (once, on the copy)

```powershell
cd C:/Github/Rastro-contest
git status --short          # must print nothing
git log --oneline           # the copy's own history, starting at "Initial commit: Rastro (clean export for #BuiltWithSavant)"
git ls-files | Measure-Object -Line   # file count
```

The heavy data is **not** in git. It is one release asset in `release/`:

```powershell
Get-FileHash release/rastro-mins-archive.tar.gz -Algorithm SHA256   # must equal release/SHA256SUMS.txt
```

A reader who needs the cache restores it with `node scripts/fetch-archive.mjs` after downloading the asset.

## 2. Create the public repository (new repo, no old history)

```powershell
# Empty repository: no README, no .gitignore, no licence (the copy brings its own).
gh repo create SeratielOrr/Rastro-contest --public --description "Rastro: a playable audit of a product claim, built with SubQ Savant"

cd C:/Github/Rastro-contest
git remote add origin https://github.com/SeratielOrr/Rastro-contest.git
git push -u origin main
```

Without `gh`: create the repository on github.com (public, no initial files), then run the last three lines.

## 3. Upload the data archive as a release asset

```powershell
gh release create data-v1 --title "Data archive" --notes-file release/ARCHIVE.md --target main release/rastro-mins-archive.tar.gz release/SHA256SUMS.txt
```

## 4. Checklist: verify the public link while logged out

Open the repository URL in a private window (or `curl -s https://api.github.com/repos/SeratielOrr/Rastro-contest | Select-String '"private"' → false`) and check:

- [ ] The repository is public and opens without an account.
- [ ] The default branch is `main` with no old history.
- [ ] README renders in English, the hero image and links resolve.
- [ ] `LICENSE` (MIT) and `THIRD_PARTY.md` are visible.
- [ ] The "Releases" page has `data-v1` with `rastro-mins-archive.tar.gz`.
- [ ] The `release/SHA256SUMS.txt` in the repo equals the asset's sha256.
- [ ] Clone into an empty folder and run the short path:
      `git clone <URL> C:\tmp\rastro-publico; cd C:\tmp\rastro-publico\rastro-app; npm ci --ignore-scripts; npm start`
- [ ] `http://127.0.0.1:4179/start` renders a report in Replay mode with no model key.
- [ ] Search the public page for the internal marks (none should appear): the coordinator name, `msg_`, `orca_session`, `C:\Users`.
