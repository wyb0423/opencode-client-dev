/**
 * 事件订阅模块
 *
 * 基于 Node.js EventEmitter 封装 opencode 的 SSE 事件流，
 * 提供类型安全的事件监听和自动重连机制。
 *
 * opencode 提供两个 SSE 端点：
 * - `client.event.subscribe()`（项目级，`/event`）——仅推送当前 client 所属项目/目录的事件；
 * - `client.global.event()`（全局级，`/global/event`）——推送跨项目实例的事件，
 *   每条事件额外带有 `directory` 字段标明来源目录。
 * 通过构造函数的 `scope` 选项在两者间切换。
 */

import { EventEmitter } from "node:events";
import type { OpencodeClient, Event, GlobalEvent } from "@opencode-ai/sdk/client";

// ─── 事件类型映射 ────────────────────────────────────────────

/**
 * opencode 服务端事件类型，直接派生自 SDK 的 `Event` 联合类型，
 * 因此会随 SDK 版本自动同步、不需要手工维护事件名称列表。
 */
export type OpencodeEventType = Event["type"];

// ─── 重连配置 ────────────────────────────────────────────────

/** 重连策略配置 */
export interface ReconnectOptions {
  /** 最大重连次数，默认 5 */
  maxRetries?: number;
  /** 重连间隔基数（毫秒），默认 1000 */
  retryDelay?: number;
  /** 重连间隔增长因子（指数退避），默认 2 */
  backoffFactor?: number;
  /**
   * 订阅范围，默认 `"project"`：
   * - `"project"`：仅当前 client 所属项目/目录的事件（`/event`）
   * - `"global"`：跨项目实例的全局事件（`/global/event`），事件数据中会附带 `directory` 字段
   */
  scope?: "project" | "global";
}

// ─── EventSubscriber 类 ──────────────────────────────────────

/**
 * EventSubscriber — 基于 EventEmitter 的 opencode 事件订阅器。
 *
 * 封装了 SSE 事件流，将原始事件流转化为 Node.js EventEmitter 事件，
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
  private scope: "project" | "global";
  private reconnectOptions: Required<Omit<ReconnectOptions, "scope">>;

  constructor(client: OpencodeClient, options?: ReconnectOptions) {
    super();
    this.client = client;
    this.scope = options?.scope ?? "project";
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
        if (this.scope === "global") {
          const sseResult = await this.client.global.event({
            signal: this.abortController.signal,
          });
          retryCount = 0;
          for await (const event of sseResult.stream) {
            if (!this.running) break;
            this.emitGlobalEvent(event);
          }
        } else {
          const sseResult = await this.client.event.subscribe({
            signal: this.abortController.signal,
          });
          retryCount = 0;
          for await (const event of sseResult.stream) {
            if (!this.running) break;
            this.emitProjectEvent(event);
          }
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

  /** 触发项目级事件（`type`/`properties` 两种监听方式） */
  private emitProjectEvent(event: Event): void {
    this.emit(event.type, event.properties);
    this.emit("*", { type: event.type, data: event.properties });
  }

  /** 触发全局事件，附带来源 `directory` */
  private emitGlobalEvent(event: GlobalEvent): void {
    const data = { ...event.payload.properties, directory: event.directory };
    this.emit(event.payload.type, data);
    this.emit("*", { type: event.payload.type, data });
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
