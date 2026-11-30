import { lazy, Suspense } from "react";
import { Navigate } from "react-router-dom";
import { Spinner } from "@/components/ui/Spinner";
const SignUpPage=lazy(()=>import("@/features/auth/pages/SignUpPage").then(m=>({default:m.SignUpPage})));
export function PublicSignupRoute(){return import.meta.env.VITE_ALLOW_PUBLIC_SIGNUP!=="false"?<Suspense fallback={<Spinner label="Cargando página"/>}><SignUpPage/></Suspense>:<Navigate to="/login" replace/>;}
