import { Navigate, Route, Routes } from "react-router";
import AdminAuthProvider from "../../features/admin/auth/AdminAuthProvider";
import RequireAdmin from "../../features/admin/auth/RequireAdmin";
import AdminLayout from "../../layouts/AdminLayout";
import AdminDashboardPage from "./AdminDashboardPage";
import AdminLoginPage from "./AdminLoginPage";
import ForgotPasswordPage from "./ForgotPasswordPage";
import ResetPasswordPage from "./ResetPasswordPage";
import CategoriesPage from "./categories/CategoriesPage";
import CustomerDetailPage from "./customers/CustomerDetailPage";
import CustomersListPage from "./customers/CustomersListPage";
import DeliveryPage from "./delivery/DeliveryPage";
import InventoryPage from "./inventory/InventoryPage";
import SizeStockPage from "./inventory/SizeStockPage";
import InvoicePage from "./orders/InvoicePage";
import OrderDetailPage from "./orders/OrderDetailPage";
import OrdersListPage from "./orders/OrdersListPage";
import PackingSlipPage from "./orders/PackingSlipPage";
import ProductFormPage from "./products/ProductFormPage";
import ProductsListPage from "./products/ProductsListPage";
import RefundDetailPage from "./refunds/RefundDetailPage";
import RefundsListPage from "./refunds/RefundsListPage";
import ReviewsPage from "./reviews/ReviewsPage";
import SettingsPage from "./settings/SettingsPage";
import PromotionFormPage from "./promotions/PromotionFormPage";
import PromotionsListPage from "./promotions/PromotionsListPage";
import PolicyPageEditPage from "./policies/PolicyPageEditPage";
import PolicyPagesPage from "./policies/PolicyPagesPage";
import NotificationsPage from "./notifications/NotificationsPage";
import ReportsPage from "./reports/ReportsPage";
import CertificatesListPage from "./certificates/CertificatesListPage";
import CertificateFormPage from "./certificates/CertificateFormPage";
import NewOrderPage from "./orders/NewOrderPage";
import CodPendingPage from "./cod/CodPendingPage";
import AuditLogPage from "./audit/AuditLogPage";
import PostexPage from "./postex/PostexPage";

// Paths here are relative to /admin
export default function AdminApp() {
  return (
    <AdminAuthProvider>
      <Routes>
        <Route path="login" element={<AdminLoginPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />

        <Route element={<RequireAdmin />}>
          {/* Print pages: logged in, but without the sidebar */}
          <Route path="orders/:orderNumber/invoice" element={<InvoicePage />} />
          <Route
            path="orders/:orderNumber/packing-slip"
            element={<PackingSlipPage />}
          />

          <Route element={<AdminLayout />}>
            <Route index element={<AdminDashboardPage />} />

            {/* Orders */}
            <Route path="orders" element={<OrdersListPage />} />
            <Route path="orders/new" element={<NewOrderPage />} />
            <Route path="cod" element={<CodPendingPage />} />
            <Route path="audit" element={<AuditLogPage />} />
            <Route path="postex" element={<PostexPage />} />
            <Route path="orders/:orderNumber" element={<OrderDetailPage />} />
            {/* Customers */}
            <Route path="customers" element={<CustomersListPage />} />
            <Route path="customers/:phone" element={<CustomerDetailPage />} />
            {/* Refunds */}
            <Route path="refunds" element={<RefundsListPage />} />
            <Route path="refunds/:refundId" element={<RefundDetailPage />} />
            {/* Reviews */}
            <Route path="reviews" element={<ReviewsPage />} />
            {/* Products */}
            <Route path="products" element={<ProductsListPage />} />
            <Route path="products/new" element={<ProductFormPage />} />
            <Route path="products/:productId" element={<ProductFormPage />} />
            {/* Promotions */}
            <Route path="promotions" element={<PromotionsListPage />} />
            <Route path="promotions/new" element={<PromotionFormPage />} />
            <Route
              path="promotions/:promotionId"
              element={<PromotionFormPage />}
            />
            {/* Categories */}
            <Route path="categories" element={<CategoriesPage />} />
            {/* Certificates */}
            <Route path="certificates/new" element={<CertificateFormPage />} />
            <Route
              path="certificates/:certificateId"
              element={<CertificateFormPage />}
            />
            <Route path="certificates" element={<CertificatesListPage />} />
            {/* Inventory */}
            <Route path="inventory" element={<InventoryPage />} />
            <Route
              path="inventory/:productId/:variantId"
              element={<SizeStockPage />}
            />
            {/* Delivery */}
            <Route path="delivery" element={<DeliveryPage />} />
            {/* Reports */}
            <Route path="reports" element={<ReportsPage />} />
            <Route path="reports/:report" element={<ReportsPage />} />
            {/* Settings */}
            <Route path="settings" element={<SettingsPage />} />
            {/* Policy pages */}
            <Route path="pages" element={<PolicyPagesPage />} />
            <Route path="pages/:slug" element={<PolicyPageEditPage />} />
            {/* Notifications */}
            <Route path="notifications" element={<NotificationsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </AdminAuthProvider>
  );
}
