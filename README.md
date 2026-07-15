# OpenCode SDK Client

基于 `@opencode-ai/sdk` (v1.18.1) 的 TypeScript 客户端封装库。提供高层次的抽象和便捷工具，涵盖会话管理、文件操作、事件订阅、配置管理等常见使用场景，帮助开发者快速上手 opencode 集成开发。

## 特性

- **两种连接方式** — 连接已运行的 `opencode serve`，或用一行代码内嵌启动一个 server
- **会话管理** — 创建、查询、Fork、Prompt 发送、Diff 获取、会话汇总
- **文件操作** — 文件读取、目录列出、文件查找、文本搜索、符号搜索
- **事件订阅** — 基于 EventEmitter 的 SSE 事件流封装，支持项目级/全局级两种范围、自动重连和指数退避
- **配置管理** — 配置读写、Provider 列出
- **工具函数** — 错误格式化（`unwrapResult`/`formatErrorMessage`）、超时控制、重试机制
- **类型安全** — 完整的 TypeScript 类型定义，均直接派生自 SDK 实际的生成类型（而非手工猜测）
- **丰富注释** — 所有公开 API 均有 JSDoc 文档

## 安装

```bash
npm install
```

## 快速开始

```ts
import { createClient, SessionManager, FileOperations, pingClient } from 'opencode-sdk-client';

// 1. 创建客户端
const client = createClient({ directory: '/path/to/your/project' });

// 2. 检测连通性
const ok = await pingClient(client);
if (!ok) throw new Error('opencode server 未运行');

// 3. 创建会话并发送 prompt
const session = await SessionManager.createSession(client, {
  title: '代码审查会话',
});
const result = await SessionManager.sendPrompt(
  client,
  session.id,
  '请审查 src/index.ts 中的代码',
);

// 4. 读取文件
const content = await FileOperations.readFile(client, 'src/index.ts');
console.log(content);

// 5. 搜索文本
const todos = await FileOperations.findText(client, 'TODO');
```

## 两种连接方式

`@opencode-ai/sdk` 支持两种使用姿势，本库对两者都做了封装：

### 方式一：连接到已运行的 server（`createClient`）

适合你已经在另一个终端 / 作为常驻服务运行了 `opencode serve` 的场景，多个客户端可共享同一个 server 实例。

```ts
import { createClient, pingClient } from 'opencode-sdk-client';

const client = createClient({ directory: '/path/to/your/project' });
if (!(await pingClient(client))) throw new Error('opencode server 未运行');
```

### 方式二：内嵌启动一个 server（`createEmbeddedClient`）

适合一次性脚本、测试、CI 等场景 —— 无需提前手动启动 server，SDK 会通过 `createOpencode()` 自动拉起一个 `opencode serve` 子进程并返回与之连接好的 client。进程退出（含 `Ctrl+C`）时会自动关闭该子进程，无需手动清理。

```ts
import { createEmbeddedClient } from 'opencode-sdk-client';

const { client, server } = await createEmbeddedClient();
console.log('server 运行于', server.url);

// ... 使用 client 执行操作 ...

server.close(); // 正常退出路径下显式关闭；异常退出/Ctrl+C 由自动注册的信号处理器兜底
```

若只需要 server 本身（自己管理 client），可以用 `createServer()`；若需要完全自行处理进程信号，传入 `{ autoCleanup: false }` 关闭自动注册的 `SIGINT`/`SIGTERM` 处理器。

> **注意**：这两种方式底层调用的都是本机 PATH 中的 `opencode` 可执行文件（内嵌方式通过子进程拉起 `opencode serve`），因此无论哪种方式都需要本机已安装 opencode CLI。

## 安全说明

- server 默认绑定 `127.0.0.1`（仅本机可访问），`createEmbeddedClient`/`createServer` 可通过 `{ hostname, port }` 覆盖。
- 经核对 SDK v1 实际随包附带的类型定义（`dist/gen/types.gen.d.ts`），其 `Config` 类型**不包含**密码/CORS 等访问控制字段 —— v1 的 server 本身不提供请求级鉴权。若需要将 server 暴露到 `127.0.0.1` 之外，请自行在前面加一层反向代理/鉴权，不要假设 SDK 会替你做这件事。

## 项目结构

```
opencode-dev/
├── src/
│   ├── index.ts              # 统一导出入口
│   ├── client.ts             # 客户端工厂、单例、连通性检测
│   ├── session/
│   │   ├── index.ts          # 导出
│   │   └── manager.ts        # 会话管理器（CRUD、Prompt、Fork、Diff、汇总）
│   ├── file/
│   │   ├── index.ts          # 导出
│   │   └── operations.ts     # 文件操作（读取、列表、查找、搜索）
│   ├── events/
│   │   ├── index.ts          # 导出
│   │   └── subscriber.ts     # SSE 事件订阅器（EventEmitter + 自动重连）
│   ├── config/
│   │   ├── index.ts          # 导出
│   │   └── manager.ts        # 配置管理器
│   └── utils/
│       ├── index.ts          # 导出
│       └── helpers.ts        # 工具函数（错误格式化、超时、重试）
├── examples/
│   ├── basic-connect.ts      # 基础连接与项目信息
│   ├── session-management.ts # 会话管理示例
│   ├── file-operations.ts    # 文件操作示例
│   └── embedded-server.ts    # 内嵌 server 示例（无需手动启动 opencode serve）
├── package.json
├── tsconfig.json             # 主项目 tsconfig（仅覆盖 src/）
├── tsconfig.examples.json    # 用于类型检查 examples/ 的独立 tsconfig
├── .gitignore
├── README.md                 # 本文件
└── API_REFERENCE.md          # SDK API 速查表
```

## API 概览

### 客户端 (client.ts)

| 函数 | 说明 |
|------|------|
| `createClient(config?)` | 连接到已运行的 opencode server，创建新的 OpencodeClient 实例 |
| `getOrCreateClient(config?)` | 获取或创建单例客户端（连接已运行的 server） |
| `pingClient(client)` | 检测与 opencode server 的连通性 |
| `createEmbeddedClient(options?)` | 内嵌启动 server 并返回 `{ client, server }`（`autoCleanup` 默认 `true`） |
| `createServer(options?)` | 仅内嵌启动 server，返回 `{ url, close() }`（`autoCleanup` 默认 `true`） |
| `registerShutdownHandler(server)` | 手动为任意 `{ close() }` 注册 `SIGINT`/`SIGTERM` 自动关闭，返回取消注册函数 |

### 会话管理 (SessionManager)

| 方法 | 说明 |
|------|------|
| `listSessions(client)` | 列出所有会话 |
| `createSession(client, params?)` | 创建新会话（`title`、`parentID`、`directory`） |
| `getSession(client, sessionID)` | 获取会话详情 |
| `sendPrompt(client, sessionID, message, options?)` | 发送 prompt（同步等待），`options` 可覆盖 `model`/`agent`/`system`/`directory` |
| `sendPromptAsync(client, sessionID, message, options?)` | 发送 prompt（异步，立即返回，204 无响应体） |
| `getMessages(client, sessionID)` | 获取会话消息列表，返回 `Array<{ info, parts }>`（见下方说明） |
| `forkSession(client, sessionID, messageID)` | 从指定消息处 fork |
| `getSessionDiff(client, sessionID)` | 获取会话文件变更 diff |
| `summarizeSession(client, sessionID)` | 汇总会话 |
| `getChildren(client, sessionID)` | 获取子会话列表 |
| `deleteSession(client, sessionID)` | 删除会话 |
| `abortSession(client, sessionID)` | 中止运行中的会话 |
| `getSessionStatus(client, directory?)` | 获取会话状态字典（按 `sessionID` 索引），参数是 `directory` 而非 `sessionID` |

> **`getMessages` 返回结构**：每条记录是 `{ info: Message; parts: Part[] }`，角色在 `info.role`（`"user" \| "assistant"`），文本内容需要从 `parts` 中筛选提取，例如：
> ```ts
> const text = parts.filter(p => p.type === 'text').map(p => p.text).join(' ');
> ```

### 文件操作 (FileOperations)

| 方法 | 说明 |
|------|------|
| `readFile(client, filePath)` | 读取文件内容，返回 `FileContent`（`content` 为必填字符串） |
| `listDirectory(client, dirPath)` | 列出目录内容，返回 `FileNode[]` |
| `findFiles(client, query, directory?, dirs?)` | 按 glob 模式查找文件，返回**纯路径字符串数组** `string[]` |
| `findText(client, pattern, directory?)` | 在文件内容中搜索文本，返回 ripgrep JSON 格式结果（见下方说明） |
| `findSymbols(client, query, directory?)` | 在工作区中搜索符号，返回 `Symbol[]` |
| `getFileStatus(client, directory?)` | 获取文件状态，返回 `File[]`（`{ status, path, added, removed }`） |

> **`findText` 返回结构**：`Array<{ path: { text }; lines: { text }; line_number; absolute_offset; submatches }>`（ripgrep JSON 格式）—— 路径在 `path.text`，行号在 `line_number`，行内容在 `lines.text`，**不是** `r.file`/`r.line` 这种扁平字段。
>
> **`findFiles` 返回结构**：`string[]`（纯路径字符串数组），直接使用即可，无需 `.path`/`.file` 取值。

### 事件订阅 (EventSubscriber)

底层对应 SDK 的两个 SSE 端点，通过构造函数的 `scope` 选项切换（默认 `"project"`）：

- `scope: "project"` → `client.event.subscribe()`（`/event`）—— 仅当前 client 所属项目/目录的事件。
- `scope: "global"` → `client.global.event()`（`/global/event`）—— 跨项目实例的全局事件，事件数据中会附带来源 `directory` 字段。

事件类型（`OpencodeEventType`）直接派生自 SDK 的 `Event` 联合类型，随 SDK 版本自动同步。

```ts
import { EventSubscriber } from 'opencode-sdk-client';

const subscriber = new EventSubscriber(client, {
  scope: 'project',   // 或 'global'
  maxRetries: 5,       // 最大重连次数
  retryDelay: 1000,    // 初始重连延迟 (ms)
  backoffFactor: 2,    // 指数退避因子
});

// 监听特定事件
subscriber.on('session.updated', (data) => {
  console.log('会话已更新', data);
});

// 监听所有事件
subscriber.on('*', ({ type, data }) => {
  console.log(`事件: ${type}`, data);
});

// 监听重连
subscriber.on('reconnecting', ({ retryCount, delay }) => {
  console.log(`重连中... 第 ${retryCount} 次, 延迟 ${delay}ms`);
});

await subscriber.start();
// ... 稍后
await subscriber.stop();
```

### 工具函数 (utils)

| 函数 | 说明 |
|------|------|
| `unwrapResult(result, context)` | 统一解包 SDK 的 `{ data, error }` 结果：有 `error` 则抛出（消息前缀为 `context`），否则返回 `data` |
| `formatErrorMessage(error)` | 格式化错误对象为可读字符串（`unwrapResult` 内部使用） |
| `withTimeout(promise, ms)` | 为 Promise 添加超时限制 |
| `withRetry(fn, options?)` | 为异步函数添加自动重试（指数退避） |

## 已知限制

SDK 包同时导出了一个 `./v2` 子路径（`@opencode-ai/sdk/v2`），带有结构化输出支持（`OutputFormat`、`StructuredOutputError`、`retryCount` 等）。经核对，该子路径存在大量重复编号的类（`Session`/`Session2`/`Session3`、`Config`/`Config2`、`Auth`/`Auth2`、`Permission`/`Permission2`/`Permission3` 等），是明显尚未稳定的生成代码，且包的根导出（`.`，即本库依赖的入口）解析到的是 v1（`dist/index.d.ts`）。**本库刻意只封装 v1**，未采用 v2 / 结构化输出能力 —— 如果你的场景强依赖结构化输出，需要直接使用 `@opencode-ai/sdk/v2`（不在本库封装范围内），并自行承担该子路径尚不稳定的风险。

## 运行示例

`basic-connect.ts` / `session-management.ts` / `file-operations.ts` 三个示例连接的是**已运行**的 opencode server，需要先手动启动；`embedded-server.ts` 则会自己拉起并管理 server 子进程，不需要提前启动。

```bash
# 基础连接示例（需要本地已运行 opencode server）
npx tsx examples/basic-connect.ts

# 会话管理示例（需要本地已运行 opencode server）
npx tsx examples/session-management.ts

# 文件操作示例（需要本地已运行 opencode server）
npx tsx examples/file-operations.ts

# 内嵌 server 示例（无需手动启动，自动拉起/关闭子进程）
npx tsx examples/embedded-server.ts
```

## 构建

```bash
npm run build           # 编译 TypeScript 到 dist/
npm run dev             # 监视模式编译
npm run check           # 类型检查 src/ 与 examples/（不输出文件）
npm run check:src       # 仅类型检查 src/
npm run check:examples  # 仅类型检查 examples/（使用 tsconfig.examples.json）
npm run clean           # 清理构建产物
```

## 依赖

- `@opencode-ai/sdk` ^1.18.1 — OpenCode 服务端 SDK
- TypeScript ^5.8 — 类型系统和编译工具
- Node.js >= 22 — 运行环境

## 许可

MIT
