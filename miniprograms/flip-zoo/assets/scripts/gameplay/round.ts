export const GROUPS = ["A", "B", "C"] as const;
export const C_OPENING_CARD_COUNT = 12;
export const PROPS = ["undo", "peek", "remove"] as const;
export const INITIAL_SLOTS = 5;
export const SLOT_LIMIT = 7;
export const REVIVE_ACTION = "revive";
export const SHARE_SLOT_ACTION = "unlock:share-slot";
export const ANIMAL_KIND_COUNT = 20;
export const FULL_EXPOSURE = 0b1111;

export type Group = (typeof GROUPS)[number];
export type Prop = (typeof PROPS)[number];
export type Level = 1 | 2;
export type Binding = readonly [number, number];

export interface Card {
    readonly id: number;
    readonly kind: number;
    readonly layer: number;
    readonly x: number;
    readonly y: number;
    readonly left: number;
    readonly top: number;
}

export function insertSlotCards(
    held: readonly Card[],
    incoming: readonly Card[],
): Card[] {
    const slots = [...held];
    for (const card of incoming) {
        let last = -1;
        for (let index = slots.length - 1; index >= 0; index--) {
            if (slots[index].kind === card.kind) {
                last = index;
                break;
            }
        }
        slots.splice(last < 0 ? slots.length : last + 1, 0, card);
    }
    return slots;
}

export interface SlotClearGroup {
    readonly kind: number;
    readonly heldCount: number;
    readonly boardCards: readonly Card[];
}

const TUTORIAL = [["3388", "8383", "3838"]];

// Each string is a row of card types. Layers are stored bottom to top.
const MAIN_BOARD = [
    [
        "f199255",
        "bb8213e",
        "886332e",
        "e52261a",
        "6f9dffd",
        "d7eee55",
        "669644g",
        "444ahh7",
        "7h4aaaa",
    ],
    [
        "i7j7h68",
        "4c6hc14",
        "h3d11i4",
        "cg33did",
        "4cic0je",
        "jj6ii96",
        "63g9833",
        "288544b",
        "559ee5f",
    ],
    [
        "db3b233",
        "dbj922b",
        "j7dbe0b",
        "8c881cc",
        "005beec",
        "cc8116b",
        "bd55gf9",
        "gd928d9",
        "9g022c0",
    ],
];

function buildDeck(layers: string[][]): readonly Card[] {
    const cards: Card[] = [];
    layers.forEach((rows, layer) => {
        rows.forEach((row, y) => {
            for (let x = 0; x < row.length; x += 1) {
                cards.push({
                    id: cards.length,
                    kind: Number.parseInt(row[x], ANIMAL_KIND_COUNT),
                    layer,
                    x,
                    y,
                    left: x + layer / 2,
                    top: y + layer / 2,
                });
            }
        });
    });
    return cards;
}

const TUTORIAL_DECK = buildDeck(TUTORIAL);
const MAIN_DECK = buildDeck(MAIN_BOARD);

export const MAIN_LAYOUTS = ["pyramid", "double-peak", "triple-peak"] as const;
export type MainLayout = (typeof MAIN_LAYOUTS)[number];

export type Footprint = readonly [
    left: number,
    top: number,
    width: number,
    height: number,
];

export type BoardLayout = MainLayout | readonly (readonly Footprint[])[];

const PEAKS: Record<MainLayout, readonly (readonly Footprint[])[]> = {
    pyramid: [
        [[0, 0, 7, 9]],
        [[0.5, 0.5, 6, 8]],
        [[1, 1, 5, 7]],
        [[1.5, 1.5, 4, 6]],
        [[2, 2, 3, 5]],
        [[2.5, 3.5, 2, 2]],
    ],
    "double-peak": [
        [[0, 0, 7, 9]],
        [[0, 0.5, 7, 8]],
        [[0, 1, 7, 7]],
        [
            [1, 0.5, 3, 2],
            [3, 6.5, 3, 2],
        ],
        [
            [0.5, 0, 3, 1],
            [3.5, 8, 3, 1],
        ],
        [
            [0, 0.5, 2, 1],
            [6, 8.5, 1, 1],
        ],
    ],
    "triple-peak": [
        [[0, 0, 7, 9]],
        [[0.5, 0, 6, 9]],
        [[1, 1, 6, 7]],
        [
            [1.5, 0.5, 3, 2],
            [3.5, 3.5, 3, 2],
            [1.5, 6.5, 3, 2],
        ],
        [
            [1, 0, 3, 1],
            [4, 4, 3, 1],
            [1, 8, 3, 1],
        ],
        [
            [0.5, 0.5, 1, 1],
            [6.5, 4.5, 1, 1],
            [0.5, 8.5, 1, 1],
        ],
    ],
};

function buildPeakDeck(layers: readonly (readonly Footprint[])[]): Card[] {
    const cards: Card[] = [];
    layers.forEach((footprints, layer) => {
        for (const [left, top, width, height] of footprints) {
            for (let row = 0; row < height; row += 1) {
                for (let column = 0; column < width; column += 1) {
                    const x = left + column;
                    const y = top + row;
                    cards.push({
                        id: cards.length,
                        kind: 0,
                        layer,
                        x,
                        y,
                        left: x,
                        top: y,
                    });
                }
            }
        }
    });
    return cards;
}

const PEAK_DECKS = {
    pyramid: buildPeakDeck(PEAKS["pyramid"]),
    "double-peak": buildPeakDeck(PEAKS["double-peak"]),
    "triple-peak": buildPeakDeck(PEAKS["triple-peak"]),
};

export const DEFAULT_BOARD_KINDS: readonly number[] = MAIN_DECK.map(
    (card) => card.kind,
);

export function covers(upper: Card, lower: Card): boolean {
    return (
        upper.layer > lower.layer &&
        Math.abs(upper.left - lower.left) < 1 &&
        Math.abs(upper.top - lower.top) < 1
    );
}

export function generateMainBoard(
    random = Math.random,
    previous?: readonly number[],
    layout?: MainLayout,
): { kinds: number[]; clearOrder: number[] } {
    const deck = layout ? PEAK_DECKS[layout] : MAIN_DECK;
    const blockers = deck.map((card) =>
        deck.filter((upper) => covers(upper, card)),
    );
    let bestDeal: ReturnType<typeof dealMainBoard> | undefined;
    let bestScore = -1;
    for (let attempt = 0; attempt < (layout ? 256 : 1); attempt += 1) {
        const deal = dealMainBoard(deck, blockers, random, previous, layout);
        if (!layout) return deal;
        const score = peakDiversityScore(layout, deal.kinds);
        if (score <= bestScore || !verifiesPeakDeal(layout, deal)) continue;
        bestDeal = deal;
        bestScore = score;
        if (score === (PEAKS[layout].length - 2) * ANIMAL_KIND_COUNT) break;
    }
    if (bestDeal) return bestDeal;
    throw new Error(`Cannot deal ${layout} without reserved kinds`);
}

function dealMainBoard(
    deck: readonly Card[],
    blockers: readonly (readonly Card[])[],
    random: () => number,
    previous?: readonly number[],
    layout?: MainLayout,
): { kinds: number[]; clearOrder: number[] } {
    const counts = new Array<number>(ANIMAL_KIND_COUNT).fill(0);
    for (const kind of DEFAULT_BOARD_KINDS) counts[kind] += 1;
    const kinds = new Array<number>(deck.length);
    const remaining = new Set(deck);
    const clearOrder: number[] = [];
    const exposed = (card: Card) =>
        blockers[card.id].every((upper) => !remaining.has(upper));
    const take = (card: Card) => {
        remaining.delete(card);
        clearOrder.push(card.id);
    };
    while (remaining.size > 0) {
        const moves = deck
            .filter((card) => remaining.has(card) && exposed(card))
            .map((card) => [card]);
        const highest = layout
            ? Math.max(...moves.map(([card]) => card.layer))
            : undefined;
        const candidates =
            highest === undefined
                ? moves
                : moves.filter(([card]) => card.layer === highest);
        candidates[Math.floor(random() * candidates.length)].forEach(take);
    }

    const triples = counts.flatMap((count, kind) =>
        new Array<number>(count / 3).fill(kind),
    );
    for (let index = triples.length - 1; index > 0; index -= 1) {
        const picked = Math.floor(random() * (index + 1));
        [triples[index], triples[picked]] = [triples[picked], triples[index]];
    }
    for (const [index, id] of clearOrder.entries()) {
        kinds[id] = triples[Math.floor(index / 3)];
    }
    if (previous && kinds.every((kind, id) => kind === previous[id])) {
        // Rename two kinds with equal counts. The same path still clears,
        // and even a repeated random sequence produces a different deal.
        const first = counts.findIndex(
            (count, kind) => count > 3 && counts.indexOf(count) < kind,
        );
        const second = counts.indexOf(counts[first]);
        for (const [id, kind] of kinds.entries()) {
            if (kind === first) kinds[id] = second;
            else if (kind === second) kinds[id] = first;
        }
    }
    return { kinds, clearOrder };
}

function peakDiversityScore(
    layout: MainLayout,
    kinds: readonly number[],
): number {
    const layers = PEAKS[layout].map(() => new Set<number>());
    for (const card of PEAK_DECKS[layout]) {
        const kind = kinds[card.id];
        layers[card.layer].add(kind);
    }
    let score = 0;
    for (let layer = 0; layer + 3 <= layers.length; layer += 1) {
        const window = new Set<number>();
        for (const layerKinds of layers.slice(layer, layer + 3)) {
            for (const kind of layerKinds) window.add(kind);
        }
        score += window.size;
    }
    return score;
}

function verifiesPeakDeal(
    layout: MainLayout,
    deal: { kinds: number[]; clearOrder: number[] },
): boolean {
    const round = new Round(2, "C", deal.kinds, Math.random, layout);

    // Replay carries all unmatched cards across layers.
    for (const id of deal.clearOrder) {
        const card = round.cards[id];
        const groupLayers = round.slots
            .filter((slotted) => slotted.kind === card.kind)
            .map((slotted) => slotted.layer);
        const taken = round.take(id);
        if (taken === null) return false;
        if (taken === 3) {
            groupLayers.push(card.layer);
            if (Math.max(...groupLayers) - Math.min(...groupLayers) > 2)
                return false;
        }
    }
    return round.status === "won" && round.firstMatchAt === 3;
}

export function isBoardKinds(value: unknown): value is number[] {
    if (!Array.isArray(value) || value.length !== MAIN_DECK.length)
        return false;
    const counts = new Array<number>(ANIMAL_KIND_COUNT).fill(0);
    for (const kind of value) {
        if (!Number.isInteger(kind) || kind < 0 || kind >= counts.length)
            return false;
        counts[kind] += 1;
    }
    return counts.every((count) => count >= 6 && count % 3 === 0);
}

export class Round {
    readonly level: Level;
    readonly group: Group;
    readonly layout?: BoardLayout;
    readonly bindings: readonly Binding[];
    readonly initialCapacity: number;
    private readonly partners = new Map<number, number>();
    status: "playing" | "won" | "lost" = "playing";
    private revived = false;
    moves = 0;
    firstMatchAt: number | "prop" | null = null;
    private readonly onBoard: Set<number>;
    private readonly revealed = new Set<number>();
    private readonly claimedProps = new Set<Prop>();
    private readonly usedProps = new Set<Prop>();
    private readonly board: readonly Card[];
    private readonly covering: readonly (readonly {
        card: Card;
        mask: number;
    }[])[];
    private slotted: Card[] = [];
    private capacity: number;
    private lastTaken: readonly Card[] | null = null;
    private readonly requirePropClaim: boolean;
    private readonly random: () => number;

    constructor(
        level: Level,
        group: Group,
        boardKinds?: readonly number[],
        random = Math.random,
        layout?: BoardLayout,
        requirePropClaim = false,
        bindings: readonly Binding[] = [],
        shareLockedSlot = false,
    ) {
        this.requirePropClaim = requirePropClaim;
        this.level = level;
        this.group = group;
        this.layout = layout;
        this.bindings = bindings;
        for (const [first, second] of bindings) {
            this.partners.set(first, second);
            this.partners.set(second, first);
        }
        this.initialCapacity =
            level === 1
                ? INITIAL_SLOTS
                : shareLockedSlot
                  ? SLOT_LIMIT - 1
                  : layout
                    ? SLOT_LIMIT
                    : INITIAL_SLOTS;
        this.capacity = this.initialCapacity;
        this.random = random;
        const mainDeck =
            typeof layout === "string"
                ? PEAK_DECKS[layout]
                : layout
                  ? buildPeakDeck(layout)
                  : MAIN_DECK;
        this.board =
            level === 1
                ? TUTORIAL_DECK
                : boardKinds
                  ? mainDeck.map((card) => ({
                        ...card,
                        kind: boardKinds[card.id],
                    }))
                  : mainDeck;
        this.covering = this.board.map((card) =>
            this.board
                .filter((upper) => covers(upper, card))
                .map((upper) => {
                    const dx = upper.left - card.left;
                    const dy = upper.top - card.top;
                    const columns =
                        dx < 0 ? 0b0101 : dx > 0 ? 0b1010 : FULL_EXPOSURE;
                    const rows =
                        dy < 0 ? 0b0011 : dy > 0 ? 0b1100 : FULL_EXPOSURE;
                    return { card: upper, mask: columns & rows };
                }),
        );
        this.onBoard = new Set(this.cards.map((card) => card.id));
        if (level === 2 && group === "C") {
            const opening = layout
                ? this.cards
                      .slice()
                      .reverse()
                      // Leave one summit card dark so peek works at the start.
                      .slice(1)
                      .filter((card) => this.isSelectable(this.exposure(card)))
                      .slice(0, C_OPENING_CARD_COUNT)
                : this.cards.filter(
                      (card) =>
                          card.layer === 2 &&
                          [1, 2, 4, 5].includes(card.x) &&
                          (card.y === 1 || card.y === 4 || card.y === 7),
                  );
            for (const card of opening) this.revealed.add(card.id);
        }
    }

    get slots(): readonly Card[] {
        return this.slotted;
    }

    slotInsertionIndex(kind: number): number {
        for (let index = this.slotted.length - 1; index >= 0; index -= 1) {
            if (this.slotted[index].kind === kind) return index + 1;
        }
        return this.slotted.length;
    }

    get cards(): readonly Card[] {
        return this.board;
    }

    get slotCapacity(): number {
        return this.capacity;
    }

    get slotLimit(): number {
        return this.level === 1 ? INITIAL_SLOTS : SLOT_LIMIT;
    }

    get remaining(): number {
        return this.onBoard.size + this.slotted.length;
    }

    get hasProgress(): boolean {
        return (
            this.moves > 0 ||
            this.claimedProps.size > 0 ||
            this.usedProps.size > 0 ||
            this.capacity !== this.initialCapacity
        );
    }

    propUsesLeft(prop: Prop): 0 | 1 {
        return this.usedProps.has(prop) ||
            (this.requirePropClaim && !this.claimedProps.has(prop))
            ? 0
            : 1;
    }

    canClaimProp(prop: Prop): boolean {
        return (
            this.requirePropClaim &&
            this.level === 2 &&
            this.status === "playing" &&
            !this.claimedProps.has(prop)
        );
    }

    claimProp(prop: Prop): boolean {
        if (!this.canClaimProp(prop)) return false;
        this.claimedProps.add(prop);
        return true;
    }

    unlockNextSlot(): boolean {
        if (this.status !== "playing" || this.capacity === this.slotLimit) {
            return false;
        }
        this.capacity += 1;
        return true;
    }

    get canRevive(): boolean {
        return (
            this.level === 2 &&
            this.status === "lost" &&
            !this.revived &&
            this.slotted.length > 0
        );
    }

    revive(): readonly SlotClearGroup[] | undefined {
        if (!this.canRevive) return undefined;
        const groups = this.slotClearGroups();
        if (!groups) return undefined;
        this.status = "playing";
        this.applySlotClear(groups);
        this.revived = true;
        return groups;
    }

    canUse(prop: Prop): boolean {
        if (
            this.level !== 2 ||
            this.status !== "playing" ||
            this.propUsesLeft(prop) === 0
        ) {
            return false;
        }
        if (prop === "undo") return this.lastTaken !== null;
        if (prop === "remove") return this.slotted.length > 0;
        return true;
    }

    use(prop: Prop): boolean {
        if (prop === "remove") return this.clearSlots() !== undefined;
        if (!this.canUse(prop)) return false;
        switch (prop) {
            case "undo": {
                for (const card of this.lastTaken!) {
                    this.slotted.splice(this.slotted.indexOf(card), 1);
                    this.onBoard.add(card.id);
                    this.revealed.add(card.id);
                }
                this.lastTaken = null;
                break;
            }
            case "peek": {
                const uncovered: Card[] = [];
                const covered: Card[] = [];
                for (const card of this.cards) {
                    if (!this.isOnBoard(card)) continue;
                    const exposure = this.exposure(card);
                    if (this.isFaceUp(card, exposure)) continue;
                    (this.isSelectable(exposure) ? uncovered : covered).push(
                        card,
                    );
                }
                if (uncovered.length === 0 && covered.length === 0)
                    return false;
                while (uncovered.length < 3 && covered.length > 0) {
                    const layer = Math.max(
                        ...covered.map((card) => card.layer),
                    );
                    const candidates = covered.filter(
                        (card) => card.layer === layer,
                    );
                    const card =
                        candidates[
                            Math.floor(this.random() * candidates.length)
                        ];
                    uncovered.push(card);
                    covered.splice(covered.indexOf(card), 1);
                }
                for (const card of uncovered) this.revealed.add(card.id);
                break;
            }
        }
        this.usedProps.add(prop);
        return true;
    }

    isOnBoard(card: Card): boolean {
        return this.onBoard.has(card.id);
    }

    // Each tile occupies four half-grid cells. Positive overlap covers whole
    // quadrants; tiles touching only along an edge do not overlap.
    exposure(card: Card): number {
        let visible = FULL_EXPOSURE;
        for (const cover of this.covering[card.id]) {
            if (!this.isOnBoard(cover.card)) continue;
            visible &= ~cover.mask;
            if (visible === 0) break;
        }
        return visible;
    }

    isSelectable(exposure: number): boolean {
        return exposure === FULL_EXPOSURE;
    }

    isFaceUp(card: Card, exposure = this.exposure(card)): boolean {
        const partner = this.boundPartner(card.id);
        return (
            this.revealed.has(card.id) ||
            (partner !== undefined && this.revealed.has(partner.id)) ||
            (this.level === 2 &&
                this.group === "B" &&
                this.isSelectable(exposure))
        );
    }

    boundPartner(id: number): Card | undefined {
        const other = this.partners.get(id);
        return other === undefined ? undefined : this.cards[other];
    }

    canTake(id: number): boolean {
        const card = this.cards[id];
        const partner = this.boundPartner(id);
        return (
            this.status === "playing" &&
            !!card &&
            this.isOnBoard(card) &&
            this.isSelectable(this.exposure(card)) &&
            (!partner ||
                (this.slotted.length + 2 <= this.capacity &&
                    this.isOnBoard(partner) &&
                    this.isSelectable(this.exposure(partner))))
        );
    }

    cardAt(x: number, y: number): Card | undefined {
        for (let index = this.cards.length - 1; index >= 0; index -= 1) {
            const card = this.cards[index];
            if (
                this.isOnBoard(card) &&
                x >= card.left &&
                x < card.left + 1 &&
                y >= card.top &&
                y < card.top + 1
            ) {
                return card;
            }
        }
        return undefined;
    }

    take(id: number): 0 | 3 | 6 | null {
        const card = this.cards[id];
        if (!this.canTake(id)) return null;

        const partner = this.boundPartner(id);
        const taken = partner ? [card, partner] : [card];
        this.slotted = insertSlotCards(this.slotted, taken);
        this.removeBoardCards(taken, true);
        this.moves += 1;
        let matched: 0 | 3 | 6 = 0;
        for (const kind of new Set(taken.map((tile) => tile.kind))) {
            const indices = this.slotted.flatMap((tile, index) =>
                tile.kind === kind ? [index] : [],
            );
            if (indices.length < 3) continue;
            for (const index of indices.slice(0, 3).reverse())
                this.slotted.splice(index, 1);
            matched = (matched + 3) as 3 | 6;
            this.firstMatchAt ??= this.moves;
        }
        this.lastTaken = matched === 0 ? taken : null;
        if (this.remaining === 0) {
            this.status = "won";
        } else if (
            this.slotted.length === this.capacity ||
            (this.bindings.length > 0 &&
                this.slotted.length === this.capacity - 1 &&
                !this.cards.some((tile) => this.canTake(tile.id)))
        ) {
            this.status = "lost";
        }
        return matched;
    }

    clearSlots(): readonly SlotClearGroup[] | undefined {
        if (!this.canUse("remove")) return undefined;

        const groups = this.slotClearGroups();
        if (!groups) return undefined;
        this.usedProps.add("remove");
        this.applySlotClear(groups);
        return groups;
    }

    private slotClearGroups(): SlotClearGroup[] | undefined {
        const board = this.cards
            .filter((card) => this.isOnBoard(card))
            .sort((a, b) => b.layer - a.layer);
        const selected = new Set<Card>();
        const totals = new Map<number, number>();
        for (const card of this.slotted)
            totals.set(card.kind, (totals.get(card.kind) ?? 0) + 1);
        while (true) {
            const pending = Array.from(totals).find(
                ([, count]) => count % 3 !== 0,
            );
            if (!pending) break;
            const [kind] = pending;
            const card = board.find(
                (tile) => tile.kind === kind && !selected.has(tile),
            );
            if (!card) return undefined;
            const partner = this.boundPartner(card.id);
            for (const tile of partner ? [card, partner] : [card]) {
                if (selected.has(tile) || !this.isOnBoard(tile)) continue;
                selected.add(tile);
                totals.set(tile.kind, (totals.get(tile.kind) ?? 0) + 1);
            }
        }
        return Array.from(totals).map(([kind]) => ({
            kind,
            heldCount: this.slotted.filter((card) => card.kind === kind).length,
            boardCards: Array.from(selected).filter(
                (card) => card.kind === kind,
            ),
        }));
    }

    private applySlotClear(groups: readonly SlotClearGroup[]): void {
        this.removeBoardCards(
            groups.flatMap(({ boardCards }) => boardCards),
            false,
        );
        this.slotted = [];
        this.lastTaken = null;
        this.firstMatchAt ??= "prop";
        if (this.remaining === 0) this.status = "won";
    }

    private removeBoardCards(
        removed: readonly Card[],
        revealNeighbors: boolean,
    ): void {
        for (const card of removed) this.onBoard.delete(card.id);
        if (this.level === 2 && this.group === "B") return;

        for (const card of this.cards) {
            if (!this.isOnBoard(card) || this.isFaceUp(card, 0)) continue;
            const adjacent =
                revealNeighbors &&
                removed.some(
                    (tile) =>
                        card.layer === tile.layer &&
                        Math.abs(card.x - tile.x) +
                            Math.abs(card.y - tile.y) ===
                            1,
                );
            const uncovered =
                !adjacent &&
                this.level === 2 &&
                removed.some((tile) => covers(tile, card)) &&
                this.isSelectable(this.exposure(card));
            if (adjacent || uncovered) this.revealed.add(card.id);
        }
    }
}
