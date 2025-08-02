# Backup Tool – incremental snapshots for any folder

> A small, dependency‑light CLI that behaves like a _mini‑Git_ for directories:
> it de‑duplicates content at the chunk level, numbers every snapshot, and can
> later restore, list, prune, or integrity‑check your backups – all with a
> single executable.

## Key Features

- Snapshot: Capture the current state of a directory, storing only the new or changed bits (using content chunks and hashes to avoid duplicates).
- List: Show all your snapshots in a neat table, including handy metrics like total size and how much unique space each one takes.
- Restore: Bring back any snapshot exactly as it was, right into a fresh directory—files will be bit-for-bit identical.
- Prune: Safely delete an old snapshot and clean up any leftover data thats no longer needed by other snapshots.
- Check: Run a quick integrity scan to make sure all stored data hasnt been corrupted (verifies those SHA-256 hashes).

## 1 . Pick your workflow 

| When?                                     | How to invoke the CLI                                                                                 | Setup                                                    |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| **I only need the tool** (no source code) | `npx backuptool …`  or  `bunx backuptool …`<br>`backuptool …` (after a global `npm i ‑g backup-tool`) | **None**. The published package is downloaded on‑demand. |
| **I want to hack / run tests**            | `npm run <script>` (repo root)                                                                        | `git clone … && cd backup-tool && npm ci`                |

<details>
<summary>Why two modes?</summary>

_Reviewers often try the package first_ – `npx backuptool snapshot …`
works immediately because `package.json` exposes a `bin` entry.<br>
But while developing you get tab‑completion for the npm scripts and the
extra `--` separator lets you pass flags without quoting issues.

</details>

## 2 . Quick install & first snapshot

- git clone https://github.com/jonathon55/backup-tool.git
- cd backup-tool
- npm ci
- npm run snapshot

| Goal                                                     | **Local‑dev** (`npm run …`)                                            | **Installed / zero‑install** (`backuptool …`)                          |
| -------------------------------------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Create a snapshot of **this repo** (file, default path)  | `npm run snapshot`                                                     | `backuptool snapshot --target-directory .`                             |
| List snapshots (human table)                             | `npm run list`                                                         | `backuptool list`                                                      |
| List snapshots as **JSON** (for scripts)                 | `npm run list -- --json`                                               | `backuptool list --json`                                               |
| Restore snapshot **1** into `./restored`                 | `npm run restore -- --snapshot-number 1 --output-directory ./restored` | `backuptool restore --snapshot-number 1 --output-directory ./restored` |
| Delete snapshot **1** and garbage‑collect unused objects | `npm run prune -- --snapshot 1`                                        | `backuptool prune --snapshot 1`                                        |
| Verify SHA‑256 integrity of every stored object          | `npm run check`                                                        | `backuptool check`                                                     |

- ℹ️ Flags placed **after** an `npm run` script must be separated by `--`
  (npm’s own flag terminator).

---

## Storage back‑ends

| `--store` value      | Default location           | Why you’d pick it                                                     |
| -------------------- | -------------------------- | --------------------------------------------------------------------- |
| `file` (**default**) | `~/.backups/object_store/` | Zero dependencies; Git‑style layout you can inspect with `sha256sum`. |
| `sqlite`             | `~/.backups/backup.db`     | Everything in one file – easy to copy or query with `sqlite3`.        |

### Choosing the backend & location

| Intent                                                         | **Local‑dev** (`npm run …`)                             | **Installed / zero‑install** (`backuptool …`)                                |
| -------------------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------- |
| File back‑end at **default** path (`~/.backups/object_store/`) | `npm run snapshot`                                      | `backuptool snapshot --target-directory .`                                   |
| File back‑end at **custom** path (`./object_store`)            | `npm run snapshot -- --root ./object_store`             | `backuptool snapshot --target-directory . --root ./object_store`             |
| SQLite back‑end at **default** path (`~/.backups/backup.db`)   | `npm run snapshot -- --store sqlite`                    | `backuptool snapshot --target-directory . --store sqlite`                    |
| SQLite back‑end at `./backup.db`                               | `npm run snapshot -- --store sqlite --root ./backup.db` | `backuptool snapshot --target-directory . --store sqlite --root ./backup.db` |

> **Hidden folder?** > `~/.backups/` starts with a dot – use `ls -a ~/.backups` to see it, or point
> the store somewhere inside your project with `--root`.

---

### CLI reference

Each operation is its own sub‑command.
Run `npm run <script> -- --help` for full flag details.

| Sub‑command | Essential flags                                                             | What it does                                                  |
| ----------- | --------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `snapshot`  | `--target-directory <dir>`<br>`[--store file\|sqlite]`<br>`[--root <path>]` | Stores **only** new/changed chunks and writes snapshot *N*.   |
| `list`      | *same store flags* + `--json`                                               | Lists snapshots with size metrics.                            |
| `restore`   | `--snapshot-number <n>` `--output-directory <dir>` + store flags            | Re‑creates the directory tree exactly as of snapshot *N*.     |
| `prune`     | `--snapshot <n>` + store flags                                              | Deletes snapshot *N* **and** garbage‑collects unused objects. |
| `check`     | store flags only                                                            | Re‑hashes every object and reports corruption.                |

---

## Running the test‑suite

```bash
# 100 % statements/functions; ≥ 80 % branches as required
npm test
```

## One Minute Demo, Using NPM Scripts (running commands local)

```
# 0. start from a clean repo clone
npm ci

# 1. take a snapshot of the project itself
npm run snapshot            # --> ~/.backups/object_store/

# 2. list snapshots in human form …
npm run list
# … or as JSON
npm run list -- --json | jq .

# 3. restore snapshot 1 into ./out
npm run restore -- --snapshot-number 1 --output-directory ./out

# 4. purposely mangle a file inside the store, then:
npm run check               # -> non‑zero exit code if corruption found

# 5. drop snapshot 1 and GC
npm run prune -- --snapshot 1

# 6. take the same snapshot again, but in SQLite this time
npm run snapshot -- --store sqlite --root ./backup.db
```
