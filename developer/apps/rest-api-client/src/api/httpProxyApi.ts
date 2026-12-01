import type { SystemHttp } from "@imbatranim/ui";
import type { HttpMethod, ProxyResponse } from "../types";

export async function sendProxyRequest(
  http: SystemHttp,
  input: {
    method: HttpMethod;
    url: string;
    headers?: Record<string, string>;
    body?: string;
    bodyBase64?: string;
  },
): Promise<ProxyResponse> {
  const res = await http.post<ProxyResponse>("/http/request", input);
  return res.data;
}
