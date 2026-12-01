export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export interface HeaderRow {
  id: string;
  name: string;
  value: string;
  enabled: boolean;
}

export interface ProxyResponse {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  bodyBase64: string;
  truncated: boolean;
  elapsedMs: number;
}

export interface SavedRequest {
  id: string;
  name: string;
  method: HttpMethod;
  url: string;
  headers: HeaderRow[];
  body: string;
  bodyMode?: BodyMode;
  form?: FormField[];
  filePath?: string;
}

export interface HistoryEntry {
  id: string;
  method: HttpMethod;
  url: string;
  status: number;
  ts: number;
  headers?: HeaderRow[];
  body?: string;
  elapsedMs?: number;
}

export interface EnvVar {
  id: string;
  name: string;
  value: string;
  secret: boolean;
}

export interface Environment {
  id: string;
  name: string;
  vars: EnvVar[];
}

export type BodyMode = "text" | "form" | "file";

export interface FormField {
  id: string;
  name: string;
  value: string;
  filePath?: string;
  enabled: boolean;
}

export interface RestClientData {
  collections: SavedRequest[];
  history: HistoryEntry[];
  environments: Environment[];
  activeEnvId: string | null;
}
