import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { SkeletonCard, SkeletonTable } from '../components'
import { AuthLayout } from '../layouts/AuthLayout'
import { MainLayout } from '../layouts/MainLayout'
import { ProtectedRoute } from './ProtectedRoute'
import { PublicOnlyRoute } from './PublicOnlyRoute'

const OnboardingPage = lazy(() => import('../pages/auth/OnboardingPage').then((m) => ({ default: m.OnboardingPage })))
const LoginPage = lazy(() => import('../pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })))
const SignUpPage = lazy(() => import('../pages/auth/SignUpPage').then((m) => ({ default: m.SignUpPage })))
const ForgotPasswordPage = lazy(() =>
  import('../pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
)
const DeleteAccountPage = lazy(() =>
  import('../pages/auth/DeleteAccountPage').then((m) => ({ default: m.DeleteAccountPage }))
)

const DashboardPage = lazy(() => import('../pages/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const InventoryPage = lazy(() =>
  import('../pages/inventory/InventoryPage').then((m) => ({ default: m.InventoryPage }))
)
const ProductDetailPage = lazy(() =>
  import('../pages/inventory/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
)
const ProductFormPage = lazy(() =>
  import('../pages/inventory/ProductFormPage').then((m) => ({ default: m.ProductFormPage }))
)
const ImportInventoryPage = lazy(() =>
  import('../pages/inventory/ImportInventoryPage').then((m) => ({ default: m.ImportInventoryPage }))
)
const ExpiryPlanPage = lazy(() =>
  import('../pages/inventory/ExpiryPlanPage').then((m) => ({ default: m.ExpiryPlanPage }))
)

const SalesAnalyticsPage = lazy(() =>
  import('../pages/sales/SalesAnalyticsPage').then((m) => ({ default: m.SalesAnalyticsPage }))
)
const RecordSalePage = lazy(() =>
  import('../pages/sales/RecordSalePage').then((m) => ({ default: m.RecordSalePage }))
)
const AddProductToBillPage = lazy(() =>
  import('../pages/sales/AddProductToBillPage').then((m) => ({ default: m.AddProductToBillPage }))
)

const InsightsHubPage = lazy(() =>
  import('../pages/insights/InsightsHubPage').then((m) => ({ default: m.InsightsHubPage }))
)
const SlowMovingPage = lazy(() =>
  import('../pages/insights/SlowMovingPage').then((m) => ({ default: m.SlowMovingPage }))
)
const ProductPairsPage = lazy(() =>
  import('../pages/insights/ProductPairsPage').then((m) => ({ default: m.ProductPairsPage }))
)
const OffersPage = lazy(() => import('../pages/offers/OffersPage').then((m) => ({ default: m.OffersPage })))
const ReorderPage = lazy(() => import('../pages/orders/ReorderPage').then((m) => ({ default: m.ReorderPage })))
const PurchaseOrdersPage = lazy(() =>
  import('../pages/orders/PurchaseOrdersPage').then((m) => ({ default: m.PurchaseOrdersPage }))
)
const OrderDetailPage = lazy(() =>
  import('../pages/orders/OrderDetailPage').then((m) => ({ default: m.OrderDetailPage }))
)

const AiChatPage = lazy(() => import('../pages/ai/AiChatPage').then((m) => ({ default: m.AiChatPage })))
const NotificationsPage = lazy(() =>
  import('../pages/notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
)
const ProfilePage = lazy(() => import('../pages/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })))
const AvatarCustomizerPage = lazy(() =>
  import('../pages/profile/AvatarCustomizerPage').then((m) => ({ default: m.AvatarCustomizerPage }))
)
const SettingsPage = lazy(() => import('../pages/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })))
const StaffPage = lazy(() => import('../pages/staff/StaffPage').then((m) => ({ default: m.StaffPage })))
const StaffHomePage = lazy(() =>
  import('../pages/staff/StaffHomePage').then((m) => ({ default: m.StaffHomePage }))
)
const HelpSupportPage = lazy(() =>
  import('../pages/help/HelpSupportPage').then((m) => ({ default: m.HelpSupportPage }))
)

function RouteFallback() {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <SkeletonCard />
        <SkeletonCard />
      </div>
      <SkeletonTable rows={4} />
    </div>
  )
}

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* Public Auth & Onboarding Routes */}
          <Route element={<PublicOnlyRoute />}>
            <Route element={<AuthLayout />}>
              <Route path="/onboarding" element={<OnboardingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignUpPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            </Route>
          </Route>

          {/* Shared Owner + Staff Routes */}
          <Route element={<ProtectedRoute allowedRoles={['Owner', 'Staff']} />}>
            <Route element={<MainLayout />}>
              <Route path="/home" element={<StaffHomePage />} />

              {/* Inventory (read-only for staff) */}
              <Route path="/inventory" element={<InventoryPage />} />
              <Route path="/inventory/:id" element={<ProductDetailPage />} />

              {/* Sales, POS & Bills */}
              <Route path="/sales" element={<SalesAnalyticsPage />} />
              <Route path="/sales/record" element={<RecordSalePage />} />
              <Route path="/sales/add-product" element={<AddProductToBillPage />} />

              {/* Orders / Receive Stock */}
              <Route path="/orders" element={<PurchaseOrdersPage />} />
              <Route path="/orders/:id" element={<OrderDetailPage />} />
            </Route>
          </Route>

          {/* Owner-Only Routes */}
          <Route element={<ProtectedRoute allowedRoles={['Owner']} />}>
            <Route element={<MainLayout />}>
              <Route path="/" element={<DashboardPage />} />

              {/* Inventory mutations & bulk import */}
              <Route path="/inventory/add" element={<ProductFormPage />} />
              <Route path="/inventory/import" element={<ImportInventoryPage />} />
              <Route path="/inventory/expiry-plan" element={<ExpiryPlanPage />} />
              <Route path="/inventory/:id/edit" element={<ProductFormPage />} />

              {/* Insights, Reorder & Bundle Offers */}
              <Route path="/insights" element={<InsightsHubPage />} />
              <Route path="/insights/reorder" element={<ReorderPage />} />
              <Route path="/insights/slow-moving" element={<SlowMovingPage />} />
              <Route path="/insights/pairs" element={<ProductPairsPage />} />
              <Route path="/offers" element={<OffersPage />} />

              {/* AI, Notifications, Staff, Profile & Settings */}
              <Route path="/ai-chat" element={<AiChatPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/staff" element={<StaffPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/profile/avatar" element={<AvatarCustomizerPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/help" element={<HelpSupportPage />} />
              <Route path="/delete-account" element={<DeleteAccountPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
