# Release archive

The heavy data files are not in git. They ship as one release asset.

- Asset: rastro-mins-archive.tar.gz
- sha256: 99c777c59514feb1b62d519e2a9da1bc423f09d2d32da4728480495fcdc0ea71
- Files: 42969
- Bytes before compression: 619902097

What is inside: the model response cache mins/raw (except what the contest replays need), the runs of versions 0.2 to 1.0, and anything rights.json marks release-archive.

To restore: put the tar.gz in release/, then run

    node scripts/fetch-archive.mjs
