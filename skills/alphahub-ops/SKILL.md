---
name: alphahub-ops
description: Use when looking up real estate inventory, unit prices, Google Sheets tabs (GH SGP - Alpha, GH VGP Alpha), adding or updating units, or editing Posters on Alpha Hub Studio (admin.alphahub.vn, alphahub.vn, Vinhomes Saigon Park, Vinhomes Green Paradise Can Gio, Vinhomes Grand Park).
---

# Alpha Hub Studio & Real Estate Cache Ops

## Overview

Fast, cache-first lookup and operations reference for **Alpha Hub Studio** (`admin.alphahub.vn`), public Google Sheets inventories (`GH SGP - Alpha`, `GH VGP Alpha`), and the **LUAN CRAWLER** Cloudflare D1 watch cache.

**Core principle:** Resolve project IDs, unit details, prices, handover conventions, `CSBH` policies, and Poster `Mẫu bộ ảnh` presets from local cache + `luan-crawler` MCP in **< 1 second** BEFORE opening a browser. Open `admin.alphahub.vn` in a browser ONLY for write/edit operations, jumping straight to the exact cached URL.

## When to Use

- Looking up any unit code (`TL9-96`, `TL15-19`, `AS73-02`, `SX2-03`, `TL-999`, `BE105.12`, etc.), price, area, or handover status
- Checking what new units or price changes were just added to `GH SGP - Alpha` or `GH VGP Alpha`
- Adding new units or updating existing units in **Alpha Hub Studio (`Prop Stu`)**
- Applying or verifying **Poster (`Tự vẽ`, `?step=2`)** presets and unit specifications

**When NOT to use:** Editing the public marketing site codebase (`websiteluancloudfare` / `luangroup.asia` — read that repo's `AGENTS.md` instead).

## Cache-First Lookup Hierarchy

Always follow this order to avoid spending minutes crawling Google Sheets or `admin.alphahub.vn`:

1. **Tier 1 — Local Instant Cache (`< 5 ms`):**
   - Full structured metadata: [references/alphahub-index.json](references/alphahub-index.json)
   - Local live unit snapshot: `~/.claude/alphahub-cache/units-snapshot.json`
   - Run the bundled lookup tool via `node`:
     ```bash
     # Instant lookup by unit code, project name, or keyword (< 5 ms)
     node scripts/lookup.mjs TL9-96

     # Resolve exact projectId, zone, handover, CSBH policy & Poster preset (< 3 ms)
     node scripts/lookup.mjs --preset AS73-02

     # Refresh all public Google Sheet CSV tabs into local snapshot (~1.5 s)
     node scripts/lookup.mjs --refresh

     # List newest updated rows / rows missing Poster images
     node scripts/lookup.mjs --latest 10
     ```
2. **Tier 2 — Live Cloudflare D1 Cloud Cache (`< 300 ms`) via `luan-crawler` MCP:**
   - `watch_search_units(q="<mã căn>")` — searches simultaneously across **Alpha Hub (134 units)** and **all watched Google Sheets**
   - `watch_compare_changes()` — shows exact added/removed/changed units across all sources
   - `watch_list_sources()` / `watch_scan_source(source_id=...)` — forces an immediate live rescan into D1 (`id=8` Alpha Hub, `id=5` GH SGP Độc quyền, `id=9` GH SGP Lock chung, `id=7` GH VGP Alpha)
   - `list_projects()` / `search_units()` / `get_unit()` — queries Vhub directly (23 projects, e.g. `vinhomes-sai-gon-park`, `vinhomes-green-paradise`)
3. **Tier 3 — Direct Browser Action (`admin.alphahub.vn`):**
   - Only open the browser when creating/editing units or Posters, navigating directly to the exact cached URL (`/studio/moi?projectId=...`, `/studio/:unitId?step=2`, or `/studio/nhap`).

## Default User Workflow (Auto-Apply Without Asking)

When the user sends a list of unit codes (e.g. `"TL36-53, TL7-25, AS80-22..."` or `"SX5-06, SX2-23..."`) or says `"tương tự như cũ"`:

1. **Lookup in < 2s (Cache-First):** Run `node scripts/lookup.mjs --refresh` + `node scripts/lookup.mjs <code>` AND `luan-crawler` MCP (`watch_scan_source` + `watch_search_units`) to resolve project, Sheet specs (`TCBG`/handover, areas, prices, `STK`), and whether Alpha Hub's 30-min sync already imported them.
2. **Apply & Save Posters on `admin.alphahub.vn`:**
   - Do NOT re-import existing units blindly; create ONLY missing units if any.
   - Verify `Thông số` (`Loại hình`, `Bàn giao`, `Còn hàng`, `CSBH`, areas, prices).
   - Open `?step=2` (`Poster` → `Tự vẽ`), set exact `Loại hình`, exact `Bàn giao` (override auto-filled `"Bàn giao dự kiến ..."` with the clean handover label like `Thô` / `Hoàn thiện` / `Giãn xây` / `Thô có thang`), exact `Giá hiển thị` (before VAT, `tỷ`), apply the block's exact `Mẫu bộ ảnh`, verify `PUT /admin/units/:unitId/poster` HTTP `200`, and confirm persistence after reload + `Có poster` on Prop Stu.
3. **ALWAYS Return Bare Copyable Links Outside Tables:**
   - Always list plain, clickable/copyable **Poster URLs (`https://admin.alphahub.vn/studio/<unitId>?step=2`)** and **Detail URLs (`https://admin.alphahub.vn/studio/<unitId>`)** prominently at the top of the response (never hide URLs in a wide rightmost table column), along with each unit's `Đã ghim` / `Chưa ghim` status.
4. **Browser Tab Opening Rule (`"mở qua tab"`, `"mở hết căn qua tab tôi sửa"`):**
   - Open **EXACTLY `N` tabs for the `N` requested units** (`https://admin.alphahub.vn/studio/<unitId>?step=2`), bringing unit #1 to the front.
   - **Close all extra/helper tabs** (Prop Stu list tabs, unrelated units, Google Sheets tabs) so ONLY the exact `N` requested unit tabs remain open.
   - **NEVER** scan or open unrelated project units, and **NEVER** close the requested unit tabs (the user edits and closes each tab one by one).
5. **Refresh D1 Cache:** Call `luan-crawler` `watch_scan_source(source_id=8)` at the end.

## Quick Reference — Projects & URLs

| Project | `projectId` | Prop Stu URL | Create Unit URL | Units |
| :--- | :--- | :--- | :--- | :--- |
| **Vinhomes Sài Gòn Park** (`SGP` / `VSP`) | `cmujsiiay026apmzb5kyw5nwl` | `https://admin.alphahub.vn/studio?projectId=cmujsiiay026apmzb5kyw5nwl` | `https://admin.alphahub.vn/studio/moi?projectId=cmujsiiay026apmzb5kyw5nwl` | 73 |
| **Vinhomes Green Paradise Cần Giờ** (`VGP`) | `cmtwqqq0f0000pmk83nietrjw` | `https://admin.alphahub.vn/studio?projectId=cmtwqqq0f0000pmk83nietrjw` | `https://admin.alphahub.vn/studio/moi?projectId=cmtwqqq0f0000pmk83nietrjw` | 81 |
| **Vinhomes Grand Park** | `cmujsifqw013tpmzb1nhr6kk5` | `https://admin.alphahub.vn/studio?projectId=cmujsifqw013tpmzb1nhr6kk5` | `https://admin.alphahub.vn/studio/moi?projectId=cmujsifqw013tpmzb1nhr6kk5` | 24 |

Other key admin routes (`https://admin.alphahub.vn`):
- Batch import from Google Sheet: `/studio/nhap`
- Unit detail / Poster (`Tự vẽ`): `/studio/:unitId` and `/studio/:unitId?step=2` (`PUT /admin/units/:unitId/poster`)
- Auto-sync settings (every 30 min, 07:00–22:00): `/dong-bo-gio-hang`
- Map pins (`MB Stu`): `/mb-studio?projectId=:projectId`

## Quick Reference — Watched Google Sheets & `luan-crawler` IDs

| `sourceId` | Name | Tab (`gid`) | Project | Target Basket |
| :--- | :--- | :--- | :--- | :--- |
| `8` | Alpha Hub | `https://alphahub.vn/quy-can` | SGP + VGP (134 units) | Live Studio |
| `5` | GH SGP - Alpha | `VSP_Giỏ hàng độc quyền` (`1945361180`) | Vinhomes Sài Gòn Park | Giỏ hàng Alpha Real |
| `9` | GH SGP - Alpha | `Giỏ hàng lock chung_07.12` (`145052586`) | Vinhomes Sài Gòn Park | Giỏ hàng tổng |
| `7` | GH VGP Alpha | `GH ĐỘC QUYỀN` (`825861641`) | Vinhomes Green Paradise | Giỏ hàng Alpha Real |

- Spreadsheet **GH SGP - Alpha**: `1etFv64ZE5Ss666G2Y0Zwqf52tEmdNoTRbDMP113ZauE` (supplemental early-handover tab: `DS Quỹ căn Về Ở Sớm`, `gid=1306791789`)
- Spreadsheet **GIỎ HÀNG VINHOMES CẦN GIỜ**: `1sac91VKGEoLYUQ9Kvo2WUwezIwA3PQ7cUiCmqqld4e0` (also synced via `/dong-bo-gio-hang`: `GH ĐỘC QUYỀN`, `GH LOCK CHUNG`, `GH LOCK CHUNG VIP`)

## Poster & Unit Conventions (Vinhomes Sài Gòn Park)

| Block Prefix | Sheet Zone | Prop Stu Zone | Default `Bàn giao` | `Loại hình` (Form / Poster) | Poster `Mẫu bộ ảnh` | Default `CSBH` Policy |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `TL*`, `ĐLCV*` | `CV Quốc tế` | `GLOBAL PARK` | `Xây thô` (or `Thô`) | `Liên kế / nhà phố` → `Liền kề` | `PHÂN KHU TL · IVY PARK` | `CSBH quỹ căn Thô và Hoàn thiện — HĐCN (F1) — VSP V07 19/11/2026` |
| `AS72*`–`AS86*` | `CV TRI THỨC 1` | `IVY PARK` | `Giãn xây` | `Liên kế / nhà phố` → `Liền kề` | `AS72+ · IVY PARK` | `CSBH Giãn xây HĐCN V06 – từ 19/11/2026` |
| `AS47*`–`AS71*` | `CV TRI THỨC 1` | `IVY PARK` | `Giãn xây` | `Liên kế / nhà phố` → `Liền kề` | `PHÂN KHU AS48-56 · IVY PARK (mặc định)` | `CSBH Giãn xây HĐCN V06 – từ 19/11/2026` |

**Vinhomes Green Paradise Cần Giờ Poster Presets & Conventions:**
- **`Vịnh Tiên` (`SX2`–`SX6`)**: Poster `Mẫu bộ ảnh` = **`SX2-SX6 VT · Vịnh Tiên`**, Poster `Loại hình` = **`LK`** (Form: `Liên kế / nhà phố`), `Bàn giao` = **`Thô có thang`** (match `Thông số`), `CSBH` = `CSBH HĐCN V18 01/12/2026`
- **`Vịnh Tiên` (other blocks)**: `SX8+` → `KHU SX · Vịnh Tiên`; `VT*` → `VT KHU A · Vịnh Tiên`
- **`Vịnh Ngọc`**: `ĐL KHU B · Vịnh Ngọc`, `LK VINH NGOC · Vịnh Ngọc`, `SONG LẬP KHU B VINH NGOC · Vịnh Ngọc`, `VINH NGOC · Vịnh Ngọc`

## Common Mistakes & Guardrails

- **Never re-import a whole 40-row sheet tab for 1–2 new units:** Use `/studio/moi?projectId=...` (or filter strictly to the new rows) so existing units' custom Posters/notes are never overwritten.
- **Check auto-filled handover text on Poster:** When `Ngày bàn giao dự kiến` is set in `Thông số`, AlphaHub may auto-fill Poster `Bàn giao` as `"Bàn giao dự kiến DD/MM/YYYY"` — replace it with the clean `Thông số` label (`Thô`, `Hoàn thiện`, `Giãn xây`, `Thô có thang`).
- **Always apply `Mẫu bộ ảnh` and reload `?step=2` to verify:** Confirm `PUT /admin/units/:unitId/poster` returns `200` / `"Đã lưu"` and all 4 template slots (`Mặt bằng`, `Nhỏ 1`, `Nhỏ 2`, `Nhỏ 3`) persist after reload, and the Prop Stu list displays `Có poster`.
- **When opening tabs for the user:** Keep ONLY the exact `N` requested unit tabs (`?step=2`), close any helper/list/unrelated tabs, and never scan unrelated project units.
- **Unpinned units (`Chưa ghim`) show empty `Phối cảnh chính`:** AlphaHub auto-crops the top `Phối cảnh chính` image from `MB Stu` only after a unit is pinned on **Ghim mặt bằng** — report any unpinned units clearly instead of assuming a bug.
- **No secrets or PII in cache:** Never store passwords, session cookies, API keys, or customer phone/PII inside `references/` or `~/.claude/alphahub-cache/`.
