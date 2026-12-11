import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import { LoadingState } from './components/ui';
import LoginPage from './pages/LoginPage';

// lazy(): each page is downloaded only when it is first visited,
// so the login screen loads fast (charts and Excel code come later).
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const AssetsPage = lazy(() => import('./pages/AssetsPage'));
const AssetDetailsPage = lazy(() => import('./pages/AssetDetailsPage'));
const EmployeesPage = lazy(() => import('./pages/EmployeesPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

/** Wrap a lazy page so a spinner shows while its code downloads */
const page = (Component) => (
  <Suspense fallback={<LoadingState />}>
    <Component />
  </Suspense>
);

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            {/* Every page inside here needs login and shares the sidebar layout */}
            <Route
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={page(DashboardPage)} />
              <Route path="assets" element={page(AssetsPage)} />
              <Route path="assets/:id" element={page(AssetDetailsPage)} />
              <Route path="employees" element={page(EmployeesPage)} />
              <Route path="reports" element={page(ReportsPage)} />
              <Route path="*" element={page(NotFoundPage)} />
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
