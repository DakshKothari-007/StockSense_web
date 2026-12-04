# StockSense Web Application

A responsive React + Vite + TypeScript web application for **StockSense** — a smart retail and Kirana store management platform sharing the existing PHP REST backend and MySQL database (`stocksense`) with the StockSense Android application.

---

## 1. Project Overview

StockSense enables single-role **Shop Owners** (`Owner`) to manage their store end to end from desktop, tablet, or mobile browsers:
- Track product inventory, stock levels, and 7-day / 30-day sales velocity.
- Import spreadsheets (`.csv`, `.xlsx`, `.xls`) via a 4-step mapping/validation pipeline and export UTF-8 CSV reports.
- Record POS sales bills with automatic stock deduction, live bundle offer discounts, and printable/PDF receipts.
- Monitor revenue trends, top-selling products, and category breakdowns.
- Act on AI-driven reorder recommendations, slow-moving clearance suggestions, and product-pair bundle offers.
- Chat with **Dukaan Mitra**, the store's Small Language Model (SLM) assistant.

---

## 2. Technology Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, Vite 8, TypeScript 7, Tailwind CSS v4 (`@tailwindcss/vite`), React Router DOM, Axios, Lucide React |
| **Android App** | Kotlin, Jetpack Compose, Material 3 ("Bold Outline" theme), Retrofit, OkHttp, Hilt/ViewModel |
| **Backend** | PHP 8.1+ (PDO MySQL, PHPMailer), XAMPP Apache |
| **Database** | MySQL / MariaDB (`stocksense`, `utf8mb4`) |
| **AI / SLM** | Local Ollama (`qwen2.5:7b`) + `AiTools` SQL retrieval + rule-based fallback; Gemini (`gemini-3.5-flash-lite`) for non-shop general queries only |

---

## 3. System Architecture

```mermaid
flowchart LR
    Web["React + Vite Web App (C:\StockSense_web)"] -->|"Vite /api proxy (dev) or HTTPS (prod)"| PHP["PHP REST Backend (StockSense_backend)"]
    Android["Android App (Compose + Retrofit)"] -->|"HTTPS / ngrok"| PHP
    PHP -->|"PDO + Bearer SHA-256 Auth"| DB[("MySQL DB: stocksense")]
    PHP -->|"Local HTTP"| Ollama["Ollama SLM (qwen2.5:7b)"]
```

- **Authentication**: `auth/login.php` and `auth/signup.php` issue a 7-day Bearer token stored as a SHA-256 `token_hash` in `tokens`. Every protected endpoint scopes queries by `shop_owner_id` / `user_id` derived from `authenticateShopOwner($pdo)`.
- **No Duplication**: All business rules (bundle discount calculation, slow-moving 14-day hide logic, reorder formulas, rate limiting, and AI orchestration) remain exclusively in `StockSense_backend`.

---

## 4. Folder Structure (`C:\StockSense_web`)

```text
C:\StockSense_web
├── .env
├── .env.example
├── index.html
├── package.json
├── vite.config.ts
└── src
    ├── App.tsx
    ├── index.css
    ├── main.tsx
    ├── components/         # BoldButton, BoldCard, BoldTable, BoldDialog, EmptyState, PageHeader, Toast, etc.
    ├── hooks/              # useDebounce
    ├── layouts/            # MainLayout, AuthLayout, Sidebar, Navbar
    ├── pages/
    │   ├── DashboardPage.tsx
    │   ├── ai/             # AiChatPage
    │   ├── auth/           # LoginPage, SignUpPage, OnboardingPage, ForgotPasswordPage, DeleteAccountPage
    │   ├── insights/       # InsightsHubPage, SlowMovingPage, ProductPairsPage
    │   ├── inventory/      # InventoryPage, ProductDetailPage, ProductFormPage, ImportInventoryPage
    │   ├── notifications/  # NotificationsPage
    │   ├── offers/         # OffersPage
    │   ├── orders/         # ReorderPage, PurchaseOrdersPage, OrderDetailPage
    │   ├── profile/        # ProfilePage, AvatarCustomizerPage
    │   └── sales/          # RecordSalePage, AddProductToBillPage, SalesAnalyticsPage
    ├── routes/             # AppRoutes (React.lazy code-split), ProtectedRoute, PublicOnlyRoute
    ├── services/           # Centralized Axios clients & 11 modular API service files
    ├── store/              # AuthContext, ThemeContext, RecordSaleContext
    ├── types/              # TypeScript interfaces for API models
    └── utils/              # env, apiError, avatarUrl (DiceBear 10.x), formatters
```

---

## 5. Android and Web Feature Comparison

| Feature | Android App | React Web App | Notes |
|---|---|---|---|
| **Auth (Login, Sign Up, Reset Password, Instant Logout, Delete Account)** | Yes | Yes | Uses same `owner_account` & `tokens` tables |
| **Dashboard KPIs, Charts, Alerts, AI Priorities** | Yes | Yes | Desktop multi-column grid + responsive mobile layout |
| **Inventory CRUD, Search, Filters, Pagination, CSV Export** | Yes | Yes | Uses `inventory/*.php` |
| **4/5-Step Bulk Spreadsheet Import (CSV/XLSX/XLS)** | Yes | Yes | Multipart upload + column mapping + `Idempotency-Key` |
| **POS Record Sale + Add Product Picker + Bundle Discount Preview** | Yes | Yes | Live `sales/preview_offers.php` & `sales/create.php` |
| **Bill Receipt** | Native Share / PDF | Printable / Save PDF (`window.print()`) | Browser print dialog replaces Android Share Intent |
| **Sales Analytics + Historical Sales CSV Import** | Yes | Yes | Period filters, daily chart, top products, bills table |
| **Reorder Recommendations & Purchase Orders** | Yes | Yes | Create, receive, cancel, delete POs + `"Why?"` AI Explain |
| **Slow-Moving Clearance + "Apply suggested price"** | Yes | Yes | Prefills Edit Product via `?suggestedPrice=` |
| **Product Pairs & Active/Ended Bundle Offers** | Yes | Yes | Accept pair creates active `bundle_offers` entry |
| **Dukaan Mitra AI Chat & Daily Summary** | Yes (native STT/TTS) | Yes (Web Speech API) | Browser-dependent voice support |
| **Notifications** | In-app + FCM Push | In-app feed & badge | FCM background push is Android-only |
| **Profile, DiceBear Avatar Customizer & Settings** | Yes | Yes | Light / Dark / System theme synced |

---

## 6. API Integration Documentation

Centralized Axios clients in `src/services/api.ts`:
- `apiClient` (`30s` timeout), `importApiClient` (`60s` timeout), `aiApiClient` (`75s` timeout).
- Automatically injects `Authorization: Bearer <token>`, removes `Content-Type` for `FormData` multipart uploads, and handles global `401` session expiration.

Modular services (`src/services/`):
- `authService.ts`: `auth/login.php`, `signup.php`, `logout.php`, `profile.php`, `update_profile.php`, `update_shop.php`, `update_avatar.php`, `remove_avatar.php`, `forgot_password.php`, `reset_password.php`, `delete_account.php`
- `dashboardService.ts`: `dashboard/summary.php`
- `inventoryService.ts`: `inventory/get_products.php`, `get_product_detail.php`, `add_product.php`, `update_product.php`, `delete_product.php`, `export_products.php`, `import_inventory.php`
- `importService.ts`: `import/upload.php`, `preview.php`, `validate.php`, `execute.php`, `get_history.php`
- `salesService.ts`: `sales/preview_offers.php`, `create.php`, `list.php`, `summary.php`, `product_history.php`, `import.php`
- `offersService.ts`: `offers/list.php`, `end.php`
- `reorderService.ts`: `reorder/list.php`, `create_order.php`, `orders.php`, `receive.php`, `cancel.php`, `delete.php`
- `insightsService.ts`: `insights/slow_moving.php`, `product_pairs.php`, `respond.php`, `history.php`
- `settingsService.ts`: `settings/get.php`, `update.php`, `reset_defaults.php`, `change_password.php`
- `notificationService.ts`: `notifications/list.php`, `unread_count.php`, `mark_read.php`, `mark_all_read.php`, `dismiss.php`
- `aiService.ts`: `ai/chat.php`, `explain.php`, `daily_summary.php`

---

## 7. Database Integration Overview

The web app connects through the PHP backend to the `stocksense` MySQL database (`19+` tables):
- **Accounts & Settings**: `owner_account`, `tokens`, `user_settings`
- **Inventory & Imports**: `products`, `import_history`, `import_mappings`
- **Sales & Bundles**: `sales`, `sales_items`, `bundle_offers`
- **Reorder & Insights**: `purchase_orders`, `purchase_order_items`, `recommendation_responses`
- **Notifications, AI & Security**: `notification_states`, `device_tokens`, `push_log`, `ai_usage`, `ai_cache`, `intent_misses`, `login_attempts`, `rate_limits`, `digest_log`

---

## 8. AI, SLM and Retrieval Details

- **Model**: Local **Ollama** (`qwen2.5:7b`, configured in `StockSense_backend/config/ai.php`) handles all shop-data queries. Gemini (`gemini-3.5-flash-lite`) is configured only as `general_provider` for non-shop general queries (`allow_cloud_for_shop_data = false`). Private keys remain on the server (`C:\xampp\StockSense_private\gemini.json`).
- **Retrieval Pipeline (SQL Tool Calling, No Vector RAG)**: The backend uses `IntentEngine`, `AdvisorEngine`, and `AiTools` to query live MySQL tables scoped to `shop_id`, paired with `ai_cache` (5m chat, 24h explain, 1h daily summary), `ai_usage` rate limits (100/day, 15/min), and a rule-based fallback (`AiEngine::executeRuleBasedFallback`) if the local SLM is unavailable.

---

## 9. Installation & Execution Instructions

1. Ensure XAMPP Apache and MySQL (`stocksense` database) are running.
2. Navigate to `C:\StockSense_web`:
   ```powershell
   cd C:\StockSense_web
   npm install
   npm run dev
   ```
3. Open `http://localhost:5173` in your browser.

---

## 10. Environment Variable Configuration

Configured in `.env` (template in `.env.example`):
```env
VITE_API_BASE_URL=http://localhost/StockSense_backend
VITE_DICEBEAR_BASE_URL=https://api.dicebear.com/10.x
```
In development (`npm run dev`), Vite proxies `/api/*` requests to `VITE_API_BASE_URL` (configured in `vite.config.ts`) to avoid browser CORS preflight issues.

---

## 11. Production Deployment Instructions

1. Set `VITE_API_BASE_URL` in `.env` (or your hosting environment) to the production HTTPS backend URL (or serve both frontend and `/api` behind the same reverse proxy).
2. Build static assets:
   ```powershell
   npm run build
   ```
3. Serve the generated `dist/` folder with Nginx, Apache, or any static host configured with SPA fallback routing (`/*` -> `index.html`).

---

## 12. Testing and Verification Report

Verified in `C:\StockSense_web`:
- **Static Analysis & Build**: `npm run lint` (`oxlint`: 0 errors, 23 non-blocking style warnings) and `npm run build` (`tsc -b && vite build`: passed, code-split chunks, 0 errors).
- **Dev Server**: Verified `http://localhost:5173/` serving `HTTP 200`.
- **Live Backend & Cross-Platform API Integration** (using temporary test accounts cleaned up via `auth/delete_account.php`):
  - Verified `auth/signup.php`, `auth/login.php`, `auth/profile.php`, `auth/forgot_password.php`, `auth/reset_password.php`, `auth/delete_account.php`.
  - Verified cross-platform sync between Web proxy (`http://localhost:5173/api`) and Android backend path (`http://localhost/StockSense_backend`) for `inventory/add_product.php`, `inventory/get_products.php`, `inventory/update_product.php`, `inventory/get_product_detail.php`, `import/upload.php` + `import/execute.php`, `sales/create.php`, `sales/list.php`, `dashboard/summary.php`, `reorder/list.php`, `offers/list.php`, `settings/get.php`, `notifications/list.php`, `ai/chat.php`, `ai/daily_summary.php`, and `ai/explain.php`.

---

## 13. Known Limitations

- **FCM Push Notifications**: Background push delivery (`register_device.php`) is Android-specific; the web app provides in-app notifications (`notifications/list.php`, `unread_count.php`).
- **Native Android Intents**: Receipt sharing uses browser `Print / Save PDF` (`window.print()`) instead of Android share sheets.
- **Browser Voice APIs**: Voice input (`SpeechRecognition`) and TTS (`speechSynthesis`) in `AiChatPage` depend on browser support.
- **Manual Android Device UI**: Automated `adb` device UI testing was not executed in this environment (`adb` is not installed in PATH).
