/**
 * 示例：内嵌 server（一体化启动）
 *
 * 演示 opencode SDK 文档中的首选模式 —— 无需提前在另一个终端手动
 * 执行 `opencode serve`，而是通过 `createEmbeddedClient()` 一次性
 * 启动 server 子进程并获得与之连接好的 client。
 *
 * 实现说明：`createEmbeddedClient` 底层通过 `cross-spawn` 拉起本机
 * PATH 中的 `opencode` 可执行文件（`opencode serve ...`），因此本机
 * 仍需已安装 opencode CLI；区别在于你不需要自己手动启动/管理这个
 * server 进程 —— 启动、就绪等待、以及退出时的关闭都由 SDK 完成。
 *
 * 运行方式：
 *   npx tsx examples/embedded-server.ts
 *
 * 前提：本机 PATH 中可用 `opencode` 命令（无需手动执行 `opencode serve`）
 */

import { createEmbeddedClient, ConfigManager } from "../src/index.js";

async function main() {
  console.log("─".repeat(50));
  console.log("OpenCode SDK Client — 内嵌 server 示例");
  console.log("─".repeat(50));

  // 1. 启动内嵌 server 并获得连接好的 client。
  //    autoCleanup 默认为 true：进程收到 SIGINT/SIGTERM 时会自动调用
  //    server.close()，因此按 Ctrl+C 中断本示例也能正常回收子进程。
  console.log("\n🚀 启动内嵌 opencode server...");
  const { client, server } = await createEmbeddedClient();
  console.log(`  ✓ server 已就绪: ${server.url}`);

  try {
    // 2. 用这个刚启动的 server 做一次基础操作：获取当前项目信息。
    console.log("\n📁 获取当前项目信息...");
    const project = await client.project.current();
    console.log(`  ✓ 项目: ${JSON.stringify(project.data)}`);

    // 3. 再列出已配置的 AI provider，证明 client 与 server 之间的
    //    请求/响应链路完全可用。
    console.log("\n🔌 列出已配置的 provider...");
    const providers = await ConfigManager.listProviders(client);
    if (providers.all.length === 0) {
      console.log("  (未配置任何 provider)");
    } else {
      providers.all.forEach((p) => console.log(`  ${p.name} (${p.id})`));
    }
  } finally {
    // 4. 显式关闭 —— 正常退出路径下不依赖信号处理器，直接主动回收子进程。
    console.log("\n🛑 关闭内嵌 server...");
    server.close();
    console.log("  ✓ 已关闭");
  }

  console.log("\n─".repeat(50));
  console.log("内嵌 server 示例完成");
  console.log("─".repeat(50));
}

main().catch((err) => {
  console.error("执行失败:", err);
  process.exit(1);
});
