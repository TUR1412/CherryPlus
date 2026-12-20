<p align="center"><img src="assets/cherryplus.png" alt="CherryPlus · Cherry Studio Enhanced Edition by TUR1412" width="100%"></p>

<p align="center"><a href="README.md">简体中文</a>　·　<strong>English</strong>　·　<a href="CHANGELOG.md">Changelog</a>　·　<a href="BUILD.md">Build &amp; verification</a></p>

# CherryPlus 3.5.7 · Let the request finish.

**Enhancement author and maintainer: [TUR1412](https://github.com/TUR1412)** · [v3.5.7 source](https://github.com/TUR1412/CherryPlus/tree/v3.5.7) · [Source work in CherryProMax](https://github.com/TUR1412/CherryProMax)

An agent has completed ten steps. On the next one, the model stream cuts out. **You shouldn't have to resubmit the whole task for one missing answer.** Where replay is safe, CherryPlus withdraws the draft and retries the current model step from committed context. When a decision needs your input, it stops and tells you why.

**[Download CherryPlus.exe · Windows x64](https://github.com/TUR1412/CherryPlus/raw/refs/tags/v3.5.7/CherryPlus.exe)**　/　[SHA-256](SHA256SUMS)　/　[Installation](#installation-and-restore)　/　[Report a problem](https://github.com/TUR1412/CherryPlus/issues)

> [!IMPORTANT]
> Only the verified **Cherry Studio 2.2.8 · Windows x64** build is supported. This unofficial, unsigned launcher backs up and patches the installed `resources/app.asar`. It is not a plugin and does not include the full application. Other versions, platforms and unrecognized third-party modifications are unsupported.

## 3.5.7 · Use one key or switch to a group

Go to **Settings → Model services → Choose a provider → API key management**. If you have 200 enabled keys and want to use just key 12, search for `#12`, click **仅启用** (Use only this key) and confirm **200 → 1**. Key 12 can start out disabled, as long as it has no active fault flag.

| Goal | Action | Other keys |
| :--- | :--- | :--- |
| Add a few to the active set | Search `#12-15,#27` → 一键管理 → 启用匹配 | Unchanged |
| Pause a group | Filter by label → 一键管理 → 停用匹配 | Unchanged |
| Use just a selection | 一键管理 → 多选管理 → Select across pages → 仅启用所选 | All other keys for this provider are disabled |
| Return to the previous set | Click **恢复之前 N 把** before restarting the app | Currently flagged keys are not re-enabled |

> [!TIP]
> If one provider reports an incorrect balance, turn on **余额不足仅提醒** (Balance alerts only) for that provider. New balance reports appear under **余额待核实** without a fault flag or automatic disablement. This setting is off by default and saved per provider. Global auto-disable stays available.

[Full changelog](CHANGELOG.md) · [Compare versions](https://github.com/TUR1412/CherryPlus/compare/v3.5.6...v3.5.7)

## Model checks

Choose a model and a key directly in the dialog, then click **检查 #…** (Check). Search by list number, label or the last four characters. A successful single check leaves the dialog open with the check time and latency. Failures show a redacted explanation and troubleshooting tips. A generic 401 does not establish an account ban. A 429 indicates a rate limit, not whether a key is valid.

**Check all models** at the bottom left shows the number of eligible models, the key scope and the number of combinations. Confirm the scope before starting a check with multiple enabled keys. Checks send real requests and may incur charges. **Back** returns to the single check without losing the selection or result.

## One model step, five attempts

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="assets/trace.png">
  <img src="assets/trace.gif" alt="Simulation: the first key receives 503, 522 and 502; the second loses the stream, then yields one complete answer" width="100%">
</picture>

**Illustration, not a speed or success-rate benchmark.** After three failures, the next enabled key takes over. Attempt four ends mid-sentence. The draft is withdrawn and attempt five delivers the answer. [Still image](assets/trace.png)

## Installation and restore

1. Install [official 2.2.8](https://github.com/CherryHQ/cherry-studio/releases/tag/v2.2.8) and .NET Framework 4.8. You need a writable installation directory and at least 1 GB free. Download just the EXE. Check its digest in PowerShell:

   ```powershell
   Get-FileHash .\CherryPlus.exe -Algorithm SHA256
   ```

   ```text
   a632defd7176e6c0893b1cd4490de7481ca8929a58747587da35a006f25c3892
   ```

2. Save your work and **exit Cherry Studio from the system tray**. Open the EXE, check the version and select **一键安装并打开** (Install and open). The launcher checks the stock files or recognized older patch and its backup, then creates or reuses a desktop shortcut. Cancelling setup leaves the app unchanged.
3. Launch through **Cherry Studio 增强版**. In **Settings → General → Model call retries**, enable retries and check unlimited retries, fast recovery (PVP) and interrupted stream protection. No fallback model is needed.
4. To restore, exit the app and hold **Shift** while opening the enhanced shortcut. Select **还原并打开** (Restore and open). To reapply, use **重新检查** (Recheck). Keep the backup and receipts in `%LOCALAPPDATA%\CherryRetry\originals`.

**Restore before upgrading the official client.** Restoring the app does not undo key imports, deletions, enabled states or preferences. Never copy an older ASAR over a newer client. On unknown builds, choose direct launch to keep the official files.

## Recovery policy

| What happened | With the corresponding features enabled |
| :--- | :--- |
| Busy upstream, CPU overload, recoverable 5xx or broken connection | **Unlimited retries** control persistence. **PVP** controls pacing: about 1 s for the first three retries, then about 2 s. With exponential backoff, retry seven onward can reach 4 s. Provider cooldowns take precedence. |
| Multiple keys | For transient faults, try a key three times including the first attempt, then rotate serially within the same provider and route. Independent calls may still run concurrently. Skip a disabled, deleted or replaced key before dispatch when another eligible key can safely take over. |
| `429` | Rate limits alone never mark a key faulty. Ordinary throttling can rotate keys. Independent-account mode permits early switching only for an explicit per-key cooldown. Shared or uncertain cooldowns still apply. Shared quota or unscoped `insufficient_quota` waits at least 30 s before retrying. |
| Explicitly insufficient balance or invalid key | By default, a balance failure attributable to a key can flag it and trigger global auto-disable. The “Balance alerts only” setting changes local handling, not request stop conditions. Explicit invalid-key errors still require three independent failures in one hour. Hard billing refusals, account bans and permission denials stop rotation. |
| Interrupted, empty or stalled output | Withdraw unfinished Markdown and retry the model step. Choose 1, 3, 5 or 10 minutes without progress (default 5); heartbeats do not reset the clock. Empty-response recovery has its own switch. A length or safety stop is not an empty answer. |
| Missing model or incompatible tool protocol | Distinguish transient routing failures from invalid paths. On a recognized Responses tool capability mismatch, try other keys only when replay is safe on the same route and protocol. Never drop tools or silently change the default protocol. |

The retry card separates **waiting, planned switch and actual dispatch**. Expand it to see up to six recent attempts. Unverified pools are shown as unknown. Additional status codes and provider-specific text rules allow adjustments; stop rules take priority.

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
- **Disappearing draft**: only completed output is committed. Preview is capped at the latest 65,536 UTF-16 code units. The step buffer stops around 64 MiB or 120,000 events. Turning off protection restores native streaming, but already displayed output cannot safely be replayed automatically.
- **Reporting a bug**: send versions, error category, HTTP status, synthetic reproduction and switch states only. Do not post keys, full URLs, headers, raw logs, databases, chat content or unredacted screenshots.

</details>

## Which repository do I need?

| Goal | Repository | Ownership |
| :--- | :--- | :--- |
| Download the launcher, inspect the patch or run regression tests | [CherryPlus](https://github.com/TUR1412/CherryPlus) (this repository) | Independent enhancements by TUR1412 |
| Compare source with upstream and prepare reviewable changes | [CherryProMax](https://github.com/TUR1412/CherryProMax) | TUR1412's fork; `main` tracks upstream and feature branches hold individual changes |
| Download the official app or inspect its original code | [Cherry Studio](https://github.com/CherryHQ/cherry-studio) | CherryHQ and the original contributors |

**Use this repository's tags to see what shipped.** A branch name does not imply a completed source port, and a patch release does not imply upstream acceptance. Start with [the 3.5.7 retry wrapper](https://github.com/TUR1412/CherryPlus/blob/v3.5.7/modules/retry.cjs), [key switching](https://github.com/TUR1412/CherryPlus/blob/v3.5.7/modules/key-switch.cjs) or [offline regressions](https://github.com/TUR1412/CherryPlus/blob/v3.5.7/verify-batch.cjs).

## Project and license

[Cherry Studio](https://github.com/CherryHQ/cherry-studio/tree/v2.2.8) is developed by CherryHQ and its contributors. The application icon and upstream integration code belong to their original authors. This independent project is not endorsed by CherryHQ. Modifications and redistribution are covered by [AGPL-3.0](LICENSE). [Build, verification limits and source](BUILD.md).
