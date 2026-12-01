import { z } from "zod";

const LOG_LEVELS = ["fatal", "error", "warn", "info", "debug", "trace", "silent"] as const;
type LogLevel = (typeof LOG_LEVELS)[number];

export interface Config {
  host: string;
  port: number;
  logLevel: LogLevel;
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

// A set but empty value is a mistake, not "unset": `HOST=` fails rather than binding every interface.
const envSchema = z.object({
  HOST: z.string().min(1).default("127.0.0.1"),
  PORT: z.coerce.number<string>().int().min(1).max(65535).default(41999),
  LOG_LEVEL: z.enum(LOG_LEVELS).default("warn"),
});

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) throw new ConfigError(z.prettifyError(parsed.error));
  const { HOST, PORT, LOG_LEVEL } = parsed.data;
  return { host: HOST, port: PORT, logLevel: LOG_LEVEL };
}
