# Subscription Tracker

See every subscription in one currency: what you spend each month, what renews next, and what the next 12 months will cost. A small full-stack app on Cloudflare Pages, Pages Functions and D1.

**Live:** [www.aitrd.xyz/tools/subscription-tracker](https://www.aitrd.xyz/tools/subscription-tracker/) · English / 中文 · free, sign in with an [aitrd.xyz account](https://www.aitrd.xyz/account)

[中文说明](#中文说明)

![Dashboard with example subscriptions](docs/screenshot.png)

## Features

- **One total, any currency** — subscriptions in CNY, USD or HKD, converted to the currency you choose, with your own exchange rates
- **Monthly and yearly plans** — yearly plans are spread into a monthly equivalent so totals compare like for like
- **Renewals** — next charge date for every subscription, highlighted when it is within a week or three days
- **12-month forecast** — the charges expected in each of the next twelve months
- **Private per account** — each account sees only its own subscriptions and settings; new accounts start with a few example subscriptions to edit or delete
- **Bilingual** — English and Chinese, sharing the language choice with the rest of aitrd.xyz

## How it fits together

```
Browser ──► www.aitrd.xyz/tools/subscription-tracker/*
              │  aitrd-home Worker proxies the path to this Pages project
              ▼
            Cloudflare Pages
              ├─ dist/              React app (Vite, base path /tools/subscription-tracker/)
              └─ functions/api/*    Pages Functions ──► D1 subscription-board-db
                                         │
                                         └──► D1 aitrd-accounts (shared, read-only use)
```

- **Sign-in is shared.** There are no login endpoints here. The [aitrd.xyz account service](https://github.com/HouserChiu/aitrd-home) sets the `aitrd_session` cookie for the whole domain; `functions/_lib/auth.ts` looks the session up in the shared `aitrd-accounts` database and maps the account to this app's `users` row (`users.account_id`), creating it with default settings and example data on the first visit.
- **Served under a sub-path.** Vite builds with `base: "/tools/subscription-tracker/"` and API calls are prefixed with the same base. The homepage Worker strips the prefix when proxying, so the Functions still live at `/api/*`. Opening `subscription-board.pages.dev` directly will not load the assets.

### API

All endpoints return JSON; everything except `/api/me` needs a signed-in session.

| Method | Path | |
| --- | --- | --- |
| GET | `/api/me` | Current user, or `null` |
| GET / PUT | `/api/settings` | Display currency and exchange rates |
| GET / POST | `/api/subscriptions` | List / create |
| PUT / DELETE | `/api/subscriptions/:id` | Update / delete |

Errors carry a `code` (for example `invalid_subscription`) that the UI turns into a localized message.

## Project structure

```
src/App.tsx              Dashboard, forms and charts
src/i18n.ts              English and Chinese strings
src/styles.css           aitrd.xyz design tokens, light and dark
functions/api/           Pages Functions
functions/_lib/          Auth (shared accounts), HTTP helpers, example data
schema.sql               Database schema
migrations/              Changes to apply to an existing database
wrangler.toml            Pages config and D1 bindings (DB, ACCOUNTS)
```

## Run locally

Sign-in comes from the homepage Worker, so run it next to this app with a shared local state directory:

```bash
# 1. Databases (shared local state)
STATE=$PWD/.wrangler/shared-state
npx wrangler d1 execute subscription-board-db --local --persist-to $STATE --file schema.sql
(cd ../aitrd-home && npx wrangler d1 execute aitrd-accounts --local --persist-to $STATE --file db/schema.sql)

# 2. This app on :8790
npm install && npm run build
npx wrangler pages dev dist --port 8790 --persist-to $STATE \
  --d1 DB=ae59767c-8122-440b-b3ed-ddd01781cfe6 --d1 ACCOUNTS=c93faf45-1876-48d5-98a3-df9d575f8b28

# 3. Homepage Worker on :8787, proxying to this app
(cd ../aitrd-home && npx wrangler dev --port 8787 --persist-to $STATE \
  --var SUBS_ORIGIN:http://localhost:8790 --var APEX_HOST:disabled)
```

Open <http://localhost:8787/account>, create an account, then go to <http://localhost:8787/tools/subscription-tracker/>. Use the same Wrangler version for every command — local state written by different versions is not compatible.

For UI work only, `npm run dev` starts Vite on its own (API calls will fail without the Functions).

## Deploy

```bash
npm run build
npx wrangler pages deploy dist --project-name subscription-board --branch production
```

The project's production branch is `production`; deploying any other branch only creates a preview. Bindings come from `wrangler.toml`. For a schema change, add a file under `migrations/` and apply it with `npx wrangler d1 execute subscription-board-db --remote --file migrations/<file>.sql`.

---

## 中文说明

把所有订阅统一换算成一种币种：每月花多少、下一笔什么时候扣、未来 12 个月要付多少，一眼看清。基于 Cloudflare Pages、Pages Functions 和 D1。

**在线使用：** [www.aitrd.xyz/tools/subscription-tracker](https://www.aitrd.xyz/tools/subscription-tracker/?lang=zh)，使用 [aitrd.xyz 账户](https://www.aitrd.xyz/account?lang=zh)登录，一个账户可用站内全部工具。

- **统一币种**：支持人民币、美元、港币，按你设置的汇率换算成指定币种
- **月付 / 年付**：年付按月折算，总额可以直接比较
- **续费提醒**：每条订阅的下次扣费日，7 天和 3 天内到期会高亮
- **12 个月预测**：未来每个月预计扣费金额
- **数据隔离**：每个账户只能看到自己的订阅和设置；新账户自带几条示例订阅，可编辑或删除
- **中英双语**：与 aitrd.xyz 其他页面共用语言设置

登录由 aitrd.xyz 账户服务统一处理，本项目不再有自己的登录接口。本地运行和部署步骤见上文英文部分。
