import { createBrowserRouter } from 'react-router';
import StoreLayout from './layouts/StoreLayout';
import HomePage from './pages/storefront/HomePage';
import ProductListingPage from './pages/storefront/ProductListingPage';
import ProductPage from './pages/storefront/ProductPage';
import CartPage from './pages/storefront/CartPage';
import CheckoutPage from './pages/storefront/CheckoutPage';
import OrderConfirmedPage from './pages/storefront/OrderConfirmedPage';
import TrackOrderPage from './pages/storefront/TrackOrderPage';
import ReviewPage from './pages/storefront/ReviewPage';
import PolicyPage from './pages/storefront/PolicyPage';
import NotFoundPage from './pages/storefront/NotFoundPage';
import { LazyAdminApp } from './pages/admin/LazyAdmin';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <StoreLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'shop', element: <ProductListingPage mode="all" /> },
      { path: 'category/:slug', element: <ProductListingPage key="category" mode="category" /> },
      { path: 'search', element: <ProductListingPage mode="search" /> },
      { path: 'products/:slug', element: <ProductPage /> },
      { path: 'cart', element: <CartPage /> },
      { path: 'checkout', element: <CheckoutPage /> },
      { path: 'order/placed', element: <OrderConfirmedPage /> },
      { path: 'track-order', element: <TrackOrderPage /> },
      { path: 'review', element: <ReviewPage /> },
      { path: 'policies/:slug', element: <PolicyPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    // "/*" lets AdminApp handle everything under /admin with its own <Routes>
    path: '/admin/*',
    element: <LazyAdminApp />,
  },
]);
