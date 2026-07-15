/**
 * 文件操作模块
 *
 * 封装了 opencode 的文件读写、目录浏览、文本搜索、符号查找等功能。
 * 所有方法均为静态方法，需要传入 OpencodeClient 实例。
 */

import type {
  OpencodeClient,
  FileNode,
  FileContent,
  File,
  Symbol as SdkSymbol,
} from "@opencode-ai/sdk/client";
import { unwrapResult } from "../utils/helpers.js";

/**
 * 文本搜索的单条匹配结果（ripgrep JSON 格式）。
 */
export interface TextMatch {
  /** 匹配所在文件路径 */
  path: { text: string };
  /** 匹配所在行的完整文本 */
  lines: { text: string };
  /** 行号（从 1 开始） */
  line_number: number;
  /** 匹配在文件中的绝对字节偏移 */
  absolute_offset: number;
  /** 行内具体匹配片段 */
  submatches: Array<{ match: { text: string }; start: number; end: number }>;
}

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
   * @returns 文件内容（文本/二进制、正文、以及可能的 diff/patch 信息）
   *
   * @example
   * ```ts
   * const file = await FileOperations.readFile(client, 'src/index.ts');
   * console.log(file.content);
   * ```
   */
  static async readFile(client: OpencodeClient, filePath: string): Promise<FileContent> {
    const result = await client.file.read({
      query: { path: filePath },
    });
    return unwrapResult(result, `读取文件失败 [${filePath}]`);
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
   * files.forEach(f => console.log(f.name, f.type));
   * ```
   */
  static async listDirectory(client: OpencodeClient, dirPath: string): Promise<FileNode[]> {
    const result = await client.file.list({
      query: { path: dirPath },
    });
    return unwrapResult(result, "列出目录失败");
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
  ): Promise<string[]> {
    const result = await client.find.files({
      query: {
        query,
        directory,
        dirs: dirs ? "true" : "false",
      },
    });
    return unwrapResult(result, "查找文件失败");
  }

  /**
   * 在文件内容中搜索文本（支持正则表达式）。
   *
   * 返回的是 ripgrep 风格的 JSON 结果：文件路径在 `path.text`，
   * 命中行号在 `line_number`，行内容在 `lines.text`。
   *
   * @param client - OpencodeClient 实例
   * @param pattern - 搜索模式（支持正则表达式）
   * @param directory - 搜索的起始目录（可选）
   * @returns 匹配结果列表
   *
   * @example
   * ```ts
   * const results = await FileOperations.findText(client, 'TODO');
   * results.forEach(r => console.log(`${r.path.text}:${r.line_number}`));
   * ```
   */
  static async findText(
    client: OpencodeClient,
    pattern: string,
    directory?: string,
  ): Promise<TextMatch[]> {
    const result = await client.find.text({
      query: { pattern, directory },
    });
    return unwrapResult(result, "搜索文本失败");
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
   * symbols.forEach(s => console.log(s.name, s.location.uri));
   * ```
   */
  static async findSymbols(
    client: OpencodeClient,
    query: string,
    directory?: string,
  ): Promise<SdkSymbol[]> {
    const result = await client.find.symbols({
      query: { query, directory },
    });
    return unwrapResult(result, "查找符号失败");
  }

  /**
   * 获取文件状态信息（相对于 VCS 的增删改状态）。
   *
   * @param client - OpencodeClient 实例
   * @param directory - 项目目录（可选）
   * @returns 变更文件列表（路径、增删行数、状态）
   */
  static async getFileStatus(client: OpencodeClient, directory?: string): Promise<File[]> {
    const result = await client.file.status({
      query: { directory },
    });
    return unwrapResult(result, "获取文件状态失败");
  }
}
