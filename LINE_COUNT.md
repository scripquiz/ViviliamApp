# Line Count Report

_Generated: 2026-11-30 · Branch: `dark-mode` · Commit: `644add7`_

Scope: all git-tracked `.html`, `.scss`, `.ts` files (137 files), excluding `android/`. Excludes `node_modules/` and build output. Counts are raw lines (blank lines included).

## Totals

| Type | Files | Lines (all files) | Lines (app code only\*) |
|---|---:|---:|---:|
| TS | 85 | 430,947 | 16,389 |
| HTML | 25 | 2,968 | 2,968 |
| SCSS | 27 | 7,203 | 7,203 |
| **Total** | **137** | **441,118** | **26,560** |

\* "App code only" excludes the 15 data files in `src/assets/data/*.ts` (414,558 lines combined). `6.ts` alone is 249,127 lines; `1`, `2`, `3`, `4` and `13` are ~31K lines each. These appear to be Bible text data stored as TS modules, not hand-written code.

## Changes since previous report (`2710643`, 2026-11-29)

| | Before | After | Change |
|---|---:|---:|---:|
| `src/index.html` | 2,328 | 40 | −2,288 |
| `src/global.scss` | 811 | 802 | −9 |
| `src/theme/legacy-global.scss` (new) | – | 1,304 | +1,304 |
| **App code total** | **27,553** | **26,560** | **−993** |

- Inline CSS moved out of `index.html` into `src/theme/legacy-global.scss`. That file was then consolidated, and the unused CSS was removed.
- Unused selectors were removed from `global.scss`, and dark-mode rules were added for the verse-options drawer.

## By feature folder

| Folder | TS | HTML | SCSS | Total |
|---|---:|---:|---:|---:|
| read | 2,682 | 225 | 829 | 3,736 |
| app.component (root) | 1,960 | 733 | 121 | 2,814 |
| home | 1,124 | 388 | 680 | 2,192 |
| services | 1,965 | – | – | 1,965 |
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
| Other (configs, routes, env, tests, core) | 616 | – | – | 616 |

## Largest hand-written files

1. `src/app/read/read.page.ts`: 2,657 lines
2. `src/app/app.component.ts`: 1,960 lines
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
