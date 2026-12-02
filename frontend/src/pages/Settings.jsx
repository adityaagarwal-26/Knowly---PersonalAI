import { useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Cpu,
  Database,
  RefreshCw,
  RotateCcw,
  Server,
  SlidersHorizontal,
  XCircle,
} from "lucide-react";

import { useSettings } from "../context/settingsContext";
import { getApiBaseUrl, getHealth, getSystemInfo } from "../services/api";
import { formatFileSize } from "../utils/formatters";

import "./Settings.css";

function Settings() {
  const { settings, updateSetting, resetSettings } = useSettings();

  const [systemInfo, setSystemInfo] = useState(null);
  const [backendConnected, setBackendConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [connectionError, setConnectionError] = useState("");
  const [savedNotice, setSavedNotice] = useState("");

  async function runConnectionCheck() {
    setChecking(true);
    setConnectionError("");
    try {
      await getHealth();
      const info = await getSystemInfo();
      setSystemInfo(info);
      setBackendConnected(true);
    } catch (err) {
      setBackendConnected(false);
      setSystemInfo(null);
      setConnectionError(err.message || "Could not connect to backend.");
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        await getHealth();
        const info = await getSystemInfo();
        if (!cancelled) {
          setSystemInfo(info);
          setBackendConnected(true);
          setConnectionError("");
        }
      } catch (err) {
        if (!cancelled) {
          setBackendConnected(false);
          setSystemInfo(null);
          setConnectionError(err.message || "Could not connect to backend.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  function handlePreferenceChange(key, value) {
    updateSetting(key, value);
    setSavedNotice("Preferences saved");
    window.setTimeout(() => setSavedNotice(""), 1800);
  }

  function handleReset() {
    resetSettings();
    setSavedNotice("Preferences reset to defaults");
    window.setTimeout(() => setSavedNotice(""), 2000);
  }

  const ollamaOnline = Boolean(systemInfo?.ollama?.connected);
  const ollamaModelReady = Boolean(systemInfo?.ollama?.model_available);

  return (
    <div className="settings-page">
      <header className="settings-header">
        <div>
          <h1>Settings</h1>
          <p>
            Inspect backend &amp; model status and configure application
            preferences.
          </p>
        </div>

        <button
          type="button"
          className="settings-refresh-btn"
          onClick={runConnectionCheck}
          disabled={loading || checking}
        >
          <RefreshCw size={16} className={checking ? "spin" : ""} />
          <span>{checking ? "Testing..." : "Test Connection"}</span>
        </button>
      </header>

      <div className="settings-grid">
        {/* Connection Status */}
        <section className="settings-card">
          <div className="settings-card-header">
            <Server size={18} />
            <h2>Backend Connection Status</h2>
          </div>

          <div className="status-rows">
            <div className="status-row">
              <div className="status-label">
                <strong>FastAPI Backend</strong>
                <span>{getApiBaseUrl()}</span>
              </div>
              <span
                className={`status-pill ${
                  loading
                    ? "pending"
                    : backendConnected
                      ? "online"
                      : "offline"
                }`}
              >
                {loading ? (
                  "Checking..."
                ) : backendConnected ? (
                  <>
                    <CheckCircle2 size={14} />
                    Connected
                  </>
                ) : (
                  <>
                    <XCircle size={14} />
                    Disconnected
                  </>
                )}
              </span>
            </div>

            <div className="status-row">
              <div className="status-label">
                <strong>Local Ollama Service</strong>
                <span>
                  {ollamaOnline
                    ? ollamaModelReady
                      ? `Model "${systemInfo?.ollama?.model}" ready`
                      : `Online, but "${systemInfo?.ollama?.model}" not pulled`
                    : "Local LLM runtime"}
                </span>
              </div>
              <span
                className={`status-pill ${
                  loading
                    ? "pending"
                    : ollamaOnline && ollamaModelReady
                      ? "online"
                      : "offline"
                }`}
              >
                {loading ? (
                  "Checking..."
                ) : ollamaOnline ? (
                  ollamaModelReady ? (
                    <>
                      <CheckCircle2 size={14} />
                      Ready
                    </>
                  ) : (
                    <>
                      <Activity size={14} />
                      Model Missing
                    </>
                  )
                ) : (
                  <>
                    <XCircle size={14} />
                    Offline
                  </>
                )}
              </span>
            </div>
          </div>

          {connectionError && (
            <div className="settings-error-box" role="alert">
              {connectionError}
            </div>
          )}

          {systemInfo?.ollama?.available_models?.length > 0 && (
            <div className="available-models">
              <span>Detected Ollama Models</span>
              <div className="model-chips">
                {systemInfo.ollama.available_models.map((modelName) => (
                  <span key={modelName} className="model-chip">
                    {modelName}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Model Information */}
        <section className="settings-card">
          <div className="settings-card-header">
            <Cpu size={18} />
            <h2>Model &amp; Pipeline Information</h2>
          </div>

          <div className="info-list">
            <div className="info-row">
              <span>LLM Model</span>
              <strong>{systemInfo?.models?.llm_model || "llama3.2:3b"}</strong>
            </div>
            <div className="info-row">
              <span>Embedding Model</span>
              <strong>
                {systemInfo?.models?.embedding_model ||
                  "sentence-transformers/all-MiniLM-L6-v2"}
              </strong>
            </div>
            <div className="info-row">
              <span>Relevance Threshold</span>
              <strong>
                {systemInfo?.config?.relevance_threshold ?? "0.45"} (cosine
                distance)
              </strong>
            </div>
            <div className="info-row">
              <span>Max Upload File Size</span>
              <strong>
                {formatFileSize(systemInfo?.config?.max_file_size || 10485760)}
              </strong>
            </div>
            <div className="info-row">
              <span>API Version</span>
              <strong>{systemInfo?.app_version || "1.0.0"}</strong>
            </div>
          </div>

          {systemInfo?.stats && (
            <div className="settings-mini-stats">
              <div>
                <Database size={14} />
                <span>{systemInfo.stats.total_documents} docs</span>
              </div>
              <div>
                <Activity size={14} />
                <span>{systemInfo.stats.vector_chunks} vector chunks</span>
              </div>
            </div>
          )}
        </section>

        {/* Application Preferences */}
        <section className="settings-card settings-card-full">
          <div className="settings-card-header-row">
            <div className="settings-card-header">
              <SlidersHorizontal size={18} />
              <h2>Application Preferences</h2>
            </div>

            <div className="prefs-header-actions">
              {savedNotice && (
                <span className="prefs-saved-badge">{savedNotice}</span>
              )}
              <button
                type="button"
                className="reset-prefs-btn"
                onClick={handleReset}
              >
                <RotateCcw size={14} />
                <span>Reset Defaults</span>
              </button>
            </div>
          </div>

          <div className="preferences-list">
            <div className="preference-item">
              <div className="preference-info">
                <strong>Retrieved Context Chunks (Top-K)</strong>
                <p>
                  Number of top matching document chunks sent to the AI per
                  question ({settings.defaultTopK}).
                </p>
              </div>
              <div className="range-control">
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={settings.defaultTopK}
                  onChange={(e) =>
                    handlePreferenceChange(
                      "defaultTopK",
                      Number(e.target.value)
                    )
                  }
                  aria-label="Default Top-K chunks"
                />
                <span className="range-value">{settings.defaultTopK}</span>
              </div>
            </div>

            <div className="preference-item">
              <div className="preference-info">
                <strong>Show Source Citations</strong>
                <p>
                  Display source document cards beneath AI-generated answers.
                </p>
              </div>
              <label className="toggle-switch">
                <input
                  type="checkbox"
                  checked={settings.showSources}
                  onChange={(e) =>
                    handlePreferenceChange("showSources", e.target.checked)
                  }
                />
                <span className="toggle-slider" />
              </label>
            </div>

            <div className="preference-item">
              <div className="preference-info">
                <strong>Expand Source Excerpts by Default</strong>
                <p>
                  Automatically show the retrieved chunk text inside source
                  cards.
                </p>
              </div>
              <label className="toggle-switch">
                <input
                  type="checkbox"
                  checked={settings.expandSourcesByDefault}
                  onChange={(e) =>
                    handlePreferenceChange(
                      "expandSourcesByDefault",
                      e.target.checked
                    )
                  }
                  disabled={!settings.showSources}
                />
                <span className="toggle-slider" />
              </label>
            </div>

            <div className="preference-item">
              <div className="preference-info">
                <strong>Auto-Scroll to Latest Message</strong>
                <p>
                  Automatically scroll the chat view when new answers arrive.
                </p>
              </div>
              <label className="toggle-switch">
                <input
                  type="checkbox"
                  checked={settings.autoScroll}
                  onChange={(e) =>
                    handlePreferenceChange("autoScroll", e.target.checked)
                  }
                />
                <span className="toggle-slider" />
              </label>
            </div>

            <div className="preference-item">
              <div className="preference-info">
                <strong>Compact Layout Spacing</strong>
                <p>
                  Reduce padding slightly across pages for higher information
                  density.
                </p>
              </div>
              <label className="toggle-switch">
                <input
                  type="checkbox"
                  checked={settings.compactMode}
                  onChange={(e) =>
                    handlePreferenceChange("compactMode", e.target.checked)
                  }
                />
                <span className="toggle-slider" />
              </label>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Settings;
