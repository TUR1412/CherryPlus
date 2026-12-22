<p align="center"><img src="assets/cherryplus.png" alt="CherryPlus · Cherry Studio Enhanced Edition by TUR1412" width="100%"></p>

<p align="center"><a href="README.md">简体中文</a>　·　<strong>English</strong>　·　<a href="CHANGELOG.md">Changelog</a>　·　<a href="BUILD.md">Build &amp; verification</a></p>

# CherryPlus 3.6.1 · Let the request finish.

**Enhancement author and maintainer: [TUR1412](https://github.com/TUR1412)** · [v3.6.1 source](https://github.com/TUR1412/CherryPlus/tree/v3.6.1) · [Source work in CherryProMax](https://github.com/TUR1412/CherryProMax)

An agent has completed ten steps. On the next one, the model stream cuts out. **You shouldn't have to resubmit the whole task for one missing answer.** Where replay is safe, CherryPlus withdraws the draft and retries the current model step from committed context. When a decision needs your input, it stops and tells you why.

**[Download CherryPlus.exe · Windows x64](https://github.com/TUR1412/CherryPlus/raw/refs/tags/v3.6.1/CherryPlus.exe)**　/　[SHA-256](SHA256SUMS)　/　[Installation](#installation-and-restore)　/　[Report a problem](https://github.com/TUR1412/CherryPlus/issues)

> [!IMPORTANT]
> Only the verified **Cherry Studio 2.2.10 · Windows x64** build is supported. This unofficial, unsigned launcher backs up and patches the installed `resources/app.asar`. It is not a plugin and does not include the full application. Other versions, platforms and unrecognized third-party modifications are unsupported.

## What's new in 3.6.1

- **Recover temporary quota misreports.** If a site encodes a transient failure as `billing_error / insufficient_quota`, retry no sooner than every 60 seconds and honor any longer provider cooldown. A single key is not auto-disabled for this response; multi-key handling retains the existing credential verdict and auto-disable setting. Explicit hard billing limits, provider no-retry instructions and permission or safety refusals still stop.
- One **Unlimited retries** switch covers recoverable errors, interrupted streams, empty replies, idle timeouts and fast recovery. Turn it off to return to the native retry budget. Retries may cost extra.
- Changing models stays local to the conversation. Long Agent replies retain their order after completion or recovery; previews after a user interruption follow that input.
- Compact key and protocol panels support keyboard focus and reduced motion. Existing settings are preserved. New setups do not automatically disable flagged keys by default.
- Manual selected-model chat checks also use the transient retry rules, with a per-check timeout. No batch probes, background health probes or key export. For 2.2.8, use the [previous release](https://github.com/TUR1412/CherryPlus/tree/v3.5.7) instead.

## Use one key or switch to a group

Go to **Settings → Model services → Choose a provider → API key management**. If you have 200 enabled keys and want to use just key 12, search for `#12`, click **仅启用** (Use only this key) and confirm **200 → 1**. Key 12 can start out disabled, as long as it has no active fault flag.

| Goal | Action | Other keys |
| :--- | :--- | :--- |
| Add a few to the active set | Search `#12-15,#27` → 一键管理 → 启用匹配 | Unchanged |
| Pause a group | Filter by label → 一键管理 → 停用匹配 | Unchanged |
| Use just a selection | 一键管理 → 多选管理 → Select across pages → 仅启用所选 | All other keys for this provider are disabled |
| Return to the previous set | Click **恢复之前 N 把** before restarting the app | Currently flagged keys are not re-enabled |

> [!TIP]
> If one provider reports an incorrect balance, turn on **余额不足仅提醒** (Balance alerts only) for that provider. New balance reports appear under **余额待核实** without a fault flag or automatic disablement. This setting is off by default and saved per provider. Global auto-disable stays available.

[Full changelog](CHANGELOG.md) · [Compare versions](https://github.com/TUR1412/CherryPlus/compare/v3.6.0...v3.6.1)

## One model step, five attempts

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="assets/trace.png">
  <img src="assets/trace.gif" alt="Simulation: the first key receives 503, 522 and 502; the second loses the stream, then yields one complete answer" width="100%">
</picture>

**Illustration without a fallback model, not a speed or success-rate benchmark.** After three failures, the next enabled key takes over. Attempt four ends mid-sentence. The draft is withdrawn and attempt five delivers the answer. [Still image](assets/trace.png)

## Installation and restore

1. Install [official 2.2.10](https://github.com/CherryHQ/cherry-studio/releases/tag/v2.2.10) and .NET Framework 4.8. You need a writable installation directory and at least 1 GB free. Download just the EXE. Check its digest in PowerShell:

   ```powershell
   Get-FileHash .\CherryPlus.exe -Algorithm SHA256
   ```

   ```text
   fcd3b8a9c8e56141c62d6538b1a6ae53f754dc7bc08d87e68c2949124d20264a
   ```

2. Save your work and **exit Cherry Studio from the system tray**. Open the EXE, check the version and select **一键安装并打开** (Install and open). The launcher checks the stock files or this release and its backup, then creates or reuses a desktop shortcut. Cancelling setup leaves the app unchanged.
3. Launch through **Cherry Studio 增强版**. In **Settings → General → Model call retries**, enable retries and check **Unlimited retries**. No fallback model is needed.
4. To restore, exit the app and hold **Shift** while opening the enhanced shortcut. Select **还原并打开** (Restore and open). To reapply, use **重新检查** (Recheck). Keep the backup and receipts in `%LOCALAPPDATA%\CherryRetry\originals`.

**Restore before upgrading the official client.** Restoring the app does not undo key imports, deletions, enabled states or preferences. Never copy an older ASAR over a newer client. On unknown builds, choose direct launch to keep the official files.

## Recovery policy

| Situation | With unlimited retries enabled |
| :--- | :--- |
| Recoverable 5xx, capacity or network failure | Fast recovery and provider-directed waits share one switch. Backoff settings still apply. |
| Incomplete, stalled or empty output | Withdraw the draft and retry the current model step when safe. Set the idle threshold to 1, 3, 5 or 10 minutes (default 5). Heartbeats do not reset it. A length or safety stop is not an empty reply. |
| Multiple saved keys | For repeated transient failures, an eligible entry on the same route may take over. Changes to the saved list are checked before dispatch. Configured fallback models remain subject to capability and tool-route constraints. |
| `billing_error / insufficient_quota` misreport | Wait at least 60 seconds before retrying and honor longer provider cooldowns. Do not flag a shared or unscoped quota error. Explicit hard billing limits still stop. A definite key-level balance result in a multi-key pool keeps the existing management setting. |
| HTTP 429 | Respect the provider's cooldown. Throttling alone does not flag a key or justify switching credentials early. |
| Invalid key or hard refusal | Stop replay. Marking an invalid credential requires three independent failures in one hour. Hard billing limits, bans, safety and permission refusals do not trigger rotation. |

The retry card shows waiting and dispatch status. Expand up to six recent entries. Key numbers are shown only when known. Additional codes and provider-specific rules cannot override safety stops.

> [!WARNING]
> Unlimited does not mean guaranteed. A retry can cost more or yield different output. User cancellation, provider instructions not to retry, safety refusals, irreparable configuration errors and potentially executed, pending-approval or ambiguous tools stop replay. The client cannot undo remote actions.

## Key and protocol management

Open **Settings → Model services → Provider → API key management**. Use only authorized keys and respect your provider's policy on rotation.

- **一键导入 · Import**: paste one key per line or select a UTF-8 TXT file, up to 1,000 entries and 1 MB per batch. Input is masked. Review counts for new, duplicate and invalid entries and choose whether new keys start enabled. Import appends without overwriting labels, order or state. It does not contact a provider to test keys.
- **Search and navigation** support labels, last four characters, diagnoses, `#` list positions and `@` enabled-pool positions. Use the last-start bookmark to locate a key. Click its number and choose 从这里轮询 to set a new starting position.
- **Manage (一键管理)**: enable or disable all keys, or apply a filter to act on all matching pages. **多选管理** supports individual keys across pages, a whole page or all matches. Changing the filter clears the selection. Switching keys never deletes them. **删除所选** requires separate confirmation and **cannot be undone**.
- **Confirm the scope**: exclusive actions disable every other key for the current provider, even outside the search results. The preview counts those hidden changes. Batch switching supports provider lists of up to 10,000 keys. A changed list or set of active fault flags cancels the write.
- **Restore**: consecutive exclusive switches preserve the set from before the first switch. The restore point lasts until the app restarts. Another ordinary batch switch replaces it, and manual edits can invalidate it. The enabled states themselves persist. Restore skips currently flagged keys.
- **Balance reports**: use **余额待核实** to see redacted notices. A later successful request clears the corresponding notice. **余额异常已停用** lists disabled keys with a balance flag. Review the provider’s bill before manually enabling any of them. Changing the setting does not clear existing flags, reactivate keys or alter billing and permission limits.
- **Authentication diagnostics** distinguish explicit account restrictions from unconfirmed 401 responses. A restriction can trigger a red flag and optional auto-disable only with reliable attribution to a stored entry. Diagnostics send no extra probes.
- **History**: re-enabling a key or observing recovery moves it to an amber historical badge, no longer a current fault. Clear the record manually without changing the key or its enabled state.
- **Protocols**: preview source and destination hosts and default changes for Chat Completions and Responses. Existing destination addresses are retained. Preset, model-bound and unverifiable endpoints are skipped on removal. A model-specific override can outrank the default. Avoid concurrent edits while saving.

<details>
<summary><strong>When might I still need to intervene?</strong></summary>

- **New settings missing**: check for an old process in the tray. Open the enhanced shortcut with Shift held to verify what is installed.
- **No immediate switch**: cooldowns, an unknown pool, explicit overrides or a route-bound tool continuation can prevent switching. Process-local deadlines can survive resubmission.
- **Disappearing draft**: only completed output is committed. Preview is capped at the latest 65,536 UTF-16 code units. The step buffer stops around 64 MiB or 120,000 events. Turning off unlimited retries restores native streaming, but already displayed output cannot safely be replayed automatically.
- **Reporting a bug**: send versions, error category, HTTP status, synthetic reproduction and switch states only. Do not post keys, full URLs, headers, raw logs, databases, chat content or unredacted screenshots.

</details>

## Which repository do I need?

| Goal | Repository | Ownership |
| :--- | :--- | :--- |
| Download the launcher, inspect the patch or run regression tests | [CherryPlus](https://github.com/TUR1412/CherryPlus) (this repository) | Independent enhancements by TUR1412 |
| Compare source with upstream and prepare reviewable changes | [CherryProMax](https://github.com/TUR1412/CherryProMax) | TUR1412's fork; `main` tracks upstream and feature branches hold individual changes |
| Download the official app or inspect its original code | [Cherry Studio](https://github.com/CherryHQ/cherry-studio) | CherryHQ and the original contributors |

**Use this repository's tags to see what shipped.** A branch name does not imply a completed source port, and a patch release does not imply upstream acceptance. Start with [the 3.6.0 retry wrapper](https://github.com/TUR1412/CherryPlus/blob/v3.6.0/modules/v2210-runtime.cjs), [key switching](https://github.com/TUR1412/CherryPlus/blob/v3.6.0/modules/key-switch.cjs) or [offline regressions](https://github.com/TUR1412/CherryPlus/blob/v3.6.0/verify-2210-drawer.cjs).

## Project and license

[Cherry Studio](https://github.com/CherryHQ/cherry-studio/tree/v2.2.10) is developed by CherryHQ and its contributors. The application icon and upstream integration code belong to their original authors. This independent project is not endorsed by CherryHQ. Modifications and redistribution are covered by [AGPL-3.0](LICENSE). [Build, verification limits and source](BUILD.md).
