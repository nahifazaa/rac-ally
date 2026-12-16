import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { GoldOrnamentalRule } from './components/ArchMotifs';
import { AppProvider, useApp } from './context/AppContext';
import { AdminPortalPage } from './pages/AdminPortalPage';
import { CommonsPage } from './pages/CommonsPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { SupportPage } from './pages/SupportPage';
import { VaultPage } from './pages/VaultPage';
import { WelfareOfficerPage } from './pages/WelfareOfficerPage';
import { getDefaultWorkspaceForRoles } from './utils/workflows';

const SessionLoadingScreen: React.FC = () => (
  <div className="flex min-h-screen flex-col items-center justify-center bg-white px-6 text-center">
    <p lang="ar" dir="rtl" className="font-serif text-xl text-[#94701E]">
      أهلاً وسهلاً
    </p>
    <p className="mt-2 font-serif text-2xl font-semibold text-[#102340]">RAC Ally</p>
    <GoldOrnamentalRule className="my-4 w-48 max-w-full" />
    <p className="text-xs tracking-wide text-[#697586]">Verifying institutional session…</p>
  </div>
);

const ProtectedShellRoute: React.FC<{
  loginPath?: '/login' | '/admin-login';
  children: React.ReactNode;
}> = ({ loginPath = '/login', children }) => {
  const { currentUser, isPasswordRecovery } = useApp();

  if (!currentUser || isPasswordRecovery) {
    return <Navigate to={loginPath} replace />;
  }

  return <AppShell>{children}</AppShell>;
};

const HomeOrRoleWorkspaceRoute: React.FC = () => {
  const { currentUser, isPasswordRecovery } = useApp();

  if (!currentUser || isPasswordRecovery) {
    return <Navigate to="/login" replace />;
  }

  const targetWorkspace = getDefaultWorkspaceForRoles(currentUser.roles);
  if (targetWorkspace !== '/') {
    return <Navigate to={targetWorkspace} replace />;
  }

  return (
    <AppShell>
      <HomePage />
    </AppShell>
  );
};

const ProtectedPrivilegedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, isPasswordRecovery } = useApp();

  if (!currentUser || isPasswordRecovery) {
    return <Navigate to="/admin-login" replace />;
  }

  return <>{children}</>;
};

const AppRoutes: React.FC = () => {
  const { loading, currentUser, isPasswordRecovery } = useApp();

  if (loading) {
    return <SessionLoadingScreen />;
  }

  const defaultRoute =
    currentUser && !isPasswordRecovery
      ? getDefaultWorkspaceForRoles(currentUser.roles)
      : '/login';

  return (
    <Routes>
      {/* Standalone unauthenticated entry pages */}
      <Route path="/login" element={<LoginPage portal="campus" />} />
      <Route path="/admin-login" element={<LoginPage portal="admin" />} />

      {/* Home routes students/faculty to HomePage and restores admins/welfare officers directly to their workspaces */}
      <Route path="/" element={<HomeOrRoleWorkspaceRoute />} />

      {/* Protected primary campus workspaces */}
      <Route
        path="/vault"
        element={
          <ProtectedShellRoute>
            <VaultPage />
          </ProtectedShellRoute>
        }
      />
      <Route
        path="/commons"
        element={
          <ProtectedShellRoute>
            <CommonsPage />
          </ProtectedShellRoute>
        }
      />
      <Route
        path="/support"
        element={
          <ProtectedShellRoute>
            <SupportPage />
          </ProtectedShellRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedShellRoute>
            <ProfilePage />
          </ProtectedShellRoute>
        }
      />

      {/* Dedicated Administration & Welfare Workspaces (isolated from student bottom nav) */}
      <Route
        path="/admin"
        element={
          <ProtectedPrivilegedRoute>
            <AdminPortalPage />
          </ProtectedPrivilegedRoute>
        }
      />
      <Route
        path="/admin/:section"
        element={
          <ProtectedPrivilegedRoute>
            <AdminPortalPage />
          </ProtectedPrivilegedRoute>
        }
      />
      <Route
        path="/welfare"
        element={
          <ProtectedPrivilegedRoute>
            <WelfareOfficerPage />
          </ProtectedPrivilegedRoute>
        }
      />
      <Route
        path="/welfare/cases/:caseId"
        element={
          <ProtectedPrivilegedRoute>
            <WelfareOfficerPage />
          </ProtectedPrivilegedRoute>
        }
      />
      <Route
        path="/welfare/:section"
        element={
          <ProtectedPrivilegedRoute>
            <WelfareOfficerPage />
          </ProtectedPrivilegedRoute>
        }
      />
      <Route path="*" element={<Navigate to={defaultRoute} replace />} />
    </Routes>
  );
};

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}
