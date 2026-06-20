import { spawn } from "node:child_process";
import { logger } from "../logger.js";

let redisStarted = false;

export async function startRedisServer(): Promise<void> {
  if (redisStarted) return;

  return new Promise((resolve) => {
    const proc = spawn("redis-server", ["--daemonize", "no", "--loglevel", "warning"], {
      stdio: ["ignore", "pipe", "pipe"],
      detached: false,
    });

    proc.stdout?.on("data", (chunk: Buffer) => {
      const line = chunk.toString().trim();
      if (line.includes("Ready to accept connections")) {
        logger.info("Redis server ready");
        redisStarted = true;
        resolve();
      }
    });

    // Redis prints "Ready to accept connections" to stderr
    proc.stderr?.on("data", (chunk: Buffer) => {
      const line = chunk.toString();
      // "Address already in use" means another Redis is already running — treat as ready
      if (line.includes("Address already in use")) {
        logger.info("Redis already running — reusing existing instance");
        redisStarted = true;
        resolve();
        return;
      }
      if (line.includes("Ready to accept connections")) {
        logger.info("Redis server ready");
        redisStarted = true;
        resolve();
      }
    });

    proc.on("error", (err) => {
      logger.error({ err }, "Failed to start Redis server — queue features disabled");
      resolve();
    });

    proc.on("exit", (code) => {
      if (code === 1 && !redisStarted) {
        // likely already-running conflict — that's fine
        logger.info("Redis server exited (already running elsewhere), reusing");
        redisStarted = true;
        resolve();
      } else if (code !== null && code !== 0 && redisStarted) {
        logger.warn({ code }, "Redis server exited unexpectedly");
      }
    });

    setTimeout(() => {
      if (!redisStarted) {
        logger.warn("Redis server did not signal ready — assuming it is up");
        resolve();
      }
    }, 6000);
  });
}

/**
 * Parse REDIS_URL into ioredis-compatible connection options.
 * BullMQ workers/queues must receive plain options (not an ioredis instance)
 * to avoid version mismatches with BullMQ's bundled ioredis.
 */
export function getRedisConnectionOptions(): {
  host: string;
  port: number;
  password?: string;
  db?: number;
  maxRetriesPerRequest: null;
  enableReadyCheck: boolean;
} {
  const raw = process.env["REDIS_URL"] ?? "redis://localhost:6379";
  try {
    const url = new URL(raw);
    const opts: ReturnType<typeof getRedisConnectionOptions> = {
      host: url.hostname || "localhost",
      port: url.port ? parseInt(url.port, 10) : 6379,
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    };
    if (url.password) opts.password = decodeURIComponent(url.password);
    if (url.pathname && url.pathname.length > 1) {
      const db = parseInt(url.pathname.slice(1), 10);
      if (!isNaN(db)) opts.db = db;
    }
    return opts;
  } catch {
    return {
      host: "localhost",
      port: 6379,
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    };
  }
}
