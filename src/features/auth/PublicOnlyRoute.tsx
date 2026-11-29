import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@/features/auth/useAuth";
export function PublicOnlyRoute() { const { status } = useAuth(); if (status === "loading") return <div className="p-8"><span role="status">Cargando sesión…</span></div>; if (status === "authenticated") return <Navigate to="/" replace />; return <Outlet />; }
