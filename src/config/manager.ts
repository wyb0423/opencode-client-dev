/**
 * 配置管理模块
 *
 * 封装 opencode 的配置读写功能，
 * 包括获取当前配置、更新配置项、列出 provider 等。
 */

import type { OpencodeClient, Config, Provider } from "@opencode-ai/sdk/client";
import { unwrapResult } from "../utils/helpers.js";

/**
 * ConfigManager 提供静态方法来管理 opencode 配置。
 */
export class ConfigManager {
  /**
   * 获取当前配置。
   *
   * @param client - OpencodeClient 实例
   * @returns 当前配置对象
   */
  static async getConfig(client: OpencodeClient): Promise<Config> {
    const result = await client.config.get();
    return unwrapResult(result, "获取配置失败");
  }

  /**
   * 更新配置。
   *
   * 传入的字段会与服务端当前配置合并（`Config` 中的字段均为可选，
   * 因此只需传入需要变更的部分）。
   *
   * @param client - OpencodeClient 实例
   * @param params - 要更新的配置字段（`Config` 的部分或全部字段）
   * @returns 更新后的配置
   */
  static async updateConfig(client: OpencodeClient, params: Config): Promise<Config> {
    const result = await client.config.update({
      body: params,
    });
    return unwrapResult(result, "更新配置失败");
  }

  /**
   * 列出所有已配置的 AI provider（配置层面，含默认模型信息）。
   *
   * @param client - OpencodeClient 实例
   * @returns provider 列表及默认模型映射
   */
  static async listConfigProviders(client: OpencodeClient) {
    const result = await client.config.providers();
    return unwrapResult(result, "获取 config providers 失败");
  }

  /**
   * 列出所有可用的 provider（包含认证状态等运行时信息）。
   *
   * @param client - OpencodeClient 实例
   * @returns provider 列表
   */
  static async listProviders(client: OpencodeClient) {
    const result = await client.provider.list();
    return unwrapResult(result, "获取 provider 列表失败");
  }
}

export type { Config, Provider };
