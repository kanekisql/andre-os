import { z } from "zod";
const email = z.string().trim().toLowerCase().email("Ingresa un correo válido.");
const password = z.string().min(8, "Usa al menos 8 caracteres.").max(72, "Usa como máximo 72 caracteres.");
export const loginSchema = z.object({ email, password: z.string().min(1, "Ingresa tu contraseña.") });
export const signUpSchema = z.object({ displayName: z.string().trim().min(1, "Ingresa tu nombre.").max(80, "Usa como máximo 80 caracteres."), email, password, confirmPassword: z.string() }).refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Las contraseñas no coinciden." });
export const resetPasswordSchema = z.object({ password, confirmPassword: z.string() }).refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Las contraseñas no coinciden." });
export const forgotPasswordSchema = z.object({ email });
export type LoginValues = z.infer<typeof loginSchema>;
export type SignUpValues = z.infer<typeof signUpSchema>;
