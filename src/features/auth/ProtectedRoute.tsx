import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/features/auth/useAuth";
import { Spinner } from "@/components/ui/Spinner";
export function ProtectedRoute() { const { status } = useAuth(); const location = useLocation(); if (status === "loading") return <Spinner label="Cargando sesión" />; if (status === "unauthenticated") return <Navigate to="/login" state={{ from: location }} replace />; return <Outlet />; }
