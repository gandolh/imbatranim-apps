import type { Environment, EnvVar, RestClientData } from "../types";
import type { Variables } from "./interpolate";

export const MAX_ENVIRONMENTS = 20;
export const MAX_VARS_PER_ENV = 100;

export function newEnvironment(name: string, id: string): Environment {
  return { id, name, vars: [] };
}

export function newVar(id: string): EnvVar {
  return { id, name: "", value: "", secret: false };
}

export function toVariables(env: Environment | null): Variables {
  if (!env) return {};
  const vars: Variables = {};
  for (const entry of env.vars) {
    const name = entry.name.trim();
    if (name === "") continue;
    vars[name] = entry.value;
  }
  return vars;
}

export function activeEnvironment(data: RestClientData): Environment | null {
  if (!data.activeEnvId) return null;
  return data.environments.find((e) => e.id === data.activeEnvId) ?? null;
}

export function exportableEnvironments(environments: Environment[]): Environment[] {
  return environments.map((env) => ({
    ...env,
    vars: env.vars.map((entry) => (entry.secret ? { ...entry, value: "" } : entry)),
  }));
}

export function maskValue(value: string): string {
  if (value === "") return "";
  return "•".repeat(Math.min(value.length, 12));
}

export function undefinedVars(referenced: string[], env: Environment | null): string[] {
  const known = new Set(Object.keys(toVariables(env)));
  return referenced.filter((name) => !known.has(name));
}

export function withVars(env: Environment, names: string[], idFor: (i: number) => string): Environment {
  const known = new Set(env.vars.map((v) => v.name.trim()));
  const additions = names
    .filter((name) => !known.has(name))
    .slice(0, Math.max(0, MAX_VARS_PER_ENV - env.vars.length))
    .map((name, i) => ({ id: idFor(i), name, value: "", secret: looksSecret(name) }));
  return { ...env, vars: [...env.vars, ...additions] };
}

export function looksSecret(name: string): boolean {
  return /token|secret|password|passwd|pwd|key|auth|bearer|credential/i.test(name);
}

export function bearerHeader(varName: string): { name: string; value: string } {
  return { name: "Authorization", value: `Bearer {{${varName}}}` };
}

export function basicHeader(user: string, password: string): { name: string; value: string } | { error: string } {
  if (/\{\{/.test(user) || /\{\{/.test(password)) {
    return {
      error:
        "Basic auth has to be encoded, so it cannot use a {{variable}} directly. Put the whole encoded value in a variable and use Bearer-style header instead, or type the password here.",
    };
  }
  const bytes = new TextEncoder().encode(`${user}:${password}`);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return { name: "Authorization", value: `Basic ${btoa(binary)}` };
}
