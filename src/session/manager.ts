/**
 * 会话管理模块
 *
 * 封装 OpencodeClient.session 下的各种操作，提供语义化的高层 API。
 * 包括：会话 CRUD、发送 prompt、fork、diff、汇总等。
 */

import type { OpencodeClient } from "@opencode-ai/sdk/client";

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

/** Prompt 发送结果 */
export interface PromptResult {
  /** 会话 ID */
  sessionID: string;
  /** 响应数据 */
  data: unknown;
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
  static async listSessions(client: OpencodeClient) {
    const result = await client.session.list();
    if (result.error) {
      throw new Error(`列出会话失败: ${JSON.stringify(result.error)}`);
    }
    return result.data;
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
  ) {
    const result = await client.session.create({
      body: {
        title: params?.title,
        parentID: params?.parentID,
      },
      query: {
        directory: params?.directory,
      },
    });

    if (result.error) {
      throw new Error(`创建会话失败: ${JSON.stringify(result.error)}`);
    }
    return result.data;
  }

  /**
   * 获取指定会话的详细信息。
   *
   * @param client - OpencodeClient 实例
   * @param sessionID - 会话 ID
   * @returns 会话详情
   */
  static async getSession(client: OpencodeClient, sessionID: string) {
    const result = await client.session.get({
      path: { id: sessionID },
    });

    if (result.error) {
      throw new Error(`获取会话失败: ${JSON.stringify(result.error)}`);
    }
    return result.data;
  }

  /**
   * 向指定会话发送 prompt 消息。
   *
   * 该方法是同步的，会等待服务端返回完整的 AI 响应（可能耗时较长）。
   *
   * @param client - OpencodeClient 实例
   * @param sessionID - 目标会话 ID
   * @param message - 要发送的消息文本内容
   * @returns 响应结果（包含 sessionID 和响应数据）
   */
  static async sendPrompt(
    client: OpencodeClient,
    sessionID: string,
    message: string,
  ) {
    const result = await client.session.prompt({
      path: { id: sessionID },
      body: {
        parts: [{ type: "text", text: message }],
      },
    });

    if (result.error) {
      throw new Error(`发送 prompt 失败: ${JSON.stringify(result.error)}`);
    }
    return {
      sessionID,
      data: result.data,
    } satisfies PromptResult;
  }

  /**
   * 发送 prompt 并以异步方式返回（不等待模型完成）。
   *
   * 适用于需要立即返回、通过事件或轮询获取结果的场景。
   *
   * @param client - OpencodeClient 实例
   * @param sessionID - 目标会话 ID
   * @param message - 要发送的消息文本内容
   * @returns 异步响应数据
   */
  static async sendPromptAsync(
    client: OpencodeClient,
    sessionID: string,
    message: string,
  ) {
    const result = await client.session.promptAsync({
      path: { id: sessionID },
      body: {
        parts: [{ type: "text", text: message }],
      },
    });

    if (result.error) {
      throw new Error(`发送异步 prompt 失败: ${JSON.stringify(result.error)}`);
    }
    return result.data;
  }

  /**
   * 获取会话的消息列表。
   *
   * @param client - OpencodeClient 实例
   * @param sessionID - 会话 ID
   * @returns 消息列表
   */
  static async getMessages(client: OpencodeClient, sessionID: string) {
    const result = await client.session.messages({
      path: { id: sessionID },
    });

    if (result.error) {
      throw new Error(`获取消息列表失败: ${JSON.stringify(result.error)}`);
    }
    return result.data;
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
  ) {
    const result = await client.session.fork({
      path: { id: sessionID },
      body: { messageID },
    });

    if (result.error) {
      throw new Error(`Fork 会话失败: ${JSON.stringify(result.error)}`);
    }
    return result.data;
  }

  /**
   * 获取会话的文件变更 diff。
   *
   * @param client - OpencodeClient 实例
   * @param sessionID - 会话 ID
   * @returns diff 数据（文件变更的增删行数列表）
   */
  static async getSessionDiff(client: OpencodeClient, sessionID: string) {
    const result = await client.session.diff({
      path: { id: sessionID },
    });

    if (result.error) {
      throw new Error(`获取 diff 失败: ${JSON.stringify(result.error)}`);
    }
    return result.data;
  }

  /**
   * 汇总会话内容。
   *
   * @param client - OpencodeClient 实例
   * @param sessionID - 会话 ID
   * @returns 汇总结果
   */
  static async summarizeSession(client: OpencodeClient, sessionID: string) {
    const result = await client.session.summarize({
      path: { id: sessionID },
    });

    if (result.error) {
      throw new Error(`汇总会话失败: ${JSON.stringify(result.error)}`);
    }
    return result.data;
  }

  /**
   * 获取会话的子会话列表。
   *
   * @param client - OpencodeClient 实例
   * @param sessionID - 父会话 ID
   * @returns 子会话列表
   */
  static async getChildren(client: OpencodeClient, sessionID: string) {
    const result = await client.session.children({
      path: { id: sessionID },
    });

    if (result.error) {
      throw new Error(`获取子会话失败: ${JSON.stringify(result.error)}`);
    }
    return result.data;
  }

  /**
   * 删除指定会话。
   *
   * 注意：此操作不可逆，会删除会话及其所有数据。
   *
   * @param client - OpencodeClient 实例
   * @param sessionID - 要删除的会话 ID
   */
  static async deleteSession(client: OpencodeClient, sessionID: string) {
    const result = await client.session.delete({
      path: { id: sessionID },
    });

    if (result.error) {
      throw new Error(`删除会话失败: ${JSON.stringify(result.error)}`);
    }
  }

  /**
   * 中止正在运行的会话。
   *
   * @param client - OpencodeClient 实例
   * @param sessionID - 要中止的会话 ID
   */
  static async abortSession(client: OpencodeClient, sessionID: string) {
    const result = await client.session.abort({
      path: { id: sessionID },
    });

    if (result.error) {
      throw new Error(`中止会话失败: ${JSON.stringify(result.error)}`);
    }
  }

  /**
   * 获取全局会话状态。
   *
   * 注意：此方法返回的是按 sessionID 索引的状态字典，不需要传入 sessionID。
   *
   * @param client - OpencodeClient 实例
   * @param directory - 项目目录（可选）
   * @returns 会话状态字典
   */
  static async getSessionStatus(
    client: OpencodeClient,
    directory?: string,
  ) {
    const result = await client.session.status({
      query: { directory },
    });

    if (result.error) {
      throw new Error(`获取会话状态失败: ${JSON.stringify(result.error)}`);
    }
    return result.data;
  }
}
