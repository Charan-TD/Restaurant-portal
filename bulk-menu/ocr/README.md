# Menu Import — Handoff & Migration Guide

> **Who this is for:** a developer or coding agent that must move this feature into the main project and make it work there.
> Read sections 1–4 to understand the feature, sections 5–8 to understand the code, then follow **section 9 (Migration steps)** in order.

---

## 1. What the feature does

A restaurant vendor uploads an **Excel or CSV menu**. The app reads it, turns every row into a menu item, lets the vendor fill in and check the missing fields, shows a preview, then sends **one `POST /api/v1/menu-items` multipart request per item**.

```text
Step 0 Upload      → read .xlsx / .xls / .csv in the browser (SheetJS)
Step 1 Column setup → ONLY shown when headings can't be matched automatically
Step 2 Review & edit → editable table grouped by category; fix highlighted fields; edit dialog for sizes / discount / details
Step 3 Check menu   → read-only validation table; vendor must tick "I have checked…" to continue
Step 4 Send         → per-item request preview, local mock or live API, sequential queue with safe retries
```

Everything runs **in the browser**. There is no server code in this feature. Drafts are saved in `localStorage` (data) and `IndexedDB` (photos) so a refresh does not lose work.

---

## 2. Tech stack (exact versions in this folder)

| Purpose | Library | Version | Notes |
|---|---|---|---|
| Framework | `next` | ^16.4.6 | App Router. Only the page shell depends on Next. |
| UI runtime | `react`, `react-dom` | ^19.3.1 | |
| Language | `typescript` | ^7.0.2 | `strict: true` |
| Spreadsheet parsing | `xlsx` (SheetJS) | 0.20.3 | **Installed from a URL, not npm:** `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz` (npm registry version is outdated/vulnerable). |
| Validation | `zod` | ^4.6.7 | Zod **v4** API (`{ error: '…' }`, `z.custom`). |
| Forms | `react-hook-form` + `@hookform/resolvers` | ^7.91.0 / ^7.0.5 | Only used in the edit dialog. |
| UI kit | `@mui/material`, `@mui/icons-material` | ^9.5.0 | |
| MUI styling engine | `@emotion/react`, `@emotion/styled`, `@emotion/cache` | ^11.14 | Required peers of MUI. |
| MUI + Next SSR | `@mui/material-nextjs` | ^9.5.0 | `AppRouterCacheProvider` from `@mui/material-nextjs/v16-appRouter`. |
| Unit tests | `vitest`, `vite`, `jsdom`, `@testing-library/*` | 5.x / 8.x / 31.x | |
| Browser tests | `@playwright/test` | ^1.65 | |

Install command for a project that does not have them yet:

```bash
npm install xlsx@https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz zod react-hook-form @hookform/resolvers \
  @mui/material @mui/icons-material @mui/material-nextjs @emotion/react @emotion/styled @emotion/cache
npm install -D vitest vite jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom @playwright/test
```

No other runtime libraries are used. Removed earlier and **not needed**: `tesseract.js`, `@dnd-kit/*`.

---

## 3. Folder map

Everything the feature needs lives in **one folder** plus a few shell files.

```text
src/
  app/
    layout.tsx                 Shell: AppRouterCacheProvider + Providers (MUI theme) + globals.css
    page.tsx                   Route "/" → <MenuImportApp />
    globals.css                Global CSS: .raw-table and .json-output classes are USED by the feature
  shared/theme/Providers.tsx   MUI theme (primary #d65c12, rounded 12px, no-uppercase buttons) + CssBaseline
  features/menu-import/        ← THE FEATURE (copy this whole folder)
    MenuImportApp.tsx          Top-level component: stepper, alerts, dialogs; wires viewmodel → views
    viewmodels/useMenuImport.ts   All workflow state (React hook)
    models/
      menu.types.ts            Data types + emptyMenuItem()
      menu.schema.ts           Zod rules: backend contract (menuItemSchema) + edit-form schema (itemEditSchema)
    services/                  Pure TypeScript logic, no React (except none). Easy to reuse/test.
      excel-parser.service.ts      File bytes → RawWorkbook (SheetJS)
      column-mapper.service.ts     Heading aliases, size-price columns, photo column
      column-inference.service.ts  Guess columns from VALUES (no/unclear headings)
      auto-import.service.ts       Pick sheet + header row + mapping; decide "automatic" or "ask vendor"
      menu-normalizer.service.ts   Raw rows + mapping → MenuDraft (items + categories)
      draft-operations.ts          Move items between categories, rename, bulk edit, reorder
      image-matcher.service.ts     Bulk photo upload → match to items by filename
      pricing.service.ts           Sizes + discount → "customer pays" price (display only)
      backend-mapper.service.ts    MenuItem → FormData (request allowlist) + preview rows
      menu-api.service.ts          Live fetch service, local mock, sequential submit queue + ledger
      menu-storage.service.ts      Save/restore draft (localStorage) and photos (IndexedDB)
    views/                     One component per step
      UploadMenuView.tsx           Step 0
      ColumnMappingView.tsx        Step 1
      OrganizeMenuView.tsx         Step 2
      ReviewMenuView.tsx           Step 3
      RequestPreviewView.tsx       Step 4
    components/                Reusable pieces used by the views
      UploadDropzone.tsx           Drag-and-drop / browse file input
      MenuTable.tsx                Grouped, inline-editable item table
      EditableMenuDialog.tsx       Full item editor (sizes, discount, details, photo)
      BulkEditBar.tsx              Bulk prep time / availability for selected items
      ValidationSummary.tsx        Counts chips (valid / invalid / unassigned / missing images)
public/samples/                Sample files linked from Step 0 and used by tests
scripts/generate-samples.mjs   Regenerates most sample files (npm run samples)
tests/                         Vitest unit/component tests + tests/e2e Playwright tests
```

### Internal dependency graph

```text
MenuImportApp → useMenuImport → excel-parser, auto-import, column-mapper, column-inference,
                                menu-normalizer, menu.schema, menu-storage
             → views/*
auto-import      → column-mapper, column-inference
column-inference → menu-normalizer (parsePrice)
menu-normalizer  → column-mapper (photoColumn, sizePriceColumns)
backend-mapper   → menu.schema (validateItem)
menu-api         → backend-mapper
menu-storage     → menu-api (types only)
pricing          → menu.types only
```

There are **no circular imports** and services never import React or MUI. Only `menu-storage.service.ts` and `menu-api.service.ts` touch browser APIs (`localStorage`, `indexedDB`, `fetch`).

---

## 4. Data model (`models/menu.types.ts`)

```ts
type RawValue = string | number | boolean | null;
type RawRow = { sourceRow: number /* 1-based spreadsheet row */; values: RawValue[] };
type RawSheet = { name: string; rows: RawRow[] };
type RawWorkbook = { filename: string; size: number; sheets: RawSheet[] };

// Column index per backend field (null = not mapped)
const fields = ['name','total_price','category','sub_category','description','preparation_time_minutes',
                'food_served','owner_is_available','discount_type','disc_percent','flat_amount','addons','qty_types'];
type ColumnMapping = Record<Field, number | null>;

type Category = { id: string; name: string; subcategories: { id: string; name: string }[] };

type MenuItem = {
  // frontend-only metadata (never sent)
  tempId: string; sourceRow: number | null; sourceSheet: string | null; rawValues: RawValue[]; photo_file: string;
  // backend fields (names match the API exactly)
  name: string; category: string; sub_category: string; total_price: number | null;
  preparation_time_minutes: number | null; img_id: File | null; description: string;
  food_served: string;                         // 'veg' | 'non_veg' | 'egg' | '' (other strings kept for review)
  owner_is_available: boolean | string | null; // string = unrecognised import value, shown for review
  discount_type: string | null;                // 'percent' | 'flat' | null
  disc_percent: number | null; flat_amount: number | null;
  addons: unknown;                             // should be (string|number)[]
  qty_types: unknown;                          // should be { qty_type: string; price: number }[]
};
type MenuDraft = { items: MenuItem[]; categories: Category[] };
type ValidationIssue = { itemId: string; sourceRow: number | null; message: string; field?: string };
```

Design rule: **bad imported values are kept, not dropped**. `unknown`/`string` unions let a wrong value stay visible so the vendor can fix it; Zod then blocks submission.

Categories are stored twice on purpose: `draft.categories` (the list with ids) and `item.category` (the name string the backend needs). `draft-operations.ts` keeps them in sync on rename/move.

---

## 5. How the import pipeline works

### 5.1 Parse — `parseSpreadsheet(buffer, filename, size)`
- Accepts `.xlsx`, `.xls`, `.csv` only; rejects empty files and files with no usable cells.
- CSV is decoded with `TextDecoder` (UTF-8, or UTF-16 LE/BE by BOM) so `₹` works.
- Every cell is copied as-is (`raw: true`), formulas use their saved value. Rows keep their real 1-based row number.
- File-size limit (20 MB) is enforced in `useMenuImport.upload`.

### 5.2 Detect columns — `detectWorkbook(book)` → `detectSheet(sheet)`
1. Each of the first **50 rows** is tried as the heading row.
2. Headings are normalised: lower-case, text in `()`/`[]` removed, `inr/usd/eur/rupees/rs` removed, non-alphanumerics removed. `"Price (INR)"` → `price`.
3. Normalised headings are compared **exactly** with alias lists in `column-mapper.service.ts`, e.g.
   - name: `item, name, dish, food, product, itemname, dishname, fooditem, menuitem, productname …`
   - total_price: `price, rate, cost, amount, mrp, totalprice, sellingprice, itemprice, menuprice`
   - category: `category, group, section, menusection, menucategory …`; description: `description, details, notes …`
   - and aliases for prep time, food type, availability, discounts, add-ons, qty types.
4. **Size-price columns** (`sizePriceColumns`): two or more headings like `Half Plate / Full Plate`, `Small / Large`, `Price (Half) / Price (Full)` (words: half, full, quarter, small, medium, large, regular, single, double, mini, jumbo, family).
5. A row is **automatic** when it has exactly one name column AND (exactly one plain price column OR ≥ 2 size columns).
   With size columns the main `total_price` = the size filled for the most items (tie → right-most, i.e. *Full* after *Half*).
6. If no row is automatic → `inferColumns` guesses from **cell values** and the vendor confirms on Step 1:
   - serial `1,2,3…` columns are ignored; numeric columns are price candidates (most complete wins);
   - text column with all-different values = name; repeating short text = category; longest text = description.
   - If **no heading was recognised anywhere**, the sheet is treated as having **no heading row** (`headerRow = 0`, data starts at row 1).
   - `detection.notes` explains why (shown as the Step 1 message).

### 5.3 Normalise — `normalizeMenu(sheet, headerRow, mapping)`
- One `MenuItem` per non-blank row after `headerRow`.
- Prices: `parsePrice` accepts `40`, `₹40`, `1,250.50`; ambiguous text stays `null` (shown as invalid).
- Categories/subcategories are created from the mapped columns (case-insensitive de-dup). Nothing is guessed from item names.
- Size columns → `qty_types: [{ qty_type: '<heading text>', price }]` when an item has ≥ 2 size prices; otherwise `[]`.
- A "Photo File"-type column is stored in `photo_file` (used only by bulk photo matching, never sent).

### 5.4 Validate — `validateItem(item)` / `validateDraft(draft)` (`menu.schema.ts`)
Returns `ValidationIssue[]` (message format `"<field path>: <message>"`, `field` = first path segment). `validateDraft` also flags missing categories, wrong subcategory, duplicate name inside a category.

> Zod note: object-level rules (discount combinations, size checks) only run when the basic field types pass. A vendor sees discount errors after required fields are fixed.

---

## 6. Backend contract (what is sent)

One `POST /api/v1/menu-items` per item, `multipart/form-data`, restaurant authentication header. **No whole-menu request.** Path constant: `MENU_ITEMS_PATH` in `menu-api.service.ts`.

| Field | Rule enforced by `menuItemSchema` |
|---|---|
| `name`, `category` | Required, non-empty |
| `total_price` | Required, finite, ≥ 0, max 2 decimals (never rounded) |
| `preparation_time_minutes` | Required positive integer (no default invented) |
| `img_id` | **Optional for now** (photos handled later). If attached: non-empty `image/*` File |
| `description`, `sub_category` | Optional strings |
| `discount_type` | `percent`, `flat`, or `null` |
| `disc_percent` | 0–100 |
| `flat_amount` | ≥ 0 |
| `owner_is_available` | Optional boolean (omitted when null) |
| `food_served` | `veg`, `non_veg`, `egg`, or empty |
| `addons` | JSON array of existing add-on IDs (strings or numbers) |
| `qty_types` | JSON array of `{ "qty_type": string, "price": number ≥ 0 }` |

Discount rules: percent ⇒ `flat_amount = 0`; flat ⇒ `disc_percent = 0` and `flat_amount ≤ total_price`; none ⇒ both 0.
**Extra frontend rules (not in the supplied contract — confirm with backend):** size names must be unique; a flat discount must not exceed the cheapest size price.

**Sizes and discounts:** the backend has **one discount per item** and **a price per size**. There is no per-size discount field. The UI shows the derived "customer pays" price per size (`pricing.service.ts → finalPrice`): percent → same % off each size; flat → same amount off each size. This is display-only.

Serialisation (`buildMenuItemFormData`): explicit allowlist from `normalizedItemJSON`; arrays via `JSON.stringify`, numbers/booleans via `String`, file appended as `img_id`. Never sent: `tempId`, `sourceRow`, `sourceSheet`, `rawValues`, `photo_file`, `restaurant_id`, admin fields. Restaurant identity comes from auth.

**`discount_type = null` encoding is unconfirmed.** `buildMenuItemFormData` throws for null discounts unless `{ nullDiscountEncoding: 'omit' | 'empty' }` is passed. The literal string `"null"` is never sent. The local mock uses `'omit'`.

Live responses (`createBackendService`): success only when the configured `confirmCreated(response, body)` says so. Non-2xx 4xx → `failed`; 5xx/408/409, network error, unreadable body → `uncertain` (may have been created; never auto-retried).

---

## 7. Component catalogue

| Component | Props (main) | What it does |
|---|---|---|
| `MenuImportApp` | none | Calls `useMenuImport()`, renders the stepper and the current view, error/storage alerts, "Clear saved menu" and "return to setup" confirmation dialogs. Step 1 appears in the stepper only while active. |
| `UploadMenuView` | `workbook, sheetIndex, onSheet, onFile, loading, onNext` | Dropzone, sample download links (`/samples/...`), sheet picker. |
| `UploadDropzone` | `onFile, loading` | Drag-and-drop + hidden `<input type=file accept=".xlsx,.xls,.csv" aria-label="Upload menu file">`. |
| `ColumnMappingView` | `sheet, headerRow, onHeader, mapping, onMapping, onExtract` | Header-row picker (incl. **"No heading row"** = 0), one select per field showing `B. Dish Name — e.g. Idli`, raw sheet preview, "Extract menu items". Blocks extract if a column is mapped twice; needs explicit tick to extract without name/price. |
| `OrganizeMenuView` | `draft, onChange, issues, onReview, onReset, source` | Step 2 page: summary chips, add item, new category, bulk photo upload (`attachImagesByName`), search + filters (needs attention / missing photos / missing time / price / unassigned / ready), selection → "Move to" + `BulkEditBar`, `MenuTable`, rename/delete/reset dialogs, opens `EditableMenuDialog`. |
| `MenuTable` | `draft, items, issues, selected, onSelect, onChange, onEdit, onDelete, onRename, onNewSub, onRenameSub` | Table grouped by category → subcategory. Inline cells commit on blur/Enter. Columns: name, price, **Sizes & discount** (sizes, customer price, discount chip, edit button), category, subcategory, veg/non-veg, description, prep, availability, photo, status, actions. Uses CSS class `.raw-table`. |
| `EditableMenuDialog` | `item, categories, onClose, onSave` | Full editor. **Live "Check N fields before submitting" panel** at top (runs `validateItem` on every change). Sections: 1 details, 2 price & sizes (table editor: size / price / customer pays / remove, "Add size", "Use largest size" hint), 3 discount (only the relevant amount field shows; the other is set to 0), 4 description + advanced add-on JSON, 5 photo. Saving an incomplete draft is allowed. |
| `BulkEditBar` | `count, onApply` | Bulk prep time (positive int) and availability for selected rows. |
| `ValidationSummary` | `draft, issues` | Chips: total, valid, invalid, unassigned, missing images. |
| `ReviewMenuView` | `draft, issues, onEdit, onNext` | Read-only table incl. sizes → customer pays and discount. **"I have checked …" checkbox must be ticked** before "Preview multipart requests". |
| `RequestPreviewView` | `draft, onEdit, onReview, ledger, onLedger, onBusy` | Progress chips, run/stop queue, retry-failed (needs confirmation), mode switch (**Local mock** / **Configured live API**: origin, auth header name/value, null-discount encoding, success status/field), per-item expandable multipart field table, debug JSON copy/download. Tokens are kept in memory only. |

### `useMenuImport()` return value

`step, setStep, workbook, sheetIndex, sheet, headerRow, mapping, setMapping, draft, setDraft, baseline, issues, error, setError, loading, upload(file), extract(), changeHeader(row), chooseSheet(index), reset(), ledger, setLedger(next), ready, storageNotice, storageWarning, recoveryWarning, clearSaved()`.

- `baseline` = the draft right after import (used by "Reset imported draft").
- `setLedger` also writes to `localStorage` synchronously so an interrupted request is not resent after refresh.

### Persistence (`menu-storage.service.ts`)
- `localStorage` key **`train-dhaba.menu-import.v1`** (versioned JSON, validated with Zod on restore).
- Photos in IndexedDB database **`train-dhaba-menu-images`**, store `images` (stored as Blobs, not Base64).
- Auth settings are never stored. "Clear saved menu" removes only these two keys.

---

## 8. Running and testing (this folder)

```bash
npm install
npm run dev            # http://localhost:3000
npm run typecheck
npm test               # vitest
npx playwright install chromium && npm run test:e2e   # or set PLAYWRIGHT_CHANNEL=msedge / chrome to use an installed browser
npm run samples        # regenerate public/samples (menu-half-full.csv is hand-written; not regenerated)
```

On Windows PowerShell use `npm.cmd` / `npx.cmd`. Playwright starts its own dev server on port **3100** with output dir `.next-e2e` (`NEXT_TEST_DIST_DIR`), see `playwright.config.ts`.

**Known failing tests (already failing before the latest changes; not caused by migration):**
- Unit: `menu-services.test.ts › reports backend validation errors…` (expects `failed`, code returns `uncertain`), and two `menu-workflow.test.tsx` tests that look for `Multipart fields for Mini Idli` / `(no photo — added in a later step)` text.
- E2E: `import-usability › upload skips mapping…` (bulk photo message), `menu-import › imports real XLSX…` (`Run local mock (0)` button state), `menu-import › configured live mode…` (Submission mode combobox now inside a collapsed accordion).
These tests were written for an older version of the Step 4 screen and photo rules. Update them or the screen deliberately; do not "fix" them by loosening validation.

---

## 9. Migration steps (do these in order)

### 9.1 Inspect the target project first
Answer these before copying anything:
1. Is it **Next.js App Router**? (If Pages Router or Vite/CRA, see 9.6.)
2. Does it already use **MUI v9** + Emotion? Another UI kit? Tailwind?
3. Does it have a **path alias** (`@/`)? Where do features live?
4. How does it **call the backend** and **authenticate** (API client, base URL env var, token storage)?
5. Which **Zod / React / Next / TypeScript** versions? (This code uses Zod 4 and React 19 APIs.)

### 9.2 Copy files
| Copy from here | To the main project |
|---|---|
| `src/features/menu-import/` (whole folder) | the project's features/modules folder, e.g. `src/features/menu-import/` |
| `.raw-table` and `.json-output` rules from `src/app/globals.css` | the project's global CSS (or convert to a CSS module imported by `MenuTable`, `ColumnMappingView`, `ReviewMenuView`, `RequestPreviewView`) |
| `public/samples/*` | the project's `public/samples/` (the Upload step links to `/samples/menu-vendor-a.xlsx`, `/samples/menu-vendor-b.csv`, `/samples/menu-edge-cases.xlsx`, `/samples/sample-item.png`) — or remove those links in `UploadMenuView.tsx` |
| `tests/*.test.ts(x)`, `tests/setup.ts`, `tests/e2e/*` | the project's test folder; fix the relative import paths (`../src/features/menu-import/...`) |
| `scripts/generate-samples.mjs` | optional |

All imports inside the feature folder are **relative**, so the folder works wherever it is placed. No `@/` alias is required.

### 9.3 Install dependencies
Add only what the main project lacks (section 2). Keep `xlsx` from the SheetJS URL.

### 9.4 Mount the page
Create a route, e.g. `app/(vendor)/menu-import/page.tsx`:
```tsx
import MenuImportApp from '@/features/menu-import/MenuImportApp';
export default function Page() { return <MenuImportApp />; }
```
`MenuImportApp` and the views are client components (`'use client'` is declared in the files that need it, including `useMenuImport.ts`). The page file itself can stay a server component.

The page **must be inside** MUI providers:
```tsx
// root layout (once per app)
import { AppRouterCacheProvider } from '@mui/material-nextjs/v16-appRouter';
<AppRouterCacheProvider><ThemeProvider theme={theme}><CssBaseline />{children}</ThemeProvider></AppRouterCacheProvider>
```
If the main project already has a MUI theme, use it and delete `shared/theme/Providers.tsx`; the feature only relies on `palette.primary`, `shape.borderRadius` and default MUI components.

### 9.5 Connect to the real backend (most important adaptation)
The Step 4 screen currently asks the user to type API origin, auth header and success rules. In the main project, replace that with the project's own config:

1. Build a `MenuBackendService` with the project's base URL and auth:
   ```ts
   import { createBackendService } from '.../services/menu-api.service';
   const service = createBackendService({
     baseUrl: process.env.NEXT_PUBLIC_API_ORIGIN!,          // origin only, e.g. https://api.example.com
     authHeaderName: 'Authorization',
     authHeaderValue: `Bearer ${token}`,                    // from the project's auth/session
     multipart: { nullDiscountEncoding: 'omit' },           // ONLY after the backend confirms omission = null
     confirmCreated: (res, body) => res.status === 201,     // use the REAL success contract
   });
   ```
   Or implement the interface yourself (e.g. wrapping the project's API client/axios):
   ```ts
   interface MenuBackendService { mode: 'mock' | 'live'; options: MultipartOptions;
     submit(item: MenuItem, signal?: AbortSignal): Promise<{ status: 'success'|'failed'|'uncertain'; message: string }> }
   ```
   Always build the body with `buildMenuItemFormData(item, options)` so the allowlist and validation are kept. Never set `Content-Type` manually (the browser adds the multipart boundary).
2. In `RequestPreviewView.tsx`, replace `configuredService()` and the "Submission settings" accordion with the service from step 1. Keep `submitSequentially(...)` and the ledger logic unchanged (they prevent duplicate creations).
3. If `MENU_ITEMS_PATH` differs, change the constant in `menu-api.service.ts`.
4. If the backend needs a restaurant/outlet id in the body, add it in `normalizedItemJSON` (allowlist) — do not spread the item object.
5. Remove the mock mode for production if not wanted (`createMockBackendService` is only for demos/tests).

### 9.6 If the target is not Next.js App Router
- Services, models and `pricing.service.ts` are framework-free TypeScript — copy as-is.
- React components work in any React 19 app (Vite, CRA, Pages Router). Drop `layout.tsx`/`page.tsx`, render `<MenuImportApp />` inside your MUI `ThemeProvider`; `AppRouterCacheProvider` is only for Next App Router (Pages Router uses `@mui/material-nextjs/v16-pagesRouter`).
- If the project does not use MUI, keep `services/` + `models/` + `viewmodels/` and rebuild the views with the project's UI kit; the views contain no business rules beyond calling these functions.

### 9.7 Rename project-specific strings
- Titles/text: "Menu Import Lab", "Train Dhaba", "LOCAL PROOF OF CONCEPT" in `MenuImportApp.tsx`; metadata in `app/layout.tsx`.
- Storage names in `menu-storage.service.ts` (`MENU_STORAGE_KEY`, `DATABASE`) — change if they could clash, and bump the version if the stored shape changes.
- Theme colour `#d65c12` and the hard-coded light colours in `sx` props (`#faf8f5`, `#fff5ea` …).

### 9.8 Verify after migration
1. `tsc --noEmit` passes in the main project.
2. Unit tests pass (except the known failures in section 8).
3. Manual run with `public/samples/menu-half-full.csv`:
   - opens directly at **Review & edit** with 12 items in Breakfast / Dosa / Rice / Beverages;
   - Idli shows `Half Plate ₹30, Full Plate ₹50`, total price 50; Filter Coffee 35 with no sizes;
   - edit Idli → set 10 % discount → customer pays ₹27 / ₹45.
4. Same file **without its first line** → Column setup opens with "No heading row" and columns pre-filled; Extract gives 12 items including Idli.
5. Review step requires the "I have checked…" tick; Step 4 local mock creates all valid items; refresh keeps the draft.
6. With the real backend in a test environment: one item succeeds, a forced 4xx shows the message as **Failed**, and successes are not resent by "Retry failed items only".

---

## 10. Open questions for the backend team

1. How should `discount_type = null` be sent in multipart (omit the field, or empty string)?
2. Which HTTP status / response field confirms creation?
3. Does the API accept `qty_types` together with `total_price`, and is any `qty_type` name allowed (e.g. "Half Plate")?
4. Are per-size discounts needed? (Not possible with the current contract.)
5. Are the two extra frontend rules (unique size names; flat discount ≤ cheapest size) correct?
6. When will `img_id` become required again? (Change `img_id` in `menuItemSchema` back to required when it does.)

---

## 11. Limits

- Deterministic parsing only: headings must match aliases, be size headings, or be confirmed once. Merged/visual layouts may need Column setup. Only the first 50 rows are searched for headings.
- One worksheet is imported at a time.
- Formulas are not evaluated (saved values are used). Decimal-comma prices (`1.250,50`) stay invalid on purpose.
- Edits after an item was created are **not** sent as updates; there is no update/delete API in this feature.
- `reorderItem` in `draft-operations.ts` is kept (and tested) but no longer used by the UI since drag-and-drop was removed.
