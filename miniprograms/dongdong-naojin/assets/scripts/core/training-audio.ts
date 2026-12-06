import {
    assetManager,
    AudioClip,
    AudioSource,
    Game,
    game,
    Node,
    resources,
} from "cc";

import { SettingsStore } from "../ui/settings-store.ts";

const MUSIC_BUNDLE = "music";
const MUSIC_PATH = "shared/background-music";
const VICTORY_PATH = "shared/audio/victory";
const FAILURE_PATH = "shared/audio/failure";

/** 训练流程音频：背景音乐常驻循环，胜负音效使用独立实例且播放后自动销毁 */
export class TrainingAudio {
    private readonly node: Node;
    private readonly music: AudioSource;
    private victoryClip: AudioClip | null = null;
    private failureClip: AudioClip | null = null;
    private started = false;
    private loadingMusic = false;
    private foreground = true;
    private disposed = false;

    constructor(parent: Node) {
        this.node = new Node("training-audio");
        parent.addChild(this.node);
        this.music = this.node.addComponent(AudioSource);
        this.music.playOnAwake = false;
        this.music.loop = true;
        game.on(Game.EVENT_HIDE, this.onHide, this);
        game.on(Game.EVENT_SHOW, this.onShow, this);
        resources.load(VICTORY_PATH, AudioClip, (error, clip) => {
            if (!error && !this.disposed) this.victoryClip = clip;
        });
        resources.load(FAILURE_PATH, AudioClip, (error, clip) => {
            if (!error && !this.disposed) this.failureClip = clip;
        });
        this.loadMusic();
    }

    /** 训练开始时调用；音乐未加载完成时会在加载回调里自动续播 */
    startMusic(): void {
        this.started = true;
        this.syncMusic();
    }

    /** 返回首页或结束训练时调用，停止背景音乐 */
    stopMusic(): void {
        this.started = false;
        this.music.stop();
    }

    /** 设置里调整音量后同步，避免重启训练才生效 */
    syncVolumes(): void {
        this.syncMusic();
    }

    playVictory(): void {
        this.playEffect(this.victoryClip);
    }

    playFailure(): void {
        this.playEffect(this.failureClip);
    }

    dispose(): void {
        this.disposed = true;
        game.off(Game.EVENT_HIDE, this.onHide, this);
        game.off(Game.EVENT_SHOW, this.onShow, this);
        this.music.stop();
        this.node.destroy();
    }

    private playEffect(clip: AudioClip | null): void {
        if (clip === null || this.disposed) return;
        const settings = new SettingsStore().get();
        const volume = settings.soundVolume / 100;
        if (volume <= 0) return;
        const node = new Node("training-audio-effect");
        this.node.addChild(node);
        const source = node.addComponent(AudioSource);
        source.playOnAwake = false;
        source.loop = false;
        source.clip = clip;
        source.volume = volume;
        const destroy = (): void => {
            if (node.isValid) node.destroy();
        };
        node.on(AudioSource.EventType.ENDED, destroy);
        source.play();
        setTimeout(destroy, Math.max(clip.getDuration() * 1000 + 500, 500));
    }

    private syncMusic(): void {
        const settings = new SettingsStore().get();
        const volume = settings.musicVolume / 100;
        this.music.volume = volume;
        const shouldPlay =
            this.started && this.foreground && volume > 0 && !this.disposed;
        if (!shouldPlay) {
            if (this.music.playing) this.music.pause();
            return;
        }
        if (this.music.clip === null) {
            this.loadMusic();
        } else if (!this.music.playing) {
            this.music.play();
        }
    }

    private loadMusic(): void {
        if (this.loadingMusic || this.disposed) return;
        this.loadingMusic = true;
        assetManager.loadBundle(MUSIC_BUNDLE, (bundleError, bundle) => {
            if (bundleError || this.disposed) {
                this.loadingMusic = false;
                return;
            }
            bundle.load(MUSIC_PATH, AudioClip, (error, clip) => {
                this.loadingMusic = false;
                if (error || this.disposed) return;
                this.music.clip = clip;
                this.syncMusic();
            });
        });
    }

    private onHide(): void {
        this.foreground = false;
        this.syncMusic();
    }

    private onShow(): void {
        this.foreground = true;
        this.syncMusic();
    }
}
