import type { GameConfig } from "../../data/game-config.ts";
import { BaseGame } from "../base-game.ts";
import type { ScoreInput } from "../../game/score-manager.ts";
import {
    PET_WHACK_FIRST_SPAWN_DELAY_MS,
    PET_WHACK_HOLES,
    PET_WHACK_LIMITS,
    PET_WHACK_MISTAKE_TOLERANCE,
    PET_WHACK_PENALTY_MS,
    PET_WHACK_TARGET_HITS,
    buildPetWhackCatalog,
    type PetWhackCatalog,
    type PetWhackLimits,
} from "./pet-whack-setup.ts";

export type PetWhackTapOutcome =
    "correct" | "wrong" | "empty" | "ignored" | "solved";

export interface PetWhackAnimal {
    animalId: string;
    instanceId: number;
    hole: number;
    spawnedAtMs: number;
    isTarget: boolean;
}

/**
 * 打宠物：九宫格打地鼠式玩法。
 * 生成、停留与倒计时都由已累计有效运行时间推导，暂停时整体冻结。
 */
export class PetWhackGame extends BaseGame {
    private readonly random: () => number;
    private readonly catalog: PetWhackCatalog;
    private readonly slots: (PetWhackAnimal | null)[];
    private started = false;
    private penaltyMs = 0;
    private instanceSeq = 0;
    private nextSpawnAtMs = PET_WHACK_FIRST_SPAWN_DELAY_MS;
    private lastSpawnedId = "";
    private solvedAtMs: number | null = null;

    constructor(
        config: GameConfig,
        random: () => number = Math.random,
        timeSource: () => number = Date.now,
    ) {
        super(config, timeSource);
        this.random = random;
        this.catalog = buildPetWhackCatalog();
        this.slots = new Array<PetWhackAnimal | null>(PET_WHACK_HOLES).fill(
            null,
        );
    }

    get limits(): PetWhackLimits {
        return PET_WHACK_LIMITS[this.config.difficulty];
    }

    start(): void {
        super.start();
        this.started = true;
        this.penaltyMs = 0;
        this.correctCount = 0;
        this.totalCount = 0;
        this.errorCount = 0;
        this.instanceSeq = 0;
        this.nextSpawnAtMs = PET_WHACK_FIRST_SPAWN_DELAY_MS;
        this.lastSpawnedId = "";
        this.solvedAtMs = null;
        this.slots.fill(null);
    }

    /** 由游戏页每帧调用：先收回超时动物，再按节奏补生成一只。 */
    update(): void {
        if (!this.started) return;
        const elapsed = this.currentElapsedMs();
        this.expire(elapsed);
        if (!this.running || this.isSolved() || this.isTimeout()) return;
        if (elapsed < this.nextSpawnAtMs) return;
        this.spawn(elapsed);
        // 长帧只补生成一只，其余生成机会丢弃，避免一帧铺满九格。
        this.nextSpawnAtMs = elapsed + this.nextIntervalMs();
    }

    getHits(): number {
        return this.correctCount;
    }

    getMistakeCount(): number {
        return this.errorCount;
    }

    getPenaltyMs(): number {
        return this.penaltyMs;
    }

    getActiveCount(): number {
        return this.slots.filter((animal) => animal !== null).length;
    }

    getAnimalAt(hole: number): PetWhackAnimal | null {
        return this.slots[hole] ?? null;
    }

    tap(hole: number): PetWhackTapOutcome {
        if (!this.started || !this.running) return "ignored";
        if (this.isSolved() || this.isTimeout()) return "ignored";
        // 点击前先收回已到停留上限的动物，避免点到已消失的实例。
        this.expire(this.currentElapsedMs());
        const animal = this.slots[hole];
        if (animal === undefined) return "ignored";
        if (animal === null) return "empty";
        // 实例只结算一次：先收回再计数，连点不会重复扣时。
        this.slots[hole] = null;
        this.totalCount += 1;
        if (animal.isTarget) {
            this.correctCount += 1;
            if (this.isSolved()) {
                // 第 10 次命中后冻结倒计时，反馈期间不再消耗剩余时间。
                this.solvedAtMs = this.currentElapsedMs();
                return "solved";
            }
            return "correct";
        }
        this.errorCount += 1;
        this.penaltyMs += PET_WHACK_PENALTY_MS;
        return "wrong";
    }

    isSolved(): boolean {
        return this.started && this.correctCount >= PET_WHACK_TARGET_HITS;
    }

    isTimeout(): boolean {
        return this.started && this.getRemainingMs() <= 0;
    }

    getRemainingMs(): number {
        if (!this.started) return this.limits.timeLimitMs;
        const elapsed = this.solvedAtMs ?? this.currentElapsedMs();
        return Math.max(0, this.limits.timeLimitMs - elapsed - this.penaltyMs);
    }

    private expire(elapsed: number): void {
        const visibleMs = this.limits.visibleMs;
        this.slots.forEach((animal, hole) => {
            if (animal !== null && elapsed - animal.spawnedAtMs >= visibleMs) {
                this.slots[hole] = null;
            }
        });
    }

    private spawn(elapsed: number): void {
        if (this.getActiveCount() >= this.limits.maxConcurrent) return;
        const free: number[] = [];
        this.slots.forEach((animal, hole) => {
            if (animal === null) free.push(hole);
        });
        if (free.length === 0) return;
        const occupied = new Set(
            this.slots
                .filter((animal): animal is PetWhackAnimal => animal !== null)
                .map((animal) => animal.animalId),
        );
        const wantTarget = this.random() < this.limits.targetRatio;
        const pool = this.pickPool(wantTarget, occupied);
        if (pool.length === 0) return;
        const animalId = pool[this.pickIndex(pool.length)] ?? pool[0];
        const hole = free[this.pickIndex(free.length)] ?? free[0];
        if (animalId === undefined || hole === undefined) return;
        this.instanceSeq += 1;
        this.lastSpawnedId = animalId;
        this.slots[hole] = {
            animalId,
            instanceId: this.instanceSeq,
            hole,
            spawnedAtMs: elapsed,
            isTarget: this.catalog.targetIds.includes(animalId),
        };
    }

    private pickPool(wantTarget: boolean, occupied: Set<string>): string[] {
        const primary = wantTarget
            ? this.catalog.targetIds
            : this.catalog.forbiddenIds;
        const secondary = wantTarget
            ? this.catalog.forbiddenIds
            : this.catalog.targetIds;
        const fresh = primary.filter(
            (id) => !occupied.has(id) && id !== this.lastSpawnedId,
        );
        if (fresh.length > 0) return fresh;
        const available = primary.filter((id) => !occupied.has(id));
        if (available.length > 0) return available;
        return secondary.filter((id) => !occupied.has(id));
    }

    private nextIntervalMs(): number {
        const base = this.limits.spawnIntervalMs;
        return Math.round(base * (0.9 + this.random() * 0.2));
    }

    private pickIndex(length: number): number {
        return Math.min(length - 1, Math.floor(this.random() * length));
    }

    protected buildScoreInput(): ScoreInput {
        const remaining = this.getRemainingMs();
        return {
            success: this.isSolved() && remaining > 0,
            correctCount: this.correctCount,
            totalCount: this.totalCount,
            errorCount: this.errorCount,
            toleranceLimit: PET_WHACK_MISTAKE_TOLERANCE,
            timeRule: "timed",
            remainingTimeRatio: remaining / this.limits.timeLimitMs,
            averageReactionMs: 0,
            difficulty: this.config.difficulty,
        };
    }
}
