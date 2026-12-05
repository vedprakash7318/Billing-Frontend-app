import React from 'react';
import { Routes, Route, Navigate, useParams } from 'react-router-dom';
import AdminLogin from './pages/AdminLogin';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import ProductForm from './pages/ProductForm';
import Categories from './pages/Categories';
import CategoryForm from './pages/CategoryForm';
import StoreProfile from './pages/StoreProfile';
import Billing from './pages/Billing';
import Checkout from './pages/Checkout';
import BillSettings from './pages/BillSettings';
import Invoices from './pages/Invoices';
import Employees from './pages/Employees';
import EmployeeDetail from './pages/EmployeeDetail';
import EmployeeForm from './pages/EmployeeForm';
import PaymentModes from './pages/PaymentModes';
import PublicReceipt from './pages/PublicReceipt';
import SubscriptionPlans from './pages/SubscriptionPlans';
import HelpSupport from './pages/HelpSupport';
import ScrollToTop from './components/ScrollToTop';

function ProtectedRoute({ children }) {
  const token = localStorage.getItem('client_admin_token');
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function AdminOnlyRoute({ children }) {
  const token = localStorage.getItem('client_admin_token');
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  try {
    const user = JSON.parse(localStorage.getItem('client_admin_user') || '{}');
    if (user?.role === 'STAFF') {
      return <Navigate to="/" replace />;
    }
  } catch {
    return <Navigate to="/" replace />;
  }
  return children;
}

function PublicBillRoute() {
  const { id } = useParams();
  if (id && (/^\d+$/.test(id) || /^[a-f0-9]{24}$/i.test(id))) {
    return <PublicReceipt />;
  }
  return <Navigate to="/" replace />;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
      <Route path="/login" element={<AdminLogin />} />
      <Route path="/receipt/:id" element={<PublicReceipt />} />

      {/* Protected Mobile App Routes */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/billing"
        element={
          <ProtectedRoute>
            <Billing />
          </ProtectedRoute>
        }
      />
      <Route
        path="/billing/checkout"
        element={
          <ProtectedRoute>
            <Checkout />
          </ProtectedRoute>
        }
      />
      <Route
        path="/invoices"
        element={
          <ProtectedRoute>
            <Invoices />
          </ProtectedRoute>
        }
      />
      <Route
        path="/bill-settings"
        element={
          <AdminOnlyRoute>
            <BillSettings />
          </AdminOnlyRoute>
        }
      />
      <Route
        path="/payment-modes"
        element={
          <AdminOnlyRoute>
            <PaymentModes />
          </AdminOnlyRoute>
        }
      />
      <Route
        path="/employees"
        element={
          <AdminOnlyRoute>
            <Employees />
          </AdminOnlyRoute>
        }
      />
      <Route
        path="/employees/new"
        element={
          <AdminOnlyRoute>
            <EmployeeForm />
          </AdminOnlyRoute>
        }
      />
      <Route
        path="/employees/:id"
        element={
          <AdminOnlyRoute>
            <EmployeeDetail />
          </AdminOnlyRoute>
        }
      />
      <Route
        path="/employees/:id/edit"
        element={
          <AdminOnlyRoute>
            <EmployeeForm />
          </AdminOnlyRoute>
        }
      />
      <Route
        path="/products"
        element={
          <ProtectedRoute>
            <Products />
          </ProtectedRoute>
        }
      />
      <Route
        path="/products/new"
        element={
          <ProtectedRoute>
            <ProductForm />
          </ProtectedRoute>
        }
      />
      <Route
        path="/products/:id/edit"
        element={
          <ProtectedRoute>
            <ProductForm />
          </ProtectedRoute>
        }
      />
      <Route
        path="/categories"
        element={
          <ProtectedRoute>
            <Categories />
          </ProtectedRoute>
        }
      />
      <Route
        path="/categories/new"
        element={
          <ProtectedRoute>
            <CategoryForm />
          </ProtectedRoute>
        }
      />
      <Route
        path="/categories/:id/edit"
        element={
          <ProtectedRoute>
            <CategoryForm />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <StoreProfile />
          </ProtectedRoute>
        }
      />
      <Route
        path="/subscription"
        element={
          <AdminOnlyRoute>
            <SubscriptionPlans />
          </AdminOnlyRoute>
        }
      />
      <Route
        path="/help"
        element={
          <ProtectedRoute>
            <HelpSupport />
          </ProtectedRoute>
        }
      />

      {/* Public Short Bill URL (e.g. /101 or /<objectId>) & Fallback */}
      <Route path="/:id" element={<PublicBillRoute />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  );
}
