import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  Columns2,
  FileDiff,
  FolderGit2,
  GitCommitVertical,
  History,
  Pencil,
  Undo2,
} from "lucide-react";
import {
  Button,
  Checkbox,
  ScrollArea,
  cn,
  useConfirm,
  useFileDialog,
  useOpenIntent,
  usePrompt,
  useSystem,
} from "@imbatranim/ui";
import { useDataStore, inFolder } from "../../../../packages/shared/src/dataStore";
import {
  amendCommit,
  applyPatch,
  commit as apiCommit,
  createBranch,
  discardPaths,
  fetchBranches,
  fetchDiff,
  fetchHeadContent,
  fetchLastMessage,
  fetchLog,
  fetchStashes,
  fetchStatus,
  stagePaths,
  stashPop,
  stashPush,
  switchBranch,
  unstagePaths,
} from "./api/gitApi";
import { GIT_ROOTS } from "./types";
import type { BranchesResponse, GitCommit, GitStatusEntry, OpenRepo, RecentRepo, StashEntry } from "./types";
import { badgeCode, codeColor, codeLabel, partitionEntries } from "./lib/statusFormat";
import { errorMessage } from "./lib/errors";
import { filePath, gitPath } from "./lib/repoPath";
import { DiffView } from "./components/DiffView";
import { RecentRepos, RepoBar } from "./components/RepoBar";
import { StashDialog } from "./components/StashDialog";
import { forgotten, recentsStore, remembered } from "./recents";

type Selection = { path: string; staged: boolean } | null;
type RightTab = "diff" | "history";
type PhoneView = "list" | "detail";
type Shown = { repo: RecentRepo | null; load: number };
type LoadResult = { ok: true; top?: string } | { ok: false; isGone: boolean };

const isSameRepo = (a: RecentRepo | null, b: RecentRepo | null) => a?.root === b?.root && a?.path === b?.path;
const isSameFile = (a: Selection, b: Selection) => a?.path === b?.path && a?.staged === b?.staged;
const statusOf = (err: unknown) => (err as { response?: { status?: number } }).response?.status;

export function GitGui({ windowId: _windowId }: { windowId: string }) {
  const system = useSystem();
  const [repo, setRepo] = useState<OpenRepo | null>(null);

  const [entries, setEntries] = useState<GitStatusEntry[]>([]);
  const [commits, setCommits] = useState<GitCommit[]>([]);
  const [branches, setBranches] = useState<BranchesResponse | null>(null);
  const [listsOf, setListsOf] = useState<RecentRepo | null>(null);
  const [stashes, setStashes] = useState<StashEntry[]>([]);
  const [checked, setChecked] = useState<Set<string>>(new Set());

  const [selection, setSelection] = useState<Selection>(null);
  const [diff, setDiff] = useState<string>("");
  const [diffError, setDiffError] = useState<string | null>(null);
  const [tab, setTab] = useState<RightTab>("diff");
  const [view, setView] = useState<PhoneView>("list");
  const [sideBySide, setSideBySide] = useState<boolean>(true);

  const [message, setMessage] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const { confirm, confirmDialog } = useConfirm();
  const { prompt, promptDialog } = usePrompt();
  const [stashing, setStashing] = useState<OpenRepo | null>(null);
  const { pickDirectory: chooseDirectory } = useFileDialog();

  const stateFolder = useMemo(() => ({ data: system.data && inFolder(system.data, "state") }), [system]);
  const { data: recents = [] } = useDataStore(recentsStore, stateFolder);

  const changeRecents = useCallback(
    (op: (repos: RecentRepo[]) => RecentRepo[]) => {
      if (!stateFolder.data) return;
      void recentsStore
        .change(stateFolder.data, (repos) => ({ next: op(repos), result: undefined }))
        .catch(() => undefined);
    },
    [stateFolder],
  );

  const forget = useCallback(
    (repo: RecentRepo) => {
      changeRecents((repos) => forgotten(repos, repo));
      system.fs.removeRecent(repo.root, repo.path);
    },
    [changeRecents, system],
  );

  // What the window shows now, for an answer that comes after another repository was opened or a newer load was started.
  const shown = useRef<Shown>({ repo: null, load: 0 });
  const isOpen = useCallback((asked: RecentRepo, load = shown.current.load) => {
    const { repo: open, load: latest } = shown.current;
    return isSameRepo(open, asked) && load === latest;
  }, []);

  const picked = useRef<Selection>(null);
  useEffect(() => {
    picked.current = selection;
  }, [selection]);

  const reload = useCallback(
    async (asked: OpenRepo, knownTop?: string): Promise<LoadResult> => {
      const ask = (path: string) =>
        Promise.all([
          fetchStatus(system.http, asked.root, path),
          fetchLog(system.http, asked.root, path),
          fetchBranches(system.http, asked.root, path),
          fetchStashes(system.http, asked.root, path),
        ]);
      let isGone = false;
      const load = ++shown.current.load;
      setBusy(true);
      setError(null);
      try {
        const [status, log, branchState, stashState] = await ask(gitPath(asked)).catch((err: unknown) => {
          isGone = statusOf(err) === 403 || statusOf(err) === 404;
          if (knownTop === undefined || statusOf(err) !== 404) throw err;
          // The branch may lack the folder. If the top doesn't answer either, the first answer is the one shown.
          return ask(knownTop).catch((topErr: unknown) => {
            isGone = statusOf(topErr) === 404;
            throw err;
          });
        });
        const { top } = status;
        if (!isOpen(asked, load)) return { ok: true, top };
        setRepo((open) => (open && open.top !== top ? { ...open, top } : open));
        setEntries(status.entries);
        setCommits(log.commits);
        setBranches(branchState);
        setListsOf(asked);
        setStashes(stashState.stashes);
        setChecked(new Set());
        return { ok: true, top };
      } catch (err) {
        const failed = { ok: false, isGone } as const;
        if (!isOpen(asked, load)) return failed;
        setError(errorMessage(err, "Could not open repository"));
        setEntries([]);
        setCommits([]);
        setBranches(null);
        setStashes([]);
        return failed;
      } finally {
        if (isOpen(asked, load)) setBusy(false);
      }
    },
    [system, isOpen],
  );

  const openRepo = useCallback(
    (r: string, p: string, recent?: RecentRepo) => {
      const repo = { root: r, path: p };
      shown.current.repo = repo;
      setRepo(repo);
      setSelection(null);
      setDiff("");
      void reload(repo, recent?.top).then((result) => {
        if (result.ok) {
          system.fs.recordRecent(r, p);
          changeRecents((repos) => remembered(repos, { ...repo, top: result.top }));
          return;
        }
        if (recent && result.isGone) forget(repo);
      });
    },
    [reload, changeRecents, forget, system],
  );

  const opened = useOpenIntent();
  const handled = useRef<typeof opened>(null);
  useEffect(() => {
    if (!opened || handled.current === opened) return;
    handled.current = opened;
    openRepo(opened.root, opened.path);
  }, [opened, openRepo]);

  useEffect(() => {
    if (!repo || !selection) return;
    let cancelled = false;
    fetchDiff(system.http, repo.root, gitPath(repo), selection.staged, selection.path)
      .then((res) => {
        if (cancelled) return;
        setDiff(res.diff);
        setDiffError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setDiff("");
        setDiffError(errorMessage(err, "Could not load this diff"));
      });
    return () => {
      cancelled = true;
    };
  }, [repo, selection, system]);

  const refresh = useCallback(async () => {
    if (!repo) return;
    const loading = reload(repo);
    const { load } = shown.current;
    await loading;
    if (!selection || !isOpen(repo, load)) return;
    const res = await fetchDiff(system.http, repo.root, gitPath(repo), selection.staged, selection.path)
      .then(({ diff }) => ({ diff, error: null }))
      .catch((err) => ({ diff: "", error: errorMessage(err, "Could not load this diff") }));
    if (!isOpen(repo, load) || !isSameFile(picked.current, selection)) return;
    setDiffError(res.error);
    setDiff(res.diff);
  }, [repo, reload, selection, system, isOpen]);

  const run = useCallback(
    async (label: string, fn: () => Promise<void>) => {
      if (!repo) return;
      const { load } = shown.current;
      if (isOpen(repo)) {
        setBusy(true);
        setError(null);
      }
      try {
        await fn();
      } catch (err) {
        const msg = errorMessage(err, `${label} failed`);
        system.notify({ level: "error", title: `${label} failed`, body: msg });
        if (isOpen(repo)) setError(msg);
        if (isOpen(repo, load)) setBusy(false);
        return;
      }
      if (isOpen(repo)) await reload(repo);
    },
    [repo, reload, system, isOpen],
  );

  const toggleCheck = useCallback((key: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const { staged, unstaged } = partitionEntries(entries);
  const checkedIn = (list: GitStatusEntry[], prefix: string) =>
    list.map((e) => `${prefix}:${e.path}`).filter((k) => checked.has(k));
  const selectedUnstaged = checkedIn(unstaged, "u").map((k) => k.slice(2));
  const selectedStaged = checkedIn(staged, "s").map((k) => k.slice(2));

  const closeFile = () => {
    setSelection(null);
    setDiff("");
  };

  const showCommitted = () => {
    setMessage("");
    setTab("history");
  };

  const doStage = (paths: string[], stage: boolean) =>
    void run(stage ? "Stage" : "Unstage", async () => {
      if (!repo || paths.length === 0) return;
      if (stage) await stagePaths(system.http, repo.root, gitPath(repo), paths);
      else await unstagePaths(system.http, repo.root, gitPath(repo), paths);
    });

  const doDiscard = (paths: string[]) => {
    void (async () => {
      if (!repo || paths.length === 0) return;
      const ok = await confirm({
        title: "Discard changes",
        message:
          paths.length === 1
            ? `Discard your changes to ${paths[0]}? This cannot be undone.`
            : `Discard your changes to these ${paths.length} files? This cannot be undone.\n\n${paths.join("\n")}`,
        confirmLabel: "Discard",
        destructive: true,
      });
      if (!ok) return;
      await run("Discard", async () => {
        await discardPaths(system.http, repo.root, gitPath(repo), paths);
        system.notify({
          level: "success",
          title: "Changes discarded",
          body: `${paths.length} file${paths.length === 1 ? "" : "s"} restored from HEAD.`,
        });
      });
    })();
  };

  const doCompareWithHead = () => {
    void (async () => {
      if (!repo || !selection) return;
      await run("Compare with HEAD", async () => {
        const head = await fetchHeadContent(system.http, repo.root, gitPath(repo), selection.path);
        const label = `${selection.path} @ ${head.exists ? "HEAD" : "HEAD (new file)"}`;
        system.intents.openApp("diff", {
          leftText: head.content,
          leftLabel: label,
          rightRoot: repo.root,
          rightPath: filePath(repo, selection.path),
        });
      });
    })();
  };

  const doSwitch = (name: string) => {
    void (async () => {
      if (!repo || !isSameRepo(listsOf, repo)) return;
      // An open list whose branches are replaced under it reports a value that is none of them.
      if (!branches?.branches.some((branch) => branch.name === name)) return;
      if (branches.dirty) {
        const ok = await confirm({
          title: `Switch to ${name}?`,
          message:
            "You have uncommitted changes. Git will carry them across if it can, and refuse the switch if it cannot. Stash first if you would rather set them aside.",
          confirmLabel: "Switch",
        });
        if (!ok || !isOpen(repo)) return;
      }
      await run("Switch", async () => {
        await switchBranch(system.http, repo.root, gitPath(repo), name);
        if (isOpen(repo)) closeFile();
        system.notify({ level: "success", title: `On ${name}` });
      });
    })();
  };

  const doCreateBranch = () => {
    void (async () => {
      if (!repo) return;
      const name = await prompt({
        title: "New branch",
        message: "A branch name can use letters, digits and - _ / .",
        confirmLabel: "Create",
      });
      if (name === null) return;
      await run("Create branch", async () => {
        await createBranch(system.http, repo.root, gitPath(repo), name);
        system.notify({ level: "success", title: `Created ${name}` });
      });
    })();
  };

  const doStash = (label: string) => {
    if (!stashing) return;
    setStashing(null);
    void run("Stash", async () => {
      await stashPush(system.http, stashing.root, gitPath(stashing), label || undefined);
      if (isOpen(stashing)) closeFile();
      system.notify({ level: "success", title: "Changes stashed" });
    });
  };

  const doStashPop = () =>
    void run("Pop stash", async () => {
      if (!repo) return;
      await stashPop(system.http, repo.root, gitPath(repo));
      system.notify({ level: "success", title: "Stash restored" });
    });

  const doCommit = () =>
    void run("Commit", async () => {
      if (!repo || message.trim().length === 0) return;
      await apiCommit(system.http, repo.root, gitPath(repo), message.trim());
      if (isOpen(repo)) showCommitted();
      system.notify({ level: "success", title: "Committed" });
    });

  const doAmend = () => {
    void (async () => {
      if (!repo) return;
      const previous = await fetchLastMessage(system.http, repo.root, gitPath(repo)).catch(() => "");
      if (!isOpen(repo)) return;
      if (!previous) {
        system.notify({
          level: "info",
          title: "Nothing to amend",
          body: "There is no commit yet.",
        });
        return;
      }
      const next = await prompt({
        title: "Amend the last commit",
        message: "This replaces the previous commit rather than adding one.",
        initialValue: message.trim() || previous,
        confirmLabel: "Amend",
      });
      if (next === null) return;
      await run("Amend", async () => {
        await amendCommit(system.http, repo.root, gitPath(repo), next);
        if (isOpen(repo)) showCommitted();
        system.notify({ level: "success", title: "Commit amended" });
      });
    })();
  };

  const doApplyHunk = (patch: string, reverse: boolean) =>
    void run(reverse ? "Unstage hunk" : "Stage hunk", async () => {
      if (!repo) return;
      await applyPatch(system.http, repo.root, gitPath(repo), patch, reverse);
      if (!isOpen(repo)) return;
      const res = await fetchDiff(
        system.http,
        repo.root,
        gitPath(repo),
        selection?.staged ?? false,
        selection?.path,
      ).catch(() => ({ diff: "" }));
      if (isOpen(repo) && isSameFile(picked.current, selection)) setDiff(res.diff);
    });

  const pickDirectory = () => {
    void (async () => {
      const choice = await chooseDirectory({ title: "Choose a repository" });
      if (!choice) return;
      openRepo(choice.root, choice.path);
    })();
  };

  if (!repo) {
    return (
      <div className="bg-surface text-on-surface flex h-full flex-col">
        <div className="border-outline-variant bg-surface-container-low min-h-appbar flex items-center gap-[8px] border-b px-[8px] py-[6px]">
          <Button
            variant="primary"
            size="sm"
            className="text-control h-[28px] gap-[6px] px-[10px] font-semibold"
            onClick={pickDirectory}
            title="Browse for a repository"
          >
            <FolderGit2 size={16} /> Open a repository…
          </Button>
        </div>
        {error && <ErrorBanner message={error} />}
        <div className="text-on-surface-variant flex flex-1 flex-col items-center justify-center gap-4 px-6">
          <FolderGit2 size={40} strokeWidth={1} />
          <p className="font-ui text-control text-center">Open a repository to see its status, branches and history.</p>
          <RecentRepos
            repos={recents}
            onOpen={(r) => void system.fs.reopenRecent(r.root, r.path).then(() => openRepo(r.root, r.path, r))}
            onForget={forget}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface text-on-surface flex h-full flex-col">
      <RepoBar
        branches={branches}
        stashes={stashes}
        busy={busy}
        repoLabel={repo.path || GIT_ROOTS.find((r) => r.id === repo.root)?.label || repo.root}
        onSwitch={doSwitch}
        onCreateBranch={doCreateBranch}
        onStash={() => setStashing(repo)}
        onStashPop={doStashPop}
        onRefresh={() => void refresh()}
        onCloseRepo={() => {
          shown.current.repo = null;
          setRepo(null);
          setBusy(false);
          setError(null);
          setView("list");
        }}
      />

      {error && <ErrorBanner message={error} />}

      <div className="flex min-h-0 flex-1" data-view={view}>
        <div
          className={cn(
            "border-outline-variant flex min-h-0 w-[42%] flex-col border-r",
            "max-[600px]:w-full max-[600px]:border-r-0",
            view === "detail" && "max-[600px]:hidden",
          )}
        >
          <button
            type="button"
            onClick={() => {
              setTab("history");
              setView("detail");
            }}
            className="border-outline-variant hover:bg-surface-container focus-visible:ring-primary min-h-target hidden w-full shrink-0 items-center gap-2 border-b px-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset max-[600px]:flex"
          >
            <History size={16} className="text-on-surface-variant shrink-0" />
            <span className="font-ui text-on-surface text-control min-w-0 flex-1 font-semibold">History</span>
            <ChevronRight size={16} className="text-on-surface-variant shrink-0" />
          </button>
          <ChangeSection
            title="Staged changes"
            prefix="s"
            entries={staged}
            checked={checked}
            selection={selection}
            staged
            onToggle={toggleCheck}
            onSelect={(path) => {
              setSelection({ path, staged: true });
              setTab("diff");
              setView("detail");
            }}
          />
          <div className="border-outline-variant flex shrink-0 flex-wrap gap-1 border-t px-2 py-1">
            <Button
              size="sm"
              variant="default"
              disabled={busy || selectedStaged.length === 0}
              onClick={() => doStage(selectedStaged, false)}
            >
              Unstage ({selectedStaged.length})
            </Button>
          </div>

          <ChangeSection
            title="Changes"
            prefix="u"
            entries={unstaged}
            checked={checked}
            selection={selection}
            staged={false}
            onToggle={toggleCheck}
            onSelect={(path) => {
              setSelection({ path, staged: false });
              setTab("diff");
              setView("detail");
            }}
          />
          <div className="border-outline-variant flex shrink-0 flex-wrap gap-1 border-t px-2 py-1">
            <Button
              size="sm"
              variant="default"
              disabled={busy || selectedUnstaged.length === 0}
              onClick={() => doStage(selectedUnstaged, true)}
            >
              Stage ({selectedUnstaged.length})
            </Button>
            <Button
              size="sm"
              variant="destructive"
              className="gap-1"
              disabled={busy || selectedUnstaged.length === 0}
              onClick={() => doDiscard(selectedUnstaged)}
              title="Restore these files from HEAD"
            >
              <Undo2 size={11} strokeWidth={2} />
              Discard ({selectedUnstaged.length})
            </Button>
          </div>

          <div className="border-outline-variant mt-auto flex shrink-0 flex-col gap-1.5 border-t p-2">
            <textarea
              className={cn(
                "rounded-control border-outline-variant bg-surface-container-lowest text-on-surface min-h-[48px] w-full resize-none border px-2 py-1.5",
                "font-content text-body outline-none",
                "placeholder:text-on-surface-variant",
                "focus:border-primary focus-visible:ring-primary focus-visible:ring-2",
              )}
              placeholder="Commit message"
              aria-label="Commit message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <div className="flex gap-1">
              <Button
                variant="primary"
                size="sm"
                className="flex-1 gap-1"
                disabled={busy || message.trim().length === 0 || staged.length === 0}
                onClick={doCommit}
              >
                <GitCommitVertical size={13} /> Commit{staged.length > 0 && ` (${staged.length})`}
              </Button>
              <Button
                variant="default"
                size="sm"
                className="gap-1"
                disabled={busy || commits.length === 0}
                onClick={doAmend}
                title="Replace the last commit"
              >
                <Pencil size={12} strokeWidth={2} /> Amend
              </Button>
            </div>
          </div>
        </div>

        <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col", view === "list" && "max-[600px]:hidden")}>
          <div className="border-outline-variant flex shrink-0 border-b">
            <Button
              variant="ghost"
              size="sm"
              className="focus-visible:ring-primary h-target w-target hidden shrink-0 justify-center p-0 focus-visible:ring-2 focus-visible:ring-inset max-[600px]:flex"
              onClick={() => setView("list")}
              aria-label="Back"
              title="Back to the changes"
            >
              <ArrowLeft size={16} strokeWidth={2} />
            </Button>
            <TabButton active={tab === "diff"} onClick={() => setTab("diff")}>
              <FileDiff size={13} /> Diff
            </TabButton>
            <TabButton active={tab === "history"} onClick={() => setTab("history")}>
              <History size={13} /> History
            </TabButton>
            <div className="flex-1" />
            {tab === "diff" && selection !== null && (
              <Button
                size="sm"
                variant="ghost"
                className="focus-visible:ring-primary my-0.5 mr-1 gap-1 focus-visible:ring-2 focus-visible:ring-inset"
                disabled={busy}
                onClick={doCompareWithHead}
                title="Open this file side by side against HEAD, in the Diff tool"
              >
                <Columns2 size={12} />
                Compare with HEAD
              </Button>
            )}
          </div>

          {tab === "history" ? (
            <LogPane commits={commits} />
          ) : selection === null ? (
            <div className="text-on-surface-variant text-control flex flex-1 items-center justify-center">
              Select a file to view its diff
            </div>
          ) : diffError !== null ? (
            <div className="text-on-surface-variant flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
              <AlertTriangle size={24} strokeWidth={1.5} />
              <span className="font-ui text-control">{diffError}</span>
            </div>
          ) : (
            <DiffView
              diff={diff}
              staged={selection.staged}
              sideBySide={sideBySide}
              onToggleLayout={() => setSideBySide((v) => !v)}
              onApplyHunk={doApplyHunk}
              busy={busy}
            />
          )}
        </div>
      </div>

      {confirmDialog}
      {promptDialog}
      <StashDialog open={stashing !== null} onStash={doStash} onCancel={() => setStashing(null)} />
    </div>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="bg-error-container text-on-error-container text-control flex shrink-0 items-center gap-2 px-3 py-1.5">
      <AlertTriangle size={13} className="shrink-0" /> {message}
    </div>
  );
}

function ChangeSection({
  title,
  prefix,
  entries,
  checked,
  selection,
  staged,
  onToggle,
  onSelect,
}: {
  title: string;
  prefix: string;
  entries: GitStatusEntry[];
  checked: Set<string>;
  selection: Selection;
  staged: boolean;
  onToggle: (key: string) => void;
  onSelect: (path: string) => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="text-on-surface-variant font-ui bg-surface-container-low text-label shrink-0 px-2 py-1 font-semibold tracking-wider uppercase">
        {title} ({entries.length})
      </div>
      <ScrollArea className="min-h-0 flex-1">
        {entries.length === 0 ? (
          <div className="text-on-surface-variant text-control px-2 py-2">Nothing here</div>
        ) : (
          <ul className="px-(--k-list-inset)">
            {entries.map((e) => {
              const key = `${prefix}:${e.path}`;
              const code = badgeCode(e);
              const active = selection?.path === e.path && selection.staged === staged;
              return (
                <li
                  key={key}
                  className={cn(
                    "rounded-item flex items-center gap-2 px-2 py-1",
                    "hover:bg-surface-container-high",
                    active && "bg-primary-container text-on-primary-container focus-visible:ring-on-primary-container!",
                  )}
                >
                  <Checkbox
                    checked={checked.has(key)}
                    aria-label={`Select ${e.path}`}
                    onCheckedChange={() => onToggle(key)}
                    labelClassName="shrink-0"
                  />
                  <button
                    type="button"
                    className="focus-visible:ring-primary flex min-w-0 flex-1 items-center gap-2 text-left focus-visible:ring-2 focus-visible:outline-none"
                    onClick={() => onSelect(e.path)}
                  >
                    <span
                      className={cn("text-control w-4 shrink-0 text-center font-mono font-bold", codeColor(code))}
                      title={codeLabel(code)}
                    >
                      {code}
                    </span>
                    <span className="font-content text-body truncate">{e.path}</span>
                    {e.origPath && <span className="text-on-surface-variant text-label truncate">← {e.origPath}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </ScrollArea>
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "font-ui text-control flex items-center gap-1.5 px-3 py-1.5",
        "cursor-pointer border-b-2 motion-safe:transition-colors",
        "focus-visible:ring-primary focus-visible:ring-2 focus-visible:outline-none",
        active ? "border-primary text-on-surface" : "text-on-surface-variant hover:text-on-surface border-transparent",
      )}
    >
      {children}
    </button>
  );
}

function LogPane({ commits }: { commits: GitCommit[] }) {
  if (commits.length === 0) {
    return (
      <div className="text-on-surface-variant text-control flex flex-1 items-center justify-center">No commits yet</div>
    );
  }
  return (
    <ScrollArea className="min-h-0 flex-1">
      <ul className="divide-outline-variant/50 divide-y">
        {commits.map((c) => (
          <li key={c.hash} className="px-3 py-2">
            <div className="font-content text-on-surface text-body">{c.subject}</div>
            <div className="text-on-surface-variant font-ui text-label mt-0.5 flex items-center gap-2">
              <span className="font-mono">{c.hash.slice(0, 7)}</span>
              <span>{c.authorName}</span>
              <span>{formatDate(c.date)}</span>
            </div>
          </li>
        ))}
      </ul>
    </ScrollArea>
  );
}

function formatDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
