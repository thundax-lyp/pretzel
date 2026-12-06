export const LOADING_DURATION_MS = 1000;

export interface LoadingFrame {
    progress: number;
    shouldEnterHome: boolean;
}

export class LoadingClock {
    private startedAtMs = 0;
    private running = false;
    private completed = false;

    start(nowMs: number): void {
        this.startedAtMs = nowMs;
        this.running = true;
        this.completed = false;
    }

    sample(nowMs: number): LoadingFrame {
        if (this.completed) return { progress: 100, shouldEnterHome: false };
        if (!this.running) return { progress: 0, shouldEnterHome: false };

        const elapsedMs = Math.max(0, nowMs - this.startedAtMs);
        const progress = Math.min(100, (elapsedMs / LOADING_DURATION_MS) * 100);
        if (elapsedMs < LOADING_DURATION_MS) {
            return { progress, shouldEnterHome: false };
        }

        this.running = false;
        this.completed = true;
        return { progress: 100, shouldEnterHome: true };
    }

    stop(): void {
        this.running = false;
        this.completed = false;
    }
}
