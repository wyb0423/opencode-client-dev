/**
 * 通用工具函数模块
 *
 * 提供错误格式化、超时控制、重试机制等跨模块使用的辅助功能。
 */

// ─── 错误处理 ────────────────────────────────────────────────

/**
 * 将任意错误对象格式化为可读字符串。
 *
 * 适配 opencode SDK 返回的结构化错误类型（如 ApiError、ProviderAuthError 等），
 * 也兼容普通的 Error 和 string 类型。
 *
 * @param error - 可抛出的任意值
 * @returns 格式化后的错误描述
 */
export function formatErrorMessage(error: unknown): string {
  if (error && typeof error === "object" && "name" in error && "data" in error) {
    // opencode SDK 结构化错误
    const err = error as { name: string; data: { message?: string } };
    return `[${err.name}] ${err.data?.message ?? JSON.stringify(err.data)}`;
  }

  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "string") {
    return error;
  }

  return JSON.stringify(error);
}

/**
 * opencode SDK 各接口返回的标准结果结构（`{ data, error }`）。
 * 默认配置下 SDK 不会抛出异常（`throwOnError: false`），
 * 需要调用方自行检查 `error` 字段。
 */
export interface SdkResult<T> {
  data?: T;
  error?: unknown;
}

/**
 * 统一解包 SDK 的 `{ data, error }` 结果。
 *
 * 存在 `error` 时抛出格式化后的错误，否则返回 `data`。
 * 用于替代各模块中重复的 `if (result.error) throw ...` 样板代码。
 *
 * 注意：部分接口（如 204 No Content）成功时 `data` 本身就是 `undefined`，
 * 因此本函数不会对"缺失 data"额外报错——是否存在 `error` 才是判断成功与否的依据，
 * 这与 SDK 自身的设计（`data`/`error` 互斥）保持一致。
 *
 * @param result - SDK 方法返回的 `{ data, error }` 结果
 * @param context - 错误信息前缀，用于说明失败的操作（如 "创建会话失败"）
 * @returns 解包后的 `data`
 *
 * @example
 * ```ts
 * const result = await client.session.list();
 * const sessions = unwrapResult(result, "列出会话失败");
 * ```
 */
export function unwrapResult<T>(result: SdkResult<T>, context: string): T {
  if (result.error) {
    throw new Error(`${context}: ${formatErrorMessage(result.error)}`);
  }
  return result.data as T;
}

// ─── 超时控制 ────────────────────────────────────────────────

/**
 * 为 Promise 添加超时限制。
 *
 * 如果 promise 在指定时间内未完成，则抛出超时错误。
 *
 * @param promise - 要包装的 Promise
 * @param ms - 超时毫秒数
 * @returns 原始 Promise 的结果（超时则抛出）
 *
 * @example
 * ```ts
 * const data = await withTimeout(fetchData(), 5000);
 * ```
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`操作超时 (${ms}ms)`));
    }, ms);
  });

  try {
    const result = await Promise.race([promise, timeout]);
    return result;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// ─── 重试机制 ────────────────────────────────────────────────

/** 重试配置选项 */
export interface RetryOptions {
  /** 最大重试次数，默认 3 */
  maxRetries?: number;
  /** 重试间隔基数（毫秒），默认 1000 */
  delayMs?: number;
  /** 指数退避因子，默认 2（即延迟依次为 1s, 2s, 4s...） */
  backoffFactor?: number;
  /**
   * 判断错误是否应该重试。
   * 返回 true 表示需要重试，false 表示直接抛出。
   * 默认所有错误都重试。
   */
  shouldRetry?: (error: unknown) => boolean;
}

/**
 * 为异步函数添加自动重试能力。
 *
 * 失败时按指数退避策略自动重试，适用于网络请求等可能出现瞬时失败的操作。
 *
 * @param fn - 要执行的异步函数
 * @param options - 重试配置
 * @returns 函数执行结果
 *
 * @example
 * ```ts
 * const data = await withRetry(() => fetchSomething(), { maxRetries: 5 });
 * ```
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options?: RetryOptions,
): Promise<T> {
  const maxRetries = options?.maxRetries ?? 3;
  const delayMs = options?.delayMs ?? 1000;
  const backoffFactor = options?.backoffFactor ?? 2;
  const shouldRetry = options?.shouldRetry ?? (() => true);

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;

      if (attempt >= maxRetries || !shouldRetry(err)) {
        throw err;
      }

      // 指数退避延迟
      const delay = delayMs * Math.pow(backoffFactor, attempt);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  // 理论上不会走到这里，但 TypeScript 需要
  throw lastError;
}
