import { lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router";
import Skeleton from "../../components/ui/Skeleton";
import AdminAuthProvider from "../../features/admin/auth/AdminAuthProvider";
import RequireAdmin from "../../features/admin/auth/RequireAdmin";
import AdminLayout from "../../layouts/AdminLayout";
import AdminLoginPage from "./AdminLoginPage";
import ForgotPasswordPage from "./ForgotPasswordPage";
import ResetPasswordPage from "./ResetPasswordPage";
import Toaster from "../../components/ui/Toaster";
const HomePageContentPage = lazy(() => import("./storefront/HomePageContentPage"));

// Each section is loaded only when it is first opened, so the admin starts faster.
const AdminDashboardPage = lazy(() => import("./AdminDashboardPage"));
const CategoriesPage = lazy(() => import("./categories/CategoriesPage"));
const CustomerDetailPage = lazy(() => import("./customers/CustomerDetailPage"));
const CustomersListPage = lazy(() => import("./customers/CustomersListPage"));
const DeliveryPage = lazy(() => import("./delivery/DeliveryPage"));
const InventoryPage = lazy(() => import("./inventory/InventoryPage"));
const SizeStockPage = lazy(() => import("./inventory/SizeStockPage"));
const InvoicePage = lazy(() => import("./orders/InvoicePage"));
const OrderDetailPage = lazy(() => import("./orders/OrderDetailPage"));
const OrdersListPage = lazy(() => import("./orders/OrdersListPage"));
const PackingSlipPage = lazy(() => import("./orders/PackingSlipPage"));
const ProductFormPage = lazy(() => import("./products/ProductFormPage"));
const ProductsListPage = lazy(() => import("./products/ProductsListPage"));
const RefundDetailPage = lazy(() => import("./refunds/RefundDetailPage"));
const RefundsListPage = lazy(() => import("./refunds/RefundsListPage"));
const ReviewsPage = lazy(() => import("./reviews/ReviewsPage"));
const SettingsPage = lazy(() => import("./settings/SettingsPage"));
const PromotionFormPage = lazy(() => import("./promotions/PromotionFormPage"));
const PromotionsListPage = lazy(
  () => import("./promotions/PromotionsListPage"),
);
const PolicyPageEditPage = lazy(() => import("./policies/PolicyPageEditPage"));
const PolicyPagesPage = lazy(() => import("./policies/PolicyPagesPage"));
const NotificationsPage = lazy(
  () => import("./notifications/NotificationsPage"),
);
const ReportsPage = lazy(() => import("./reports/ReportsPage"));
const CertificatesListPage = lazy(
  () => import("./certificates/CertificatesListPage"),
);
const CertificateFormPage = lazy(
  () => import("./certificates/CertificateFormPage"),
);
const NewOrderPage = lazy(() => import("./orders/NewOrderPage"));
const CodPendingPage = lazy(() => import("./cod/CodPendingPage"));
const AuditLogPage = lazy(() => import("./audit/AuditLogPage"));
const PostexPage = lazy(() => import("./postex/PostexPage"));

// Shown for the moment a section's code is loading
function PageLoading() {
  return (
    <div
      className="mx-auto max-w-6xl space-y-4"
      role="status"
      aria-label="Loading"
    >
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

// Inside the admin layout, so the sidebar stays while a page loads
function LazyOutlet() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Outlet />
    </Suspense>
  );
}

// Paths here are relative to /admin
export default function AdminApp() {
  return (
    <AdminAuthProvider>
      <Suspense fallback={<PageLoading />}>
        <Routes>
          <Route path="login" element={<AdminLoginPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />

          <Route element={<RequireAdmin />}>
            {/* Print pages: logged in, but without the sidebar */}
            <Route
              path="orders/:orderNumber/invoice"
              element={<InvoicePage />}
            />
            <Route
              path="orders/:orderNumber/packing-slip"
              element={<PackingSlipPage />}
            />

            <Route element={<AdminLayout />}>
              <Route element={<LazyOutlet />}>
                <Route index element={<AdminDashboardPage />} />

                {/* Orders */}
                <Route path="orders" element={<OrdersListPage />} />
                <Route path="orders/new" element={<NewOrderPage />} />
                <Route path="cod" element={<CodPendingPage />} />
                <Route path="audit" element={<AuditLogPage />} />
                <Route path="postex" element={<PostexPage />} />
                <Route
                  path="orders/:orderNumber"
                  element={<OrderDetailPage />}
                />
                {/* Customers */}
                <Route path="customers" element={<CustomersListPage />} />
                <Route
                  path="customers/:phone"
                  element={<CustomerDetailPage />}
                />
                {/* Refunds */}
                <Route path="refunds" element={<RefundsListPage />} />
                <Route
                  path="refunds/:refundId"
                  element={<RefundDetailPage />}
                />
                {/* Reviews */}
                <Route path="reviews" element={<ReviewsPage />} />
                {/* Products */}
                <Route path="products" element={<ProductsListPage />} />
                <Route path="products/new" element={<ProductFormPage />} />
                <Route
                  path="products/:productId"
                  element={<ProductFormPage />}
                />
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
                <Route
                  path="certificates/new"
                  element={<CertificateFormPage />}
                />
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
                <Route path="storefront" element={<HomePageContentPage />} />
                {/* Policy pages */}
                <Route path="pages" element={<PolicyPagesPage />} />
                <Route path="pages/:slug" element={<PolicyPageEditPage />} />
                {/* Notifications */}
                <Route path="notifications" element={<NotificationsPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </Suspense>
      <Toaster />
    </AdminAuthProvider>
  );
}
