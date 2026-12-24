<p align="center"><img src="assets/cherryplus.png" alt="CherryPlus, maintained by TUR1412" width="100%"></p>

[简体中文](README.md) · [Changelog](CHANGELOG.md) · [Build and verification](BUILD.md)

# CherryPlus 3.6.7

Local enhancements for the verified official Cherry Studio 2.2.11 Windows x64 build. This version separates the feature core from a small host adapter and retains three core capabilities.

[Download CherryPlus.exe](https://github.com/TUR1412/CherryPlus/raw/refs/tags/v3.6.7/CherryPlus.exe) · SHA-256: `aec0de2744fd5c341b466952b9d028e5b4b3a7b03f31a2747e163a76ca001596` · [checksums](SHA256SUMS)

- **Unlimited recovery & subagent resilience**. Unknown failures retry by default across chat, Agent runs, interrupted streams, empty replies, idle timeouts, and child calls using the same AI SDK gateway, with subagent FIFO queueing, adaptive cooldown handling, live retry countdown/elapsed status, and expandable sanitized failure history. User cancellation, explicit safety or permission refusals, provider no-retry instructions, hard billing restrictions, and completed or uncertain tool effects stop replay.
- **API key management**. Two prominent actions enable or close the entire provider in one atomic update, regardless of search or page. Red-marked keys stay disabled on bulk enable; closing the last active key requires confirmation. Advanced management retains filtered scopes, cross-page selection, issue cleanup and restore. Paste multi-line text or drag text/one UTF-8 TXT file into the import box. A masked preview shows counts and duplicate/invalid lines before one batch submit.
- **Key health and balance notices**. Passive evidence from actual requests. Ambiguous 401 responses remain unconfirmed; explicit account deactivation or three independent invalid-key signals follow the auto-pause preference. Supports key-level insufficient-balance auto-pause and failover (including localized reservation and gateway wrappers) as well as per-provider balance-notice-only mode. No automatic health probes run, and stale requests cannot update a replacement credential.

Protocol previews, conversation model isolation, Agent message ordering, a separate health-check panel, global visual changes and the old terminal patch are excluded. The official client owns those behaviors.

## Architecture

Feature code is installed as `main.cjs` and `renderer.mjs` under `resources/cherryplus/3.6.7/`. Explicit interfaces connect the main process and renderer. Native credential selection, key-edit rows, Data API hooks, tool execution and the official updater are preserved.

The `adapters/` directory contains host module locations, import bindings and small mounting points. The builder verifies official bytes and inserts loading hooks into `app.asar`. The installer handles original backups, module hashes, atomic deployment and rollback. Feature implementations remain in the independent modules.

Local installation is still required. Official updates may overwrite the loading hooks while leaving the core directory intact. The enhanced entry can reapply a verified mapping. An unrecognized future build needs interface verification and possibly a small mapping update. Compatibility with every future version is not guaranteed.

## Install and restore

The local build is `CherryPlus.exe` in the repository root. This launcher is unsigned. The official executable is unchanged.

1. Save your work and quit Cherry Studio completely from the system tray.
2. Start **Cherry Studio 增强版**. An external first installation presents confirmation.
3. Enable native model retries and then **Unlimited recovery**. Key management stays inside the native API key drawer.
4. Hold Shift while launching the enhanced entry to access maintenance and restore the matching official archive.

The installer never closes a running client or swaps an active archive. Restore may retain the verified core directory, which the restored official archive no longer references. A matching official backup remains usable even if a core file is missing or corrupt.

## Official updates

The official updater is unchanged. Run the compatibility command after upgrading to inventory host contracts, rebuild, run fixed regressions and verify an isolated installation. See [BUILD.md](BUILD.md). Unknown builds remain untouched and receive an interface report.

When upgrading the enhanced launcher, a Direct-launch marker for the still-unmodified official archive no longer blocks an explicitly verified enhancement. The marker is removed only after the archive and core are atomically switched. Restoring the official archive with Direct launch selected remains honored. No running client is forcibly closed or replaced.

Only verified builds may be activated. The current mapping supports official 2.2.11 Windows x64 only. No user database, real credential or conversation data is migrated or exported by installation.

Maintained by [TUR1412](https://github.com/TUR1412). Public releases use annotated tags containing the complete English and Chinese changelog.
