import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { AppDialogProvider } from "./components/Management/Modal/AppDialogProvider";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AppDialogProvider>
      <App />
    </AppDialogProvider>
  </React.StrictMode>,
);

// Register service worker to make the app installable (PWA) on supported browsers
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => console.log("Service worker registered:", reg.scope))
      .catch((err) => console.warn("SW registration failed:", err));
  });
}
