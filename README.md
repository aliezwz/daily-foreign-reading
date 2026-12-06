# 晨读外刊

一个面向雅思、托福学习者的个人双语精读网站。每天阅读 1–3 篇英文文章，查看中文译文，拖动选中单词或固定词组查义并积累生词，最后导出 Markdown 或 A4 PDF。

完整产品要求见 [PRD.md](./PRD.md)。

## 本地运行

```bash
npm install
npm run dev
```

打开终端显示的本地地址即可阅读。

## 在线部署

项目已配置为 Netlify 站点：

- 构建命令：`npm run build`
- 发布目录：`dist`
- 每日自动更新：Netlify 定时函数每天上海时间 00:10 触发一次生产构建
- SPA 路由：`netlify.toml` 已将子页面回退到 `index.html`

生产构建会检查当天期次；如果抓取或翻译失败，会继续使用最近一期内容，不会把线上站点构建成空白页。

### 跨设备同步

进入“生词页”，在“跨设备学习档案”中生成同步码。另一台设备输入同一同步码后，会合并两台设备已有的生词和删除记录。

同步码相当于访问凭证，请不要公开。学习记录按设备快照保存到 Netlify Blobs，并在客户端按时间和删除墓碑合并，避免普通跨设备覆盖。

## 可用命令

```bash
npm run dev            # 启动本地开发服务器
npm run content:ensure # 检查并自动补齐当天内容
npm run content:daily  # 主动生成当天内容
npm run content:check  # 校验内容结构和正文词典覆盖率
npm run dict:build     # 重新从文章提取本地词典
npm run lint           # 运行代码检查
npm test               # 运行单元测试
npm run build          # 生成生产版本
npm run visual:check   # 使用本机 Edge 检查桌面、手机和查词交互
```

`visual:check` 默认访问 `http://127.0.0.1:3002`。如果开发服务器运行在其他端口，可以设置 `APP_URL`：

```powershell
$env:APP_URL = "http://127.0.0.1:5173"
npm run visual:check
```

## 每日文章更新

项目会在 `npm run dev` 和 `npm run build` 前检查当天期次。当天内容不存在时，会自动从多个英文来源抓取文章，生成中文译文、单词词典和词组释义；生成失败时保留最近一期，不会覆盖已有内容。

默认来源配置位于 `scripts/daily/sources.ts`，当前包含联合国新闻、Our World in Data、The Conversation 和 ScienceDaily。程序按日期轮换其中三个来源，抓取与翻译需要联网，翻译结果会缓存在 `tmp/daily-translation-cache.json`，重复生成时不会重复请求。

旧版手工录入方式仍然保留：

1. 新增一份 `src/content/editions/YYYY-MM-DD.json` 期次文件。
2. 运行 `npm run dict:build` 生成正文单词和全局词组词典。
3. 补充 `src/data/dictionary-overrides.json` 中的人名、机构和专业术语。
4. 运行 `npm run content:check` 和 `npm run build`。

所有期次由 `src/content/index.ts` 自动发现，不再需要手工修改入口文件。如需重建当天内容，可运行：

```bash
npm run content:daily -- --date 2026-12-07 --force
```

如只想检查生成结果而不写入正式期次，可使用预览模式：

```bash
npm run content:daily -- --date 2026-12-07 --preview
```

需要修订某一天时，可把同日期文件放入 `src/content/editions-overrides/`。覆盖版优先于 `src/content/editions/` 中的原文件，原内容会保留用于恢复。

## 阅读交互

- 按住鼠标拖过一个单词或连续词组，松开后立即完成高亮标记并显示释义。
- 点击任意一处已高亮文字也可再次查看释义，不需要重新划词。
- 同一文章里重复出现的同一词项只计算为一个生词，并同步高亮所有位置。
- `put down roots` 等固定搭配优先使用文章词组词典中的语境释义。
- 带连字符的复合词按一个完整单词处理，例如 `zero-tariff` 显示“零关税的”。
- 未收录的多词组合会明确提示，并提供逐词拆解，不会拼接成虚构释义。
- 已校对的词组会写入全局词组词典，后续文章再次出现时可复用释义。
- 正文滚动时释义卡跟随选区同步定位，选区离开视口后自动关闭。

学习数据保存在当前浏览器的 localStorage 中，键名为 `daily-reader:v1`，内部数据版本为 v2。旧版单词记录会自动迁移。
