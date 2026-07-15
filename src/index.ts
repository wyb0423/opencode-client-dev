/**
 * OpenCode SDK Client — 统一导出入口
 *
 * 本模块封装了 @mimo-ai/sdk，提供了更高层次的抽象和便捷工具，
 * 涵盖会话管理、文件操作、事件订阅、配置管理等常见使用场景。
 *
 * @example
 * ```ts
 * import { createClient, SessionManager, FileOperations } from 'opencode-sdk-client';
 *
 * const client = createClient({ directory: '/path/to/project' });
 * const sessions = await SessionManager.listSessions(client);
 * ```
 */

// 客户端工厂函数
export {
  createClient,
  getOrCreateClient,
  pingClient,
  createEmbeddedClient,
  createServer,
  registerShutdownHandler,
  type ClientFactoryConfig,
  type MimoServer,
  type MimoServerOptions,
  type EmbeddedServer,
  type EmbeddedServerOptions,
} from "./client.js";

// 会话管理
export { SessionManager } from "./session/index.js";

// 文件操作
export { FileOperations } from "./file/index.js";

// 事件订阅
export { EventSubscriber } from "./events/index.js";

// 配置管理
export { ConfigManager } from "./config/index.js";

// 工具函数
export {
  formatErrorMessage,
  unwrapResult,
  withTimeout,
  withRetry,
  type SdkResult,
  type RetryOptions,
} from "./utils/index.js";
