# OpenCode SDK Client

基于 `@opencode-ai/sdk` (v1.18.1) 的 TypeScript 客户端封装库。提供高层次的抽象和便捷工具，涵盖会话管理、文件操作、事件订阅、配置管理等常见使用场景，帮助开发者快速上手 opencode 集成开发。

## 特性

- **会话管理** — 创建、查询、Fork、Prompt 发送、Diff 获取、会话汇总
- **文件操作** — 文件读取、目录列出、文件查找、文本搜索、符号搜索
- **事件订阅** — 基于 EventEmitter 的 SSE 事件流封装，支持自动重连和指数退避
- **配置管理** — 配置读写、Provider 列出
- **工具函数** — 错误格式化、超时控制、重试机制
- **类型安全** — 完整的 TypeScript 类型定义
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
│   └── file-operations.ts    # 文件操作示例
├── package.json
├── tsconfig.json
├── .gitignore
├── README.md                 # 本文件
└── API_REFERENCE.md          # SDK API 速查表
```

## API 概览

### 客户端 (client.ts)

| 函数 | 说明 |
|------|------|
| `createClient(config?)` | 创建新的 OpencodeClient 实例 |
| `getOrCreateClient(config?)` | 获取或创建单例客户端 |
| `pingClient(client)` | 检测与 opencode server 的连通性 |

### 会话管理 (SessionManager)

| 方法 | 说明 |
|------|------|
| `listSessions(client)` | 列出所有会话 |
| `createSession(client, params?)` | 创建新会话 |
| `getSession(client, sessionID)` | 获取会话详情 |
| `sendPrompt(client, sessionID, message)` | 发送 prompt（同步等待） |
| `sendPromptAsync(client, sessionID, message)` | 发送 prompt（异步，立即返回） |
| `getMessages(client, sessionID)` | 获取会话消息列表 |
| `forkSession(client, sessionID, messageID)` | 从指定消息处 fork |
| `getSessionDiff(client, sessionID)` | 获取会话文件变更 diff |
| `summarizeSession(client, sessionID)` | 汇总会话 |
| `getChildren(client, sessionID)` | 获取子会话列表 |
| `deleteSession(client, sessionID)` | 删除会话 |
| `abortSession(client, sessionID)` | 中止运行中的会话 |
| `getSessionStatus(client, sessionID)` | 获取会话状态 |

### 文件操作 (FileOperations)

| 方法 | 说明 |
|------|------|
| `readFile(client, path)` | 读取文件内容 |
| `listDirectory(client, path?)` | 列出目录内容 |
| `findFiles(client, pattern, dir?)` | 按通配符模式查找文件 |
| `findText(client, pattern, dir?)` | 在文件内容中搜索文本 |
| `findSymbols(client, query)` | 在工作区中搜索符号 |
| `getFileStatus(client, path?)` | 获取文件状态 |

### 事件订阅 (EventSubscriber)

```ts
import { EventSubscriber } from 'opencode-sdk-client';

const subscriber = new EventSubscriber(client, {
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
| `formatErrorMessage(error)` | 格式化错误对象为可读字符串 |
| `withTimeout(promise, ms)` | 为 Promise 添加超时限制 |
| `withRetry(fn, options?)` | 为异步函数添加自动重试（指数退避） |

## 运行示例

需要本地 opencode server 正在运行。

```bash
# 基础连接示例
npx tsx examples/basic-connect.ts

# 会话管理示例
npx tsx examples/session-management.ts

# 文件操作示例
npx tsx examples/file-operations.ts
```

## 构建

```bash
npm run build       # 编译 TypeScript 到 dist/
npm run dev         # 监视模式编译
npm run check       # 仅类型检查（不输出文件）
npm run clean       # 清理构建产物
```

## 依赖

- `@opencode-ai/sdk` ^1.18.1 — OpenCode 服务端 SDK
- TypeScript ^5.8 — 类型系统和编译工具
- Node.js >= 22 — 运行环境

## 许可

MIT
