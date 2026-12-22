# Build & verification · 构建与验证

[简体中文](README.md) · [English](README.en.md) · [Changes](CHANGELOG.md)

## 3.6.1 · Windows x64 · Cherry Studio 2.2.10

本版本按已签名的 Windows x64 官方 2.2.10 主程序与对应原始 ASAR 构建。不要用旧封包或旧回执升级。选择官方重试总开关后，Plus 的「无限重试」统一处理临时故障、断流和空回复。临时 `billing_error / insufficient_quota` 误报至少间隔 60 秒重试，并尊重更长冷却；明确硬性计费上限、禁止重试、权限/安全拒绝和不能确认结果的工具调用仍停止。单 Key 不因此自动停用；明确的多 Key 单 Key 异常沿用原有管理策略。手动模型对话检查仍有自身超时，无批量或后台探测。

This 3.6.1 release targets the pinned Windows x64 2.2.10 pair only. Original artifacts, credential checks and user data are not part of the build. Use Node 22 to serialize helpers and Bun to validate syntax. The C# launcher independently verifies the full generated archive before installation. The test harness copies stock inputs to a temporary lab, never launches the client and checks restoration byte for byte. The launcher is unofficial and unsigned. Use the [v3.5.7 build guide](https://github.com/TUR1412/CherryPlus/blob/v3.5.7/BUILD.md) only with the matching historical tag.

| SHA-256 · 文件 / File | Digest |
|---|---|
| 官方 / Official Cherry Studio.exe | `3161d7395fff621cc10bb60861adbf17695e6ffd66780599ddcd2792aad06f22` |
| 官方 / Original app.asar | `2eb4202e7922fc39f510ba9f9e54d360494638550dae7cfe9df027b64f85784a` |
| Rules.json | `c30be9bc1c6b816f37d69d11014629990b98bc53e3c1751667e661417ad2d8cd` |
| 增强封包 / Patched app.asar | `8f5366822ac3b4fa6c6142eef75b13d1006a9a0342aa2063f0007ed1820170b6` |
| 下载文件 / Distributed CherryPlus.exe | `fcd3b8a9c8e56141c62d6538b1a6ae53f754dc7bc08d87e68c2949124d20264a` |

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
$out = 'local/build361'
node build-rules.cjs $out
Assert-Exit
Copy-Item -LiteralPath @('Asar.cs','PatchEngine.cs','Program.cs','LauncherInstall.cs','TestLauncher.cs','cherry.ico','CherryPlus.manifest','build.ps1') -Destination $out
& "$out/build.ps1" -Test
Assert-Exit
$rules = Get-Content "$out/Rules.json" -Raw -Encoding UTF8 | ConvertFrom-Json
if ((Get-FileHash "$out/Rules.json").Hash -ne 'c30be9bc1c6b816f37d69d11014629990b98bc53e3c1751667e661417ad2d8cd' -or $rules.target -ne '8f5366822ac3b4fa6c6142eef75b13d1006a9a0342aa2063f0007ed1820170b6') { throw 'Unexpected rules or ASAR digest' }
& "$out/TestLauncher.exe" $rules.target
Assert-Exit
```

仅运行测试不会替换客户端。正式启用前保存工作并退出托盘；按住 Shift 打开增强版，可进入管理页面还原同版本官方原件。测试不代表真实模型请求、Electron 交互或 GitHub CI。

发布验证使用 Node 22.14.0、Bun 1.4.4 及 .NET Framework x64 编译器；提供上一版已知启动器作为第四个测试参数时共 52 项。不同构建时间的 EXE 字节可能不同，核对重建结果时以规则与封包哈希为准。

Release 3.6.1 checks use Node 22.14.0, Bun 1.4.4 and the x64 .NET Framework compiler. The 52-check run also supplied a recognized previous launcher as the fourth test argument. Local EXE builds may differ in timestamps. Compare the rules and patched archive digests for reproducibility. The distributed executable must match SHA256SUMS.
