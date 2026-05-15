# 订阅支出看板

一个可部署到 Cloudflare Pages 的订阅管理工具，使用 Cloudflare Pages Functions + D1 支持用户登录和多用户数据隔离。

## 功能

- 查看按用户目标币种统一后的月度支出
- 查看未来续费时间线和 12 个月支出趋势
- 邮箱密码注册/登录，每个用户管理自己的订阅
- 管理订阅项目、周期、付款方式和币种
- 自定义汇率，设置总支出展示币种
- 数据保存在 Cloudflare D1

## 本地运行

```bash
npm install
npm run build
```

Pages Functions 需要通过 Wrangler 运行：

```bash
npx wrangler d1 execute subscription-board-db --local --file schema.sql
npm run dev:pages
```

本地测试时，如果你还没有创建远程 D1，可以先保留 `wrangler.toml` 里的占位 `database_id`。创建远程 D1 并替换真实 `database_id` 后，把 `package.json` 里的本地 `--d1 DB=...` 同步成同一个值，再重新执行上面的本地初始化命令。

## 构建

```bash
npm run build
```

## 部署到 Cloudflare Pages

创建 D1 数据库：

```bash
npx wrangler d1 create subscription-board-db
```

把输出的 `database_id` 填入 `wrangler.toml`，然后初始化表：

```bash
npx wrangler d1 execute subscription-board-db --remote --file schema.sql
```

部署：

```bash
npm run deploy -- --project-name subscription-board
```

也可以在 Cloudflare Pages 控制台连接仓库：

- Build command: `npm run build`
- Build output directory: `dist`
