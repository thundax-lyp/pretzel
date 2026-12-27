import { registerGame } from "../game/game-factory.ts";
import { ArithmeticGame } from "./arithmetic/arithmetic-game.ts";
import { CodebreakerGame } from "./codebreaker/codebreaker-game.ts";
import { ColorHuntGame } from "./color-hunt/color-hunt-game.ts";
import { ColorPlateGame } from "./color-plate/color-plate-game.ts";
import { FindDifferenceGame } from "./find-difference/find-difference-game.ts";
import { MazeGame } from "./maze/maze-game.ts";
import { MemoryFlipGame } from "./memory-flip/memory-flip-game.ts";
import { PetWhackGame } from "./pet-whack/pet-whack-game.ts";
import { ReactionGame } from "./reaction/reaction-game.ts";
import { SchulteGame } from "./schulte/schulte-game.ts";
import { SequenceTraceGame } from "./sequence-trace/sequence-trace-game.ts";
import { NumberSeriesGame } from "./series/number-series-game.ts";
import { RotationGame } from "./rotation/rotation-game.ts";
import { SevenSecondMemoryGame } from "./seven-second-memory/seven-second-memory-game.ts";
import { StroopGame } from "./stroop/stroop-game.ts";
import { WordRecallGame } from "./words/word-recall-game.ts";

let registered = false;

export function registerBuiltInGames(): void {
    if (registered) return;
    registerGame("G01", MemoryFlipGame);
    registerGame("G02", SequenceTraceGame);
    registerGame("G03", SchulteGame);
    registerGame("G04", StroopGame);
    registerGame("G05", ReactionGame);
    registerGame("G06", NumberSeriesGame);
    registerGame("G07", ArithmeticGame);
    registerGame("G08", ColorPlateGame);
    registerGame("G09", WordRecallGame);
    registerGame("G10", MazeGame);
    registerGame("G11", FindDifferenceGame);
    registerGame("G12", RotationGame);
    registerGame("G13", SevenSecondMemoryGame);
    registerGame("G14", PetWhackGame);
    registerGame("G15", CodebreakerGame);
    registerGame("G16", ColorHuntGame);
    registered = true;
}
