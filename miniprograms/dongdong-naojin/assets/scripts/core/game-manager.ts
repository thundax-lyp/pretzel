import { StorageManager } from "./storage-manager.ts";

const SESSION_SCORE_KEY = "dongdong-naojin/session-score";

export class GameManager {
    private storage: StorageManager;
    private sessionScore = 0;

    constructor(storage?: StorageManager) {
        this.storage = storage ?? new StorageManager();
    }

    addSessionScore(score: number): void {
        if (score <= 0) return;
        this.sessionScore += score;
        this.storage.set(SESSION_SCORE_KEY, this.sessionScore);
    }

    getSessionScore(): number {
        return this.sessionScore;
    }

    restoreSessionScore(): number {
        const stored = this.storage.get<number>(SESSION_SCORE_KEY, 0);
        this.sessionScore = stored > 0 ? Math.floor(stored) : 0;
        return this.sessionScore;
    }

    commitSessionScore(): void {
        this.storage.set(SESSION_SCORE_KEY, this.sessionScore);
    }

    resetSession(): void {
        this.sessionScore = 0;
        this.storage.remove(SESSION_SCORE_KEY);
    }
}
