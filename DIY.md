# COT-DIY 维护与同步指南

本仓库是基于上游 [BlackTeaPie/Course-of-Temptation-Chinese-Localization](https://github.com/BlackTeaPie/Course-of-Temptation-Chinese-Localization) 的自定义中文本地化工程。

## 为什么采用“语义覆盖层”方案？

上游 Git 的 `main` 分支**不包含**任何游戏本体、图片或汉化源码，所有成品都通过 **GitHub Releases** 分发（包括 `CoT-ModLoader-*.zip` 与 `ModI18N-*.mod.zip`）。`ModI18N` 在运行时使用 `i18n.json` 中的 **JavaScript UTF-16 字符偏移量（`pos`）** 替换游戏文本。

因此，本仓库做了以下设计：
1. **保持 `README.md` 与 `.github/ISSUE_TEMPLATE/bug反馈.md` 原样不动**，方便日后直接 `git merge upstream/main` 无冲突同步文档。
2. **不向 Git 提交游戏 HTML 与 14MB 上游 `i18n.json`**（`.cache/`、`dist/`、`reports/` 均在 `.gitignore` 中）。
3. **仅保存轻量的语义增量层**（`translations/missing.json` 与 `translations/overrides/*.json`），以“原始英文 `f` + 前后 48 字符上下文 `contextBefore`/`contextAfter` + `occurrence`”定位，构建时由脚本自动重新计算最新的 UTF-16 `pos`。**上游更新游戏或汉化版本时，你的自定义译文会自动重定位并保留。**

## 目录说明

- `translations/config.json`：记录当前同步的上游仓库、Tag 与 DIY 版本后缀。
- `translations/missing.json`：第一步补漏与修复（漏翻、半汉化、显示 Bug）。
- `translations/overrides/*.json`：第二步分层润色覆盖层（按模块拆分）。
- `translations/ignore-audit.json`：漏翻审计白名单（内部键值、条件表达式、开发注释、已有 `*_cn_name` 对应的原英文数组等），每条均附原因。
- `translations/glossary.json`：核心术语表。
- `docs/style-guide.md` & `docs/step2-samples.md`：文风规范与 28 条真实润色样张。
- `tools/`：零依赖 Node.js（>=20）工具链（纯 JS ZIP 读写、HTML 解析、单遍线性补丁器、JS 词法扫描器、语法与宏校验器）。
- `.github/workflows/sync-and-build.yml`：GitHub Actions 自动同步上游 Release 并构建 `ModI18N-*-diy.mod.zip`。

## 常用本地命令

```bash
# 1. 拉取上游最新 Release（或指定 --tag v0.8.5e-1.0.0），自动重定位你的增量译文并生成 reports/migration-report.md
npm run sync
npm run sync -- --tag v0.8.5e-1.0.0

# 2. 校验：100% UTF-16 匹配率、零重叠、75 个 JS 文件全部通过 vm.Script 语法解析、宏平衡检查
npm run validate

# 3. 漏翻审计：扫描全部 5,563 个 Passage 与 75 个 JS 文件，输出 reports/audit-report.md
npm run audit

# 4. 打包替换版 Mod（输出至 dist/ModI18N-<tag>-<diySuffix>.mod.zip）
npm run build
```

> 当上游发布新版本后，先运行 `npm run sync`，查看 `reports/migration-report.md`：
> - 若显示 **0 orphaned**，直接 `npm run validate && npm run audit && npm run build` 即可无痛升级！
> - 若上游修改了某些英文原句导致个别条目变成 **orphaned**，按报告里的模糊候选位置更新对应 `f` 即可。

## 第二步批量润色工作流

```bash
# 导出某模块（支持正则）的上游译文与上下文供编辑
npm run export-batch -- --module "^Encounter" --out reports/batch-encounter.json

# 编辑完成 t 字段后，自动校验并计算上下文锚点导入覆盖层
npm run import-batch -- --in reports/batch-encounter.json --target translations/overrides/encounter.json

# 校验并重新打包
npm run validate && npm run build
```

## GitHub Actions 自动构建

工作流文件位于 `.github/workflows/sync-and-build.yml`：
- **手动触发（workflow_dispatch）**：可选填 `upstream_tag`（留空则拉取上游最新 Release）；勾选 `publish_release` 可自动在你的 Fork 仓库下创建 Release 并上传 `.mod.zip`。
- **自动触发**：推送到 `main` 且修改了 `translations/**` 或 `tools/**` 时自动构建并上传 Artifact；每周一 UTC 04:00 定时检测上游新版本。

## 在游戏 ModLoader 中安装

1. 游戏本体（`CoT-ModLoader-*.zip` 或 `.apk`）与原版图片包（`GameOriginalImagePack-*.mod.zip`）仍直接从上游 Releases 下载。
2. 如果先前已经加载过上游的 `ModI18N`，**请先在 Mod 管理器中移除旧的 `ModI18N`**（DIY 包沿用 `"name": "ModI18N"` 且版本号保留游戏版本校验字段，作为直接替换包使用）。
3. 在 Mod 管理器中旁加载本工具构建的 `dist/ModI18N-<tag>-diy.<n>.mod.zip`，确认关闭“安全模式”后刷新页面即可生效。
