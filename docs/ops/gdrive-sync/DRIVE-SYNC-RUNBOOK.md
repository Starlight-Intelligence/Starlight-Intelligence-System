# Product Studio OS — Google Drive Sync Runbook

> **Catalog:** `starlight-product-studio-os` · **Remote Root:** `gdrive:03_PRODUCTS_&_BRANDS (Arcanea Labs)` · **Mode:** `STAGED_RCLONE_TIMEOUT_OR_AUTH_FALLBACK`

## 1. Sync Posture & Safety Invariants

- **Additive Only:** Uses `rclone mkdir` and `rclone copyto` exclusively. Never uses `rclone sync --delete` or `rclone purge`.
- **Strict CLI Timeouts:** Every `rclone` call passes `--contimeout 5s --timeout 10s --retries 1` with a `15000ms` Node process timeout.
- **Manifest Target:** `gdrive:03_PRODUCTS_&_BRANDS (Arcanea Labs)/_Product_Studio_OS_Manifest`
- **Studios Mapped:** 8 · **Products Mapped:** 34

## 2. Studio Folder Layout

| Studio ID | Tier | Products | Remote Drive Path |
|---|---|---|---|
| `digital-products` | core | 7 | `gdrive:03_PRODUCTS_&_BRANDS (Arcanea Labs)/01_Digital_Products_Studio` |
| `mini-courses-and-courses` | core | 5 | `gdrive:03_PRODUCTS_&_BRANDS (Arcanea Labs)/02_Mini_Courses_and_Courses_Studio` |
| `publishing-house` | core | 4 | `gdrive:03_PRODUCTS_&_BRANDS (Arcanea Labs)/03_Publishing_House_Studio` |
| `arcanea-records` | core | 3 | `gdrive:03_PRODUCTS_&_BRANDS (Arcanea Labs)/04_Arcanea_Records_Studio` |
| `software-and-agent-platforms` | recommended | 8 | `gdrive:03_PRODUCTS_&_BRANDS (Arcanea Labs)/05_Software_and_Agent_Platforms_Studio` |
| `world-and-experience-studio` | recommended | 5 | `gdrive:03_PRODUCTS_&_BRANDS (Arcanea Labs)/06_World_and_Experience_Studio` |
| `visual-and-media-lab` | recommended | 1 | `gdrive:03_PRODUCTS_&_BRANDS (Arcanea Labs)/07_Visual_and_Media_Lab_Studio` |
| `sanctuaries-and-human-state` | recommended | 1 | `gdrive:03_PRODUCTS_&_BRANDS (Arcanea Labs)/08_Sanctuaries_and_Human_State_Studio` |

## 3. Manual / Re-Run Commands

```powershell
node tools/product-studio/gdrive-product-studio-sync.mjs --apply
rclone lsf "gdrive:03_PRODUCTS_&_BRANDS (Arcanea Labs)/_Product_Studio_OS_Manifest" --contimeout 5s --timeout 10s --retries 1
```

## 4. Last Execution Evidence

- **Mode:** `STAGED_RCLONE_TIMEOUT_OR_AUTH_FALLBACK`
- **Verified Local Manifest:** `true`
- **Verified Remote Read-Back:** `false`
- **Uploaded Files:** none (staged fallback)
- **Read-Back Entries:** none
- **Fallback Reason:** spawnSync rclone ETIMEDOUT

**Built on SIP** — Starlight Product Studio OS Google Drive Projection
