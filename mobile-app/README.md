# Mobile Catalog foundation

The Mobile-owned client exposes six read operations:
`ingredients.list/detail`, `products.list/detail`, and `recipes.list/detail`.
It does not start requests on import. Ingredient, Product, and Recipe screens
read on focus with explicit API configuration.

## Navigation foundation (Phase 2.5.5.3)

`index.ts` registers Expo Router through `expo-router/entry`. The root native
Stack lives in `src/app/_layout.tsx`; the original `App.tsx` starter is no longer
the active entry. Shared non-route components and route helpers live in
`src/navigation/`.

| Path | Current behavior |
| --- | --- |
| `/` | Catalog home with links to the three sections |
| `/ingredients` | Searchable Ingredient list with filters, sorting and pagination |
| `/ingredients/[id]` | Ingredient detail, validated UUID and explicit retry |
| `/products` | Searchable Product list with category/availability filters and pagination |
| `/products/[id]` | Product detail with supported size prices, validated UUID and retry |
| `/recipes` | Recipe history with Product/size/status filters and pagination |
| `/recipes/[id]` | Recipe detail with current Product/Ingredient reference metadata |
| Unmatched path | Screen-unavailable message and Catalog exit |

Normal navigation uses the native Stack header/back behavior. Detail screens
also provide list and Catalog exits for direct links without prior history.
Invalid or ambiguous UUID parameters are
rejected before creating an API client or loading a record.
Content scrolls inside safe areas beneath the native header, supports font
scaling, and uses labelled native links with large touch targets.

The configured native deep-link scheme is `wavehouse`; for example, a native
build can open `wavehouse://ingredients/<uuid>`. Expo Go uses its development
server URL and `/--/ingredients/<uuid>` instead. Scheme registration and native
back/gesture behavior still need device verification. No native projects were
generated in this phase.

Five direct dependencies were added with Expo's SDK-compatible installer:
`expo-router`, `react-native-safe-area-context`, `react-native-screens`,
`expo-linking`, and `expo-constants`. The existing `expo-status-bar` is retained.
Only Router's required dependency graph is installed; there is no native test
stack, custom Babel configuration, or Metro configuration.

Six additional declarations pin Router's required peers to SDK 57-compatible
versions. Without these pins, their broad peer ranges selected React DOM 19.3, Expo Font
58, and newer gesture/animation/Worklets packages with React Native 0.88 tooling.
React, React Native, and Expo retain their original versions. The pins cover
React DOM, Expo Font, gesture handler, Reanimated, Worklets, and the matching
React Native Metro config. They were already required by Router's dependency
graph; no additional navigation features are enabled. Keep these declarations
in sync when the Expo SDK is upgraded. Direct peer declarations also avoid npm's
conflicting override contexts for shared Babel dependencies.

Optional generated typed routes remain disabled. Literal route helpers validate
resource names and singular UUID parameters without generating environment or
route declaration files.

## GET-only API foundation (Phase 2.5.5.2)

Pass `baseUrl` to `createCatalogClient`, or set
`EXPO_PUBLIC_API_BASE_URL` in the launching process before starting Expo.
The configuration must explicitly use a loopback HTTP(S) origin or its `/api`
path, for example `http://127.0.0.1:5000/api`. No host is assumed. Public Expo
configuration must contain no secrets. This phase adds no environment files.

```ts
import { createCatalogClient } from './src/api/catalog';

const catalog = createCatalogClient({ baseUrl: 'http://127.0.0.1:5000/api' });
const page = await catalog.ingredients.list({ isActive: false, page: 1 });
// Keep page.data costPrice/minStock strings intact when formatting later.
```

Each operation validates its query, envelope, record values, and request
identity before returning data. Decimal wire values remain strings, and empty
historical Recipe Ingredient membership is valid. Backend pagination and row
order are preserved; row counts are not assumed to be a single snapshot.
Omitted Ingredient status means active only; omitted Product/Recipe status means
both statuses, following the backend contract.

The default timeout is ten seconds and covers both fetch and body parsing.
`timeoutMs` and a fetch implementation are injectable. Reads accept a second
`{ signal }` argument. Failures expose fixed `CatalogApiError` messages and codes,
without server bodies or original exceptions. There are no automatic retries.
`createCatalogRead` in `src/api/catalog.read.ts` provides explicit retry,
cancellation, and stale-result suppression for future native consumers; replacing
a read immediately clears its old data and errors.

From this directory, using the existing Node 24.12/npm tooling:

```text
npm test
npm run typecheck
npm run lint -- --no-cache
node node_modules/expo/bin/cli install --check --json
```

Tests use Node's built-in test runner. The original 245 API/read-state cases
remain unchanged; navigation helpers add 37 boundary cases. API fetch is mocked
throughout, and these tests do not render React Native or exercise native back
gestures. Explicit `.ts`
imports and the existing installed Node/React types allow the same modules to
run through Node's type stripping and Expo TypeScript checks without adding test
dependencies.

Device/emulator connectivity, cleartext HTTP behavior, and native rendering have
not been verified. Device loopback requires an appropriate forwarding setup.
Requests use native GET, an Accept header, and AbortController; browser-specific
credential/redirect options are not assumed to work across native transports.
Redirect metadata or a changed final response URL is rejected before data is
returned, but a native transport may already have followed that redirect, and
may omit URL metadata. Cookie isolation is not guaranteed by this wrapper.

Recipe data screens, reference lookup UI, native rendering tests, Android
device smoke testing, and deferred Web Browser QA remain later work. Metro
Android and iOS exports verify route bundling, without generating native projects or
performing a device build.

## Phase 2.5.5.3 verification — 2026-11-05

| Check | Result |
| --- | --- |
| `npm test` | 282 passed: all 245 original cases unchanged, plus 37 navigation cases |
| `npm run typecheck` | Passed |
| `npm run lint -- --no-cache` | Passed |
| `npm ls --all` | Passed; no invalid or missing dependencies |
| `npm ci --dry-run --ignore-scripts --no-audit` | Passed; final lockfile agrees with declarations |
| Installed SDK 57 compatibility matrix | 26 matching package paths, zero mismatches |
| Android and iOS Metro exports, `--no-bytecode` | Passed; JavaScript bundles, not native builds |
| Mobile diff whitespace check, including new files | Passed |

The online `expo install --check --json` recommends an Expo patch update from
57.0.31 to `~57.0.32` and therefore exits with an advisory mismatch. The installed
SDK's offline check reports no mismatches. Expo remains at 57.0.31 in this phase;
React remains 19.2.3 and React Native remains 0.86.3. The complete locked React
Native/tooling graph uses 0.86.3, with no 0.88 tooling.

The full repository `git diff --check` flags pre-existing root `README.md`
whitespace at lines 332, 333, 359, 360, and 361. That user edit was preserved
exactly; all Mobile changes pass the whitespace check. npm's installation audit
reports 20 findings (1 low, 14 moderate, 5 high); unrelated dependency upgrades
were not applied. Native rendering, device gestures, installed deep-link scheme
registration, and Web Browser QA remain unverified/deferred.

Exact phase files, relative to `mobile-app/`:

```text
README.md
app.json
index.ts
package.json
package-lock.json
__tests__/catalog-navigation.test.ts
src/app/_layout.tsx
src/app/index.tsx
src/app/+not-found.tsx
src/app/ingredients/index.tsx
src/app/ingredients/[id].tsx
src/app/products/index.tsx
src/app/products/[id].tsx
src/app/recipes/index.tsx
src/app/recipes/[id].tsx
src/navigation/CatalogPlaceholder.tsx
src/navigation/catalog.routes.ts
src/navigation/catalog.styles.ts
```

The GET-only client, original API/read-state tests and fixtures, Mobile API
configuration, `tsconfig.json`, and inactive `App.tsx` starter are unchanged.
Web, backend, Prisma, migrations, environment files, and PostgreSQL were not
modified. No Catalog API requests or Git commits, merges, pushes, or branch
switches were performed. Branch `test` and HEAD
`2232f3f176e8f229355539a5ebfd6e87393fa416` remain unchanged.

## Phase 2.5.5.4 — Ingredient list and detail

Ingredient cards show name, code, category, unit, active/inactive status, cost
price and minimum stock. Details add the raw UUID and created/updated UTC
timestamps. Presentation uses the wire strings directly, including decimal
values; no floating-point conversion or truncation is applied.

Search and filter controls have separate drafts. Apply trims optional search
and category, omits blanks, applies the chosen filters/sort, and resets to page
one. Category is an exact match. Unit supports any/g/ml/piece. Status supports
the omitted backend default (active), explicit active, or inactive; there is no
combined all-status request. All eight backend sort fields and asc/desc are
available. Page size is 20. Previous/Next use the applied query, not unsaved
drafts, and respect valid server pagination, including empty pages/count drift.

`IngredientStateProvider` retains list drafts, applied filters, page and settled
results/errors within the mounted Catalog stack. Pending reads are cancelled on
blur/unmount, and superseded outcomes are ignored. Returning from detail reuses
settled list state; cancelled reads resume on focus. Settled errors require an
explicit retry. State is in memory and does not persist across app restarts.
Changing a detail UUID switches read state before rendering old data. Invalid
UUIDs never create a client or request a record. Missing/invalid configuration,
timeouts, missing records and malformed responses use fixed safe error messages.

Verification (2026-11-05):

| Check | Result |
| --- | --- |
| `npm test` | 344 passed: all 282 original cases unchanged plus 62 Ingredient cases |
| `npm run typecheck` | Passed |
| `npm run lint -- --no-cache` | Passed |
| Android and iOS Metro exports, `--no-bytecode` | Passed; JavaScript bundling only |
| Mobile diff whitespace check, including new files | Passed |

New tests cover query/filter/sort/status mapping, real-client mocked GET reads,
pagination, exact field presentation, invalid UUIDs, configuration/error/retry,
deadlines/cancellation, stale responses and retained list state. They do not
render React Native or execute Router navigation. Device/simulator rendering,
keyboard behavior, screen-reader announcements, gestures and hardware back
navigation remain unverified. Web Browser QA remains deferred.

Read-only security review still reports 20 affected package entries (5 high,
14 moderate, 1 low), rather than 20 independent bugs. The installed Router →
query-string → decode-uri-component path reaches the affected decoder before
screen UUID validation. This is a runtime-relevant malformed-link availability
risk; exploitation on this app/device was not tested. See the
[decoder maintainer advisory](https://github.com/SamVerschueren/decode-uri-component/security/advisories/GHSA-qr28-fpjm-wq7f).
Sixteen entries concern Expo/ESLint tooling; app runtime reachability was not
confirmed for those paths. The low deepmerge entry refers to a
[CVE rejected on November 2](https://raw.githubusercontent.com/CVEProject/cvelistV5/main/cves/2026/93xxx/CVE-2026-93753.json).
No dependencies, SDK/runtime/compiler versions, lockfiles or audit fixes were
changed in this phase.

Modified files, relative to `mobile-app/`:

```text
README.md
src/app/_layout.tsx
src/app/ingredients/index.tsx
src/app/ingredients/[id].tsx
src/navigation/CatalogPlaceholder.tsx
```

Created files:

```text
src/ingredients/IngredientScreens.tsx
src/ingredients/IngredientState.tsx
src/ingredients/ingredient.controller.ts
src/ingredients/ingredient.model.ts
src/ingredients/ingredient.styles.ts
__tests__/catalog-ingredients.test.ts
```

The existing API/read utilities, contracts, all 282 existing tests/fixtures,
Product/Recipe routes, Web, backend, Prisma, migrations, environment files and
PostgreSQL data are unchanged. The root README was preserved byte-for-byte. No
live Catalog API requests, database writes, deployment, commits, merges, pushes
or branch switches were performed. Branch `test` and HEAD
`c5ec2cff40e752f2f09040ee88c060b774e4056f` are preserved. Stopped after
Phase 2.5.5.4 for review.

## Phase 2.5.5.5 — Product list and detail

Product cards show name, code, category, availability and each supported size's
exact price. Details also show the raw UUID and created/updated UTC timestamps.
Only returned sizes are presented, in S/M/L order, using a derived array that
does not change the wire data. Prices remain strings without Number, parseFloat
or toFixed conversion. Products with one or two sizes do not gain missing sizes
or substitute prices. The Product row ordering remains the backend's ordering.

Search (code/name) and exact category filters have independent drafts. All
availability omits `isAvailable`; Available sends true and Unavailable sends
false. Apply and Reset return to page 1, with page size 20. Previous/Next use
applied filters rather than unsaved drafts. There are no Product sort controls
or sorting query parameters. Empty pages and count/row drift remain valid.

Product controllers and their provider follow the Ingredient lifecycle pattern
but retain separate state. Applied filters, page, and settled results/errors
survive list/detail navigation within the mounted Catalog stack. Pending reads
cancel on blur/unmount, and old outcomes cannot replace a newer query or UUID.
Settled errors require explicit retry; there are no automatic retry loops.
Invalid UUID parameters never create the API client. Direct detail links have
list and Catalog exits. Configuration, missing-record, malformed-response,
network and timeout failures use the existing sanitized GET client/read state.

Verification (2026-11-06):

| Check | Result |
| --- | --- |
| `npm test` | 400 passed: all 344 existing cases unchanged plus 56 Product cases |
| `npm run typecheck` | Passed |
| `npm run lint -- --no-cache` | Passed |
| Android and iOS Metro exports, `--no-bytecode` | Passed; JavaScript bundling only |
| Mobile diff whitespace check, including new files | Passed |

New cases cover omitted/true/false availability, search/category, no sort
parameters, paging and filter reset, preserved backend row order, one/two/three
size subsets, nonmutating S/M/L price presentation, exact strings, invalid UUIDs,
loading/empty/configuration/error/timeout/retry, cancellation, stale outcomes and
Product state independent of Ingredient state. Automated coverage uses mocked
GET requests and dependency-free model/controller tests. It does not render
React Native or execute device navigation. Native layout, long-value wrapping,
font scaling, keyboard/screen-reader behavior, deep links and hardware back
navigation remain unverified. Web Browser QA remains deferred.

The previously documented malformed-link availability risk in Router's decoder
dependency path remains unresolved and requires separate assessment before
release. This phase does not remediate it or change dependencies. No audit fix,
SDK, React Native, React or TypeScript update was performed.

Modified files, relative to `mobile-app/`:

```text
README.md
src/app/_layout.tsx
src/app/products/index.tsx
src/app/products/[id].tsx
src/navigation/CatalogPlaceholder.tsx
```

Created files:

```text
src/products/ProductScreens.tsx
src/products/ProductState.tsx
src/products/product.controller.ts
src/products/product.model.ts
src/products/product.styles.ts
__tests__/catalog-products.test.ts
```

The root layout adds only the independent Product provider, and Home copy now
identifies Products as available for browsing. Ingredient source/behavior and
its tests, all existing API/read/navigation tests and fixtures, the GET-only API
client/configuration, Recipe routes, package manifests/lockfile, and the root
README are preserved. Web, backend, Prisma, migrations, environment files and
PostgreSQL data remain unchanged. No live Catalog requests, deployments or Git
write operations were performed by the implementation agents.

Work began on branch `test` at `c5ec2cff40e752f2f09040ee88c060b774e4056f`
with the prior Ingredient phase staged. During implementation an external commit
advanced HEAD to `c89c29e103ffc0f4442ec2d5d47d271b87c95c6e`; its complete diff
matches the initially staged patch exactly. Product work remains separate from
that preserved baseline. Stopped after Phase 2.5.5.5 for review.

## Phase 2.5.5.6 — Recipe list and detail

Recipe cards show the raw Recipe and Product UUIDs, size, server version,
active/inactive status, current Product name/code when resolved, and historical
Ingredient membership with exact quantity strings. The list preserves backend
row order and has no text search or sorting controls. Product UUID, size
(All/S/M/L), and status (All/Active/Inactive) filters use separate drafts.
All status omits `isActive`; Inactive sends explicit `false`. Apply and Reset
return to page one, page size is 20, and Previous/Next use the applied query.

Recipe details validate a single route UUID before constructing the client.
They show the raw identifiers, authoritative version/status, raw timestamps,
and every historical membership quantity without numeric conversion. Empty
Ingredient membership is presented as valid historical data. The UI does not
infer that the highest version is active and does not infer historical names,
codes, or units from present-day metadata.

Current Product and Ingredient metadata is resolved only through the existing
GET-only detail operations. The resolver deduplicates UUIDs within a response
revision and runs at most four reference reads concurrently. Raw Recipe data
stays visible when a reference is missing or unavailable. Failed references
remain isolated and expose independent explicit retry actions; they are not
retried by focus or navigation. Unavailable Products and inactive Ingredients
are displayed as returned. Reference reads cancel on blur, revision changes,
or unmount, and late outcomes cannot replace a newer Recipe response.

`RecipeStateProvider` retains the list draft, applied filters, page, settled
results/errors, and settled Product references while the Catalog Stack remains
mounted. Recipe state is independent of Ingredient and Product state. Main and
reference failures require explicit retry, pending reads cancel on blur, and
direct detail links keep safe list and Catalog exits.

Verification (2026-11-06):

| Check | Result |
| --- | --- |
| `npm test` | 428 passed: all 400 existing cases unchanged plus 28 Recipe cases |
| `npm run typecheck` | Passed |
| `npm run lint -- --no-cache` | Passed |
| Android and iOS Metro exports, `--no-bytecode` | Passed; JavaScript bundling only |
| Mobile diff whitespace check, including new files | Passed |

The Recipe cases cover supported query mapping, explicit false status, invalid
Product/route UUIDs, Apply/Reset/pagination, backend ordering, version/status
presentation, exact quantities, empty membership, direct links, missing and
unavailable references, deduplication, four-read concurrency, independent
reference retries, timeouts, malformed responses, cancellation, stale outcomes,
retained list state, independent feature state, and GET-only requests. They use
the existing Node test runner and mocked fetch; no native test dependency was
added.

Automated tests do not render React Native or exercise Router/device navigation.
Native layout, long-value wrapping, font scaling, keyboard and screen-reader
behavior, deep links, gestures, hardware back, device connectivity, and Android
or iOS device builds remain unverified. Web Browser QA remains deferred.

The documented malformed-link availability risk in Router's
`decode-uri-component` dependency path remains unresolved and requires a
separate assessment before release. No dependency, SDK, React Native, React,
TypeScript, manifest, lockfile, or audit-fix change was made.

Modified files, relative to `mobile-app/`:

```text
README.md
src/app/_layout.tsx
src/app/recipes/index.tsx
src/app/recipes/[id].tsx
src/navigation/CatalogPlaceholder.tsx
```

Created files:

```text
src/recipes/RecipeScreens.tsx
src/recipes/RecipeState.tsx
src/recipes/recipe.controller.ts
src/recipes/recipe.model.ts
src/recipes/recipe.references.ts
src/recipes/recipe.styles.ts
__tests__/catalog-recipes.test.ts
```

Ingredient/Product source and behavior, all 400 existing tests and fixtures,
the GET-only API client/configuration, package manifests, Web, backend, Prisma,
migrations, environment files, root README, and PostgreSQL data are unchanged.
No live Catalog request, database operation, deployment, dependency operation,
or Git write was performed. Work began from the clean `test` branch at
`30b999352659f6c2b69093bd2f9ce16c17cd93d4`. Stopped after Phase 2.5.5.6 for
review.


---

# Di chuyển tới thư mục app-mobile
```
cd mobile-app
```

# Tạo địa chỉ domain tạm thời bằng Cloudflared
```
cloudflared tunnel --url http://127.0.0.1:5001
```
## Lấy địa chỉ trên gắn vào [EXPO_PUBLIC_API_BASE_URL] tại file 'mobile-app/.env.local'


# Khởi động dự án
```
npx expo start --clear
```

# Khởi động máy ảo
```
& "$env:LOCALAPPDATA\Android\Sdk\emulator\emulator.exe" `
    -avd WaveHouse_API36
```

---

---

<!-- BEGIN WAVEHOUSE-MOBILE-CHECKPOINT-20261210-EAS -->

# CẬP NHẬT NGÀY 10/12/2026 — MOBILE INTERNAL APK RELEASE

## 1. Thông tin ứng dụng

| Hạng mục | Giá trị |
|---|---|
| Project | WaveHouse Management System V2 |
| Business | ĐỘC LẬP CÀ PHÊ |
| Application Name | Độc Lập Cà Phê |
| Framework | React Native / Expo Router |
| Expo SDK | 58 |
| React Native | 0.88.1 |
| Platform | Android |
| Package Name | vn.doclapcoffee.wavehouse |
| Application Version | 2.0.0 |
| Android Version Code | 1 |
| Scheme | wavehouse |
| Orientation | Portrait |
| User Interface Style | Light |
| Distribution | Internal Signed APK |
| Working Branch | test |
| Production Branch | main |

## 2. Mục tiêu phát hành

Chủ dự án ưu tiên đưa ứng dụng Mobile vào sử dụng nội bộ sớm, sau đó tiếp tục cải tiến giao diện, sửa lỗi và cập nhật các phiên bản tiếp theo.

Phương thức phát hành:

- Build file APK Android có chữ ký.
- Phân phối trực tiếp cho nhân viên.
- Không yêu cầu tài khoản Google Play Console.
- Không phát hành qua CH Play trong giai đoạn đầu.
- Không phát hành qua App Store trong giai đoạn đầu.
- Không yêu cầu Expo Go khi sử dụng bản APK.
- Không yêu cầu Metro Bundler.
- Không yêu cầu máy tính hoặc kết nối USB.
- Kết nối Backend Production qua Internet và HTTPS.
- Hỗ trợ cập nhật bằng cách cài đè APK phiên bản mới với cùng package name và khóa ký phù hợp.

Phát hành sớm không đồng nghĩa bỏ qua các kiểm tra thiết yếu về bảo mật, phân quyền, tính nhất quán dữ liệu và khả năng tương thích Production.

## 3. MOBILE ROLE UI COMPLETION R1

### Trạng thái triển khai

- Installer: WaveHouse-Mobile-RoleUI-R1.cjs.
- Files Patched: 52.
- Installation: PASS.
- TypeScript: PASS.
- Lint: PASS.
- Automated Tests: 475/475 PASS.
- Test Suites: 19.
- Failed Tests: 0.
- Skipped Tests: 0.
- Cancelled Tests: 0.

Kết quả cuối:

`ROLE_UI_REGRESSION=PASS`

### Các nội dung đã cập nhật

- Trang chủ riêng theo sáu vai trò.
- Phân nhóm công việc theo nghiệp vụ.
- Centralized Role Policy.
- Route Authorization Guard.
- Phạm vi hiển thị dữ liệu.
- Lịch sử theo vai trò.
- Camera theo ngữ cảnh nghiệp vụ.
- Tài khoản và đổi mật khẩu.
- Kiểm soát thao tác theo quyền.
- Reset dữ liệu màn hình khi thay đổi phiên đăng nhập.
- Chặn hồ sơ V2 không hợp lệ.

### Sáu vai trò

| Role Profile | Tên hiển thị |
|---|---|
| COUNTER_STAFF | Nhân viên quầy |
| STORE_STAFF | Nhân viên cửa hàng |
| OPERATIONS_STAFF | Nhân viên vận hành |
| AREA_MANAGER | Quản lý khu vực |
| GENERAL_MANAGER | Quản lý tổng |
| ADMIN | Quản trị viên |

File quản lý quyền hiển thị:

`src/navigation/role-policy.ts`

File kiểm thử:

`__tests__/role-ui-completion.test.ts`

Mobile Route Guard không thay thế Backend RBAC. Backend vẫn quyết định quyền truy cập dữ liệu và thực hiện nghiệp vụ cuối cùng.

### Điều hướng chính

1. Trang chủ.
2. Công việc.
3. Camera.
4. Lịch sử.
5. Tài khoản.

### Giới hạn nghiệm thu

Bản R1 đã vượt qua kiểm thử tự động nhưng chưa hoàn thành nghiệm thu lại sáu vai trò trên điện thoại thật.

Không sử dụng kết quả 475/475 automated tests để khẳng định toàn bộ giao diện hoặc nghiệp vụ thực tế đã được nghiệm thu.

## 4. EXPO ACCOUNT & EAS PROJECT

### Tài khoản chính thức

| Hạng mục | Giá trị |
|---|---|
| Expo Account | leo_tran |
| Organization | doclapgroup |
| Account Role | Owner |
| Project Slug | wavehouse |
| EAS Project | @doclapgroup/wavehouse |
| Project ID | 7b6f04c3-a2bd-4e1d-8695-bbbacf7f9839 |
| Project Linking | PASS |

Expo Dashboard:

https://expo.dev/accounts/doclapgroup/projects/wavehouse

### Phân biệt các dự án Expo

Tổ chức doclapgroup hiện có hai dự án:

| Dự án | Mục đích |
|---|---|
| wavehouse | WaveHouse Management System — ứng dụng ĐỘC LẬP CÀ PHÊ |
| he-thong-quan-ly-van-hanh-kho-xuong | Dự án quản lý vận hành kho xưởng trước đó |

Chỉ sử dụng dự án @doclapgroup/wavehouse cho quá trình build và phát hành WaveHouse.

Không xóa hoặc thay đổi cấu hình của dự án kho xưởng.

## 5. LỊCH SỬ KHÔI PHỤC LIÊN KẾT EAS

Trong lần cấu hình ban đầu, EAS đã tạo nhầm dự án dưới tài khoản:

`@xuanhiep.global/mobile-app`

Old Project ID:

`7cad98f6-5185-4e77-9aea-853d661bbbb1`

Sau khi đăng nhập lại tài khoản leo_tran, việc truy cập dự án cũ phát sinh lỗi:

`Entity Not Authorized`

Nguyên nhân: tài khoản hiện tại không có quyền truy cập dự án thuộc tài khoản trước.

Các bước đã thực hiện:

- Dừng quá trình build cũ.
- Đăng xuất tài khoản Expo không phù hợp.
- Đăng nhập lại tài khoản leo_tran.
- Xác nhận quyền Owner của tổ chức doclapgroup.
- Sao lưu app.json.
- Gỡ Project ID cũ khỏi cấu hình local.
- Thay đổi slug thành wavehouse.
- Thiết lập owner thành doclapgroup.
- Tạo dự án EAS mới.
- Liên kết Project ID mới.
- Xác minh bằng lệnh eas project:info.

Backup:

`C:\Users\ADMIN\Documents\WaveHouse-app-20261210-105931.json`

Kết quả:

- OLD_PROJECT_UNLINKED=PASS.
- EXPO_OWNER=doclapgroup.
- EXPO_SLUG=wavehouse.
- EAS Project Created: PASS.
- EAS Project Linked: PASS.
- EAS Project Info: PASS.

Dự án cũ chỉ được gỡ liên kết khỏi mã nguồn local, chưa bị xóa trên Expo.

## 6. CẤU HÌNH APP.JSON

File:

`mobile-app/app.json`

Cấu hình hiện tại:

```json
{
  "expo": {
    "name": "Độc Lập Cà Phê",
    "slug": "wavehouse",
    "scheme": "wavehouse",
    "version": "2.0.0",
    "orientation": "portrait",
    "icon": "./assets/doclap-icon.png",
    "userInterfaceStyle": "light",
    "ios": {
      "supportsTablet": true
    },
    "android": {
      "adaptiveIcon": {
        "backgroundColor": "#5B070D",
        "foregroundImage": "./assets/doclap-adaptive-foreground.png",
        "monochromeImage": "./assets/doclap-adaptive-monochrome.png"
      },
      "predictiveBackGestureEnabled": false,
      "package": "vn.doclapcoffee.wavehouse",
      "versionCode": 1
    },
    "web": {
      "favicon": "./assets/doclap-icon.png"
    },
    "plugins": [
      "expo-router",
      "expo-font"
    ],
    "extra": {
      "router": {
        "asyncRoutes": {
          "web": true
        }
      },
      "eas": {
        "projectId": "7b6f04c3-a2bd-4e1d-8695-bbbacf7f9839"
      }
    },
    "owner": "doclapgroup"
  }
}
```

Không tự ý thay đổi:

- Expo Owner.
- EAS Project ID.
- Android Package Name.
- Android Signing Key.
- Application Scheme.

Các thay đổi liên quan đến nhận diện ứng dụng phải được đánh giá khả năng cập nhật APK trước khi thực hiện.

## 7. CẤU HÌNH EAS.JSON

File:

`mobile-app/eas.json`

```json
{
  "build": {
    "internal": {
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      },
      "env": {
        "EXPO_PUBLIC_API_BASE_URL": "https://wavehousemanagement.onrender.com/api"
      }
    }
  }
}
```

### Build Profile

- Profile: internal.
- Platform: Android.
- Distribution: internal.
- Build Type: apk.
- API Protocol: HTTPS.
- Backend: Render Production.

Biến EXPO_PUBLIC_API_BASE_URL là cấu hình URL công khai của ứng dụng, không phải thông tin bí mật.

Không đưa database credentials, JWT secrets hoặc API private keys vào biến EXPO_PUBLIC_*.

Cảnh báo hiện tại:

`The field "cli.appVersionSource" is not set`

Đây là cảnh báo cấu hình EAS, chưa phải lỗi build. Cần xác định chính sách quản lý version trước khi phát hành và duy trì nhất quán cho những phiên bản sau.

## 8. PRODUCTION API & DATA SYNCHRONIZATION

| Thành phần | Địa chỉ |
|---|---|
| Web | https://wavehouse-web-iota.vercel.app |
| Backend | https://wavehousemanagement.onrender.com |
| Mobile API | https://wavehousemanagement.onrender.com/api |
| Database | Aiven PostgreSQL |

Kiến trúc:

```text
Web Management ──┐
                 ├── Backend API ── Aiven PostgreSQL
Android Mobile ──┘
```

Web và Mobile phải sử dụng chung Backend API và dữ liệu nghiệp vụ.

Không kết nối Mobile trực tiếp vào PostgreSQL.

### Trạng thái tại checkpoint này

- Mobile V2 Source: IMPLEMENTED.
- Mobile Role UI R1: AUTOMATED TESTS PASS.
- Backend V2 Source: IMPLEMENTED.
- Web V2 Source: IMPLEMENTED.
- Production V2 Deployment: NOT VERIFIED / NOT DEPLOYED theo checkpoint hiện có.
- Production API Compatibility: PENDING.
- Production Data Synchronization: PENDING.
- Internal Release Approval: PENDING.

Việc cấu hình URL Production trong eas.json không chứng minh Backend đang chạy đúng phiên bản V2.

Phải xác nhận Backend, Web và Database tương thích trước khi cho nhân viên sử dụng dữ liệu nghiệp vụ thật.

## 9. ANDROID DEVICE QA

| Hạng mục | Giá trị |
|---|---|
| Device | Redmi Note 11 |
| Android Version | 13 |
| Android API | 33 |
| Architecture | ARM64 |
| USB Debugging | PASS |
| ADB Connection | PASS |
| Expo Go | INSTALLED |
| Mobile Runtime trước R1 | PASS |
| Login trước R1 | PASS |
| Mobile Runtime sau R1 | PENDING |
| Six Role Acceptance sau R1 | PENDING |
| Camera & GPS Acceptance | PENDING |
| Standalone APK Acceptance | PENDING |

Môi trường phát triển:

`D:\code\DoAn\WaveHouseManagement\mobile-app`

Android SDK:

`C:\Users\ADMIN\AppData\Local\Android\Sdk`

Công cụ QA:

`WaveHouse-QA05-Session-R2.cjs`

Session R2 đã được chuẩn bị nhưng chưa có kết quả xác nhận chạy thành công tại checkpoint này.

## 10. EAS BUILD ARCHIVE INSPECTION

EAS CLI:

`28.2.0`

Đã thực hiện:

```powershell
$archive = Join-Path ([Environment]::GetFolderPath("MyDocuments")) "WaveHouse-EAS-Archive-$(Get-Date -Format yyyyMMdd-HHmmss)"

npx.cmd eas-cli@28.2.0 build:inspect --platform android --profile internal --stage archive --output "$archive"
```

Kết quả:

`Project directory saved`

Archive Path:

`C:\Users\ADMIN\Documents\WaveHouse-EAS-Archive-20261210-110532`

Trạng thái:

- Archive Generation: PASS.
- Archive Content Review: PENDING.
- Secret Inspection: PENDING.
- Build Upload Approval: PENDING.

Cần kiểm tra archive để bảo đảm không chứa:

- File môi trường chứa credentials.
- Production database passwords.
- JWT secrets.
- Private API keys.
- Android signing keys không được phép tải lên.
- Database backups.
- QA reports chứa thông tin nhạy cảm.
- Dữ liệu nội bộ không cần thiết cho quá trình build.

WaveHouse là repository chứa Backend, Web, Mobile và AI Service. Không mặc định EAS chỉ đóng gói thư mục mobile-app.

Nếu archive chứa thông tin không phù hợp, điều chỉnh quy tắc loại trừ file và kiểm tra lại trước khi build.

## 11. ANDROID KEYSTORE

Android Keystore dùng để ký APK và duy trì khả năng cập nhật ứng dụng.

Trạng thái hiện tại:

`ANDROID_KEYSTORE=NOT_CONFIRMED`

Chưa có bằng chứng khóa ký chính thức đã được tạo thành công cho dự án @doclapgroup/wavehouse.

Nếu đây là lần đầu phát hành và chưa tồn tại khóa ký chính thức, có thể tạo Android Keystore thông qua EAS.

Nếu đã tồn tại APK chính thức có cùng package name, phải kiểm tra và sử dụng lại khóa ký tương ứng.

Quy định:

- Bảo quản khóa ký an toàn.
- Không lưu khóa ký hoặc mật khẩu khóa trong Git.
- Không đưa thông tin khóa ký vào README.
- Không chia sẻ khóa ký cho nhân viên.
- Sao lưu khóa ký ở nơi được kiểm soát.
- Không tự ý thay khóa ký giữa các phiên bản.

## 12. HƯỚNG DẪN BUILD APK

Chỉ thực hiện sau khi kiểm tra nội dung archive và xác nhận khóa ký phù hợp.

### Kiểm tra tài khoản

```powershell
Set-Location "D:\code\DoAn\WaveHouseManagement\mobile-app"

npx.cmd eas-cli@28.2.0 whoami
```

Tài khoản mong đợi:

`leo_tran`

### Kiểm tra dự án

```powershell
npx.cmd eas-cli@28.2.0 project:info
```

Kết quả mong đợi:

```text
fullName  @doclapgroup/wavehouse
ID        7b6f04c3-a2bd-4e1d-8695-bbbacf7f9839
```

### Build Android APK

```powershell
npx.cmd eas-cli@28.2.0 build --platform android --profile internal
```

Nếu EAS hỏi tạo Android Keystore, chỉ chọn Yes sau khi xác nhận đây là khóa ký mới phù hợp cho lần phát hành đầu tiên.

Sau khi build thành công:

- Tải file APK từ Expo Dashboard.
- Kiểm tra chữ ký.
- Kiểm tra package name.
- Kiểm tra version và versionCode.
- Tạo SHA256 checksum.
- Lưu thông tin bản build.

Tên file phân phối dự kiến:

`DocLapCoffee-V2.0.0.apk`

Không đổi tên thành file APK giả hoặc tuyên bố có APK khi chưa build thành công.

## 13. APK ACCEPTANCE

Trước khi phân phối cho nhân viên, cần kiểm tra:

| Hạng mục | Trạng thái |
|---|---|
| APK Build | PENDING |
| APK Signature | PENDING |
| APK SHA256 | PENDING |
| Install APK on Redmi Note 11 | PENDING |
| Launch without Expo Go | PENDING |
| Launch without Metro | PENDING |
| Launch without USB | PENDING |
| Production HTTPS Connection | PENDING |
| Production Login | PENDING |
| Six Role Permissions | PENDING |
| Sales Workflow | PENDING |
| Inventory Workflow | PENDING |
| Delivery Workflow | PENDING |
| Scheduling | PENDING |
| Camera | PENDING |
| GPS | PENDING |
| Evidence Upload | PENDING |
| Web/Mobile Data Synchronization | PENDING |

Các kiểm thử ghi dữ liệu Production phải được phê duyệt, sử dụng dữ liệu kiểm thử được kiểm soát và không làm sai lệch số liệu kinh doanh.

## 14. HƯỚNG DẪN PHÂN PHỐI APK

Sau khi APK được nghiệm thu:

1. Đưa APK lên Google Drive hoặc kho lưu trữ nội bộ được phê duyệt.
2. Chia sẻ đường dẫn tải cho nhân viên.
3. Nhân viên tải APK về điện thoại Android.
4. Mở file APK.
5. Cho phép cài đặt ứng dụng từ nguồn tải đáng tin cậy nếu Android yêu cầu.
6. Cài đặt ứng dụng.
7. Đăng nhập bằng tài khoản nhân viên được cấp.
8. Tắt lại quyền cài đặt từ nguồn bên ngoài nếu không còn cần thiết.

Không yêu cầu nhân viên tắt Google Play Protect hoặc vô hiệu hóa các tính năng bảo mật Android.

Không chia sẻ đường dẫn tải công khai ngoài phạm vi nhân viên nếu chưa được chủ dự án phê duyệt.

## 15. VERSION MANAGEMENT

Kế hoạch phiên bản dự kiến:

| Application Version | Android Version Code | Mục đích |
|---|---:|---|
| 2.0.0 | 1 | Phát hành nội bộ lần đầu |
| 2.0.1 | 2 | Sửa lỗi |
| 2.0.2 | 3 | Cải thiện giao diện |
| 2.1.0 | 4 | Bổ sung chức năng |
| 2.2.0 | 5 | Nâng cấp nghiệp vụ |

Các phiên bản trên là kế hoạch, chưa phải các bản phát hành đã tồn tại.

Nguyên tắc cập nhật:

- Giữ nguyên Android Package Name.
- Giữ nguyên khóa ký Android phù hợp.
- Tăng versionCode cho mỗi bản cập nhật phát hành.
- Kiểm tra tương thích Backend API.
- Không yêu cầu nhân viên gỡ ứng dụng cũ nếu hỗ trợ cập nhật tại chỗ.
- Chạy regression theo phạm vi thay đổi.
- Lưu release notes.
- Lưu APK và checksum của từng phiên bản.

## 16. MOBILE INTERNAL RELEASE ROADMAP

| STT | Công việc | Trạng thái |
|---:|---|---|
| 01 | Mobile Role UI Completion R1 | IMPLEMENTED |
| 02 | Mobile Typecheck | PASS |
| 03 | Mobile Lint | PASS |
| 04 | Mobile Regression 475/475 | PASS |
| 05 | Expo Account Login | PASS |
| 06 | Expo Organization Owner | PASS |
| 07 | Unlink Incorrect EAS Project | PASS |
| 08 | Create @doclapgroup/wavehouse | PASS |
| 09 | EAS Project Linking | PASS |
| 10 | Verify EAS Project Info | PASS |
| 11 | Generate EAS Build Archive | PASS |
| 12 | Review Archive Contents | PENDING |
| 13 | Secret Inspection | PENDING |
| 14 | Android Keystore Verification | PENDING |
| 15 | Signed APK Build | PENDING |
| 16 | Production V2 Compatibility | PENDING |
| 17 | Essential Security & Regression | PENDING |
| 18 | Production Backup & Restore | PENDING |
| 19 | Production V2 Deployment | PENDING |
| 20 | Standalone APK Acceptance | PENDING |
| 21 | Internal Pilot Release | PENDING |
| 22 | Employee Distribution | PENDING |
| 23 | Continuous Improvement | AFTER RELEASE |

Có thể chuẩn bị APK candidate trước khi triển khai Production. Tuy nhiên, không phê duyệt sử dụng nghiệp vụ thật khi chưa xác nhận tương thích Production, bảo mật và tính toàn vẹn dữ liệu.

## 17. CURRENT CHECKPOINT

**CURRENT TARGET:** EARLY INTERNAL ANDROID APK RELEASE

**MOBILE SOURCE:** ROLE UI R1 IMPLEMENTED

**MOBILE TYPECHECK:** PASS

**MOBILE LINT:** PASS

**MOBILE REGRESSION:** 475/475 PASS

**EXPO ACCOUNT:** leo_tran

**EXPO ORGANIZATION:** doclapgroup

**EAS PROJECT:** @doclapgroup/wavehouse

**EAS PROJECT ID:** 7b6f04c3-a2bd-4e1d-8695-bbbacf7f9839

**EAS PROJECT LINKING:** PASS

**ARCHIVE GENERATION:** PASS

**ARCHIVE CONTENT REVIEW:** PENDING

**ANDROID KEYSTORE:** NOT_CONFIRMED

**SIGNED APK:** NOT_BUILT

**PRODUCTION V2:** NOT_DEPLOYED

**PRODUCTION COMPATIBILITY:** PENDING

**GOOGLE PLAY RELEASE:** NOT REQUIRED

**FEATURE FREEZE:** REMOVED

**NEXT TASK:** REVIEW EAS BUILD ARCHIVE, VERIFY SIGNING KEY AND BUILD INTERNAL APK.

**FINAL TARGET:** Phân phối ứng dụng Android APK có chữ ký cho nhân viên ĐỘC LẬP CÀ PHÊ sử dụng độc lập, đồng bộ dữ liệu với Web, Backend và Database Production, đồng thời duy trì khả năng nâng cấp ứng dụng trong các phiên bản tiếp theo.

<!-- END WAVEHOUSE-MOBILE-CHECKPOINT-20261210-EAS -->

---


---

<!-- BEGIN WAVEHOUSE-MOBILE-CHECKPOINT-20261210-APK-R1 -->
## CHECKPOINT 10/12/2026 — APK V2.0.0 & QUY TRÌNH CẬP NHẬT ANDROID

Checkpoint này thay thế các trạng thái cũ `SIGNED APK: NOT_BUILT` / `ANDROID_KEYSTORE: NOT_CONFIRMED` trong các checkpoint trước. Không xóa lịch sử. Android là ưu tiên hiện tại; iOS tạm hoãn theo quyết định chủ dự án.

### 1. Bản APK ứng viên đầu tiên

| Hạng mục | Kết quả |
|---|---|
| App | Độc Lập Cà Phê |
| Version cấu hình | 2.0.0 |
| Android versionCode cấu hình | 1 (metadata thực tế chưa được kiểm tra độc lập) |
| Package | vn.doclapcoffee.wavehouse |
| Expo owner / slug | doclapgroup / wavehouse |
| EAS project | @doclapgroup/wavehouse |
| Project ID | 7b6f04c3-a2bd-4e1d-8695-bbbacf7f9839 |
| Build ID | f79cdecf-beb9-447a-99ee-c7205a94cb7e |
| EAS CLI / profile | 28.2.0 / internal |
| Environment / type | preview / apk |
| API base URL cấu hình | https://wavehousemanagement.onrender.com/api |
| Keystore | EAS Remote Android Keystore — CREATED |
| Archive | R2, 165 file; secret pattern scan PASS (sàng lọc, không chứng nhận toàn diện) |
| Upload | PASS, archive nén 759 KB |
| Build | FINISHED |
| APK download | CLI đã tải; vị trí bản lưu lâu dài và checksum chưa xác nhận |
| Emulator | FAIL khởi động WaveHouse_API36 sau build, không phải lỗi APK build |
| Redmi Note 11 | Cài đặt + mở ứng dụng PASS theo chủ dự án |
| Login | FAIL — chưa rõ nguyên nhân |
| Nghiệm thu sáu vai trò sau R1 | PENDING |
| Production V2 compatibility | PENDING |
| Phát hành nghiệp vụ thật | BLOCKED |
| iOS | DEFERRED |

Build đầu tiên: https://expo.dev/accounts/doclapgroup/projects/wavehouse/builds/f79cdecf-beb9-447a-99ee-c7205a94cb7e

Danh sách build: https://expo.dev/accounts/doclapgroup/projects/wavehouse/builds

Archive R2 đã kiểm tra: `C:\Users\ADMIN\Documents\WaveHouse-EAS-Clean-R2-20261210-111844`. `.easignore` nằm tại `D:\code\DoAn\WaveHouseManagement\.easignore`; cấu hình hiệu quả có `/*`, `!/mobile-app`, `!/.easignore` theo log archive thành công. Không thay `!/mobile-app` bằng `!/mobile-app/` trong cấu hình đã kiểm chứng. Giữ quy tắc loại trừ env, credentials, backups, dependencies local và tài liệu/test không cần build. Rà soát lại nếu cấu trúc repo thay đổi.

### 2. Việc cần giải quyết trước khi phân phối

Mobile R1: 52 file được patch; typecheck/lint PASS; 475/475 test PASS, 19 suites. Chưa nghiệm thu lại trên điện thoại đủ sáu vai trò. Redmi đã mở được ứng dụng nhưng không đăng nhập được. Chưa có thông báo lỗi/HTTP status hoặc bằng chứng Production V2 đã triển khai.

Chẩn đoán read-only:

```powershell
curl.exe -i --max-time 90 "https://wavehousemanagement.onrender.com/health"
curl.exe -i --max-time 90 "https://wavehousemanagement.onrender.com/api/health"
```

Thử tài khoản Production hợp lệ trên Web, đối chiếu lỗi Mobile và log Backend đã che bí mật; kiểm tra API contract, workforce profile, migration và runtime commit. Không đưa mật khẩu, JWT hoặc DB connection string vào README. Không dùng tài khoản fixture local như tài khoản Production.

Chỉ sửa client/build APK mới nếu kết quả chẩn đoán yêu cầu. Nếu lỗi nằm ở Backend/Database, có thể khắc phục mà không phát hành APK mới nếu client tương thích. Chưa chạy migration/deploy Production khi chưa có backup/restore và phê duyệt.

### 3. Khi nào cần cập nhật ứng dụng?

| Thay đổi | Hướng xử lý |
|---|---|
| Dữ liệu nghiệp vụ, lịch làm việc, danh mục trên server | Không cần APK nếu client/API tương thích; dữ liệu tải lại qua API |
| Sửa Backend/Web | Có thể không cần APK, kiểm tra API contract và regression |
| Sửa giao diện, JavaScript/TypeScript, logic Mobile, logo/icon, API URL được nhúng, native dependencies hoặc quyền Android | Build APK mới theo quy trình hiện tại |
| OTA / EAS Update | Chưa xác nhận cấu hình hoặc nghiệm thu; không dùng `eas update` như quy trình phát hành hiện tại |

Không mặc định tự động cập nhật. Nhân viên tải APK mới và cài đè thủ công. Không cần Google Play Console.

### 4. Nguyên tắc giữ khả năng cài đè

- Giữ Android package `vn.doclapcoffee.wavehouse` và khóa ký Android đã tạo cho bản đầu tiên; xác minh certificate fingerprint khi phát hành.
- Giữ EAS owner `doclapgroup`, slug `wavehouse`, Project ID `7b6f04c3-a2bd-4e1d-8695-bbbacf7f9839` để tiếp tục quản trị đúng dự án.
- Tăng `android.versionCode` so với mọi phiên bản đã phân phối; không tái sử dụng hoặc giảm versionCode khi phát hành.
- `expo.version` là phiên bản hiển thị; dùng version rõ ràng (ví dụ 2.0.1 sửa lỗi, 2.1.0 bổ sung chức năng).
- Không gỡ app cũ để cập nhật thông thường. Cài đè đúng package và chữ ký thường giữ dữ liệu ứng dụng; phiên đăng nhập/cache có thể thay đổi. Đồng bộ các dữ liệu đang chờ trước khi cập nhật.
- Không đổi signing key, xóa credentials, tạo project EAS mới hoặc đổi package chỉ để build bản cập nhật.
- Sao lưu keystore và thông tin phục hồi vào kho bảo mật ngoài repo, có kiểm soát quyền truy cập. Không chia sẻ keystore cho nhân viên hoặc đưa vào Git/README/EAS archive.

### 5. Chuẩn bị version cho bản APK tiếp theo (chưa áp dụng)

Đề xuất dùng quản lý version local để chủ dự án kiểm soát từng lần phát hành. Cảnh báo `cli.appVersionSource is not set` đã xuất hiện trong build đầu tiên nhưng không làm build thất bại.

Trong `mobile-app/eas.json`, bổ sung `cli.appVersionSource = "local"` và giữ nguyên profile `internal`. Ví dụ toàn bộ nội dung dự kiến (nếu file có thêm cấu hình mới, chỉ bổ sung các trường cần thiết, không ghi đè mù):

```json
{
  "cli": {
    "appVersionSource": "local"
  },
  "build": {
    "internal": {
      "distribution": "internal",
      "android": { "buildType": "apk" },
      "autoIncrement": false,
      "env": {
        "EXPO_PUBLIC_API_BASE_URL": "https://wavehousemanagement.onrender.com/api"
      }
    }
  }
}
```

Trong `mobile-app/app.json`, chỉ sửa `expo.version` và `expo.android.versionCode` sau khi xác minh metadata bản trước. Ví dụ nếu bản đầu tiên thực sự là `2.0.0 / 1` thì bản sửa lỗi kế tiếp có thể là `2.0.1 / 2`. Không thay thế toàn bộ app.json bằng đoạn trích này:

```json
{
  "expo": {
    "version": "2.0.1",
    "android": { "versionCode": 2 }
  }
}
```

Giữ nguyên owner, slug, package, projectId, scheme, assets, plugins và các trường khác. Các version trên là kế hoạch, không phải bản đã phát hành. Nếu có bản build khác cao hơn, chọn versionCode lớn hơn bản cao nhất đã phân phối.

Kiểm tra version trên điện thoại đã cài (ADB USB debugging đã được thiết lập trước đây):

```powershell
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $adb devices
& $adb shell dumpsys package vn.doclapcoffee.wavehouse |
    Select-String 'versionCode=|versionName='
```

Chỉ kết nối một thiết bị được ủy quyền hoặc chỉ định đúng serial. Có thể đối chiếu thêm metadata trên EAS Build Dashboard và APK bằng Android SDK build-tools.

### 6. Quy trình build một bản cập nhật

**Bước A — Chốt phạm vi sửa lỗi và kiểm thử local.** Không thay đổi Production, không tự commit/push. Kiểm tra code đang build, chạy regression:

```powershell
Set-Location "D:\code\DoAn\WaveHouseManagement\mobile-app"
git status --short
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
```

Mỗi lệnh phải thành công; nếu có lỗi, dừng và xử lý trước khi build. Kiểm thử UI/nghiệp vụ thay đổi trên thiết bị thật. Kiểm tra API tương thích với Backend V2. Nếu lockfile/dependencies thay đổi, đồng bộ dependencies theo lockfile và kiểm tra lại.

**Bước B — Xác minh tài khoản, dự án, version, signing key.**

```powershell
npx.cmd eas-cli@28.2.0 whoami
npx.cmd eas-cli@28.2.0 project:info
npx.cmd eas-cli@28.2.0 credentials --platform android
```

Account `leo_tran`, org `doclapgroup`, đúng Project ID trên; dùng credentials hiện có cho đúng package. Nếu EAS hỏi tạo khóa mới cho bản cập nhật, dừng và xác minh khóa hiện tại; không chọn Yes theo thói quen. Khi sao lưu credentials, chọn thao tác tải backup hiện có, không xóa/thay khóa. Không paste nội dung keystore/password vào chat.

**Bước C — Kiểm tra archive mới trước khi upload.** Chạy nguyên khối dưới đây trong một Terminal để không tạo lại biến đường dẫn giữa bước tạo và kiểm tra. Script này kiểm tra sơ bộ, không chứng minh toàn bộ archive không có secrets.

```powershell
& {
    $ErrorActionPreference = "Stop"
    Set-Location "D:\code\DoAn\WaveHouseManagement\mobile-app"
    $archive = Join-Path ([Environment]::GetFolderPath("MyDocuments")) "WaveHouse-EAS-Release-$(Get-Date -Format yyyyMMdd-HHmmss)"
    npx.cmd eas-cli@28.2.0 build:inspect --platform android --profile internal --stage archive --output "$archive"
    if ($LASTEXITCODE -ne 0) { throw "ARCHIVE_BUILD_FAILED" }
    Write-Host "ARCHIVE_PATH=$archive"
    Get-ChildItem -LiteralPath $archive -Force
    $required = @('app.json','eas.json','package.json','package-lock.json','tsconfig.json','src','assets','src/navigation/role-policy.ts')
    foreach ($name in $required) {
        if (!(Test-Path -LiteralPath (Join-Path "$archive\mobile-app" $name))) { throw "MISSING: $name" }
    }
    $unexpected = @(Get-ChildItem -LiteralPath $archive -Force | Where-Object { $_.Name -notin 'mobile-app','.easignore' })
    if ($unexpected.Count -gt 0) { $unexpected | Select-Object Name; throw "UNEXPECTED_ROOT_FILES" }
    $files = @(Get-ChildItem -LiteralPath $archive -Recurse -Force -File)
    $sensitive = @($files | Where-Object { $_.Name -match '^\.env($|\.)|credentials|secrets|\.(jks|keystore|pem|key|p12|pfx|sql|dump|backup|zip)$|^\.npmrc$' })
    if ($sensitive.Count -gt 0) { $sensitive | Select-Object FullName; throw "SENSITIVE_FILE_REVIEW_REQUIRED" }
    $hits = @($files | Where-Object { $_.Extension -in '.ts','.tsx','.js','.json','.cjs','.mjs','.txt','.md','.yml','.yaml' } | Select-String -Pattern 'postgres(ql)?://[^/\s]+:[^@\s]+@|mongodb(\+srv)?://[^/\s]+:[^@\s]+@|BEGIN .*PRIVATE KEY|sk_live_[A-Za-z0-9]+|ghp_[A-Za-z0-9]+|AKIA[A-Z0-9]{16}' -List)
    if ($hits.Count -gt 0) { $hits | Select-Object Path,LineNumber; throw "POTENTIAL_SECRETS_FOUND" }
    Write-Host "ARCHIVE_FILES=$($files.Count)"
    Write-Host "ARCHIVE_PREFLIGHT=PASS" -ForegroundColor Green
}
```

Review thêm file build/config/assets và dependency references, các secrets đã biết, đối chiếu source với archive; không bỏ qua cảnh báo chỉ để build. Nếu thay đổi source sau khi inspect, inspect lại.

**Bước D — Build APK.** Chỉ sau khi preflight, version và credentials đã xác minh:

```powershell
npx.cmd eas-cli@28.2.0 build --platform android --profile internal
```

Chờ kết quả `Build finished` và lưu Build ID/link. Nếu được hỏi `Install and run the Android build on an emulator?`, chọn No vì dùng Redmi thật. Không cần sửa emulator để tải APK. Không cần Google Play hoặc `eas submit`.

### 7. Tải APK, kiểm tra và lưu bản phát hành

Mở build vừa tạo trên Expo Dashboard, tải APK vào thư mục lưu trữ riêng. Đặt tên theo version thật, ví dụ `DocLapCoffee-V2.0.1.apk`. Không dùng tên mẫu để thay thế version metadata.

```powershell
$apk = Read-Host "Nhap duong dan day du toi file APK da tai"
Get-FileHash -LiteralPath $apk -Algorithm SHA256
```

Dùng Android SDK build-tools `apksigner verify --verbose --print-certs` để xác minh chữ ký và đối chiếu SHA-256 certificate fingerprint với APK đầu tiên/phiên bản đã được phê duyệt. Dùng `aapt dump badging` hoặc công cụ Android SDK tương đương để xác minh package, versionCode và versionName. Nếu chưa cài build-tools cần thiết, kiểm tra/cài chúng trước; không đánh dấu PASS chỉ dựa vào tên file. Lưu file APK, SHA256 file, fingerprint chứng chỉ, Build ID, source commit và trạng thái working tree, ngày build, version, API URL, thay đổi, kết quả test và phê duyệt. Không đưa private key/password vào release notes.

### 8. Nghiệm thu cập nhật trên Redmi trước khi gửi nhân viên

- Giữ nguyên app cũ, mở APK mới để cập nhật. Không gỡ app. Nếu dùng ADB, sau khi xác nhận đúng thiết bị và artifact có thể dùng `adb install -r <duong-dan-apk>` (thay placeholder bằng đường dẫn thực); không dùng `-d` để ép downgrade.
- Xác minh chữ ký, versionCode sau cập nhật; app khởi động độc lập khi không dùng Expo Go, Metro, USB; kiểm tra logo và tên ứng dụng.
- Login tài khoản Production được cấp quyền; xác minh dữ liệu/quyền sáu vai trò và nghiệp vụ liên quan tới bản cập nhật; Camera/GPS/evidence, lịch, bán hàng, tồn kho, nhận/giao hàng theo phạm vi.
- Đối chiếu Web–Mobile–Backend–DB, chỉ ghi dữ liệu test Production được phê duyệt. Không gửi nhân viên khi login hoặc nghiệp vụ thiết yếu còn FAIL.
- Nếu Android báo không cài được, kiểm tra package/chữ ký/versionCode/dung lượng/phiên bản Android; không yêu cầu gỡ app hoặc tắt Play Protect để ép cập nhật.
- Nếu bản mới có lỗi, dừng phân phối. Nếu cần quay lại logic cũ, build source đã ổn định với versionCode cao hơn và cùng khóa ký, kiểm thử tương thích Backend/DB; không downgrade DB hoặc APK tùy tiện.

### 9. Hướng dẫn dành cho nhân viên (sau phê duyệt)

1. Đồng bộ/lưu các thao tác đang chờ trước khi cập nhật; thoát ứng dụng nếu đang xử lý nghiệp vụ.
2. Mở đường dẫn nội bộ do quản lý cung cấp, kiểm tra đúng tên và version thông báo, tải APK mới.
3. Mở file, cấp quyền cài từ nguồn đáng tin cậy nếu Android yêu cầu, chọn **Cập nhật**. Không gỡ ứng dụng đang dùng.
4. Mở app, kiểm tra phiên bản, đăng nhập lại nếu cần và xác nhận thao tác nghiệp vụ bình thường.
5. Nếu lỗi, báo quản lý kèm thông báo lỗi, version và model điện thoại; không gửi mật khẩu. Thu hồi quyền cài ứng dụng từ nguồn ngoài nếu không còn cần.

Quản trị viên giữ link tải trong kênh nội bộ được kiểm soát; link EAS có thể được truy cập bởi người có đường dẫn tùy cài đặt quyền. Không dùng link tải như cơ chế bảo mật nghiệp vụ; backend vẫn phải xác thực và phân quyền. Không khuyến nghị công cụ ký IPA không chính thức; iPhone chưa thuộc phạm vi phát hành hiện tại.

### 10. Release history

| Version cấu hình | Code cấu hình | Build ID / trạng thái | Phê duyệt |
|---|---:|---|---|
| 2.0.0 | 1 | f79cdecf-beb9-447a-99ee-c7205a94cb7e / BUILD_FINISHED, Redmi INSTALL+LAUNCH PASS | NOT APPROVED — LOGIN FAIL, Production V2 pending |
| 2.0.1 (dự kiến nếu cần sửa client) | 2 (đề xuất) | NOT_BUILT | PENDING |

Metadata/chữ ký/hash file thực tế chưa xác minh độc lập. Chưa cấu hình OTA, chưa phát hành iOS. Bản đầu tiên không cần build lại chỉ vì emulator lỗi hoặc login chưa được chẩn đoán.

**NEXT TASK:** Chẩn đoán login Production trên Redmi, kiểm tra Backend/Web/DB V2, sau đó nghiệm thu và phê duyệt phát hành nội bộ Android.

Tài liệu kỹ thuật tham khảo:
- Expo APK: https://docs.expo.dev/build-reference/apk/
- Expo app versions: https://docs.expo.dev/build-reference/app-versions/
- Expo eas.json: https://docs.expo.dev/eas/json/
- Android signing: https://developer.android.com/studio/publish/app-signing
- Android app updates: https://developer.android.com/google/play/app-updates

<!-- END WAVEHOUSE-MOBILE-CHECKPOINT-20261210-APK-R1 -->
