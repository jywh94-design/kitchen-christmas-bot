# 厨房机密处 · 圣诞厨房寻宝季 Bot

Discord 机器人（discord.js v14 + PostgreSQL），部署在 Railway。自动统计开麦、聊天和拉新，换算成「幸运签」，统计结束后用网页幸运转盘在直播里开奖。

## 活动规则（数字都在 `src/config.js`）

- 统计期：12月1日 00:00 – 12月24日 23:59:59（马来西亚时间，由 Railway 变量 `EVENT_START_ISO` / `EVENT_END_ISO` 决定）。
- 有效打卡日：当天开麦满 30 分钟，或有效聊天满 25 条。
- 日常签（最多 10 签）：累计 5 个有效日解锁入场（得 1 签 + 入场身份组）；累计 7、9、11、13、14 个有效日各 +1；累计语音 3、6 小时各 +1；累计聊天 100、200 条各 +1。
- 拉新签（额外最多 +5 签）：朋友通过你的邀请链接入群后，有效活跃满 3 天算 1 位有效拉新，+1 签。
- 得奖名额：入场不满 10 人抽 3 位，满 10 人抽 4 位，之后每多 4 人加 1 位，最多 10 位。
- 入场满 45 人时，前 3 名升级为「主厨豪华至尊大礼」（只记在数据库和管理员备份里，转盘页和 Discord 公布都不显示奖品类型）。
- 退群：统计期内退群，他的签数、打卡和被邀请记录全部清零，回来算新人；统计截止后退群不清数据，开奖时转盘自动排除不在服务器的人。
- 被抽中后 30 秒内必须在服务器的任意语音频道里；时间到了转盘页会弹出「跳过这个人，重抽」和「再等 30 秒」两个按钮，由主厨决定（这期间他进了语音频道会自动确认）。每人限中 1 份。

## 开奖流程（计划 12月26日 20:00）

1. 管理员在 Discord 执行 `/draw-christmas`，拿到只有自己能看到的转盘链接（不要转发）。
2. 用浏览器打开链接并共享到直播，从最后一名往前抽，第 1 名最后揭晓。
3. 第 10 名到第 4 名可以打开「自动抽」，最后 3 名由主厨手动转。
4. 转动时转盘下方的木牌只显示「现在抽取：第 N 位」，不显示玩家名字。
5. 加 `test` 选项可预演：不检查在场、不限时间、不保存结果。

正式开奖要等统计截止（12月24日 23:59:59）之后才能执行。已经抽出的名次会保存，中途断线重新执行 `/draw-christmas` 会接着往下抽。

## 自动任务

- 每天 00:00（12/1–12/24）：向战报频道发送战报（@here + 排行榜图片 + 活动剩余天数）。
- 每天 00:02：把签数、邀请记录、开奖结果导出成 CSV，发到管理员备份频道。

## 管理员指令

- `/help-event` 活动规则、`/rank` 查看名次
- `/draw-christmas` 开奖
- `/test-simulate` 测试工具：注入模拟玩家、预览/发送战报、发送备份、清空数据、清除开奖记录。清空数据功能在 12月1日 00:00 之后被锁住，除非 Railway 里加 `ALLOW_RESET=true`（不建议）。

## Railway 变量

必填：`DISCORD_TOKEN`、`CLIENT_ID`、`GUILD_ID`、`DATABASE_URL`

频道和身份组：`ENTRY_ROLE_ID`（入场身份组）、`DRAW_VOICE_CHANNEL_ID`（已不再使用，可留空）、`REPORT_CHANNEL_ID`（战报频道）、`BACKUP_CHANNEL_ID`（管理员备份频道）、`AFK_CHANNEL_ID`（挂机频道，不计语音）、`EXCLUDED_TEXT_CHANNELS`（不计聊天的频道，逗号隔开）

其他：`EXCLUDED_USER_IDS`（小号、不参加的管理员，逗号隔开）、`EVENT_START_ISO`、`EVENT_END_ISO`、`TEST_FAST`（只用于测试，必须是 `false` 或不设置）、`ALLOW_RESET`、`PUBLIC_URL`（不设就用 Railway 公开域名）、`WHEEL_ANIM_MS`

## Discord 机器人设置

- Developer Portal → Bot：打开 Server Members Intent 和 Message Content Intent。
- 邀请权限：View Channels、Send Messages、Embed Links、Attach Files、Manage Roles、Manage Server、Mention Everyone（用于战报 @here）。
- 机器人的身份组要排在入场身份组上面。

## 项目结构

- `src/index.js` 事件监听、定时任务；`src/db.js` 数据库和统计；`src/rules.js` 签数计算；`src/draw.js` 开奖逻辑；`src/web.js` 转盘网页服务；`src/commands.js` / `src/register.js` 斜杠指令；`src/backup.js` 每日备份；`src/report.js` + `src/rankImage.js` 战报和排行榜图。
- `web/wheel.html` 转盘页面，`web/assets/` 图片和音效。
- `assets/` 排行榜、签条的图片和字体。

## 本地运行和测试

需要 Node.js 18+ 和 PostgreSQL。

```bash
npm install
npm test
npm start
```

## 上传和部署

代码推到 GitHub 的 `main`，Railway 会自动重新部署。**不要上传真实 `.env` 或 Discord Bot Token。**
