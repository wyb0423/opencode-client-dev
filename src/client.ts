/**
 * 客户端工厂模块
 *
 * 提供两种连接 MiMoCode 的方式：
 * 1. 连接到已运行的外部 server（`createClient` / `getOrCreateClient`）——
 *    适用于本地已通过 `mimo serve` 或 TUI 启动了服务端的场景。
 * 2. 自行拉起一个内嵌 server 并返回配套 client（`createEmbeddedClient` / `createServer`）——
 *    适用于脚本化场景，无需用户预先手动启动 mimo。
 *
 * 方式 1 基于 @mimo-ai/sdk 的 `createOpencodeClient`（HTTP 客户端）封装；
 * 方式 2 通过 Node.js child_process 直接 spawn `mimo serve` 子进程，
 * 不依赖上游 SDK 的 server 模块（因其内部仍硬编码 `opencode` 二进制名）。
 */

import { spawn, type ChildProcess } from "node:child_process";
import {
  createOpencodeClient,
  type OpencodeClient,
  type OpencodeClientConfig,
} from "@mimo-ai/sdk/client";
import type { Config } from "@mimo-ai/sdk/client";

// ─── 类型定义 ────────────────────────────────────────────────

/**
 * 创建客户端时的配置参数。
 * 直接使用 SDK 提供的 OpencodeClientConfig 类型，确保完全兼容。
 */
export type ClientFactoryConfig = OpencodeClientConfig & {
  /** 项目目录路径。传入后客户端将作用于指定目录下的 mimo 项目。 */
  directory?: string;
};

/** 内嵌 server 的关闭句柄 */
export interface MimoServer {
  /** server 的访问地址（如 `http://127.0.0.1:4096`） */
  url: string;
  /** 关闭 server（幂等） */
  close(): void;
}

/** @deprecated 使用 MimoServer 代替 */
export type EmbeddedServer = MimoServer;

/** 创建内嵌 server 时的可选配置 */
export interface MimoServerOptions {
  /** server 监听地址，默认 "127.0.0.1" */
  hostname?: string;
  /** server 监听端口，默认 4096 */
  port?: number;
  /** 启动超时毫秒数，默认 5000 */
  timeout?: number;
  /** 进程收到 SIGINT/SIGTERM 时是否自动关闭该 server，默认 true */
  autoCleanup?: boolean;
  /** 传递给 server 的配置 */
  config?: Config;
}

/** @deprecated 使用 MimoServerOptions 代替 */
export type EmbeddedServerOptions = MimoServerOptions;

// ─── 单例缓存 ────────────────────────────────────────────────

/** 缓存的客户端单例 */
let _cachedClient: OpencodeClient | null = null;

// ─── 工厂函数（连接已有 server） ─────────────────────────────

/**
 * 创建一个新的 OpencodeClient 实例，连接到已运行的 mimo server。
 *
 * @param config - 客户端配置，包括 directory、baseUrl 等
 * @returns 已配置的 OpencodeClient 实例
 *
 * @example
 * ```ts
 * const client = createClient({ directory: '/home/user/my-project' });
 * ```
 */
export function createClient(config?: ClientFactoryConfig): OpencodeClient {
  return createOpencodeClient(config);
}

/**
 * 获取或创建全局单例客户端。
 *
 * 首次调用时创建新实例并缓存，后续调用返回同一实例。
 * 适用于大多数只需要一个 mimo 连接的应用场景。
 *
 * @param config - 客户端配置（仅在首次创建时生效）
 * @returns 缓存的单例 OpencodeClient
 *
 * @example
 * ```ts
 * const client = getOrCreateClient({ directory: process.cwd() });
 * ```
 */
export function getOrCreateClient(config?: ClientFactoryConfig): OpencodeClient {
  if (!_cachedClient) {
    _cachedClient = createOpencodeClient(config);
  }
  return _cachedClient;
}

/**
 * 检测客户端与 mimo server 的连通性。
 *
 * 通过调用 `project.current()` 来验证连接是否正常。
 * 连接正常时返回 true，异常时返回 false（不会抛出异常）。
 *
 * @param client - 要检测的 OpencodeClient 实例
 * @returns 连通正常返回 true，否则返回 false
 *
 * @example
 * ```ts
 * const ok = await pingClient(client);
 * if (!ok) console.error('无法连接到 mimo server');
 * ```
 */
export async function pingClient(client: OpencodeClient): Promise<boolean> {
  try {
    const result = await client.project.current();
    return result.error === undefined && result.data !== undefined;
  } catch {
    return false;
  }
}

// ─── 内嵌 server 生命周期管理 ────────────────────────────────

/**
 * 注册进程退出清理钩子。
 *
 * 监听 SIGINT/SIGTERM，首次触发时调用 `server.close()` 并退出进程。
 * 仅注册一次性清理逻辑（重复触发不会重复关闭）。
 *
 * @param server - 具有 `close()` 方法的 server 句柄
 * @returns 取消注册函数，调用后移除信号监听
 */
export function registerShutdownHandler(server: { close(): void }): () => void {
  let triggered = false;

  const handler = () => {
    if (triggered) return;
    triggered = true;
    server.close();
    process.exit(0);
  };

  process.on("SIGINT", handler);
  process.on("SIGTERM", handler);

  return () => {
    process.off("SIGINT", handler);
    process.off("SIGTERM", handler);
  };
}

/** 为 server 句柄包装自动清理逻辑（若 autoCleanup 为 false 则原样返回） */
function withAutoCleanup<S extends { close(): void }>(
  server: S,
  autoCleanup: boolean,
): S {
  if (!autoCleanup) return server;

  const unregister = registerShutdownHandler(server);
  const originalClose = server.close.bind(server);
  server.close = () => {
    unregister();
    originalClose();
  };
  return server;
}

// ─── 内嵌 server 启动（自定义实现，spawn `mimo serve`） ──────

/**
 * 通过子进程拉起 `mimo serve`。
 *
 * 由于 @mimo-ai/sdk 的 server 模块内部仍硬编码 `opencode` 二进制名，
 * 这里用 Node.js 原生 child_process 自行实现，逻辑参照上游 server.js
 * 但将二进制名和输出匹配串替换为 `mimo`。
 */
function spawnMimoProcess(options: MimoServerOptions): {
  proc: ChildProcess;
  urlPromise: Promise<string>;
} {
  const hostname = options.hostname ?? "127.0.0.1";
  const port = options.port ?? 4096;
  const timeout = options.timeout ?? 5000;

  const args = ["serve", `--hostname=${hostname}`, `--port=${port}`];
  if (options.config?.logLevel) {
    args.push(`--log-level=${options.config.logLevel}`);
  }

  const proc = spawn("mimo", args, {
    env: {
      ...process.env,
      OPENCODE_CONFIG_CONTENT: JSON.stringify(options.config ?? {}),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  const urlPromise = new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      stopProcess(proc);
      reject(new Error(`mimo server 启动超时 (${timeout}ms)`));
    }, timeout);

    let output = "";
    let resolved = false;

    const cleanup = () => {
      clearTimeout(timer);
      proc.stdout?.removeAllListeners("data");
      proc.stderr?.removeAllListeners("data");
      proc.removeAllListeners("exit");
      proc.removeAllListeners("error");
    };

    proc.stdout?.on("data", (chunk: Buffer) => {
      if (resolved) return;
      output += chunk.toString();
      const lines = output.split("\n");
      for (const line of lines) {
        if (line.startsWith("mimo server listening")) {
          const match = line.match(/on\s+(https?:\/\/[^\s]+)/);
          if (!match) {
            cleanup();
            stopProcess(proc);
            reject(new Error(`无法从输出解析 server URL: ${line}`));
            return;
          }
          clearTimeout(timer);
          resolved = true;
          resolve(match[1]);
          return;
        }
      }
    });

    proc.stderr?.on("data", (chunk: Buffer) => {
      output += chunk.toString();
    });

    proc.on("exit", (code) => {
      clearTimeout(timer);
      let msg = `mimo server 异常退出，exit code: ${code}`;
      if (output.trim()) {
        msg += `\nServer 输出: ${output.slice(-500)}`;
      }
      reject(new Error(msg));
    });

    proc.on("error", (err) => {
      clearTimeout(timer);
      reject(new Error(`无法启动 mimo 进程: ${err.message}`));
    });
  });

  return { proc, urlPromise };
}

/** 安全停止子进程 */
function stopProcess(proc: ChildProcess): void {
  try {
    if (proc.exitCode === null && proc.signalCode === null) {
      proc.kill("SIGTERM");
      // 给 2 秒优雅退出，之后强杀
      setTimeout(() => {
        try {
          if (proc.exitCode === null && proc.signalCode === null) {
            proc.kill("SIGKILL");
          }
        } catch { /* ignore */ }
      }, 2000).unref();
    }
  } catch { /* ignore */ }
}

/**
 * 拉起一个内嵌 mimo server（不创建 client）。
 *
 * 通过子进程执行 `mimo serve`，等待其就绪后返回 server 句柄。
 *
 * @param options - server 配置（hostname、port、timeout、autoCleanup 等）
 * @returns server 句柄，包含访问地址和 `close()` 方法
 */
export async function createServer(
  options?: MimoServerOptions,
): Promise<MimoServer> {
  const { autoCleanup = true, ...serverOpts } = options ?? {};
  const { proc, urlPromise } = spawnMimoProcess(serverOpts);
  const url = await urlPromise;

  const server: MimoServer = {
    url,
    close() {
      stopProcess(proc);
    },
  };

  return withAutoCleanup(server, autoCleanup);
}

/**
 * 拉起一个内嵌 mimo server，并返回与之配对的 client。
 *
 * 适用于无需依赖外部已运行 server 的脚本化场景：调用一次即可获得可用的 client，
 * 使用完毕后通过返回的 `server.close()` 释放资源（默认也会在 SIGINT/SIGTERM 时自动清理）。
 *
 * @param options - server 配置（hostname、port 等），以及是否自动清理
 * @returns `{ client, server }`，其中 `server.close()` 用于停止内嵌 server
 *
 * @example
 * ```ts
 * const { client, server } = await createEmbeddedClient();
 * const sessions = await client.session.list();
 * server.close();
 * ```
 */
export async function createEmbeddedClient(
  options?: MimoServerOptions,
): Promise<{ client: OpencodeClient; server: MimoServer }> {
  const server = await createServer(options);
  const client = createOpencodeClient({ baseUrl: server.url });
  return { client, server };
}
