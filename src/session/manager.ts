/**
 * 会话管理模块
 *
 * 封装 OpencodeClient.session 下的各种操作，提供语义化的高层 API。
 * 包括：会话 CRUD、发送 prompt、fork、diff、汇总等。
 */

import type {
  OpencodeClient,
  Session,
  SessionStatus,
  Message,
  AssistantMessage,
  Part,
  FileDiff,
} from "@opencode-ai/sdk/client";
import { unwrapResult } from "../utils/helpers.js";

// ─── 类型定义 ────────────────────────────────────────────────

/** 创建会话的参数 */
export interface CreateSessionParams {
  /** 会话标题（可选） */
  title?: string;
  /** 父会话 ID（用于创建子会话） */
  parentID?: string;
  /** 项目目录（可选） */
  directory?: string;
}

/** 发送 prompt 时的可选参数 */
export interface SendPromptOptions {
  /** 指定使用的模型（不传则使用会话/项目默认模型） */
  model?: { providerID: string; modelID: string };
  /** 指定使用的 agent（不传则使用默认 agent） */
  agent?: string;
  /** 覆盖本次请求的系统提示词 */
  system?: string;
  /** 项目目录（可选） */
  directory?: string;
}

/** 同步 prompt 发送结果 */
export interface PromptResult {
  /** 会话 ID */
  sessionID: string;
  /** 生成的助手消息元信息 */
  info: AssistantMessage;
  /** 消息内容分片（文本、工具调用等） */
  parts: Part[];
}

// ─── 会话管理器 ──────────────────────────────────────────────

/**
 * SessionManager 提供静态方法来管理 opencode 会话。
 *
 * 全部方法均为静态方法，需要传入 OpencodeClient 实例。
 * 这样设计是为了避免与客户端实例的生命周期耦合。
 */
export class SessionManager {
  /**
   * 列出所有会话。
   *
   * @param client - OpencodeClient 实例
   * @returns 会话列表
   */
  static async listSessions(client: OpencodeClient): Promise<Session[]> {
    const result = await client.session.list();
    return unwrapResult(result, "列出会话失败");
  }

  /**
   * 创建新会话。
   *
   * @param client - OpencodeClient 实例
   * @param params - 会话创建参数（title、parentID、directory）
   * @returns 创建后的会话数据
   */
  static async createSession(
    client: OpencodeClient,
    params?: CreateSessionParams,
  ): Promise<Session> {
    const result = await client.session.create({
      body: {
        title: params?.title,
        parentID: params?.parentID,
      },
      query: {
        directory: params?.directory,
      },
    });
    return unwrapResult(result, "创建会话失败");
  }

  /**
   * 获取指定会话的详细信息。
   *
   * @param client - OpencodeClient 实例
   * @param sessionID - 会话 ID
   * @returns 会话详情
   */
  static async getSession(client: OpencodeClient, sessionID: string): Promise<Session> {
    const result = await client.session.get({
      path: { id: sessionID },
    });
    return unwrapResult(result, "获取会话失败");
  }

  /**
   * 向指定会话发送 prompt 消息。
   *
   * 该方法是同步的，会等待服务端返回完整的 AI 响应（可能耗时较长）。
   *
   * @param client - OpencodeClient 实例
   * @param sessionID - 目标会话 ID
   * @param message - 要发送的消息文本内容
   * @param options - 可选的模型/agent/system 覆盖参数
   * @returns 响应结果（包含 sessionID、消息元信息与内容分片）
   */
  static async sendPrompt(
    client: OpencodeClient,
    sessionID: string,
    message: string,
    options?: SendPromptOptions,
  ): Promise<PromptResult> {
    const result = await client.session.prompt({
      path: { id: sessionID },
      query: { directory: options?.directory },
      body: {
        model: options?.model,
        agent: options?.agent,
        system: options?.system,
        parts: [{ type: "text", text: message }],
      },
    });
    const data = unwrapResult(result, "发送 prompt 失败");
    return { sessionID, info: data.info, parts: data.parts };
  }

  /**
   * 发送 prompt 并以异步方式返回（不等待模型完成）。
   *
   * 适用于需要立即返回、通过事件或轮询获取结果的场景。
   * 该接口成功时返回 204 No Content，因此没有响应体。
   *
   * @param client - OpencodeClient 实例
   * @param sessionID - 目标会话 ID
   * @param message - 要发送的消息文本内容
   * @param options - 可选的模型/agent/system 覆盖参数
   */
  static async sendPromptAsync(
    client: OpencodeClient,
    sessionID: string,
    message: string,
    options?: SendPromptOptions,
  ): Promise<void> {
    const result = await client.session.promptAsync({
      path: { id: sessionID },
      query: { directory: options?.directory },
      body: {
        model: options?.model,
        agent: options?.agent,
        system: options?.system,
        parts: [{ type: "text", text: message }],
      },
    });
    unwrapResult(result, "发送异步 prompt 失败");
  }

  /**
   * 获取会话的消息列表。
   *
   * 每条记录包含 `info`（消息元信息，区分 user/assistant）
   * 和 `parts`（实际内容分片，如文本、工具调用等）。
   *
   * @param client - OpencodeClient 实例
   * @param sessionID - 会话 ID
   * @returns 消息列表
   */
  static async getMessages(
    client: OpencodeClient,
    sessionID: string,
  ): Promise<Array<{ info: Message; parts: Part[] }>> {
    const result = await client.session.messages({
      path: { id: sessionID },
    });
    return unwrapResult(result, "获取消息列表失败");
  }

  /**
   * 从指定消息处 fork 会话。
   *
   * @param client - OpencodeClient 实例
   * @param sessionID - 源会话 ID
   * @param messageID - fork 起始的消息 ID
   * @returns fork 后的新会话数据
   */
  static async forkSession(
    client: OpencodeClient,
    sessionID: string,
    messageID: string,
  ): Promise<Session> {
    const result = await client.session.fork({
      path: { id: sessionID },
      body: { messageID },
    });
    return unwrapResult(result, "Fork 会话失败");
  }

  /**
   * 获取会话的文件变更 diff。
   *
   * @param client - OpencodeClient 实例
   * @param sessionID - 会话 ID
   * @returns diff 数据（每个文件的前后内容及增删行数）
   */
  static async getSessionDiff(client: OpencodeClient, sessionID: string): Promise<FileDiff[]> {
    const result = await client.session.diff({
      path: { id: sessionID },
    });
    return unwrapResult(result, "获取 diff 失败");
  }

  /**
   * 汇总会话内容。
   *
   * @param client - OpencodeClient 实例
   * @param sessionID - 会话 ID
   * @returns 是否汇总成功
   */
  static async summarizeSession(client: OpencodeClient, sessionID: string): Promise<boolean> {
    const result = await client.session.summarize({
      path: { id: sessionID },
    });
    return unwrapResult(result, "汇总会话失败");
  }

  /**
   * 获取会话的子会话列表。
   *
   * @param client - OpencodeClient 实例
   * @param sessionID - 父会话 ID
   * @returns 子会话列表
   */
  static async getChildren(client: OpencodeClient, sessionID: string): Promise<Session[]> {
    const result = await client.session.children({
      path: { id: sessionID },
    });
    return unwrapResult(result, "获取子会话失败");
  }

  /**
   * 删除指定会话。
   *
   * 注意：此操作不可逆，会删除会话及其所有数据。
   *
   * @param client - OpencodeClient 实例
   * @param sessionID - 要删除的会话 ID
   * @returns 是否删除成功
   */
  static async deleteSession(client: OpencodeClient, sessionID: string): Promise<boolean> {
    const result = await client.session.delete({
      path: { id: sessionID },
    });
    return unwrapResult(result, "删除会话失败");
  }

  /**
   * 中止正在运行的会话。
   *
   * @param client - OpencodeClient 实例
   * @param sessionID - 要中止的会话 ID
   * @returns 是否中止成功
   */
  static async abortSession(client: OpencodeClient, sessionID: string): Promise<boolean> {
    const result = await client.session.abort({
      path: { id: sessionID },
    });
    return unwrapResult(result, "中止会话失败");
  }

  /**
   * 获取全局会话状态。
   *
   * 注意：此方法返回的是按 sessionID 索引的状态字典，不需要传入 sessionID。
   *
   * @param client - OpencodeClient 实例
   * @param directory - 项目目录（可选）
   * @returns 会话状态字典（key 为 sessionID）
   */
  static async getSessionStatus(
    client: OpencodeClient,
    directory?: string,
  ): Promise<Record<string, SessionStatus>> {
    const result = await client.session.status({
      query: { directory },
    });
    return unwrapResult(result, "获取会话状态失败");
  }
}
