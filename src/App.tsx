import { Routes, Route, MemoryRouter } from "react-router";
import StartScreen from "./ui/components/screens/start/StartScreen";
import EditorPage from "./ui/components/screens/EditorPageScreen";
import AssetLibraryScreen from "./ui/components/screens/AssetLibraryScreen";
import { useEffect } from "react";
import { useSessionStore } from "./store/sessionStore";
import { ImportScreen } from "./ui/components/screens/import/ImportScreen";
import { Alert } from "./ui/components/templates/alert/Alert";
import { routes } from "./types/pages";

function App() {
  const colorTheme = useSessionStore((s) => s.colorTheme);
  const windowSize = useSessionStore((s) => s.windowSize);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", colorTheme);
    document.documentElement.setAttribute("data-window-size", windowSize);
  }, [colorTheme, windowSize]);

  return (
    <>
      <MemoryRouter>
        <Routes>
          <Route index element={<StartScreen />} />
          <Route path={routes.library} element={<AssetLibraryScreen />} />
          <Route
            path={routes.loadLocal}
            element={<ImportScreen type="Local" />}
          />
          <Route
            path={routes.loadFigma}
            element={<ImportScreen type="Figma" />}
          />
          <Route path={routes.editor} element={<EditorPage />} />
        </Routes>
      </MemoryRouter>
      <Alert />
    </>
  );
}

export default App;
