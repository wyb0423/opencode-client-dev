/**
 * 事件订阅模块
 *
 * 基于 Node.js EventEmitter 封装 opencode 的 SSE 事件流，
 * 提供类型安全的事件监听和自动重连机制。
 */

import { EventEmitter } from "node:events";
import type { OpencodeClient } from "@opencode-ai/sdk/client";

// ─── 事件类型映射 ────────────────────────────────────────────

/**
 * opencode 服务端事件类型。
 *
 * 订阅后可以监听到对应类型的事件推送。
 */
export type OpencodeEventType =
  | "server.instance.disposed"
  | "installation.updated"
  | "installation.update-available"
  | "lsp.client.diagnostics"
  | "lsp.updated"
  | string; // 兼容未来新增的事件类型

// ─── 重连配置 ────────────────────────────────────────────────

/** 重连策略配置 */
export interface ReconnectOptions {
  /** 最大重连次数，默认 5 */
  maxRetries?: number;
  /** 重连间隔基数（毫秒），默认 1000 */
  retryDelay?: number;
  /** 重连间隔增长因子（指数退避），默认 2 */
  backoffFactor?: number;
}

// ─── EventSubscriber 类 ──────────────────────────────────────

/**
 * EventSubscriber — 基于 EventEmitter 的 opencode 事件订阅器。
 *
 * 封装了 `client.event.subscribe()` 的 SSE 流，
 * 将原始事件流转化为 Node.js EventEmitter 事件，
 * 支持自动重连和指数退避。
 *
 * @example
 * ```ts
 * const subscriber = new EventSubscriber(client);
 * subscriber.on('session.updated', (data) => {
 *   console.log('会话已更新:', data);
 * });
 * await subscriber.start();
 * // ...稍后
 * await subscriber.stop();
 * ```
 */
export class EventSubscriber extends EventEmitter {
  private client: OpencodeClient;
  private abortController: AbortController | null = null;
  private running = false;
  private reconnectOptions: Required<ReconnectOptions>;

  constructor(client: OpencodeClient, options?: ReconnectOptions) {
    super();
    this.client = client;
    this.reconnectOptions = {
      maxRetries: options?.maxRetries ?? 5,
      retryDelay: options?.retryDelay ?? 1000,
      backoffFactor: options?.backoffFactor ?? 2,
    };
  }

  /**
   * 启动事件订阅。
   *
   * 会建立 SSE 连接并开始接收服务端推送事件。
   * 连接断开时自动按配置的重连策略重试。
   *
   * @returns Promise，连接建立后 resolve
   */
  async start(): Promise<void> {
    if (this.running) return;
    this.running = true;
    this.abortController = new AbortController();

    let retryCount = 0;

    while (this.running) {
      try {
        // 订阅 opencode 事件 SSE 流
        const sseResult = await this.client.event.subscribe({
          signal: this.abortController.signal,
        });

        // 重置重试计数（成功连接后）
        retryCount = 0;

        // ServerSentEventsResult 提供 .stream 属性（AsyncGenerator）
        const stream = sseResult.stream;

        for await (const event of stream) {
          if (!this.running) break;

          const eventType = (event as any)?.type ?? "unknown";
          const eventData = (event as any)?.properties ?? event;

          // 触发特定类型事件
          this.emit(eventType, eventData);
          // 同时触发 '*' 通配符事件，便于统一监听
          this.emit("*", { type: eventType, data: eventData });
        }
      } catch (err) {
        if (!this.running) break;

        retryCount++;
        if (retryCount > this.reconnectOptions.maxRetries) {
          this.emit(
            "error",
            new Error(
              `事件订阅重连失败，已达最大重试次数 ${this.reconnectOptions.maxRetries}`,
            ),
          );
          break;
        }

        // 指数退避延迟
        const delay =
          this.reconnectOptions.retryDelay *
          Math.pow(this.reconnectOptions.backoffFactor, retryCount - 1);

        this.emit("reconnecting", { retryCount, delay });
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  /**
   * 停止事件订阅并释放资源。
   */
  async stop(): Promise<void> {
    this.running = false;
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.removeAllListeners();
  }

  /**
   * 是否正在运行。
   */
  get isRunning(): boolean {
    return this.running;
  }
}
