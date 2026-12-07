import assert from "node:assert/strict";
import { test } from "node:test";
import {
    LOADING_DURATION_MS,
    LoadingClock,
} from "../assets/scripts/ui/loading-clock.ts";

test("loading clock enters home once at exactly one second", () => {
    const clock = new LoadingClock();
    assert.equal(LOADING_DURATION_MS, 1000);
    assert.deepEqual(clock.sample(0), { progress: 0, shouldEnterHome: false });

    clock.start(0);
    assert.deepEqual(clock.sample(0), { progress: 0, shouldEnterHome: false });
    assert.deepEqual(clock.sample(500), {
        progress: 50,
        shouldEnterHome: false,
    });
    assert.deepEqual(clock.sample(999), {
        progress: 99.9,
        shouldEnterHome: false,
    });
    assert.deepEqual(clock.sample(1000), {
        progress: 100,
        shouldEnterHome: true,
    });
    assert.deepEqual(clock.sample(1001), {
        progress: 100,
        shouldEnterHome: false,
    });
});

test("loading clock never fires early across device frame rates", () => {
    for (const framesPerSecond of [30, 60, 90, 120, 144]) {
        const clock = new LoadingClock();
        clock.start(5000);
        for (let frame = 0; frame < framesPerSecond; frame += 1) {
            const nowMs = 5000 + (frame * 1000) / framesPerSecond;
            assert.equal(
                clock.sample(nowMs).shouldEnterHome,
                false,
                `${framesPerSecond} Hz fired at frame ${frame}`,
            );
        }
        assert.deepEqual(clock.sample(6000), {
            progress: 100,
            shouldEnterHome: true,
        });
        assert.equal(
            clock.sample(6000 + 1000 / framesPerSecond).shouldEnterHome,
            false,
        );
    }
});

test("loading clock uses absolute time for irregular and long frames", () => {
    const clock = new LoadingClock();
    clock.start(0);
    let previousProgress = 0;
    for (const nowMs of [0, 17, 49, 250, 700, 999]) {
        const frame = clock.sample(nowMs);
        assert.equal(frame.shouldEnterHome, false);
        assert.ok(frame.progress >= previousProgress);
        previousProgress = frame.progress;
    }
    assert.deepEqual(clock.sample(1000), {
        progress: 100,
        shouldEnterHome: true,
    });

    const longFrameClock = new LoadingClock();
    longFrameClock.start(100);
    assert.deepEqual(longFrameClock.sample(1250), {
        progress: 100,
        shouldEnterHome: true,
    });
});

test("stopping the loading clock prevents delayed transition", () => {
    const clock = new LoadingClock();
    clock.start(100);
    assert.deepEqual(clock.sample(600), {
        progress: 50,
        shouldEnterHome: false,
    });

    clock.stop();
    assert.deepEqual(clock.sample(1100), {
        progress: 0,
        shouldEnterHome: false,
    });
    assert.deepEqual(clock.sample(5000), {
        progress: 0,
        shouldEnterHome: false,
    });

    clock.start(2000);
    assert.equal(clock.sample(2999).shouldEnterHome, false);
    assert.deepEqual(clock.sample(3000), {
        progress: 100,
        shouldEnterHome: true,
    });
});
