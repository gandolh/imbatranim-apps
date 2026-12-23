# Task 39: A browser's bookmarks import whole

**Depends on:** none.

**Builder:** Sonnet: one cleaner, two checks to remove and their tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 by the third improvements sweep over the estate's repos. The fault was run in a copy before filing: a
test that parses a made-up export and hands it to the store. The window was not driven. Line numbers are from that day.

## Context

One bookmark can stop a whole import. A browser's export with 200 ordinary bookmarks imports. The same file with one
more bookmark imports nothing when that bookmark has:

- a title over 300 characters ("A title is at most 300 characters");
- no title and an address over 300 characters, because the address becomes the title (the same message);
- an address over 2,048 characters ("A bookmark is an http:// or https:// URL").

A file with 501 bookmarks in one folder imports nothing either ("An import holds at most 500 items in one folder").

`accessories/apps/bookmarks/src/store/bookmarkOps.ts:159-196` (`importTree`) checks every folder and bookmark and
throws at the first one it refuses, so nothing is added. `accessories/apps/bookmarks/src/netscape.ts:79-134`
(`parseNetscape`) is the import's cleaner: it already skips an address that isn't a web address and counts it, and
flattens folders nested deeper than 20 and counts them. It doesn't look at lengths.

The limit of 500 exists only in `importTree` (lines 166 and 171-173). Nothing stops a folder from growing past 500 by
hand, and no page of the wiki gives the limit a reason. The file is one JSON document either way.

What the window says when the store refuses was read, not tried: `Bookmarks.tsx:415-425` answers every error of an
import with "Could not read that file. It does not look like a bookmarks export.", which is untrue for a file that was
read and then refused.

The owner decided on 2026-12-23: the limit of 500 in one folder doesn't apply to imports.

## Decisions

All settled. None is open.

- **The cleaner does the cleaning, and the store keeps its checks.** `parseNetscape` hands over only what `importTree`
  accepts. `checkTitle`, `checkName` and `checkUrl` stay as they are, because `importTree` guards the store for every
  caller.
- **A title over 300 characters is cut to 299 and gets "…" at the end.** The same for a title that is the address of
  an untitled bookmark. If the cut would end on the first half of a pair (a code unit from 0xD800 to 0xDBFF), that half
  goes too. The address itself is never cut.
- **A folder name over 200 characters is cut to 199 and gets "…".** `checkName` refuses it today in the same way; that
  was read, not run.
- **An address over 2,048 characters is skipped and counted with the other skipped ones.** A cut address would lead
  somewhere else. `usableUrl` (`netscape.ts:25-37`) learns the limit from `MAX_URL_LENGTH` in
  `accessories/apps/bookmarks/src/store/bookmarkUrl.ts:3`.
- **Both checks against 500 leave `importTree`, and `MAX_SIBLINGS` with them.** The limit on depth stays
  (`MAX_DEPTH`, `netscape.ts:23`).
- **The message tells what was done.** `describeImport` gets a count of shortened titles and names:
  - skipped: "3 skipped (not a web address, or too long)."
  - shortened: "2 long names shortened." and "1 long name shortened."
  - the order: imported, skipped, shortened, flattened.
- **The catch in `Bookmarks.tsx` isn't changed.** After this task a parsed file can no longer be refused for a length
  or a count, so the untrue sentence has no way to show for these cases. A message of its own for a refused import is
  another idea.
- **A very large folder is measured, not tuned.** The acceptance opens a folder of 2,000 imported bookmarks once and
  writes the time down. Making a long list faster is not in this task.

## Files you OWN

- `accessories/apps/bookmarks/src/netscape.ts`, `accessories/apps/bookmarks/src/netscape.test.ts`
- `accessories/apps/bookmarks/src/store/bookmarkOps.ts` (only `importTree` and `MAX_SIBLINGS`),
  `accessories/apps/bookmarks/src/store/bookmarkStore.test.ts`
- `accessories/apps/bookmarks/src/Bookmarks.tsx` (only the call of `describeImport`, lines 408-414)

## Files you must NOT touch

- `accessories/apps/bookmarks/src/store/bookmarkUrl.ts`, `accessories/apps/bookmarks/src/tree.ts`,
  `accessories/apps/bookmarks/src/store/bookmarkFiles.ts`
- `checkTitle`, `checkName` and `checkUrl` in `bookmarkOps.ts`

## What to do

1. In `netscape.test.ts` add the cases and see them fail. Each builds an export of one folder with 200 ordinary
   bookmarks plus the odd one, parses it, and gives the folders to `importTree` with an empty store:
   - a title of 320 characters: 201 bookmarks, the odd title is 300 long and ends in "…", `shortened` is 1;
   - no title and an address of 350 characters: 201 bookmarks, the title is 300 long, the address is whole;
   - an address of 5,000 characters: 200 bookmarks, `skipped` is 1;
   - a folder name of 250 characters: the folder's name is 200 long and ends in "…", `shortened` is 1;
   - a title of 299 letters and one emoji that straddles the cut: the result holds no lone half;
   - one folder with 501 bookmarks: 501 bookmarks in one folder.
2. Change the two `describeImport` tests there to the new words, and add one with `shortened: 2`.
3. In `netscape.ts`: `ParseResult` gets `shortened: number`. `usableUrl` returns `null` for an address over
   `MAX_URL_LENGTH`. One small function cuts a title to `MAX_TITLE` and a name to `MAX_NAME` as decided above and
   counts each cut. `describeImport` takes `shortened` and writes the new sentences.
4. In `bookmarkOps.ts` remove the check at line 166, the check at lines 171-173 and the constant at line 15.
5. In `bookmarkStore.test.ts` add: `importTree` with one folder of 501 links gives `{ folders: 1, links: 501 }`. The
   test at line 120, a `javascript:` address still throws, stays.
6. In `Bookmarks.tsx` pass `shortened: parsed.shortened` to `describeImport`.

## Acceptance

- The six cases of step 1 pass, and so do the three `describeImport` tests.
- `importTree` still throws for a `javascript:` address and for a title of 301 characters given to it directly.
- In the running app, an export with 2,000 bookmarks in one folder is imported, the notice says "Imported 2000
  bookmarks in 1 folder.", and the folder opens. The outcome note gives the time from the click on the folder to the
  list being there.
- `npm run check` exits 0. Deploy step: the apps' release, the owner's.

## Outcome

Built 2026-12-23, in the commit whose subject ends in (brief 39). `parseNetscape` cuts long titles and folder names,
skips an address over 2,048 characters and counts both; `importTree` no longer stops at 500. A folder name is counted
when the folder is kept, so one flattened away is not.

Each file was imported in the app, in a harness page around it with a fake system handle, in headless Chromium. "Plain"
is one folder of 200 ordinary bookmarks; every other row adds to it.

| File | Imported | Skipped | Shortened |
| --- | --- | --- | --- |
| plain | 200 | 0 | 0 |
| a title of 320 | 201 | 0 | 1 |
| no title, an address of 350 | 201 | 0 | 1 |
| an address of 2,048 | 201 | 0 | 0 |
| an address of 2,049, and one of 5,000 | 200 | 1 | 0 |
| a folder name of 250 | 201 in 2 folders | 0 | 1 |
| a folder of 501 | 701 in 2 folders | 0 | 0 |
| all of them together | 711 in 3 folders | 2 | 9 |

No file had a folder nested deep enough to flatten. The notice for all of them together: "Imported 711 bookmarks in 3
folders. 2 skipped (not a web address, or too long). 9 long names shortened."

Where the cut falls inside something longer than one code unit:

- An emoji of one code point: removed whole, the title is 299 long. So is a half of a flag's first letter.
- A flag, cut between its two code points: the first letter stays alone.
- A letter with a combining mark: the letter stays and loses the mark.
- A family joined with zero-width joiners: a smaller family stays, or one person and a joiner with nothing after it.

The task decides only for pairs; the other three are left as they are.

**The folder of 2,000.** The notice says "Imported 2000 bookmarks in 1 folder." A new folder is already open, so it was
closed and clicked open. From the click to all 2,000 rows in the page: 3.5 s, and 4.8 s to the next frame, with React's
development build; 2.5 s and 3.4 s with the production one. One run each, on a busy laptop (load about 14).

Every new test but the direct 301-character one failed first; that one pins a check that stays. 15 rules were broken
once and caught. `MAX_NAME` and `MAX_TITLE` moved to `store/bookmarkLimits.ts`, because taking them from
`bookmarkOps.ts` made a cycle. The data-store model was run and synced, clean.

**Checks run:** `npm run check`, exit 0.
**Checks skipped:** a walk in the OS.
**Owner steps:** the apps' release.
