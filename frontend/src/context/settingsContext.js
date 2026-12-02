import { createContext, useContext } from "react";

export const DEFAULT_SETTINGS = {
  defaultTopK: 3,
  showSources: true,
  autoScroll: true,
  expandSourcesByDefault: false,
  compactMode: false,
};

export const SettingsContext = createContext({
  settings: DEFAULT_SETTINGS,
  updateSetting: () => {},
  resetSettings: () => {},
});

export function useSettings() {
  return useContext(SettingsContext);
}
