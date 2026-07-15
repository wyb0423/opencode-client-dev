/**
 * 文件操作模块
 *
 * 封装了 opencode 的文件读写、目录浏览、文本搜索、符号查找等功能。
 * 所有方法均为静态方法，需要传入 OpencodeClient 实例。
 */

import type { OpencodeClient } from "@opencode-ai/sdk/client";

/**
 * FileOperations 提供静态方法来操作文件系统。
 *
 * 通过调用 opencode 服务端的文件相关 API，
 * 可以在项目目录内进行文件读写、搜索等操作。
 */
export class FileOperations {
  /**
   * 读取指定文件的内容。
   *
   * @param client - OpencodeClient 实例
   * @param filePath - 相对于项目根目录的文件路径（必填）
   * @returns 文件内容字符串
   *
   * @example
   * ```ts
   * const content = await FileOperations.readFile(client, 'src/index.ts');
   * console.log(content);
   * ```
   */
  static async readFile(
    client: OpencodeClient,
    filePath: string,
  ): Promise<string> {
    const result = await client.file.read({
      query: { path: filePath },
    });

    if (result.error) {
      throw new Error(
        `读取文件失败 [${filePath}]: ${JSON.stringify(result.error)}`,
      );
    }
    // FileContent 包含 content 字段
    return (result.data as any)?.content ?? JSON.stringify(result.data);
  }

  /**
   * 列出目录中的文件和子目录。
   *
   * @param client - OpencodeClient 实例
   * @param dirPath - 目录路径（必填，相对于项目根目录）
   * @returns 文件/目录条目列表
   *
   * @example
   * ```ts
   * const files = await FileOperations.listDirectory(client, 'src');
   * files.forEach(f => console.log(f.name));
   * ```
   */
  static async listDirectory(client: OpencodeClient, dirPath: string) {
    const result = await client.file.list({
      query: { path: dirPath },
    });

    if (result.error) {
      throw new Error(`列出目录失败: ${JSON.stringify(result.error)}`);
    }
    return result.data;
  }

  /**
   * 按 glob 模式查找文件。
   *
   * @param client - OpencodeClient 实例
   * @param query - 文件搜索查询（glob 模式，如 `**​/*.ts`）
   * @param directory - 搜索的起始目录（可选）
   * @param dirs - 是否包含目录（默认 false）
   * @returns 匹配的文件路径列表
   *
   * @example
   * ```ts
   * const tsFiles = await FileOperations.findFiles(client, '**​/*.ts');
   * ```
   */
  static async findFiles(
    client: OpencodeClient,
    query: string,
    directory?: string,
    dirs?: boolean,
  ) {
    const result = await client.find.files({
      query: {
        query,
        directory,
        dirs: dirs ? "true" : "false",
      },
    });

    if (result.error) {
      throw new Error(`查找文件失败: ${JSON.stringify(result.error)}`);
    }
    return result.data;
  }

  /**
   * 在文件内容中搜索文本（支持正则表达式）。
   *
   * @param client - OpencodeClient 实例
   * @param pattern - 搜索模式（支持正则表达式）
   * @param directory - 搜索的起始目录（可选）
   * @returns 匹配结果列表（包含文件路径、行号和匹配内容）
   *
   * @example
   * ```ts
   * const results = await FileOperations.findText(client, 'TODO');
   * ```
   */
  static async findText(
    client: OpencodeClient,
    pattern: string,
    directory?: string,
  ) {
    const result = await client.find.text({
      query: { pattern, directory },
    });

    if (result.error) {
      throw new Error(`搜索文本失败: ${JSON.stringify(result.error)}`);
    }
    return result.data;
  }

  /**
   * 在工作区中查找符号（函数、类、变量等）。
   *
   * @param client - OpencodeClient 实例
   * @param query - 符号搜索查询
   * @param directory - 搜索的起始目录（可选）
   * @returns 匹配的符号列表
   *
   * @example
   * ```ts
   * const symbols = await FileOperations.findSymbols(client, 'SessionManager');
   * ```
   */
  static async findSymbols(
    client: OpencodeClient,
    query: string,
    directory?: string,
  ) {
    const result = await client.find.symbols({
      query: { query, directory },
    });

    if (result.error) {
      throw new Error(`查找符号失败: ${JSON.stringify(result.error)}`);
    }
    return result.data;
  }

  /**
   * 获取文件状态信息（Git 状态等）。
   *
   * @param client - OpencodeClient 实例
   * @param directory - 项目目录（可选）
   * @returns 文件状态列表
   */
  static async getFileStatus(client: OpencodeClient, directory?: string) {
    const result = await client.file.status({
      query: { directory },
    });

    if (result.error) {
      throw new Error(`获取文件状态失败: ${JSON.stringify(result.error)}`);
    }
    return result.data;
  }
}
