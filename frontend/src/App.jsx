import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { BrainCircuit, Menu, Plus } from "lucide-react";

import Sidebar from "./components/Sidebar";
import { SettingsProvider } from "./context/SettingsProvider";
import { useSettings } from "./context/settingsContext";
import Chat from "./pages/Chat";
import Dashboard from "./pages/Dashboard";
import History from "./pages/History";
import KnowledgeLibrary from "./pages/KnowledgeLibrary";
import Settings from "./pages/Settings";

import "./App.css";

function AppShell() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { settings } = useSettings();
  const navigate = useNavigate();
  const location = useLocation();
  const chatInstanceKey = location.state?.resetKey || "chat-default";

  useEffect(() => {
    if (!sidebarOpen) return;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen]);

  return (
    <div className={`app-layout ${settings.compactMode ? "compact-mode" : ""}`}>
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="content-column">
        <header className="mobile-topbar">
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu size={21} />
          </button>

          <div className="mobile-brand">
            <BrainCircuit size={20} />
            <span>Knowly</span>
          </div>

          <button
            type="button"
            className="mobile-new-chat-btn"
            onClick={() =>
              navigate("/chat", { state: { resetKey: Date.now() } })
            }
            aria-label="New chat"
            title="New chat"
          >
            <Plus size={19} />
          </button>
        </header>

        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route
              path="/chat/:conversationId?"
              element={<Chat key={chatInstanceKey} />}
            />
            <Route path="/library" element={<KnowledgeLibrary />} />
            <Route path="/history" element={<History />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function App() {
  return (
    <SettingsProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </SettingsProvider>
  );
}

export default App;
