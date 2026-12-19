import { StorageManager } from "../core/storage-manager.ts";

export type FontSizeLevel = "small" | "medium" | "large";
export type VolumeKind = "sound" | "music";

export interface SettingsSnapshot {
    fontSize: FontSizeLevel;
    soundVolume: number;
    musicVolume: number;
}

export const DEFAULT_SETTINGS: SettingsSnapshot = {
    fontSize: "large",
    soundVolume: 80,
    musicVolume: 50,
};

export const FONT_SCALES: Record<FontSizeLevel, number> = {
    small: 1 / 2,
    medium: 2 / 3,
    large: 1,
};

export function scaleFontSize(baseSize: number, scale: number): number {
    return Math.max(1, Math.round(baseSize * scale));
}

const SETTINGS_KEY = "dongdong-naojin/settings";

function isFontSizeLevel(value: unknown): value is FontSizeLevel {
    return value === "small" || value === "medium" || value === "large";
}

function normalizeVolume(value: unknown, fallback: number): number {
    if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
    return Math.max(0, Math.min(100, Math.round(value)));
}

export class SettingsStore {
    private readonly storage: StorageManager;
    private state: SettingsSnapshot;

    constructor(storage?: StorageManager) {
        this.storage = storage ?? new StorageManager();
        this.state = this.load();
    }

    get(): SettingsSnapshot {
        return { ...this.state };
    }

    getFontScale(): number {
        return FONT_SCALES[this.state.fontSize];
    }

    setFontSize(level: FontSizeLevel): boolean {
        if (this.state.fontSize === level) return false;
        this.state.fontSize = level;
        this.persist();
        return true;
    }

    setVolume(kind: VolumeKind, value: number): boolean {
        if (kind === "sound") {
            const next = normalizeVolume(value, this.state.soundVolume);
            if (this.state.soundVolume === next) return false;
            this.state.soundVolume = next;
        } else {
            const next = normalizeVolume(value, this.state.musicVolume);
            if (this.state.musicVolume === next) return false;
            this.state.musicVolume = next;
        }
        this.persist();
        return true;
    }

    private load(): SettingsSnapshot {
        const raw = this.storage.get<unknown>(SETTINGS_KEY, null);
        if (typeof raw !== "object" || raw === null) {
            return { ...DEFAULT_SETTINGS };
        }
        const record = raw as Record<string, unknown>;
        return {
            fontSize: isFontSizeLevel(record.fontSize)
                ? record.fontSize
                : DEFAULT_SETTINGS.fontSize,
            soundVolume: normalizeVolume(
                record.soundVolume,
                DEFAULT_SETTINGS.soundVolume,
            ),
            musicVolume: normalizeVolume(
                record.musicVolume,
                DEFAULT_SETTINGS.musicVolume,
            ),
        };
    }

    private persist(): void {
        this.storage.set(SETTINGS_KEY, { ...this.state });
    }
}
