/**
 * 配置管理模块
 *
 * 封装 opencode 的配置读写功能，
 * 包括获取当前配置、更新配置项、列出 provider 等。
 */

import type { OpencodeClient } from "@opencode-ai/sdk/client";

/** 配置更新参数 */
export interface ConfigUpdateParams {
  /** 要更新的配置项键值对 */
  settings?: Record<string, unknown>;
  /** 其他可配置字段 */
  [key: string]: unknown;
}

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
  static async getConfig(client: OpencodeClient) {
    const result = await client.config.get();

    if (result.error) {
      throw new Error(`获取配置失败: ${JSON.stringify(result.error)}`);
    }
    return result.data;
  }

  /**
   * 更新配置。
   *
   * @param client - OpencodeClient 实例
   * @param params - 要更新的配置参数
   * @returns 更新后的配置
   */
  static async updateConfig(
    client: OpencodeClient,
    params: ConfigUpdateParams,
  ) {
    const result = await client.config.update({
      body: params as any,
    });

    if (result.error) {
      throw new Error(`更新配置失败: ${JSON.stringify(result.error)}`);
    }
    return result.data;
  }

  /**
   * 列出所有已配置的 AI provider。
   *
   * @param client - OpencodeClient 实例
   * @returns provider 列表
   */
  static async listConfigProviders(client: OpencodeClient) {
    const result = await client.config.providers();

    if (result.error) {
      throw new Error(`获取 config providers 失败: ${JSON.stringify(result.error)}`);
    }
    return result.data;
  }

  /**
   * 列出所有可用的 provider（包含认证信息）。
   *
   * @param client - OpencodeClient 实例
   * @returns provider 列表
   */
  static async listProviders(client: OpencodeClient) {
    const result = await client.provider.list();

    if (result.error) {
      throw new Error(`获取 provider 列表失败: ${JSON.stringify(result.error)}`);
    }
    return result.data;
  }
}
