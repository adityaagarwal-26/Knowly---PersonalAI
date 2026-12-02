import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  BrainCircuit,
  History,
  LayoutDashboard,
  Library,
  MessageSquare,
  Plus,
  Settings,
  X,
} from "lucide-react";

import "./Sidebar.css";

const NAV_ITEMS = [
  {
    name: "Dashboard",
    path: "/",
    icon: LayoutDashboard,
    end: true,
  },
  {
    name: "Chat",
    path: "/chat",
    icon: MessageSquare,
    end: false,
  },
  {
    name: "Knowledge Library",
    path: "/library",
    icon: Library,
    end: false,
  },
  {
    name: "History",
    path: "/history",
    icon: History,
    end: false,
  },
];

function Sidebar({ isOpen, onClose }) {
  const navigate = useNavigate();
  const location = useLocation();

  function handleNewChat() {
    navigate("/chat", { state: { resetKey: Date.now() } });
    onClose();
  }

  return (
    <>
      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${isOpen ? "open" : ""}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar-top-row">
          <NavLink to="/" className="sidebar-brand" onClick={onClose}>
            <BrainCircuit size={26} />
            <h2>Knowly</h2>
          </NavLink>

          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        </div>

        <button
          type="button"
          className="sidebar-new-chat-btn"
          onClick={handleNewChat}
        >
          <Plus size={17} />
          <span>New Chat</span>
        </button>

        <nav className="sidebar-navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isChatItem = item.path === "/chat";
            const isActive = isChatItem
              ? location.pathname.startsWith("/chat")
              : item.end
                ? location.pathname === item.path
                : location.pathname.startsWith(item.path);

            return (
              <NavLink
                key={item.name}
                to={item.path}
                state={
                  isChatItem && location.pathname !== "/chat"
                    ? { resetKey: "sidebar-chat" }
                    : undefined
                }
                end={item.end}
                onClick={onClose}
                className={`sidebar-link ${isActive ? "active" : ""}`}
              >
                <Icon size={18} />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <NavLink
            to="/settings"
            onClick={onClose}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "active" : ""}`
            }
          >
            <Settings size={18} />
            <span>Settings</span>
          </NavLink>

          <div className="sidebar-footer">
            Personal Knowledge Assistant
            <span>Local RAG · Ollama &amp; ChromaDB</span>
          </div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
