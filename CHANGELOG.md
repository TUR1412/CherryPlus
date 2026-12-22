# CherryPlus · 版本记录 / Changelog

[简体中文](README.md) · [English](README.en.md) · [Build & verification](BUILD.md)

## 3.6.2 — Windows x64 · Cherry Studio 2.2.10

### 中文 · 短命令结束后释放终端名额

- 修复 Windows 上连续运行短命令后反复出现「清理未确认，可重试」、最终触发 `capacity_exceeded` 的问题。收到根进程退出消息后，终端不再发送多余的停止指令，避免控制连接重置时丢失最后的 `empty` 回执。命令的退出码和输出保持原样。
- 工作区准入同步失败或原 Host 在命令发出前断联时，只归还本次未使用的名额。观察流中断时，按上游 [9381b66](https://github.com/CherryHQ/cherry-studio/commit/9381b66cc21e6e8cf06c5ebe7401e60f6507c492) 的处理方式向原 Host 核实一次。只接受会话、Host 代次和任务身份均匹配的确认，不补造命令结果。
- 保留并发上限、后台子进程的停止流程和工作区保护。若 Host 无法响应、回执缺失或清理仍未完成，相关记录继续保留。不会凭退出码或超时清空记录，也不会重放命令。
- 只支持已核验的官方 2.2.10 Windows x64。可从有匹配回执的 3.6.0 或 3.6.1 升级。安装前额外核对终端辅助程序的 SHA-256，原程序保持不变。保存工作，从托盘完全退出后再打开新版增强入口。按住 Shift 打开可还原官方封包。
- 隔离验证中，原版在第五次启动时拒绝执行。新版通过 142 次管道与 12 次 PTY 执行，结束时未确认记录为零。验证使用真实 Windows 辅助程序、封包中的终端代码、进程内模拟通信和合成工作区。另通过七组离线回归和 54 项启动器检查。未对运行中的客户端做热替换，也未做完整 Electron 界面验收。

### English · Release terminal slots when short commands finish

- Fixed repeated Windows cleanup warnings that could block shell tools with `capacity_exceeded`. Once the root exits, the terminal skips a redundant stop request that could reset the control connection and discard the final `empty` message. Command output and exit status are preserved.
- If admission synchronization fails or the original Host retires before dispatch, release only the unused reservation. When observation breaks, request final cleanup evidence once from that Host, following upstream [9381b66](https://github.com/CherryHQ/cherry-studio/commit/9381b66cc21e6e8cf06c5ebe7401e60f6507c492). Match the conversation, generation and resource. Keep the original command outcome, including an unknown result.
- Retain concurrency limits, escalation for remaining child processes and workspace protection. Missing or inconclusive evidence keeps the reservation. Exit codes and timers alone cannot release it. Commands are never replayed for cleanup.
- Upgrade from a recognized 3.6.0 or 3.6.1 installation with a matching receipt on the verified Windows x64 build of 2.2.10. The installer also checks the SHA-256 of the original terminal helper and leaves it untouched. Save your work and quit from the tray before launching the update. Hold Shift while opening the shortcut to restore the official archive.
- The isolated baseline rejected the fifth launch. The updated archive completed 142 pipes and 12 PTYs with zero unresolved leases. This run used the original Windows helper and bundled terminal code with in-process simulated IPC and synthetic workspace storage. Seven offline suites and 54 launcher checks passed. The scope excludes a full Electron UI session and live application replacement.

[下载 / Download](https://github.com/TUR1412/CherryPlus/raw/refs/tags/v3.6.2/CherryPlus.exe) · [SHA-256](https://github.com/TUR1412/CherryPlus/blob/v3.6.2/SHA256SUMS) · [源码 / Source](https://github.com/TUR1412/CherryPlus/tree/v3.6.2) · [对比 / Compare](https://github.com/TUR1412/CherryPlus/compare/v3.6.1...v3.6.2)

## 3.6.1 — Windows x64 · Cherry Studio 2.2.10

### 中文 · 临时额度误报进入安全恢复

- **误报可重试**：遇到网关把临时故障包装为 `billing_error / insufficient_quota` 的 402/403/429 响应时，纳入「无限重试」。同一模型和服务商保持不变，至少等待 60 秒；服务商给出更长的 `Retry-After` 或冷却时间时，等待更久。不会因此改用其他模型绕过限制。
- **密钥不误停**：共享或范围不明的额度错误不标记密钥。单 Key 遇到余额/额度误报不自动停用。只有明确归属于单把 Key 的余额异常，在多 Key 情况下才沿用原有标记及自动停用设置。
- **硬边界仍有效**：明确硬性账单/消费上限、服务商明确禁止重试、权限或安全拒绝、用户取消及可能已执行的工具操作仍停止。重试可能额外计费。
- **模型检查**：用户主动选定模型的对话检查也接入同一临时故障规则，在开关关闭时保持原版行为；保留检查自身超时，不扩展到批量测活或后台探测。
- **升级与验证**：仅适配 Cherry Studio 2.2.10 Windows x64，可从已识别的 3.6.0 原子升级并回滚。六组离线回归、合成额度误报/硬停止/取消/多 Key 场景、干净构建及旧版启动器升级和逐字节还原测试通过。没有真实凭证或在线服务探测。

### English · Retry transient quota misreports safely

- **Recover transient misreports.** Include 402/403/429 responses that wrap a temporary gateway failure as `billing_error / insufficient_quota` in **Unlimited retries**. Keep the selected model and provider; wait at least 60 seconds and honor any longer `Retry-After` or provider cooldown. Do not switch models to evade a limit.
- **Do not disable a healthy single key.** Shared or unscoped quota errors do not flag keys. A single-key balance/quota misreport never auto-disables that key. In a multi-key pool, only a clearly key-scoped balance result follows the existing flagging and auto-disable setting.
- **Keep hard stops.** Explicit hard billing/spend limits, provider no-retry instructions, permission or safety refusals, user cancellation and potentially executed tools still stop. Retries may incur additional charges.
- **Manual model checks.** A user-selected chat check uses the same transient classification when enabled and keeps the stock behavior when disabled. Its own timeout remains; no batch or background probes were added.
- **Upgrade and validation.** Targets Cherry Studio 2.2.10 for Windows x64 and supports a verified 3.6.0 upgrade and rollback. Six offline regression suites, synthetic quota/refusal/cancellation/multi-key cases, a clean build and the previous-launcher upgrade plus byte-for-byte restore checks passed. No live credentials or provider probes were used.

[Download](https://github.com/TUR1412/CherryPlus/raw/refs/tags/v3.6.1/CherryPlus.exe) · [SHA-256](https://github.com/TUR1412/CherryPlus/blob/v3.6.1/SHA256SUMS) · [Source](https://github.com/TUR1412/CherryPlus/tree/v3.6.1) · [Compare](https://github.com/TUR1412/CherryPlus/compare/v3.6.0...v3.6.1)

## 3.6.0 — Windows x64 · Cherry Studio 2.2.10

### 中文 · 更新官方客户端后，先确认版本

- **版本与还原**：只支持已核验的官方 Windows x64 2.2.10。还在使用 2.2.8 增强版时，先用旧启动器还原，再升级官方客户端。3.6.0 会单独备份 2.2.10 原件，旧封包和回执不会被当作新版原件。按住 Shift 打开增强版入口，可检查或还原当前版本。
- **请求中断时**：打开「设置 → 通用 → 模型调用重试」后，Plus 只保留一个「无限重试」开关，统一处理临时错误的快速恢复、断流、空回复及无进展超时。可在高级设置选择 1、3、5 或 10 分钟，默认 5 分钟。关闭后可用官方有限次重试。保留官方请求修复、退避和适用的备用模型设置。
- **等待与停止**：重试卡片可展开最近六条记录，区分冷却、准备发送和等待响应。遵守服务商的等待时间，不因限流提前换密钥。取消、明确失效的凭证、权限或安全拒绝、硬性计费限制及可能已执行的工具都不会触发无限重放。重试可能产生额外费用。
- **在多个对话间切换**：普通话题按当前访问隔离模型和供应商选择，延迟返回的历史、草稿或旧回调不再覆盖新选择。智能体顶部与输入框只更新当前会话，不改智能体默认模型和定时任务。
- **长回复与插话**：修正多步工具调用后，流式收尾、恢复或重开时正文可能倒序的问题；文字或图片插话后的新预览留在插话之后。历史仅在有可靠依据时校正显示，不批量重写数据库。
- **管理密钥与协议**：保留去重导入、搜索、32 条分页、跨页批量操作、仅启用与组合恢复、轮询起点、变更复核和按服务商余额提醒。首次设置默认不自动停用，已保存的选择不被覆盖。切换 Chat Completions / Responses 前可预览影响范围。管理面板与重试卡片适配窄窗口、键盘焦点和减少动态效果设置。
- **沿用官方实现**：模型和密钥检测使用官方界面，不附加检测、自动测活或密钥导出。保留官方无默认模型发送、流式显示及调度改进。
- **验证范围**：使用合成数据做离线回归，并通过 52 项隔离启动器检查，包括原件备份、运行中保护、篡改拒绝及逐字节还原。Node 与 C# 重建哈希一致。未使用真实密钥测活，未做完整 Electron 实机交互或在线端到端验收。启动器为非官方、未签名程序。

### English · After updating Cherry Studio, check the build first

- **Compatibility and restore.** This release targets the verified Windows x64 build of Cherry Studio 2.2.10 only. If you are running a patched 2.2.8, restore it with the old launcher before upgrading the official client. Version 3.6.0 backs up the 2.2.10 original separately and rejects older archives and receipts. Hold Shift while opening the shortcut to inspect or restore the current version.
- **Interrupted requests.** Enable model retries in Settings → General. One Plus switch, **Unlimited retries**, now covers fast transient recovery, interrupted streams, empty replies and idle timeouts. Choose 1, 3, 5 or 10 minutes under Advanced (default: 5). Turn it off for native finite retries. Native request repairs, backoff and applicable fallback-model settings remain available.
- **Waiting and stopping.** Expand the retry card for up to six recent entries. It distinguishes cooldown, dispatch and waiting for a response. Provider deadlines take priority; throttling does not trigger an early key switch. Cancellation, invalid credentials, permission or safety refusals, hard billing limits and potentially executed tools stop automatic replay. Retries can incur extra charges.
- **Switching conversations.** Model and provider choices stay with the current topic. Delayed history, drafts and stale callbacks no longer overwrite a newer selection. Both Agent pickers update only the current session, leaving agent defaults and scheduled tasks alone.
- **Long replies and interruptions.** Keep text in order when a multi-tool response finishes, resumes or reopens. A new preview after a user text or image appears after that input. Historical corrections require reliable evidence and do not rewrite the database in bulk.
- **Keys and protocols.** Keep deduplicated import, search, 32-row pages, cross-page actions, exclusive activation, restore, rotation start, change checks and per-provider balance notices. Automatic disabling is off on a fresh setup; existing choices are preserved. Preview the scope before changing Chat Completions / Responses. Panels and retry cards support compact layouts, keyboard focus and reduced motion.
- **Native behavior.** Model and key checks use the official UI. No added checks, background probes or key export. Keep upstream improvements for sending without a default model, streaming and scheduling.
- **Validation.** Synthetic offline regressions and 52 isolated launcher checks covered backup, running-app protection, tamper rejection and byte-for-byte restore. Node and C# produced the same archive digest. No live credential probes, full Electron interaction tests or online end-to-end tests were run. The launcher is unofficial and unsigned.

[下载 / Download](https://github.com/TUR1412/CherryPlus/raw/refs/tags/v3.6.0/CherryPlus.exe) · [SHA-256](https://github.com/TUR1412/CherryPlus/blob/v3.6.0/SHA256SUMS) · [源码 / Source](https://github.com/TUR1412/CherryPlus/tree/v3.6.0) · [对比 / Compare](https://github.com/TUR1412/CherryPlus/compare/v3.5.7...v3.6.0)

## 3.5.7 — Windows x64 · Cherry Studio 2.2.8

### 🔑 临时只用一把，切完还能换回来

已启用 200 把密钥，今天只想用第 12 把？搜索 `#12` → 点 **仅启用** → 确认 **200 → 1**。不用逐个关，也不会删除密钥。

- **批量启停**　新增「已启用」筛选。进入「一键管理 → 多选管理」可跨页勾选。输入 `#12-15,#27` 也能直接筛出这 5 把。
- **看清范围**　「启用匹配」不动其他密钥；「仅启用匹配」会停用当前服务商的其余密钥，包含筛选外的项目。确认前显示启停数量，全部停用时额外警告。
- **切回原组合**　连续使用「仅启用」仍可回到第一次切换前的组合。开关状态会保存，恢复入口仅在重启前有效；手动改动列表可能使其失效。恢复时跳过当前红标项。

### 🔔 一家服务商误报，不必关掉全局保护

- **按服务商设置**　在「API 密钥管理」打开 **余额不足仅提醒**。此项默认关闭，单独保存。新的余额不足报告归入「余额待核实」，不标红、不自动停用，也不纳入异常批处理。后续正常请求成功后清除对应提醒。
- **核对旧记录**　切换策略不会清除旧红标或重开密钥。点「余额异常已停用」可查看相关条目，核对账单后再决定是否手动启用。权限拒绝、封禁和硬性计费限制仍按原规则处理。
- **保存保护**　支持最多 10,000 把的服务商列表，一次事务完成批量启停。确认期间若列表或红标范围发生变化，整次取消，不会只改一半。

---

### 🔑 Use one key now, then switch back

With 200 keys enabled, search for `#12` → click **仅启用** (Use only this key) → confirm **200 → 1**. No individual toggles, no deletions.

- **Batch controls.** Filter by enabled status or select across pages under **一键管理 → 多选管理**. Search for `#12-15,#27` to match five keys at once.
- **Scope preview.** **Enable matches** leaves other keys alone. **Enable only matches** disables all other keys for this provider, including hidden rows. Review the counts before saving. Disabling the last key triggers an extra warning.
- **Restore the previous set.** Consecutive exclusive switches retain the original set. Enabled states persist, but the restore point expires on restart and manual edits can invalidate it. Restore skips currently flagged keys.

### 🔔 Balance alerts for one provider, global protection for the rest

- **Per-provider setting.** Turn on **余额不足仅提醒** (Balance alerts only) in API key management. This setting is off by default and saved per provider. New balance reports appear under **余额待核实** without flagging or disabling keys or adding them to bulk fault actions. A later successful request clears the notice.
- **Review older flags.** Changing the setting leaves existing flags and disabled keys untouched. Open **余额异常已停用** to review them against your bill before re-enabling any keys. Permission denials, bans and hard billing limits still apply.
- **Atomic updates.** Switch up to 10,000 keys in one transaction. If the list or active fault flags change before confirmation, the whole update is cancelled.

[下载 / Download](https://github.com/TUR1412/CherryPlus/raw/refs/tags/v3.5.7/CherryPlus.exe) · [SHA-256](https://github.com/TUR1412/CherryPlus/blob/v3.5.7/SHA256SUMS) · [源码 / Source](https://github.com/TUR1412/CherryPlus/tree/v3.5.7) · [对比 / Compare](https://github.com/TUR1412/CherryPlus/compare/v3.5.6...v3.5.7)

## 3.5.6 — Windows x64 · Cherry Studio 2.2.8

### 修复智能体回复完成后的段落倒序

- **正文顺序**：修复多步工具调用结束后，开场白或中间说明被挪到最终答案下方的问题。收尾时按来源、片段类型和内容匹配已有正文，避免后补的空白或思考片段占用正文位置。
- **保存与恢复**：在流式输出转为正式消息、恢复中断任务和重新打开会话时，保持正文、片段编号和时间线位置一一对应。工具调用仍按原来的相对顺序显示。
- **插话与分界**：不把文字移过用户插入的文字、图片或上下文压缩分界。修正只针对同一来源内能确认先后关系的片段，不把整组工具或独立来源重新排序。
- **旧会话**：读取历史消息时，如果保存的来源索引能确认片段顺序，就在显示时校正。不会批量改写数据库。索引缺失、编号冲突或边界不明确时保留原顺序。
- **兼容与验证**：支持从已识别的 3.5.5 升级，仅适配已核验的 Cherry Studio 2.2.8 Windows x64。新增离线回归测试，覆盖长回复、重复文本、并行工具、暂停与出错恢复，以及两套消息渲染路径。

### Fix paragraph order when Agent replies finish

- **Reply order.** Fixed opening or intermediate paragraphs appearing below the final answer after multiple tool calls. Reconciliation matches existing text by source, part type and content so late blank or reasoning blocks do not take its place.
- **Saving and recovery.** Text, part IDs and timeline positions stay aligned when a stream becomes a saved reply, an interrupted run resumes or a session reopens. Tool calls keep their relative order.
- **Input boundaries.** Corrections do not move text across a user follow-up, an image input or a context compaction boundary. Only parts with a known order within the same source are moved. Independent sources and tool groups are not globally sorted.
- **Older sessions.** The history view corrects an inversion only when the saved source index identifies the parts. There is no database migration. Missing mappings, conflicting IDs or uncertain boundaries leave the original order intact.
- **Compatibility and tests.** Supports upgrades from recognized 3.5.5 installations on the verified Windows x64 build of Cherry Studio 2.2.8. New offline tests cover long replies, repeated text, parallel tools, pauses, errors and both message render paths.

[下载 / Download](https://github.com/TUR1412/CherryPlus/raw/refs/tags/v3.5.6/CherryPlus.exe) · [SHA-256](https://github.com/TUR1412/CherryPlus/blob/v3.5.6/SHA256SUMS) · [源码 / Source](https://github.com/TUR1412/CherryPlus/tree/v3.5.6) · [对比 / Compare](https://github.com/TUR1412/CherryPlus/compare/v3.5.5...v3.5.6)

## 3.5.5 — Windows x64 · Cherry Studio 2.2.8

### 简化模型检测，保留检查结果

- **直接检查**：恢复原版单项入口，打开窗口即可选择模型和密钥。移除「自选预检」页签和候选清单。密钥管理页的跨页多选删除、搜索和起点书签不变。
- **结果留在窗口内**：检查按钮标明密钥序号。单项成功后窗口不再自动关闭，结果显示检测时间和响应耗时。切换模型或密钥会清除上一次结果；同一条密钥被替换后会隐藏旧结果。
- **说清失败原因**：失败详情提供脱敏摘要和排查建议，区分认证、权限、计费、接口或模型、超时和服务端错误。普通 HTTP 401 不等于账号被封禁；HTTP 429 单列为请求受限，不据此判断密钥是否有效。
- **先看范围再开始**：「检测所有模型」回到左下角。开始前显示可检测模型数、密钥范围和组合数；涉及多把启用密钥时需确认范围。没有可检测模型时无法开始。原选项被停用或移除后需重新选择，不会自动扩大范围。「返回」保留单项选择和结果。
- **升级与兼容性**：支持从已识别的 3.5.4 升级。仅适配已核验的 Cherry Studio 2.2.8 Windows x64。检测仍使用原生请求流程，可能产生费用。本次未改动重试、并发、轮询或密钥热更新逻辑。

### Simpler model checks with results that stay visible

- **Check directly.** The dialog opens with the original model and key pickers. The local review tab and shortlist are gone. Cross-page deletion, search and rotation bookmarks in key management are unchanged.
- **Keep the result in view.** The action button identifies the selected key by number. A successful single check leaves the dialog open and shows the check time and latency. Changing the model or key clears the prior result. Replacing a key in place hides its old result.
- **Understand failures.** Redacted details and troubleshooting tips distinguish authentication, permissions, billing, endpoint or model errors, timeouts and server failures. A generic HTTP 401 does not establish an account ban. HTTP 429 is reported separately as a rate limit and says nothing about key validity.
- **Review the scope first.** Check all models is back at the bottom left. The dialog shows eligible models, key scope and the number of combinations. Checks with multiple enabled keys require confirmation. Checks cannot start without an eligible model. If a selected key is disabled or removed, the dialog asks you to choose again instead of widening the scope. Back preserves the single-check selection and result.
- **Upgrade and compatibility.** Recognized 3.5.4 installations can upgrade on verified Cherry Studio 2.2.8 for Windows x64. Checks still use the native request flow and may incur charges. Retry, concurrency, rotation and live key updates are unchanged.

[下载 / Download](https://github.com/TUR1412/CherryPlus/raw/refs/tags/v3.5.5/CherryPlus.exe) · [SHA-256](https://github.com/TUR1412/CherryPlus/blob/v3.5.5/SHA256SUMS) · [源码 / Source](https://github.com/TUR1412/CherryPlus/tree/v3.5.5) · [对比 / Compare](https://github.com/TUR1412/CherryPlus/compare/v3.5.4...v3.5.5)

## 3.5.4 — Windows x64 · Cherry Studio 2.2.8

[下载 / Download](https://github.com/TUR1412/CherryPlus/raw/refs/tags/v3.5.4/CherryPlus.exe) · [SHA-256](https://github.com/TUR1412/CherryPlus/blob/v3.5.4/SHA256SUMS) · [源码 / Source](https://github.com/TUR1412/CherryPlus/tree/v3.5.4) · [对比 / Compare](https://github.com/TUR1412/CherryPlus/compare/v3.5.1...v3.5.4)

本次发布包含 3.5.1 之后的三个开发版本。3.5.2 和 3.5.3 的改动随 3.5.4 一起发布。仅支持已核验的 Cherry Studio 2.2.8 Windows x64。升级前请保存工作并从系统托盘完全退出。

This release includes the 3.5.2 and 3.5.3 development milestones. It supports the verified Cherry Studio 2.2.8 build for Windows x64. Save your work and quit from the system tray before upgrading.

### 3.5.4 · 自选预检与限流提示 / Local review and rate limits

- **自选预检**可按备注、后四位、列表序号、启用池位置或区间筛选。支持拖动连选、反向缩选、Shift 区间选择、选本页、全选匹配项和选前 N 项。翻页和更改搜索条件时保留选择，选前 N 项会替换当前清单。
- **检查范围**在操作前可见。预检只查看本地已有记录，不发起联网请求。选择「用于单项检查」可缩小候选列表，仍需手动选择一把进行在线检查。全部模型检查使用独立范围，涉及多把启用密钥时需再次确认。
- **HTTP 429** 在检查结果里单列为「受限 · 未判定」，不计入普通失败数。仅凭限流无法判断密钥是否有效。

- **Local review** supports labels, masked suffixes, list positions, enabled-pool positions and ranges. Drag across rows, reverse to shrink, Shift-click, select a page, select all matches or replace the selection with the first N matches. Selections survive searches and page changes.
- **Check scope** is visible before dispatch. Local review reads existing records without sending requests. Apply the shortlist to narrow the online single-check picker, then choose one entry manually. All-model checks have a separate scope and require confirmation for multiple enabled keys.
- **HTTP 429** appears separately as rate-limited with an undetermined key status. The ordinary failure count excludes these results.

### 3.5.3 · 认证诊断与密钥管理 / Authentication and key management

- **认证诊断**区分账户不可用、暂停、封禁和原因不明的 401。模型请求或手动文本模型检查能确认归属且服务商明确返回账户状态时，标红对应项并遵循自动停用开关。普通 401 只标记为待核实，后续成功可清除提示。
- **查找与定位**支持 `#` 列表序号、`@` 当前启用池位置及组合关键词。上次起点按提供商和密钥 ID 记忆。点击定位不会改动轮询位置。
- **手动多选删除**允许跨页勾选未标红的密钥。确认前显示未标红和仍启用的数量，更改筛选会清空勾选。密钥删除无法撤销，恢复应用不会恢复密钥。
- **检查结果**增加状态筛选、分页和脱敏原因。原选项被停用或移除后需要重新选择，防止检查范围意外扩大。

- **Authentication diagnostics** distinguish an inactive, suspended or banned account from an unexplained 401. A direct provider response with reliable key attribution can flag the affected entry and honor the auto-disable setting. A generic 401 stays unconfirmed and can clear on success.
- **Search and bookmarks** support `#` list positions, `@` enabled-pool positions and combined terms. The last starting point follows its provider and key ID. Opening it leaves rotation unchanged.
- **Manual deletion** supports selections across pages, including unflagged entries. Confirmation shows the enabled and unflagged counts. Changing filters clears the selection. Restoring the application cannot recover deleted keys.
- **Check results** gain filters, pagination and redacted explanations. If the selected entry disappears or becomes disabled, the user must choose again.

### 3.5.2 · 批处理、热更新与流式预览 / Batch actions, live updates and previews

- **批量操作**在写入前复核当前范围内的异常项，跳过已变化的记录，在一次事务内更新密钥列表。密钥管理每页显示 32 项。
- **轮询起点与热更新**沿用当前提供商的原生轮询。可调整下次取用的位置。增删、替换或启停密钥后，允许安全重试的请求会重新核对候选项，已经发出的请求继续执行。
- **智能体预览**修复运行中追加文字或图片时，新草稿出现在上一段回答中的问题。错误卡片区分明确的会话限制与原因不明的访问拒绝。

- **Batch actions** recheck entries before saving, skip changed items and update the key list in one transaction. Management pages show 32 entries each.
- **Rotation and live updates** use the provider's native rotation position. Changes to the key list take effect on subsequent selections and eligible retries. In-flight requests continue.
- **Agent previews** stay with the correct reply after an intervening text or image input. Error cards distinguish explicit session restrictions from unspecified access denials.

## 3.5.1 — Windows x64 · Cherry Studio 2.2.8

[下载 / Download](https://github.com/TUR1412/CherryPlus/raw/refs/tags/v3.5.1/CherryPlus.exe) · [SHA-256](https://github.com/TUR1412/CherryPlus/blob/v3.5.1/SHA256SUMS) · [源码 / Source](https://github.com/TUR1412/CherryPlus/tree/v3.5.1)

### 自 3.4.6 以来

- **持续重试与 PVP 分开控制。** 临时过载、CPU 繁忙、超时和可恢复断流支持快速恢复。429 独立设置；明确的服务端冷却优先。共享额度等待不再一概当成终止条件。
- **重试进度更准确。** 区分计划等待、准备切换和已发送，显示小数秒倒计时、密钥序号与最近六条记录。未知池不显示虚假的 `1/1`。
- **仅重跑当前步骤。** 支持空回复恢复和可选无进展时限。预览在消息末尾显示；撤回残缺的草稿和未派发的本地工具参数，遇到可能已执行的远端工具或审批则停止。
- **密钥变更与协议冲突。** 发出请求前跳过已变更的旧凭据。区分 Responses 事件、客户端选择与 SDK 报告的路径；仅在安全且路由一致时尝试其他密钥。
- **密钥整理。** 新增多行及 TXT 追加导入、批内和存量去重、当前异常与历史角标、按筛选范围批量停用和二次确认删除、手动清除历史。变更前重新检查状态。
- **端点与安装。** 展示协议变更的源和目标主机；保护固定模型和预设；减少并发覆盖。安装前检查启动偏好，失败时回滚。

### Since 3.4.6

- Separate unlimited retries from PVP pacing. Recover from overload, timeouts and eligible stream interruptions. Keep 429 controls separate and respect provider deadlines. Wait on shared quota rather than treating every quota failure as terminal.
- Distinguish planned waits, pending switches and actual dispatch. Show fractional seconds, key ordinals and the six latest attempts. Unknown pools stay unknown.
- Retry one model step. Add optional empty-reply recovery, configurable idle deadlines and end-of-message previews. Withdraw partial drafts and undispatched local tool input. Stop on ambiguous remote execution or approval.
- Skip stale credentials before dispatch. Distinguish Responses events, selected protocols and SDK-reported paths. Try another key only on a compatible, replay-safe route.
- Add multiline and TXT import with deduplication. Separate current issues from historical badges. Scope batch actions to the active filter, revalidate before mutation, confirm deletion and clear history explicitly.
- Preview both endpoint hosts, protect model bindings and presets, recheck concurrent edits and roll back staged launch preferences if installation fails.

### 验证范围 / Verification scope

离线用例覆盖 Chat、智能体、Pi Durable、66 把虚拟密钥轮换、231 条模拟密钥列表、两套预览渲染器及 51 项隔离安装检查。示意图不包含实际用户界面或私有数据。

Offline cases cover Chat, Agents, Pi Durable, rotation across 66 synthetic keys, a 231-entry management fixture, both preview renderers and 51 isolated installer checks. Images are illustrations, not captures of a user's client.

## 3.4.6 — 历史版本 / Previous public snapshot

[原始提交 / Original commit](https://github.com/TUR1412/CherryPlus/tree/05a643227650b31411288b20f7c9d75298bf70008827e8637aba5ff703c31659) · [原版校验值 / Original digest](https://github.com/TUR1412/CherryPlus/blob/05a643227650b31411288b20f7c9d75298bf70008827e8637aba5ff703c31659/SHA256SUMS)

```text
f725e8cdfbaecb177402932ef9e652c35f13eda9a2937e0ce2b7b9bfd9c4866e  CherryPlus.exe
```

历史提交保留供复核，不建议将旧资源封包直接写回新版。 / Preserved for comparison. Do not install an older resource archive over a newer build.
