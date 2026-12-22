import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { allNav } from "@/app/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { Spinner } from "@/components/ui/Spinner";
import { ConfigMissingScreen } from "@/features/auth/ConfigMissingScreen";
import { ProtectedRoute } from "@/features/auth/ProtectedRoute";
import { PublicOnlyRoute } from "@/features/auth/PublicOnlyRoute";
import { PublicSignupRoute } from "@/features/auth/PublicSignupRoute";
import { isSupabaseConfigured } from "@/lib/supabase";

const DashboardPage = lazy(() => import("@/features/dashboard/DashboardPage").then(module => ({ default: module.DashboardPage })));
const InboxPage = lazy(() => import("@/features/inbox/pages/InboxPage").then(module => ({ default: module.InboxPage })));
const TasksPage = lazy(() => import("@/features/tasks/pages/TasksPage").then(module => ({ default: module.TasksPage })));
const CalendarPage = lazy(() => import("@/features/calendar/CalendarPage").then(module => ({ default: module.CalendarPage })));
const GoalsPage = lazy(() => import("@/features/goals/GoalsPage").then(module => ({ default: module.GoalsPage })));
const PlaceholderPage = lazy(() => import("@/pages/PlaceholderPage").then(module => ({ default: module.PlaceholderPage })));
const LoginPage = lazy(() => import("@/features/auth/pages/LoginPage").then(module => ({ default: module.LoginPage })));
const ForgotPasswordPage = lazy(() => import("@/features/auth/pages/ForgotPasswordPage").then(module => ({ default: module.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import("@/features/auth/pages/ResetPasswordPage").then(module => ({ default: module.ResetPasswordPage })));
const AuthCallbackPage = lazy(() => import("@/features/auth/pages/AuthCallbackPage").then(module => ({ default: module.AuthCallbackPage })));

export function App() {
  if (!isSupabaseConfigured) return <ConfigMissingScreen />;

  return (
    <Suspense fallback={<Spinner label="Cargando página" />}>
      <Routes>
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/recuperar" element={<ForgotPasswordPage />} />
          <Route path="/registro" element={<PublicSignupRoute />} />
        </Route>
        <Route path="/restablecer" element={<ResetPasswordPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route index element={<DashboardPage />} />
            {allNav
              .filter(item => item.path !== "/" && item.path !== "/bandeja" && item.path !== "/tareas" && item.path !== "/calendario" && item.path !== "/objetivos")
              .map(item => <Route key={item.path} path={item.path.slice(1)} element={<PlaceholderPage item={item} />} />)}
            <Route path="tareas" element={<TasksPage />} />
            <Route path="calendario" element={<CalendarPage />} />
            <Route path="objetivos" element={<GoalsPage />} />
            <Route path="bandeja" element={<InboxPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
