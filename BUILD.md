# Build & verification · 构建与验证

[简体中文](README.md) · [English](README.en.md) · [Changes](CHANGELOG.md)

## 3.6.0 · Windows x64 · Cherry Studio 2.2.10

本版本按已签名的 Windows x64 官方 2.2.10 主程序与对应原始 ASAR 构建。不要用旧封包或旧回执升级。选择官方重试总开关后，Plus 的「无限重试」统一管理快速恢复、断流和空回复，默认无进展超时为 5 分钟。明确停止、权限或安全拒绝、硬性计费限制和不能确认结果的工具调用都不能靠重试解决。检测页用官方版本，没有密钥导出。切换模型仅影响当前普通话题或智能体会话。

This release targets the pinned Windows x64 2.2.10 pair only. Original artifacts, credential checks and user data are not part of the build. Use Node 22 to serialize helpers and Bun to validate syntax. The C# launcher independently verifies the full generated archive before installation. The test harness copies stock inputs to a temporary lab, never launches the client and checks restoration byte for byte. The launcher is unofficial and unsigned. Use the [v3.5.7 build guide](https://github.com/TUR1412/CherryPlus/blob/v3.5.7/BUILD.md) only with the matching historical tag.

| SHA-256 · 文件 / File | Digest |
|---|---|
| 官方 / Official Cherry Studio.exe | `3161d7395fff621cc10bb60861adbf17695e6ffd66780599ddcd2792aad06f22` |
| 官方 / Original app.asar | `2eb4202e7922fc39f510ba9f9e54d360494638550dae7cfe9df027b64f85784a` |
| Rules.json | `13151679ac4e15185f09e683965fbff15e5d00adde4f6b066756077c2a44fc1a` |
| 增强封包 / Patched app.asar | `561c09a6297c7765a48ab27ff92c9727db0fab8bb69cf1d69f65d30c5c1f888f` |
| 下载文件 / Distributed CherryPlus.exe | `dc6c024e41c0b6c06b11bc1a85c23ca27de51e445bcde3674136e61b22a7ac80` |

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
$out = 'local/build360'
node build-rules.cjs $out
Assert-Exit
Copy-Item -LiteralPath @('Asar.cs','PatchEngine.cs','Program.cs','LauncherInstall.cs','TestLauncher.cs','cherry.ico','CherryPlus.manifest','build.ps1') -Destination $out
& "$out/build.ps1" -Test
Assert-Exit
$rules = Get-Content "$out/Rules.json" -Raw -Encoding UTF8 | ConvertFrom-Json
if ((Get-FileHash "$out/Rules.json").Hash -ne '13151679ac4e15185f09e683965fbff15e5d00adde4f6b066756077c2a44fc1a' -or $rules.target -ne '561c09a6297c7765a48ab27ff92c9727db0fab8bb69cf1d69f65d30c5c1f888f') { throw 'Unexpected rules or ASAR digest' }
& "$out/TestLauncher.exe" $rules.target
Assert-Exit
```

仅运行测试不会替换客户端。正式启用前保存工作并退出托盘；按住 Shift 打开增强版，可进入管理页面还原同版本官方原件。测试不代表真实模型请求、Electron 交互或 GitHub CI。

发布验证使用 Node 22.14.0、Bun 1.4.4 及 .NET Framework x64 编译器；提供上一版已知启动器作为第四个测试参数时共 52 项。不同构建时间的 EXE 字节可能不同，核对重建结果时以规则与封包哈希为准。

Release checks used Node 22.14.0, Bun 1.4.4 and the x64 .NET Framework compiler. The 52-check run also supplied a recognized previous launcher as the fourth test argument. Local EXE builds may differ in timestamps. Compare the rules and patched archive digests for reproducibility. The distributed executable must match SHA256SUMS.
