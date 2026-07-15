/**
 * 客户端工厂模块
 *
 * 提供 OpencodeClient 的创建、单例管理和连通性检测功能。
 * 基于 @opencode-ai/sdk 的 createOpencodeClient 封装。
 */

import {
  createOpencodeClient,
  type OpencodeClient,
  type OpencodeClientConfig,
} from "@opencode-ai/sdk/client";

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
