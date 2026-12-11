import "@/styles/global.scss";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "./App.tsx";
import { AppKernelProvider } from "./app/ApplicationKernelContext";
import { buildKernel } from "./app/compositionRoot";
import { DemoHost } from "./figma/demo/DemoHost.tsx";

const root = createRoot(document.getElementById("root")!);

if (window.parent === window) {
  root.render(
    <StrictMode>
      <DemoHost />
    </StrictMode>
  );
} else {
  const kernel = buildKernel();
  root.render(
    <StrictMode>
      <AppKernelProvider kernel={kernel}>
        <App />
      </AppKernelProvider>
    </StrictMode>
  );
}
