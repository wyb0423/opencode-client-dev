/**
 * 示例：会话管理
 *
 * 演示如何创建会话、发送 prompt、获取消息、获取 diff 等操作。
 *
 * 运行方式：
 *   npx tsx examples/session-management.ts
 *
 * 前提：本地需要运行 opencode server
 */

import { createClient, SessionManager } from "../src/index.js";

async function main() {
  console.log("─".repeat(50));
  console.log("OpenCode SDK Client — 会话管理示例");
  console.log("─".repeat(50));

  const client = createClient({ directory: process.cwd() });

  // 1. 列出已有会话
  console.log("\n📋 已有会话列表:");
  try {
    const sessions = await SessionManager.listSessions(client);
    if (Array.isArray(sessions) && sessions.length > 0) {
      sessions.forEach((s: any, i: number) => {
        console.log(`  ${i + 1}. [${s.id}] ${s.title ?? "(无标题)"}`);
      });
    } else {
      console.log("  (暂无会话)");
    }
  } catch (err) {
    console.error("  ✗ 列出会话失败:", err);
  }

  // 2. 创建新会话
  console.log("\n🆕 创建新会话...");
  let sessionID: string | undefined;
  try {
    const session = await SessionManager.createSession(client, {
      title: "SDK 客户端测试会话",
    });
    console.log(`  ✓ 会话已创建: ${(session as any)?.id}`);
    sessionID = (session as any)?.id;
  } catch (err) {
    console.error("  ✗ 创建会话失败:", err);
    return;
  }

  if (!sessionID) {
    console.error("  ✗ 未获取到会话 ID");
    return;
  }

  // 3. 获取会话详情
  console.log("\n🔍 获取会话详情...");
  try {
    const sessionDetail = await SessionManager.getSession(client, sessionID);
    console.log(
      `  ✓ 会话详情: ${JSON.stringify(sessionDetail, null, 2).slice(0, 200)}...`,
    );
  } catch (err) {
    console.error("  ✗ 获取会话详情失败:", err);
  }

  // 4. 获取全局会话状态
  console.log("\n📊 获取会话状态...");
  try {
    const status = await SessionManager.getSessionStatus(client);
    console.log(`  ✓ 状态: ${JSON.stringify(status)}`);
  } catch (err) {
    console.error("  ✗ 获取状态失败:", err);
  }

  // 5. 发送 prompt（注意：这会触发实际的 AI 调用）
  console.log("\n💬 发送 prompt...");
  try {
    const result = await SessionManager.sendPrompt(
      client,
      sessionID,
      "你好！请简单介绍一下你自己。",
    );
    console.log(`  ✓ 消息已发送, sessionID: ${result.sessionID}`);
  } catch (err) {
    console.error("  ✗ 发送 prompt 失败:", err);
  }

  // 6. 获取消息列表
  console.log("\n📨 获取消息列表...");
  try {
    const messages = await SessionManager.getMessages(client, sessionID);
    if (Array.isArray(messages)) {
      console.log(`  ✓ 共有 ${messages.length} 条消息`);
      messages.slice(-3).forEach((m: any, i: number) => {
        const role = m.role ?? "unknown";
        const preview =
          typeof m.content === "string"
            ? m.content.slice(0, 100)
            : JSON.stringify(m).slice(0, 100);
        console.log(`  ${i + 1}. [${role}] ${preview}...`);
      });
    }
  } catch (err) {
    console.error("  ✗ 获取消息列表失败:", err);
  }

  // 7. 获取会话 diff
  console.log("\n📝 获取会话 diff...");
  try {
    const diff = await SessionManager.getSessionDiff(client, sessionID);
    console.log(`  ✓ Diff 数据: ${JSON.stringify(diff).slice(0, 300)}`);
  } catch (err) {
    console.error("  ✗ 获取 diff 失败:", err);
  }

  console.log("\n─".repeat(50));
  console.log("会话管理示例完成");
  console.log("─".repeat(50));
}

main().catch((err) => {
  console.error("执行失败:", err);
  process.exit(1);
});
