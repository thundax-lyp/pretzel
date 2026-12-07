export type DialogState = "closed" | "open";

export interface DialogOptions {
    closeOnMaskTap: boolean;
}

export abstract class Dialog {
    private state: DialogState = "closed";
    protected readonly options: DialogOptions;

    constructor(options: DialogOptions) {
        this.options = options;
    }

    isOpen(): boolean {
        return this.state === "open";
    }

    open(): boolean {
        if (this.state === "open") return false;
        this.state = "open";
        this.onOpen();
        return true;
    }

    close(): boolean {
        if (this.state === "closed") return false;
        this.state = "closed";
        this.onClose();
        return true;
    }

    handleMaskTap(
        startInMask: boolean,
        endInMask: boolean,
        enteredPanel: boolean,
    ): boolean {
        if (!this.options.closeOnMaskTap) return false;
        if (!startInMask || !endInMask || enteredPanel) return false;
        return this.close();
    }

    protected abstract onOpen(): void;

    protected abstract onClose(): void;
}
