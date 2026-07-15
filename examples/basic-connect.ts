/**
 * 示例：基础连接与项目信息
 *
 * 演示如何创建客户端、检测连通性、获取项目和 VCS 信息。
 *
 * 运行方式：
 *   npx tsx examples/basic-connect.ts
 *
 * 前提：本地需要运行 opencode server
 */

import { createClient, pingClient } from "../src/client.js";

async function main() {
  console.log("─".repeat(50));
  console.log("OpenCode SDK Client — 基础连接示例");
  console.log("─".repeat(50));

  // 1. 创建客户端（自动连接当前目录对应的 opencode 项目）
  const client = createClient({ directory: process.cwd() });
  console.log("\n✓ 客户端已创建");

  // 2. 检测连通性
  const isAlive = await pingClient(client);
  if (!isAlive) {
    console.error("✗ 无法连接到 opencode server，请确保 opencode 正在运行");
    process.exit(1);
  }
  console.log("✓ 服务端连通正常");

  // 3. 获取当前项目信息
  try {
    const project = await client.project.current();
    console.log("\n📁 当前项目:");
    console.log(JSON.stringify(project.data, null, 2));
  } catch (err) {
    console.warn("⚠ 获取项目信息失败:", err);
  }

  // 4. 获取项目列表
  try {
    const projects = await client.project.list();
    console.log("\n📂 项目列表:");
    console.log(JSON.stringify(projects.data, null, 2));
  } catch (err) {
    console.warn("⚠ 获取项目列表失败:", err);
  }

  // 5. 获取 VCS（版本控制）信息
  try {
    const vcs = await client.vcs.get();
    console.log("\n🔀 VCS 信息:");
    console.log(JSON.stringify(vcs.data, null, 2));
  } catch (err) {
    console.warn("⚠ 获取 VCS 信息失败:", err);
  }

  // 6. 获取当前工作路径
  try {
    const pathInfo = await client.path.get();
    console.log("\n📂 当前路径:");
    console.log(JSON.stringify(pathInfo.data, null, 2));
  } catch (err) {
    console.warn("⚠ 获取路径失败:", err);
  }

  console.log("\n─".repeat(50));
  console.log("基础连接示例完成");
  console.log("─".repeat(50));
}

main().catch((err) => {
  console.error("执行失败:", err);
  process.exit(1);
});
