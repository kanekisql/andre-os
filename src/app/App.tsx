import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { Spinner } from "@/components/ui/Spinner";
import { allNav } from "@/app/navigation";
import { ProtectedRoute } from "@/features/auth/ProtectedRoute";
import { PublicOnlyRoute } from "@/features/auth/PublicOnlyRoute";
import { ConfigMissingScreen } from "@/features/auth/ConfigMissingScreen";
import { PublicSignupRoute } from "@/features/auth/PublicSignupRoute";
import { isSupabaseConfigured } from "@/lib/supabase";
const DashboardPage=lazy(()=>import("@/features/dashboard/DashboardPage").then(m=>({default:m.DashboardPage})));
const InboxPage=lazy(()=>import("@/features/inbox/pages/InboxPage").then(m=>({default:m.InboxPage})));
const PlaceholderPage=lazy(()=>import("@/pages/PlaceholderPage").then(m=>({default:m.PlaceholderPage})));
const LoginPage=lazy(()=>import("@/features/auth/pages/LoginPage").then(m=>({default:m.LoginPage})));
const ForgotPasswordPage=lazy(()=>import("@/features/auth/pages/ForgotPasswordPage").then(m=>({default:m.ForgotPasswordPage})));
const ResetPasswordPage=lazy(()=>import("@/features/auth/pages/ResetPasswordPage").then(m=>({default:m.ResetPasswordPage})));
const AuthCallbackPage=lazy(()=>import("@/features/auth/pages/AuthCallbackPage").then(m=>({default:m.AuthCallbackPage})));
export function App(){if(!isSupabaseConfigured)return <ConfigMissingScreen/>;return <Suspense fallback={<Spinner label="Cargando página"/>}><Routes><Route path="/auth/callback" element={<AuthCallbackPage/>}/><Route element={<PublicOnlyRoute/>}><Route path="/login" element={<LoginPage/>}/><Route path="/recuperar" element={<ForgotPasswordPage/>}/><Route path="/registro" element={<PublicSignupRoute/>}/></Route><Route path="/restablecer" element={<ResetPasswordPage/>}/><Route element={<ProtectedRoute/>}><Route element={<AppShell/>}><Route index element={<DashboardPage/>}/>{allNav.filter(item=>item.path!=="/"&&item.path!=="/bandeja").map(item=><Route key={item.path} path={item.path.slice(1)} element={<PlaceholderPage item={item}/>}/>)}<Route path="bandeja" element={<InboxPage/>}/><Route path="*" element={<Navigate to="/" replace/>}/></Route></Route></Routes></Suspense>;}
