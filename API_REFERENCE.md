# API 参考 — OpenCode SDK 速查表

本文档列出 `@opencode-ai/sdk` 中 `OpencodeClient` 的核心 API 端点，供开发时快速查阅。

> 更完整的类型定义请参考 SDK 自带的 `.d.ts` 文件：`node_modules/@opencode-ai/sdk/dist/gen/sdk.gen.d.ts`

---

## 目录

- [Project（项目）](#project)
- [Session（会话）](#session)
- [File（文件）](#file)
- [Find（查找）](#find)
- [Config（配置）](#config)
- [Provider（AI 提供商）](#provider)
- [Tool（工具）](#tool)
- [MCP（MCP 服务器）](#mcp)
- [LSP / Formatter](#lsp--formatter)
- [PTY（伪终端）](#pty)
- [TUI（终端 UI）](#tui)
- [Event（事件）](#event)
- [其他](#其他)

---

## Project

| 方法 | 说明 | 参数 |
|------|------|------|
| `client.project.list()` | 列出所有项目 | — |
| `client.project.current()` | 获取当前项目 | — |

---

## Session

| 方法 | 说明 | 关键参数 |
|------|------|----------|
| `client.session.list()` | 列出所有会话 | — |
| `client.session.create({ body })` | 创建会话 | `title`, `modelID`, `providerID`, `system`, `tools`, `parentID` |
| `client.session.get({ path: { id } })` | 获取会话 | `id` (sessionID) |
| `client.session.update({ path: { id }, body })` | 更新会话 | `id`, 及要更新的字段 |
| `client.session.delete({ path: { id } })` | 删除会话 | `id` |
| `client.session.status({ path: { id } })` | 会话状态 | `id` |
| `client.session.children({ path: { id } })` | 子会话列表 | `id` |
| `client.session.todo({ path: { id } })` | 会话待办列表 | `id` |
| `client.session.init({ path: { id } })` | 分析项目生成 AGENTS.md | `id` |
| `client.session.fork({ path: { id }, body })` | Fork 会话 | `id`, `messageID` |
| `client.session.abort({ path: { id } })` | 中止会话 | `id` |
| `client.session.share({ path: { id } })` | 分享会话 | `id` |
| `client.session.unshare({ path: { id } })` | 取消分享 | `id` |
| `client.session.diff({ path: { id } })` | 获取会话 diff | `id` |
| `client.session.summarize({ path: { id } })` | 汇总会话 | `id` |
| `client.session.messages({ path: { id } })` | 消息列表 | `id` |
| `client.session.prompt({ path: { id }, body })` | 发送 prompt（同步） | `id`, `parts: [{ type: "text", text: "..." }]` |
| `client.session.promptAsync({ path: { id }, body })` | 发送 prompt（异步） | 同上 |
| `client.session.message({ path: { id, messageId } })` | 获取单条消息 | `id`, `messageId` |
| `client.session.command({ path: { id }, body })` | 发送命令 | `id`, `command` |
| `client.session.shell({ path: { id }, body })` | 执行 shell | `id`, `command` |
| `client.session.revert({ path: { id }, body })` | 回退消息 | `id`, `messageID` |
| `client.session.unrevert({ path: { id } })` | 恢复回退 | `id` |

---

## File

| 方法 | 说明 | 关键参数 |
|------|------|----------|
| `client.file.list({ query: { path } })` | 列出目录 | `path` (可选) |
| `client.file.read({ query: { path } })` | 读取文件 | `path` |
| `client.file.status({ query: { path } })` | 文件状态 | `path` (可选) |

---

## Find

| 方法 | 说明 | 关键参数 |
|------|------|----------|
| `client.find.text({ query: { pattern, path } })` | 搜索文本 | `pattern`, `path` (可选) |
| `client.find.files({ query: { pattern, path } })` | 查找文件 | `pattern`, `path` (可选) |
| `client.find.symbols({ query: { query } })` | 搜索符号 | `query` |

---

## Config

| 方法 | 说明 | 关键参数 |
|------|------|----------|
| `client.config.get()` | 获取配置 | — |
| `client.config.update({ body })` | 更新配置 | 配置键值对 |
| `client.config.providers()` | 列出配置中的 provider | — |

---

## Provider

| 方法 | 说明 |
|------|------|
| `client.provider.list()` | 列出所有 AI provider |
| `client.provider.auth()` | 获取 provider 认证方法 |
| `client.provider.oauth.authorize({ path: { providerID } })` | OAuth 授权 |
| `client.provider.oauth.callback({ query: { code, state } })` | OAuth 回调 |

---

## Tool

| 方法 | 说明 | 关键参数 |
|------|------|----------|
| `client.tool.ids()` | 列出所有工具 ID | — |
| `client.tool.list({ query: { providerID, modelID } })` | 列出工具（含 JSON Schema） | `providerID`, `modelID` |

---

## MCP

| 方法 | 说明 | 关键参数 |
|------|------|----------|
| `client.mcp.status()` | MCP 服务器状态 | — |
| `client.mcp.add({ body })` | 动态添加 MCP 服务器 | 服务器配置 |
| `client.mcp.connect({ body: { serverID } })` | 连接 MCP 服务器 | `serverID` |
| `client.mcp.disconnect({ body: { serverID } })` | 断开 MCP 服务器 | `serverID` |
| `client.mcp.auth.start({ body })` | 启动 MCP OAuth 认证 | 服务器信息 |
| `client.mcp.auth.callback({ body })` | OAuth 认证回调 | `code` |
| `client.mcp.auth.authenticate({ body })` | 启动 OAuth 并等待回调 | 服务器信息 |
| `client.mcp.auth.remove({ body })` | 移除 MCP 认证凭据 | 服务器信息 |

---

## LSP / Formatter

| 方法 | 说明 |
|------|------|
| `client.lsp.status()` | LSP 服务器状态 |
| `client.formatter.status()` | 格式化器状态 |

---

## PTY

| 方法 | 说明 |
|------|------|
| `client.pty.list()` | 列出 PTY 会话 |
| `client.pty.create({ body })` | 创建 PTY 会话 |
| `client.pty.get({ path: { id } })` | 获取 PTY 信息 |
| `client.pty.update({ path: { id }, body })` | 更新 PTY |
| `client.pty.remove({ path: { id } })` | 移除 PTY |
| `client.pty.connect({ path: { id } })` | 连接 PTY 会话 |

---

## TUI

| 方法 | 说明 | 关键参数 |
|------|------|----------|
| `client.tui.appendPrompt({ body })` | 追加到 TUI 提示 | `prompt` |
| `client.tui.submitPrompt()` | 提交 TUI 提示 | — |
| `client.tui.clearPrompt()` | 清除 TUI 提示 | — |
| `client.tui.openHelp()` | 打开帮助 | — |
| `client.tui.openSessions()` | 打开会话列表 | — |
| `client.tui.openThemes()` | 打开主题选择 | — |
| `client.tui.openModels()` | 打开模型选择 | — |
| `client.tui.executeCommand({ body })` | 执行 TUI 命令 | `command` (如 `agent_cycle`) |
| `client.tui.showToast({ body })` | 显示 Toast 通知 | `message`, `type` |
| `client.tui.publish({ body })` | 发布 TUI 事件 | 事件数据 |
| `client.tui.control.next()` | 获取下一个 TUI 请求 | — |
| `client.tui.control.response({ body })` | 响应 TUI 请求 | 响应数据 |

---

## Event

| 方法 | 说明 |
|------|------|
| `client.event.subscribe({ signal })` | 订阅 SSE 事件流（返回 AsyncGenerator） |
| `client.global.event({ signal })` | 获取全局 SSE 事件 |

关键事件类型：

| 事件 | 说明 |
|------|------|
| `server.instance.disposed` | 实例被释放 |
| `installation.updated` | 安装已更新 |
| `installation.update-available` | 有新版本可用 |
| `lsp.client.diagnostics` | LSP 诊断更新 |
| `lsp.updated` | LSP 状态更新 |

---

## 其他

| 方法 | 说明 |
|------|------|
| `client.instance.dispose()` | 释放当前实例 |
| `client.path.get()` | 获取当前工作路径 |
| `client.vcs.get()` | 获取 VCS（版本控制）信息 |
| `client.command.list()` | 列出所有可用命令 |
| `client.app.log({ body })` | 写入日志到服务端 |
| `client.app.agents()` | 列出所有 agent |
| `client.auth.set({ body })` | 设置认证凭据 |
| `client.postSessionIdPermissionsPermissionId({ path, body })` | 响应权限请求 |
