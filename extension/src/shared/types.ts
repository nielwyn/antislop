export interface DetectRequest {
  text: string;
}

export interface DetectResponse {
  aiProbability: number;
  cached: boolean;
}

export interface Settings {
  serverUrl: string;
  global: {
    enabled: boolean;
    action: "hide" | "flag";
    threshold: number; // 0.0–1.0
  };
  sites: {
    twitter: boolean;
    linkedin: boolean;
    facebook: boolean;
  };
  whitelist: WhitelistEntry[];
}

export interface WhitelistEntry {
  platform: Platform;
  handle: string;
}

export type Platform = "twitter" | "linkedin" | "facebook";

export interface PlatformHandler {
  init(settings: Settings): void;
  updateSettings(settings: Settings): void;
  getFilteredCount(): number;
  destroy(): void;
}

export interface PreFilterResult {
  skip: boolean;    // too short, skip entirely
  autoFlag: boolean; // immediate flag without API call
  reason?: string;
}

export const DEFAULT_SETTINGS: Settings = {
  serverUrl: "http://localhost:7749",
  global: {
    enabled: true,
    action: "hide",
    threshold: 0.75,
  },
  sites: {
    twitter: true,
    linkedin: true,
    facebook: true,
  },
  whitelist: [],
};
