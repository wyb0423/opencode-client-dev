/**
 * 示例：文件操作
 *
 * 演示文件读取、目录列出、文件查找、文本搜索、符号搜索等功能。
 *
 * 运行方式：
 *   npx tsx examples/file-operations.ts
 *
 * 前提：本地需要运行 opencode server
 */

import { createClient, FileOperations } from "../src/index.js";

async function main() {
  console.log("─".repeat(50));
  console.log("OpenCode SDK Client — 文件操作示例");
  console.log("─".repeat(50));

  const client = createClient({ directory: process.cwd() });

  // 1. 列出项目根目录
  console.log("\n📁 列出根目录:");
  try {
    const entries = await FileOperations.listDirectory(client, ".");
    if (Array.isArray(entries)) {
      entries.forEach((entry: any) => {
        const typeIcon = entry.type === "directory" ? "📁" : "📄";
        console.log(`  ${typeIcon} ${entry.name ?? entry.path ?? "(未知)"}`);
      });
    }
  } catch (err) {
    console.error("  ✗ 列出目录失败:", err);
  }

  // 2. 列出 src 目录
  console.log("\n📁 列出 src/ 目录:");
  try {
    const srcEntries = await FileOperations.listDirectory(client, "src");
    if (Array.isArray(srcEntries)) {
      srcEntries.forEach((entry: any) => {
        console.log(`  📄 ${entry.name ?? entry.path ?? "(未知)"}`);
      });
    }
  } catch (err) {
    console.error("  ✗ 列出 src 目录失败:", err);
  }

  // 3. 读取文件
  console.log("\n📖 读取 package.json:");
  try {
    const content = await FileOperations.readFile(client, "package.json");
    console.log(`  ┌─ package.json 内容 ─────────────────`);
    (typeof content === "string" ? content : JSON.stringify(content, null, 2))
      .split("\n")
      .forEach((line) => console.log(`  │ ${line}`));
    console.log(`  └──────────────────────────────────────`);
  } catch (err) {
    console.error("  ✗ 读取文件失败:", err);
  }

  // 4. 查找 TypeScript 文件
  console.log("\n🔍 查找 .ts 文件:");
  try {
    const tsFiles = await FileOperations.findFiles(client, "**/*.ts");
    if (Array.isArray(tsFiles)) {
      const fileList = tsFiles.slice(0, 20);
      fileList.forEach((f: any) => {
        console.log(`  📄 ${typeof f === "string" ? f : f.path ?? f.file ?? f}`);
      });
      if (tsFiles.length > 20) {
        console.log(`  ... 还有 ${tsFiles.length - 20} 个文件`);
      }
      console.log(`  (共找到 ${tsFiles.length} 个文件)`);
    }
  } catch (err) {
    console.error("  ✗ 查找文件失败:", err);
  }

  // 5. 搜索文本
  console.log("\n🔎 搜索文本 'TODO':");
  try {
    const results = await FileOperations.findText(client, "TODO");
    if (Array.isArray(results)) {
      if (results.length === 0) {
        console.log("  (未找到匹配)");
      } else {
        results.slice(0, 10).forEach((r: any) => {
          const file = r.file ?? r.path ?? r;
          const line = r.line ?? r.lineNumber ?? "?";
          console.log(`  ${file}:${line}`);
        });
      }
    }
  } catch (err) {
    console.error("  ✗ 搜索文本失败:", err);
  }

  // 6. 搜索符号
  console.log("\n🔎 搜索符号 'SessionManager':");
  try {
    const symbols = await FileOperations.findSymbols(client, "SessionManager");
    if (Array.isArray(symbols)) {
      symbols.forEach((s: any) => {
        const name = s.name ?? s.symbol ?? JSON.stringify(s);
        console.log(`  🏷 ${name}`);
      });
    }
  } catch (err) {
    console.error("  ✗ 搜索符号失败:", err);
  }

  // 7. 获取文件状态
  console.log("\n📊 获取文件状态:");
  try {
    const status = await FileOperations.getFileStatus(client);
    console.log(`  ✓ 状态: ${JSON.stringify(status).slice(0, 200)}`);
  } catch (err) {
    console.error("  ✗ 获取文件状态失败:", err);
  }

  console.log("\n─".repeat(50));
  console.log("文件操作示例完成");
  console.log("─".repeat(50));
}

main().catch((err) => {
  console.error("执行失败:", err);
  process.exit(1);
});
