/**
 * 客户端工厂模块
 *
 * 提供两种连接 opencode 的方式：
 * 1. 连接到已运行的外部 server（`createClient` / `getOrCreateClient`）——
 *    适用于本地已通过 `opencode serve` 或 TUI 启动了服务端的场景。
 * 2. 自行拉起一个内嵌 server 并返回配套 client（`createEmbeddedClient` / `createServer`）——
 *    适用于脚本化场景，无需用户预先手动启动 opencode。
 *
 * 两种方式均基于 @opencode-ai/sdk 官方导出的工厂函数封装。
 */

import {
  createOpencodeClient,
  type OpencodeClient,
  type OpencodeClientConfig,
} from "@opencode-ai/sdk/client";
import { createOpencode } from "@opencode-ai/sdk";
import { createOpencodeServer, type ServerOptions } from "@opencode-ai/sdk/server";

/**
 * 创建客户端时的配置参数。
 * 直接使用 SDK 提供的 OpencodeClientConfig 类型，确保完全兼容。
 */
export type ClientFactoryConfig = OpencodeClientConfig & {
  /** 项目目录路径。传入后客户端将作用于指定目录下的 opencode 项目。 */
  directory?: string;
};

// ─── 单例缓存 ────────────────────────────────────────────────

/** 缓存的客户端单例 */
let _cachedClient: OpencodeClient | null = null;

// ─── 工厂函数 ────────────────────────────────────────────────

/**
 * 创建一个新的 OpencodeClient 实例。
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
 * 适用于大多数只需要一个 opencode 连接的应用场景。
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
 * 检测客户端与 opencode server 的连通性。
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
 * if (!ok) console.error('无法连接到 opencode server');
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

/** 内嵌 server 的关闭句柄 */
export interface EmbeddedServer {
  /** server 的访问地址（如 `http://127.0.0.1:4096`） */
  url: string;
  /** 关闭 server（幂等） */
  close(): void;
}

/** 创建内嵌 server / client 时的可选配置 */
export interface EmbeddedServerOptions extends ServerOptions {
  /**
   * 进程收到 SIGINT/SIGTERM 时是否自动关闭该 server。
   * 默认为 `true`——因为这个 server 是本库自行拉起的子进程，理应由本库负责回收；
   * 若为外部已运行的 server 创建的 client（`createClient`/`getOrCreateClient`），
   * 则不受此项影响，调用方自行管理其生命周期。
   */
  autoCleanup?: boolean;
}

/**
 * 注册进程退出清理钩子。
 *
 * 监听 SIGINT/SIGTERM，首次触发时调用 `server.close()` 并退出进程。
 * 仅注册一次性清理逻辑（重复触发不会重复关闭）。
 *
 * @param server - 具有 `close()` 方法的 server 句柄
 * @returns 取消注册函数，调用后移除信号监听（不会影响已关闭的 server）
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

/**
 * 拉起一个内嵌 opencode server，并返回与之配对的 client。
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
  options?: EmbeddedServerOptions,
): Promise<{ client: OpencodeClient; server: EmbeddedServer }> {
  const { autoCleanup = true, ...serverOptions } = options ?? {};
  const { client, server } = await createOpencode(serverOptions);
  return { client, server: withAutoCleanup(server, autoCleanup) };
}

/**
 * 仅拉起一个内嵌 opencode server（不创建 client）。
 *
 * 适用于需要自行控制 client 创建时机的场景，例如将 server.url 传递给
 * 其他进程或通过 `createOpencodeClient({ baseUrl: server.url })` 延迟连接。
 *
 * @param options - server 配置（hostname、port 等），以及是否自动清理
 * @returns server 句柄，包含访问地址和 `close()` 方法
 *
 * @example
 * ```ts
 * const server = await createServer({ port: 4096 });
 * console.log(`server 已启动: ${server.url}`);
 * ```
 */
export async function createServer(
  options?: EmbeddedServerOptions,
): Promise<EmbeddedServer> {
  const { autoCleanup = true, ...serverOptions } = options ?? {};
  const server = await createOpencodeServer(serverOptions);
  return withAutoCleanup(server, autoCleanup);
}
