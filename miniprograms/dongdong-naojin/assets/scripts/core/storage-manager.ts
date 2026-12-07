import { getWxApi } from "../platform/wx-manager.ts";

interface StorageBackend {
    get(key: string): unknown;
    set(key: string, value: unknown): void;
    remove(key: string): void;
}

class MemoryBackend implements StorageBackend {
    private map = new Map<string, unknown>();

    get(key: string): unknown {
        return this.map.get(key);
    }

    set(key: string, value: unknown): void {
        this.map.set(key, value);
    }

    remove(key: string): void {
        this.map.delete(key);
    }
}

class WxBackend implements StorageBackend {
    get(key: string): unknown {
        const api = getWxApi();
        if (!api) return undefined;
        return api.getStorageSync(key);
    }

    set(key: string, value: unknown): void {
        const api = getWxApi();
        if (!api) return;
        api.setStorageSync(key, value);
    }

    remove(key: string): void {
        const api = getWxApi();
        if (!api) return;
        api.removeStorageSync(key);
    }
}

const fallbackBackend = new MemoryBackend();

export class StorageManager {
    private backend: StorageBackend;

    constructor(backend?: StorageBackend) {
        this.backend =
            backend ?? (getWxApi() ? new WxBackend() : fallbackBackend);
    }

    get<T>(key: string, fallback: T): T {
        const value = this.backend.get(key);
        if (value === undefined || value === null) return fallback;
        return value as T;
    }

    set(key: string, value: unknown): void {
        this.backend.set(key, value);
    }

    remove(key: string): void {
        this.backend.remove(key);
    }
}
