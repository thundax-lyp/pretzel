type GuideStorage = Pick<Storage, "getItem" | "setItem">;

export function offerGameGuide(
    storage: GuideStorage,
    version: string | undefined,
    present: (acknowledge: () => void) => void,
): void {
    // A preview without a package version must not overwrite release history.
    const key = version ? "flip-zoo-guide-version" : "flip-zoo-guide-preview";
    const marker = version ?? "seen";
    try {
        if (storage.getItem(key) === marker) return;
    } catch {
        // Unavailable storage should not prevent play.
    }
    present(() => {
        try {
            storage.setItem(key, marker);
        } catch {
            console.warn("FLIP ZOO could not save game guide history");
        }
    });
}
