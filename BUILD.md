# Build & verification · 构建与验证

[简体中文](README.md) · [English](README.en.md) · [Changes](CHANGELOG.md)

## 3.6.2 · Windows x64 · Cherry Studio 2.2.10

仅适配下列 Windows x64 官方主程序、原始 ASAR 和已签名的终端辅助程序。启动器在应用增强前单独核验安装目录内的辅助程序，不替换该文件。构建与回归只使用原件、合成命令和隔离目录。`verify-2210-terminal.cjs` 用内存中的模拟通信验证清理回执、准入失败、重复请求和 Host 失联，覆盖缺失、过期、部分确认和超时。模拟测试不会执行 Shell 命令。

This 3.6.2 release targets the pinned Windows x64 2.2.10 pair only. Original artifacts, credential checks and user data are not part of the build. Use Node 22 to serialize helpers and Bun to validate syntax. The C# launcher independently verifies the full generated archive before installation. The test harness copies stock inputs to a temporary lab, never launches the client and checks restoration byte for byte. The launcher is unofficial and unsigned. Use the [v3.5.7 build guide](https://github.com/TUR1412/CherryPlus/blob/v3.5.7/BUILD.md) only with the matching historical tag.

| SHA-256 · 文件 / File | Digest |
|---|---|
| 官方 / Official Cherry Studio.exe | `3161d7395fff621cc10bb60861adbf17695e6ffd66780599ddcd2792aad06f22` |
| 官方 / Original app.asar | `2eb4202e7922fc39f510ba9f9e54d360494638550dae7cfe9df027b64f85784a` |
| 已签名的辅助程序 / Installed signed terminal-scope.exe | `a85b5bd56d8eb1b68d57c3160b11be55c0a340e420424e7f56deeff8c04bccb7` |
| Rules.json | `69f67e78a59cc0d64596025082ca1655f7098d35708bfea291791f44e5a19c4c` |
| 增强封包 / Patched app.asar | `84468fce0c5e8d8450fb1eb791890ad05f5305c18b537c59fcc08b71acb8ff46` |
| 下载文件 / Distributed CherryPlus.exe | `04cbb872d16cd67575266682a6385643204156c627ce9ad88760d4968929817e` |

## 离线验证 / Offline checks

使用源码根目录，未安装标准路径时可将 `CHERRY_STOCK_ASAR` 指向上述原始文件。不要使用已修改的封包。以下脚本将编译结果写入本地目录，不覆盖仓库中的发布文件。

Run from the source root. If needed, point `CHERRY_STOCK_ASAR` to a matching, unmodified original. The launcher lab needs the installed matching host and either the original archive or its verified backup. Outputs stay separate from the published executable.

```powershell
# From the source root; Node 22, Bun 1.4, Windows x64 and .NET Framework 4.8.
$ErrorActionPreference = 'Stop'
function Assert-Exit { if ($LASTEXITCODE -ne 0) { throw "Exit: $LASTEXITCODE" } }
foreach ($suite in (Get-ChildItem -File -Filter 'verify-2210-*.cjs')) {
  node $suite.FullName
  Assert-Exit
}
$out = 'local/build362'
node build-rules.cjs $out
Assert-Exit
Copy-Item -LiteralPath @('Asar.cs','PatchEngine.cs','Program.cs','LauncherInstall.cs','TestLauncher.cs','cherry.ico','CherryPlus.manifest','build.ps1') -Destination $out
& "$out/build.ps1" -Test
Assert-Exit
$rules = Get-Content "$out/Rules.json" -Raw -Encoding UTF8 | ConvertFrom-Json
if ((Get-FileHash "$out/Rules.json").Hash -ne '69f67e78a59cc0d64596025082ca1655f7098d35708bfea291791f44e5a19c4c' -or $rules.target -ne '84468fce0c5e8d8450fb1eb791890ad05f5305c18b537c59fcc08b71acb8ff46') { throw 'Unexpected rules or ASAR digest' }
& "$out/TestLauncher.exe" $rules.target
Assert-Exit
```

仅运行测试不会替换客户端。正式启用前保存工作并退出托盘；按住 Shift 打开增强版，可进入管理页面还原同版本官方原件。测试不代表真实模型请求、Electron 交互或 GitHub CI。

发布验证使用 Node 22.14.0、Bun 1.4.4 及 .NET Framework x64 编译器；提供上一版已知启动器作为第四个测试参数时共 54 项。不同构建时间的 EXE 字节可能不同，核对重建结果时以规则与封包哈希为准。

Release 3.6.2 checks use Node 22.14.0, Bun 1.4.4 and the x64 .NET Framework compiler. The 54-check run also supplied a recognized previous launcher as the fourth test argument. Local EXE builds may differ in timestamps. Compare the rules and patched archive digests for reproducibility. The distributed executable must match SHA256SUMS.

## Windows 终端验证 / Windows terminal checks

在隔离目录中载入最终 ASAR 的 TerminalService 与 TerminalHost，使用进程内通信、合成工作区记录和安装目录里的官方辅助程序。对照组与候选组都执行返回 31 的短命令，保留输出。对照组第五次启动触发 `capacity_exceeded`。候选组连续运行 128 次，另运行 PowerShell 和 Bash 各 4 次、12 次 ConPTY、4 个并发任务、释放后的 1 次新任务及 1 个含子进程的任务。四个任务同时运行时第五个仍被拒绝。根进程退出 250 毫秒后，仍在运行的子进程继续占用名额。最终 154 个任务均确认清理，剩余占用和未确认记录均为零。

The isolated Windows run loaded TerminalService and TerminalHost from the final archive. It used in-process IPC, synthetic lease storage and the original signed helper. The baseline rejected launch five. The candidate ran 128 consecutive short commands, four PowerShell and four Bash commands, 12 ConPTY sessions, four concurrent tasks, a new task after cleanup and a task with a surviving child. A fifth concurrent pipe was still refused. The surviving child kept its lease 250 ms after root exit. All 154 admitted tasks finished with confirmed cleanup and no residual leases.

The offline terminal suite uses simulated transports and never launches a shell. The Windows run above was a separate local integration check. Full Electron UI behavior, live model calls and upstream CI remain outside these checks. The previous-launcher upgrade test used the matching 3.6.1 archive, receipt and launcher.
