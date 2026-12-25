import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';

import PublicLayout from './layouts/PublicLayout';
import AppLayout from './layouts/AppLayout';

import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardHomePage from './pages/DashboardHomePage';
import JobsPage from './pages/JobsPage';
import NewJobPage from './pages/NewJobPage';

const SettingsPage = () => (
  <section style={{ padding: '24px', color: '#f5f1ff' }}>
    <h1>Page not found</h1>
  </section>
);

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public landing page */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
          </Route>

          {/* Standalone auth pages */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Standalone upload page (TopNavOnly, no left sidebar) */}
          <Route
            path="/jobs/new"
            element={
              <ProtectedRoute>
                <NewJobPage />
              </ProtectedRoute>
            }
          />

          {/* Protected workspace with AppLayout */}
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/jobs" element={<DashboardHomePage />} />
            <Route path="/jobs/projects" element={<JobsPage />} />
            <Route path="/jobs/:id" element={<JobsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}