# Line Count Report

_Generated: 2026-12-01 · Branch: `read-ts-clean` · Commit: `4b4a1c8`_

Scope: all git-tracked `.html`, `.scss`, `.ts` files (139 files), excluding `android/`. Excludes `node_modules/` and build output. Counts are raw lines (blank lines included).

## Totals

| Type | Files | Lines (all files) | Lines (app code only\*) |
|---|---:|---:|---:|
| TS | 87 | 430,085 | 15,527 |
| HTML | 25 | 2,968 | 2,968 |
| SCSS | 27 | 7,203 | 7,203 |
| **Total** | **139** | **440,256** | **25,698** |

\* "App code only" excludes the 15 data files in `src/assets/data/*.ts` (414,558 lines combined). `6.ts` alone is 249,127 lines; `1`, `2`, `3`, `4` and `13` are ~31K lines each. These appear to be Bible text data stored as TS modules, not hand-written code.

## Changes since previous report (`644add7`, 2026-11-30)

| | Before | After | Change |
|---|---:|---:|---:|
| `src/app/read/read.page.ts` | 2,657 | 1,521 | −1,136 |
| `src/app/core/bible-repository.service.ts` (new) | – | 178 | +178 |
| `src/app/services/audio-player.service.ts` (new) | – | 52 | +52 |
| `src/app/app.component.ts` | 1,960 | 2,000 | +40 |
| `src/app/services/network.service.ts` | 310 | 313 | +3 |
| `src/testing/page-testing.providers.ts` | 77 | 78 | +1 |
| **App code total** | **26,560** | **25,698** | **−862** |

- `read.page.ts` is 43% smaller. A new `bible-repository.service.ts` was added under `core/`.
- The previous report listed "Other" as 616 lines; its correct value was 517.

## By feature folder

| Folder | TS | HTML | SCSS | Total |
|---|---:|---:|---:|---:|
| app.component (root) | 2,000 | 733 | 121 | 2,854 |
| read | 1,546 | 225 | 829 | 2,600 |
| home | 1,124 | 388 | 680 | 2,192 |
| services | 2,020 | – | – | 2,020 |
| compare | 911 | 110 | 475 | 1,496 |
| readmarklist | 768 | 368 | 326 | 1,462 |
| settings | 749 | 150 | 475 | 1,374 |
| search | 641 | 135 | 594 | 1,370 |
| components | 465 | 166 | 386 | 1,017 |
| startup | 946 | 3 | 0 | 949 |
| getstarted | 599 | 18 | 99 | 716 |
| more | 539 | 83 | 72 | 694 |
| bible-topics | 491 | 66 | 116 | 673 |
| bookselector | 354 | 114 | 158 | 626 |
| life-event-detail | 305 | 45 | 107 | 457 |
| bible-topic-detail | 206 | 45 | 107 | 358 |
| addnotes | 263 | 22 | 64 | 349 |
| providers/authservice | 260 | – | – | 260 |
| setdefaultbible | 151 | 40 | 48 | 239 |
| life-events | 90 | 38 | 90 | 218 |
| startup-default-bible | 135 | 42 | 11 | 188 |
| shared | 51 | 24 | 92 | 167 |
| more-private-policy | 77 | 68 | 11 | 156 |
| tabslink | 85 | 26 | 24 | 135 |
| startup-language | 55 | 19 | 0 | 74 |
| Global files (`index.html`, `global.scss`, `theme/variables.scss`, `theme/legacy-global.scss`) | – | 40 | 2,318 | 2,358 |
| Other (configs, routes, env, tests, core) | 696 | – | – | 696 |

## Largest hand-written files

1. `src/app/app.component.ts`: 2,000 lines
2. `src/app/read/read.page.ts`: 1,521 lines
3. `src/theme/legacy-global.scss`: 1,304 lines (legacy global styles moved out of `index.html`)
4. `src/app/home/home.page.ts`: 1,094 lines
5. `src/app/startup/startup.page.ts`: 914 lines

## Regenerating

Run from the repo root in Git Bash:

```bash
git ls-files '*.html' '*.scss' '*.ts' | grep -v '^android/' \
  | while read f; do echo "$(wc -l < "$f") ${f##*.} $f"; done > counts.txt
awk '{n[$2]++; l[$2]+=$1; T+=$1; C++} END{for(k in n) printf "%s files=%d lines=%d\n",k,n[k],l[k]; printf "TOTAL files=%d lines=%d\n",C,T}' counts.txt
```
