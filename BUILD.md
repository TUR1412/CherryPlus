# CherryPlus 3.6.7 · Build and verification

[简体中文](README.md) · [English](README.en.md) · [Changelog](CHANGELOG.md)

## Version architecture

- The reusable feature implementation is packaged once into `resources/cherryplus/3.6.7/main.cjs` and `renderer.mjs`.
- `adapters/2211-*.cjs` contains only Windows 2.2.11 host paths, import bindings and small loading/data-interface bootstraps.
- A build accepts only a verified official Windows x64 host. All other interface fingerprints fail before an install.
- A future version requires a small, reviewed adapter map when the original entry points move. The feature core is not recopied through each minified asset.
- `adapt.cjs` inventories the host and serializes the core manifest; explicit directory and branch output keep development copies separate.

## Requirements and quick compatibility

Node 22, Bun 1.4 and the x64 .NET Framework C# compiler are required. The compatibility probe never writes to the installed application:

```powershell
node adapt.cjs "$env:LOCALAPPDATA\Programs\Cherry Studio" local/probe2211 --probe
```

A recognized host can be rebuilt and tested into an explicit candidate directory:

```powershell
node adapt.cjs "$env:LOCALAPPDATA\Programs\Cherry Studio" local/candidate363
```

The command inventories host interfaces, checks generated modules for dependencies on the build checkout, runs offline core suites and an isolated Electron/React smoke test, builds the launcher and installer harness, then exercises installation, tamper refusal, running-client protection and byte-for-byte restore. A failed or unknown host produces a compatibility report and stops before changing the installation.

## Reproduce this 3.6.7 host map

The verified official Windows x64 inputs have the following pinned identities:

| Input / Output | SHA-256 |
|---|---|
| Original `Cherry Studio.exe` | `9656592236c5c133a5544662c97f206505bef8bd090cf347331db6febf7dd854` |
| Original `app.asar` | `7d51c4cab158fc070e940daad83ee45700c561b5aa23295cf99b62efc76cc347` |
| Launcher `CherryPlus.exe` | `aec0de2744fd5c341b466952b9d028e5b4b3a7b03f31a2747e163a76ca001596` |
| Verified rebuild `app.asar` | `4fde6ca12e2780898cbe22912fcaabbcf0ccbfde3465f74bfea1821a0bc2ba0b` |
| Sidecar `main.cjs` | `24d65f97f987a450d77c4aae1bbe69d56cbeed4c8faddc92e0a873c686d1f302` |
| Sidecar `renderer.mjs` | `d173f65692a4343c2e585baa8a98b48c8db9222ef2b30657168ab8c7cb400c0f` |
| Generated `Rules.json` | `6aaf06d42c7d35788e6b137c6663458be3becc9ef87b6be857279ae960744cef` |

Clean host rebuild:

```powershell
node build-rules.cjs local/build363
$ErrorActionPreference = 'Stop'
Copy-Item -Path '*.cs','cherry.ico','CherryPlus.manifest','build.ps1' -Destination local/build363
& 'local/build363/build.ps1' -Test
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
node verify-core-runtime.cjs local/build363
node verify-core-provider.cjs local/build363
node verify-core-renderer.cjs local/build363
node verify-core-electron.cjs local/build363
```

## What is verified

| Suite | Coverage |
|---|---|
| Runtime, 27 synthetic cases | Unknown errors and unfamiliar status codes default to recovery; streamed errors; exact sanitized details; cancellation; no-retry and security/account evidence; cooldown; parameter repair; 200-key failover; child invocation path; tool-side-effect and retry-status lifecycle |
| Provider service, 6 groups | CRUD, synchronous writes and rollback, 1,000-item review, authenticated bulk actions, historical issue cleanup, balance advisories, late-result isolation and native round robin starting at key 150 |
| Renderer, 11 groups | 231-key ordering and cross-page actions, 1,000-key search/pagination, deduplicated import, issue/history states, key-start bookmark, provider isolation, confirmation/submit guards |
| Electron/React, 8 checks | External ESM/CJS loading under the target Electron runtime; real React 19.3.1; original 2.2.11 key draft/display rows; first-page rendering; key lookup; cross-provider state reset; masked credentials; exact live retry text |
| Launcher | Original-package identity; paired external modules; missing/tampered module refusal; reapplication of the verified official bytes after a previous direct-launch choice; preservation of explicit direct choice after restore; atomic installation and cleanup; occupied-app refusal; unknown-version protection; previous launcher retention; byte-for-byte restore |

All fixtures use synthetic IDs and credentials. The test client uses an empty, isolated data path and does not start the live user process or make provider calls. Error-status text is sanitized before becoming UI data. Unknown production errors are retried by policy, not echoed raw into persistent logs or preferences.

## Install after the candidate passes

The installer writes the external modules atomically before swapping the verified ASAR. It refuses to replace a running Cherry Studio process. The user-authored launcher is unsigned; the official, signed executable is unchanged. A compatible direct-launch marker from the previous launcher does not block explicit activation of this verified host and is removed only as part of a successful installation. Restoring and choosing Direct still works.

After the current process is fully closed, launch the installed enhanced entry and choose **Recheck / install enhancement** if prompted. Hold Shift for maintenance and matching-stock restore. The running executable cannot be hot-swapped by this workflow.

The existing 2.2.10 terminal patch, older tracked development modules, and prior session materials are retained separately for history but are not part of the 3.6.7 core or adapter manifest.
