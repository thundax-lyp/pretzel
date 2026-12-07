type EventHandler = (payload?: unknown) => void;

export class EventManager {
    private handlers = new Map<string, Set<EventHandler>>();

    on(event: string, handler: EventHandler): () => void {
        const set = this.handlers.get(event) ?? new Set<EventHandler>();
        set.add(handler);
        this.handlers.set(event, set);
        return () => {
            set.delete(handler);
        };
    }

    off(event: string, handler: EventHandler): void {
        this.handlers.get(event)?.delete(handler);
    }

    emit(event: string, payload?: unknown): void {
        const set = this.handlers.get(event);
        if (!set) return;
        for (const handler of set) {
            handler(payload);
        }
    }

    clear(): void {
        this.handlers.clear();
    }
}
