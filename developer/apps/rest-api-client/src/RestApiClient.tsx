import { Button, FileConflictError, cn, useSystem } from "@imbatranim/ui";
import { AlertTriangle } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RequestBuilder } from "./components/RequestBuilder";
import { ResponseViewer } from "./components/ResponseViewer";
import { Sidebar } from "./components/Sidebar";
import { EnvironmentDialog } from "./components/EnvironmentDialog";
import { CurlDialog } from "./components/CurlDialog";
import { AuthDialog } from "./components/AuthDialog";
import { sendProxyRequest } from "./api/httpProxyApi";
import { EMPTY_DATA, LEGACY_FILE, loadData, saveData, type LoadResult } from "./api/collectionsApi";
import type {
  BodyMode,
  FormField,
  HeaderRow,
  HistoryEntry,
  HttpMethod,
  ProxyResponse,
  RestClientData,
  SavedRequest,
} from "./types";
import { emptyHeaderRow, newId } from "./lib/ui";
import { activeEnvironment, toVariables } from "./lib/environments";
import { blocksSend, describeIssues, interpolateRequest, referencedVars } from "./lib/interpolate";
import { activeFields, buildMultipart, bytesToBase64, contentTypeFor } from "./lib/multipart";

type BuilderTab = "headers" | "body";
type OpenDialog = "env" | "curl-import" | "curl-export" | "auth" | null;
type PhoneView = "list" | "request";
type LoadState = { status: "loading" } | { status: "conflict" } | LoadResult;

const canWrite = (load: LoadState) => load.status === "ok" || load.status === "missing";

function extractError(err: unknown): string {
  const e = err as { response?: { data?: { message?: unknown } }; message?: string };
  const apiMsg = e?.response?.data?.message;
  if (typeof apiMsg === "string") return apiMsg;
  if (Array.isArray(apiMsg)) return apiMsg.join(", ");
  return e?.message ?? "Request failed";
}

export function RestApiClient(_props: { windowId: string }) {
  const system = useSystem();
  const [method, setMethod] = useState<HttpMethod>("GET");
  const [url, setUrl] = useState("");
  const [headers, setHeaders] = useState<HeaderRow[]>([emptyHeaderRow()]);
  const [body, setBody] = useState("");
  const [bodyMode, setBodyMode] = useState<BodyMode>("text");
  const [form, setForm] = useState<FormField[]>([]);
  const [filePath, setFilePath] = useState("");
  const [builderTab, setBuilderTab] = useState<BuilderTab>("headers");

  const [response, setResponse] = useState<ProxyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [view, setView] = useState<PhoneView>("list");

  const [data, setData] = useState<RestClientData>(EMPTY_DATA);
  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  }, [load]);
  const loadSeq = useRef(0);
  const versionRef = useRef<string | null>(null);
  const savingRef = useRef<Promise<void>>(Promise.resolve());

  const fetchLoad = useCallback(() => {
    const seq = ++loadSeq.current;
    void loadData(system).then((result) => {
      if (seq !== loadSeq.current) return;
      if (result.status === "ok") {
        setData(result.data);
        versionRef.current = result.version;
      } else if (result.status === "missing") {
        versionRef.current = null;
      }
      loadRef.current = result;
      setLoad(result);
    });
  }, [system]);

  useEffect(() => {
    fetchLoad();
    const seqRef = loadSeq;
    return () => {
      seqRef.current++;
    };
  }, [fetchLoad]);

  const retryLoad = useCallback(() => {
    setLoad({ status: "loading" });
    fetchLoad();
  }, [fetchLoad]);

  const [earlierDismissed, setEarlierDismissed] = useState(false);
  const bringInEarlier = useCallback(async () => {
    const choice = await system.fs.pickOpen({
      title: "Bring in saved requests",
      extensions: ["json"],
      startIn: LEGACY_FILE,
    });
    if (!choice) return;
    if (choice.root !== LEGACY_FILE.root || choice.path !== LEGACY_FILE.path) {
      system.notify({
        level: "error",
        title: "That isn’t the file with the earlier saved requests",
        body: `Pick ~/${LEGACY_FILE.path}.`,
      });
      return;
    }
    retryLoad();
  }, [system, retryLoad]);

  const persist = useCallback(
    (next: RestClientData): boolean => {
      if (!canWrite(loadRef.current)) return false;
      setData(next);
      savingRef.current = savingRef.current.then(async () => {
        if (!canWrite(loadRef.current)) return;
        try {
          versionRef.current = await saveData(system, next, versionRef.current);
        } catch (err) {
          if (err instanceof FileConflictError) {
            loadRef.current = { status: "conflict" };
            setLoad(loadRef.current);
            return;
          }
          system.notify({ level: "error", title: "Save failed", body: extractError(err) });
        }
      });
      return true;
    },
    [system],
  );

  const env = activeEnvironment(data);
  const vars = useMemo(() => toVariables(env), [env]);

  const preview = useMemo(
    () => interpolateRequest({ url, headers, body: bodyMode === "text" ? body : "" }, vars),
    [url, headers, body, bodyMode, vars],
  );
  const issueText = describeIssues(preview.issues);
  const sendBlocked = blocksSend(preview.issues);

  const missingVars = useMemo(() => {
    const referenced = new Set([
      ...referencedVars(url),
      ...headers.flatMap((h) => [...referencedVars(h.name), ...referencedVars(h.value)]),
      ...referencedVars(body),
    ]);
    return [...referenced].filter((name) => !(name in vars));
  }, [url, headers, body, vars]);

  const recordHistory = useCallback(
    (status: number, elapsedMs?: number) => {
      const entry: HistoryEntry = {
        id: newId(),
        method,
        url: url.trim(),
        status,
        ts: Date.now(),
        headers,
        body,
        elapsedMs,
      };
      persist({
        ...dataRef.current,
        history: [entry, ...dataRef.current.history].slice(0, 50),
      });
    },
    [method, url, headers, body, persist],
  );

  const chooseFile = useCallback(
    async (current?: string): Promise<string | null> => {
      const choice = await system.fs.pickOpen({
        title: "Choose a file to send",
        startIn: current ? { root: "home", path: current } : undefined,
      });
      if (!choice) return null;
      if (choice.root !== "home") {
        system.notify({ level: "error", title: "Choose a file under your home folder" });
        return null;
      }
      return choice.path;
    },
    [system],
  );
  const readToSend = useCallback(
    async (path: string): Promise<{ bytes: Uint8Array; path: string }> => {
      try {
        return { bytes: new Uint8Array(await system.fs.read("home", path)), path };
      } catch (err) {
        if ((err as { response?: { status?: unknown } })?.response?.status !== 403) throw err;
        const again = await chooseFile(path);
        if (!again) throw new Error(`Choose ${path.split("/").pop()} again to send it`, { cause: err });
        return { bytes: new Uint8Array(await system.fs.read("home", again)), path: again };
      }
    },
    [system, chooseFile],
  );
  const composeBody = useCallback(async (): Promise<{
    body?: string;
    bodyBase64?: string;
    contentType?: string;
  }> => {
    if (method === "GET" || method === "HEAD") return {};
    if (bodyMode === "text") {
      return { body: preview.body || undefined };
    }
    if (bodyMode === "file") {
      if (!filePath.trim()) throw new Error("Choose a file to send as the body");
      const sent = await readToSend(filePath.trim());
      if (sent.path !== filePath.trim()) setFilePath(sent.path);
      return { bodyBase64: bytesToBase64(sent.bytes), contentType: contentTypeFor(sent.path) };
    }
    const fields = activeFields(form);
    if (fields.length === 0) throw new Error("Add at least one form field");
    const parts = await Promise.all(
      fields.map(async (field) => {
        if (!field.filePath) {
          return { name: field.name.trim(), value: interpolateOne(field.value, vars) };
        }
        const sent = await readToSend(field.filePath);
        return {
          name: field.name.trim(),
          bytes: sent.bytes,
          fileName: sent.path.split("/").pop() ?? "file",
          contentType: contentTypeFor(sent.path),
        };
      }),
    );
    const { bytes, contentType } = buildMultipart(parts);
    return { bodyBase64: bytesToBase64(bytes), contentType };
  }, [method, bodyMode, preview.body, filePath, form, vars, readToSend]);

  const handleSend = useCallback(async () => {
    if (!url.trim() || loading) return;
    if (sendBlocked) {
      system.notify({ level: "error", title: "Cannot send that", body: issueText });
      return;
    }
    setLoading(true);
    setError(null);
    setResponse(null);
    try {
      const composed = await composeBody();
      const outHeaders: Record<string, string> = {};
      for (const header of preview.headers) outHeaders[header.name] = header.value;
      if (composed.contentType && !Object.keys(outHeaders).some((k) => k.toLowerCase() === "content-type")) {
        outHeaders["Content-Type"] = composed.contentType;
      }

      const res = await sendProxyRequest(system.http, {
        method,
        url: preview.url,
        headers: outHeaders,
        body: composed.body,
        bodyBase64: composed.bodyBase64,
      });
      setResponse(res);
      recordHistory(res.status, res.elapsedMs);
    } catch (err) {
      setError(extractError(err));
      recordHistory(0);
    } finally {
      setLoading(false);
    }
  }, [url, loading, sendBlocked, issueText, composeBody, preview, method, recordHistory, system]);

  const handleSave = useCallback(() => {
    if (!url.trim()) return;
    const saved: SavedRequest = {
      id: newId(),
      name: url.trim(),
      method,
      url: url.trim(),
      headers,
      body,
      bodyMode,
      form,
      filePath: filePath || undefined,
    };
    if (persist({ ...dataRef.current, collections: [...dataRef.current.collections, saved] })) {
      system.notify({ level: "success", title: "Saved to collection" });
    } else {
      system.notify({
        level: "warning",
        title: "Not saved",
        body:
          loadRef.current.status === "loading"
            ? "Saved requests are still loading. Try again in a moment."
            : loadRef.current.status === "conflict"
              ? "Saved requests changed in another window. Reload them first."
              : "Saved requests are unavailable, so nothing can be added to them.",
      });
    }
  }, [method, url, headers, body, bodyMode, form, filePath, persist, system]);

  const loadRequest = useCallback(
    (req: {
      method: HttpMethod;
      url: string;
      headers?: HeaderRow[];
      body?: string;
      bodyMode?: BodyMode;
      form?: FormField[];
      filePath?: string;
    }) => {
      setMethod(req.method);
      setUrl(req.url);
      setHeaders(req.headers?.length ? req.headers : [emptyHeaderRow()]);
      setBody(req.body ?? "");
      setBodyMode(req.bodyMode ?? "text");
      setForm(req.form ?? []);
      setFilePath(req.filePath ?? "");
      setResponse(null);
      setError(null);
    },
    [],
  );

  const openSaved = useCallback(
    (req: SavedRequest) => {
      loadRequest(req);
      setView("request");
    },
    [loadRequest],
  );

  const deleteSaved = useCallback(
    (id: string) => {
      persist({
        ...dataRef.current,
        collections: dataRef.current.collections.filter((c) => c.id !== id),
      });
    },
    [persist],
  );

  const openHistory = useCallback(
    (entry: HistoryEntry) => {
      loadRequest({
        method: entry.method,
        url: entry.url,
        headers: entry.headers,
        body: entry.body,
      });
      setView("request");
    },
    [loadRequest],
  );

  const clearHistory = useCallback(() => {
    persist({ ...dataRef.current, history: [] });
  }, [persist]);

  const applyAuthHeader = useCallback((header: { name: string; value: string }) => {
    setHeaders((prev) => {
      const existing = prev.findIndex((h) => h.name.trim().toLowerCase() === header.name.toLowerCase());
      if (existing >= 0) {
        const next = [...prev];
        next[existing] = { ...next[existing], value: header.value, enabled: true };
        return next;
      }
      const trimmed = prev.filter((h) => h.name.trim() !== "" || h.value.trim() !== "");
      return [...trimmed, { id: newId(), name: header.name, value: header.value, enabled: true }];
    });
  }, []);

  const repairFile = load.status === "failed" && load.malformed ? load.file : undefined;
  const earlier = load.status === "missing" && !earlierDismissed ? load.earlier : undefined;

  return (
    <div className="bg-surface text-on-surface font-content flex h-full min-h-0 w-full flex-col">
      {load.status === "failed" && (
        <div
          role="alert"
          className="bg-error-container text-on-error-container text-control flex shrink-0 items-center gap-2 px-3 py-1.5"
        >
          <AlertTriangle size={13} className="shrink-0" />
          <span className="min-w-0 flex-1">Saved requests are unavailable: {load.error}</span>
          {repairFile && (
            <Button
              size="sm"
              onClick={() =>
                system.intents.openApp("notepad", {
                  openPath: repairFile.path,
                  root: repairFile.root,
                })
              }
            >
              Open in Notepad
            </Button>
          )}
          <Button size="sm" onClick={retryLoad}>
            Retry
          </Button>
        </div>
      )}
      {earlier && (
        <div
          role="status"
          className="bg-surface-container-high text-on-surface text-control flex shrink-0 items-center gap-2 px-3 py-1.5"
        >
          <span className="min-w-0 flex-1">
            Saved requests from before may be in ~/{earlier.path}. Pick that file to bring them in.
          </span>
          <Button size="sm" onClick={() => void bringInEarlier()}>
            Bring them in…
          </Button>
          <Button size="sm" onClick={() => setEarlierDismissed(true)}>
            Dismiss
          </Button>
        </div>
      )}
      {load.status === "conflict" && (
        <div
          role="alert"
          className="bg-error-container text-on-error-container text-control flex shrink-0 items-center gap-2 px-3 py-1.5"
        >
          <AlertTriangle size={13} className="shrink-0" />
          <span className="min-w-0 flex-1">
            Saved requests changed in another window, so your last change wasn’t saved. Reload to see theirs.
          </span>
          <Button size="sm" onClick={retryLoad}>
            Reload
          </Button>
        </div>
      )}
      <div className="flex min-h-0 w-full flex-1" data-view={view}>
        <Sidebar
          data={data}
          current={{ method, url }}
          className={cn(view === "request" && "max-[600px]:hidden")}
          onOpenRequest={() => setView("request")}
          onOpenSaved={openSaved}
          onDeleteSaved={deleteSaved}
          onOpenHistory={openHistory}
          onClearHistory={clearHistory}
        />
        <div className={cn("flex min-w-0 flex-1 flex-col", view === "list" && "max-[600px]:hidden")}>
          <RequestBuilder
            method={method}
            url={url}
            headers={headers}
            body={body}
            bodyMode={bodyMode}
            form={form}
            filePath={filePath}
            tab={builderTab}
            loading={loading}
            environments={data.environments}
            activeEnvId={data.activeEnvId}
            previewUrl={preview.url}
            issueText={issueText}
            sendBlocked={sendBlocked}
            missingVars={missingVars}
            onMethodChange={setMethod}
            onUrlChange={setUrl}
            onHeadersChange={setHeaders}
            onBodyChange={setBody}
            onBodyModeChange={setBodyMode}
            onFormChange={setForm}
            onFilePathChange={setFilePath}
            onChooseFile={chooseFile}
            onTabChange={setBuilderTab}
            onSend={() => void handleSend()}
            onSave={handleSave}
            onBack={() => setView("list")}
            onSelectEnv={(id) => persist({ ...dataRef.current, activeEnvId: id })}
            onEditEnvs={() => setDialog("env")}
            onImportCurl={() => setDialog("curl-import")}
            onExportCurl={() => setDialog("curl-export")}
            onAddAuth={() => setDialog("auth")}
            onAddMissingVars={() => {
              const target = activeEnvironment(dataRef.current);
              if (!target) {
                setDialog("env");
                return;
              }
              const known = new Set(target.vars.map((v) => v.name.trim()));
              const additions = missingVars
                .filter((n) => !known.has(n))
                .map((n) => ({
                  id: newId(),
                  name: n,
                  value: "",
                  secret: /token|secret|key|password/i.test(n),
                }));
              persist({
                ...dataRef.current,
                environments: dataRef.current.environments.map((e) =>
                  e.id === target.id ? { ...e, vars: [...e.vars, ...additions] } : e,
                ),
              });
              setDialog("env");
            }}
          />
          <ResponseViewer response={response} error={error} loading={loading} />
        </div>

        {dialog === "env" && (
          <EnvironmentDialog
            environments={data.environments}
            activeEnvId={data.activeEnvId}
            onChange={(environments, activeEnvId) => persist({ ...dataRef.current, environments, activeEnvId })}
            onClose={() => setDialog(null)}
          />
        )}
        {(dialog === "curl-import" || dialog === "curl-export") && (
          <CurlDialog
            mode={dialog === "curl-import" ? "import" : "export"}
            request={{ method, url, headers, body }}
            onImport={(parsed) => loadRequest(parsed)}
            onClose={() => setDialog(null)}
          />
        )}
        {dialog === "auth" && (
          <AuthDialog environment={env} onApply={applyAuthHeader} onClose={() => setDialog(null)} />
        )}
      </div>
    </div>
  );
}

function interpolateOne(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (match, name: string) => (name in vars ? vars[name] : match));
}
