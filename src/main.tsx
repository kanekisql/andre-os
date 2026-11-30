import { StrictMode } from "react";
import "@/features/auth/authCallback";
import { createRoot } from "react-dom/client";
import "./index.css";
import { App } from "@/app/App";
import { AppProviders } from "@/app/providers";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("No se encontró el elemento #root en index.html");
}

createRoot(rootElement).render(
  <StrictMode>
    <AppProviders>
      <App />
    </AppProviders>
  </StrictMode>,
);
