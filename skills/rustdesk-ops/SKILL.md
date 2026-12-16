---
name: rustdesk-ops
description: Use when setting up, syncing, or connecting RustDesk across Phone (iPhone/Android), Máy Nhà (Home PC), and Máy Công Ty (Office PC, ID 39765282), or when the user asks to continue the RustDesk handoff ("bàn giao rustdesk", "kết nối rustdesk", "kết nối máy nhà với máy công ty", "kết nối điện thoại").
---

# RustDesk 3-Way Mesh Operations (Điện thoại ↔ Máy Nhà ↔ Máy Công Ty)

## Overview

Operational reference and cross-machine handoff playbook for **1-touch 24/7 Unattended RustDesk access** across all three devices:
1. **Điện thoại (iPhone / Android) → Máy Công Ty (`39765282`) & Máy Nhà**
2. **Máy Nhà → Máy Công Ty (`39765282`)**
3. **Máy Công Ty (`39765282`) → Máy Nhà**

Repository: `https://github.com/luanlengoc1991-art/rustdesk` (`branch: master`, folder `mcp/`).

## Hard Invariants (NEVER Violate)

1. **Keep Official EV-Signed Binary (`C:\Program Files\RustDesk\rustdesk.exe`)**:
   - Always keep the official EV-signed Purslane Tech installation at `C:\Program Files\RustDesk\rustdesk.exe` (`CN=Purslane`, Windows Service `RustDesk` running 24/7, `hwcodec` GPU acceleration, and `RuntimeBroker_rustdesk.exe` / `WindowInjection.dll` for UAC & Lock Screen control).
   - **NEVER** overwrite `C:\Program Files\RustDesk` with an unsigned self-built binary unless the user explicitly asks to test custom branding. (Self-built release artifacts live separately in `target/release/rustdesk-1.5.5-install.exe` and GitHub Release `v1.5.5`.)
2. **Zero Secret / Password Persistence**:
   - **NEVER** read, print, log, commit, or transmit RustDesk passwords, `salt`, `key_pair`, `enc_id`, or `trusted_device_v2` tokens.
   - `mcp/devices.json` stores **ONLY** public device identifiers (`role`, `alias`, `id`, `hostname`, `updatedAt`).
3. **0 GitHub Cloud Actions Minutes**:
   - All `.github/workflows/*.yml` in `luanlengoc1991-art/rustdesk` stay `disabled_manually`. Never trigger cloud workflows.

## Known Device Registry (`mcp/devices.json`)

| Role | Alias | RustDesk ID | Hostname | Status |
| :--- | :--- | :--- | :--- | :--- |
| `office` | `Máy Công Ty - ALPHA Luân` | `39765282` | `DESKTOP-ARH78EU` | **Configured & Ready 24/7** (`Service: Running`, `Unattended: ready`) |
| `home` | `Máy Nhà - Luân` | *(auto-filled on Home PC)* | *(auto-filled on Home PC)* | Run 1-touch setup below when on **Máy Nhà** |

## Workflow A — Executing Handoff on `Máy Nhà - Luân` (Auto-Run When User Says "Làm tiếp bàn giao RustDesk" / "Kết nối RustDesk")

When the user is on **Máy Nhà - Luân** (i.e. `COMPUTERNAME != 'DESKTOP-ARH78EU'`):

1. **Locate or Clone `luanlengoc1991-art/rustdesk`**:
   - Check `D:\CLAUDE CURSO WEBSITE LUAN\rustdesk` and `D:\CLAUDE CURSO LUAN\rustdesk`.
   - If already cloned: `git fetch origin master; git pull --ff-only origin master`.
   - If not cloned yet: clone directly (use `--filter=blob:none --no-checkout` or `--depth 1` so `mcp/` is ready in < 5 seconds without pulling full upstream history):
     ```powershell
     $parent = if (Test-Path 'D:\CLAUDE CURSO WEBSITE LUAN') { 'D:\CLAUDE CURSO WEBSITE LUAN' } else { 'D:\CLAUDE CURSO LUAN' }
     git clone --depth 1 https://github.com/luanlengoc1991-art/rustdesk.git "$parent\rustdesk"
     ```
2. **Register MCP & Check Current Status**:
   - Run `node mcp/register-mcp.cjs` inside the `rustdesk` repo (registers `rustdesk` MCP into Antigravity, Claude Code, and Codex).
   - Check current status via `node -e "console.log(JSON.stringify(require('./mcp/rustdesk-mcp.cjs').getSystemStatus(), null, 2))"`.
3. **Run 1-Touch Unattended + Bidirectional Favorites Setup**:
   - If `unattended.ready` is `false` (or user wants a fresh iPhone-friendly permanent password card on screen):
     - Trigger `node -e "require('./mcp/rustdesk-mcp.cjs').callTool('rustdesk_setup_unattended', { launch: true, autoPassword: true }).then(console.log)"` (or launch `mcp\CAI-DAT-1-CHAM.cmd`).
     - Tell the user to click **Yes** once on the Windows UAC dialog.
     - `setup-unattended.ps1` automatically:
       1. Installs/keeps official EV-signed `C:\Program Files\RustDesk\rustdesk.exe` + starts `RustDesk` Windows Service 24/7 + disables AC Sleep (`powercfg /change standby-timeout-ac 0`).
       2. Generates a 10-char iPhone-friendly Permanent Password (`1 UPPER + 5 lower + 4 digits`), confirms daemon `Done!` ACK, and pops up a `TopMost` card showing **`ID Máy Nhà + Mật khẩu cố định Máy Nhà`**.
       3. Runs `node mcp/rustdesk-mcp.cjs --sync-mesh --role home` which **auto-pins `Máy Công Ty - ALPHA Luân (39765282)` into `Máy Nhà`'s RustDesk Favorites (`Yêu thích`)** and writes `Máy Nhà`'s public RustDesk ID into `mcp/devices.json`.
   - If `unattended.ready` is ALREADY `true` on **Máy Nhà** and the user already knows their Home PC password:
     - Simply run `node mcp/rustdesk-mcp.cjs --sync-mesh --role home` (0 UAC needed!) to immediately pin **`Máy Công Ty - ALPHA Luân (39765282)`** into `Máy Nhà`'s Favorites and record `Máy Nhà`'s ID into `mcp/devices.json`!
4. **Sync `Máy Nhà`'s Public ID Back to `Máy Công Ty`**:
   - Verify `mcp/devices.json` has `devices.home.id` populated (and zero secrets), run `node --test mcp/rustdesk-mcp.test.cjs`, then:
     ```powershell
     git add mcp/devices.json
     git commit -m "chore(mcp): register Home PC RustDesk ID for bidirectional mesh"
     git push origin master
     ```
   - Call `luan-dev-center` `sync_project(project="luanlengoc1991-art/rustdesk")` if available.
5. **Give User the Short 1-Time Connection Checklist**:
   - **Điện thoại → Máy Nhà & Máy Công Ty**: Nhập `<ID Máy Nhà>` (mật khẩu trên bảng nổi) và `39765282` (Máy Công Ty) → bật **Remember password**.
   - **Máy Nhà → Máy Công Ty**: Mở RustDesk trên Máy Nhà → tab **Favorites (Yêu thích)** đã ghim sẵn **`Máy Công Ty - ALPHA Luân (39765282)`** → bấm kết nối, nhập mật khẩu cố định Máy Công Ty 1 lần + bật **Remember password**.

## Workflow B — Completing Reverse Pin on `Máy Công Ty - ALPHA Luân` (`39765282`)

Once `mcp/devices.json` carries `devices.home.id` (or when the user gives `Máy Nhà`'s ID directly):

```powershell
Set-Location 'D:\CLAUDE CURSO LUAN\rustdesk'
git pull --ff-only origin master
node mcp/rustdesk-mcp.cjs --sync-mesh --role office
# Or if user gave Home ID directly in chat:
# node mcp/rustdesk-mcp.cjs --save-peer <ID_MAY_NHA> "Máy Nhà - Luân" home
```

This pins **`Máy Nhà - Luân`** onto `Máy Công Ty`'s RustDesk **Favorites (`Yêu thích`)** tab while preserving any previously saved encrypted password and `trusted_device_v2` token.
