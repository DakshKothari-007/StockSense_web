import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthLayout } from '../layouts/AuthLayout'
import { MainLayout } from '../layouts/MainLayout'
import { DashboardPage } from '../pages/DashboardPage'
import { AiChatPage } from '../pages/ai/AiChatPage'
import { DeleteAccountPage } from '../pages/auth/DeleteAccountPage'
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage'
import { LoginPage } from '../pages/auth/LoginPage'
import { OnboardingPage } from '../pages/auth/OnboardingPage'
import { SignUpPage } from '../pages/auth/SignUpPage'
import { InsightsHubPage } from '../pages/insights/InsightsHubPage'
import { ProductPairsPage } from '../pages/insights/ProductPairsPage'
import { SlowMovingPage } from '../pages/insights/SlowMovingPage'
import { ImportInventoryPage } from '../pages/inventory/ImportInventoryPage'
import { InventoryPage } from '../pages/inventory/InventoryPage'
import { ProductDetailPage } from '../pages/inventory/ProductDetailPage'
import { ProductFormPage } from '../pages/inventory/ProductFormPage'
import { NotificationsPage } from '../pages/notifications/NotificationsPage'
import { OffersPage } from '../pages/offers/OffersPage'
import { OrderDetailPage } from '../pages/orders/OrderDetailPage'
import { PurchaseOrdersPage } from '../pages/orders/PurchaseOrdersPage'
import { ReorderPage } from '../pages/orders/ReorderPage'
import { AvatarCustomizerPage } from '../pages/profile/AvatarCustomizerPage'
import { ProfilePage } from '../pages/profile/ProfilePage'
import { AddProductToBillPage } from '../pages/sales/AddProductToBillPage'
import { RecordSalePage } from '../pages/sales/RecordSalePage'
import { SalesAnalyticsPage } from '../pages/sales/SalesAnalyticsPage'
import { SettingsPage } from '../pages/settings/SettingsPage'
import { ProtectedRoute } from './ProtectedRoute'
import { PublicOnlyRoute } from './PublicOnlyRoute'

export function AppRoutes() {
  return (
    <BrowserRouter>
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

        {/* Protected Shop Owner Routes */}
        <Route element={<ProtectedRoute allowedRoles={['Owner']} />}>
          <Route element={<MainLayout />}>
            <Route path="/" element={<DashboardPage />} />

            {/* Inventory & Bulk Import */}
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/inventory/add" element={<ProductFormPage />} />
            <Route path="/inventory/import" element={<ImportInventoryPage />} />
            <Route path="/inventory/:id" element={<ProductDetailPage />} />
            <Route path="/inventory/:id/edit" element={<ProductFormPage />} />

            {/* Sales & POS */}
            <Route path="/sales" element={<SalesAnalyticsPage />} />
            <Route path="/sales/record" element={<RecordSalePage />} />
            <Route path="/sales/add-product" element={<AddProductToBillPage />} />

            {/* Insights, Reorder, Orders & Bundle Offers */}
            <Route path="/insights" element={<InsightsHubPage />} />
            <Route path="/insights/reorder" element={<ReorderPage />} />
            <Route path="/insights/slow-moving" element={<SlowMovingPage />} />
            <Route path="/insights/pairs" element={<ProductPairsPage />} />
            <Route path="/offers" element={<OffersPage />} />
            <Route path="/orders" element={<PurchaseOrdersPage />} />
            <Route path="/orders/:id" element={<OrderDetailPage />} />

            {/* AI, Notifications, Profile & Settings */}
            <Route path="/ai-chat" element={<AiChatPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/profile/avatar" element={<AvatarCustomizerPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/delete-account" element={<DeleteAccountPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
