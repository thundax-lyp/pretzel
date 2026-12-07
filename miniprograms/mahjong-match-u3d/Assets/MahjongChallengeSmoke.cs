#if UNITY_EDITOR
using System;
using System.Linq;
using UnityEngine;

public static class MahjongChallengeSmoke
{
    public static void Verify()
    {
        var layouts = JsonUtility.FromJson<MahjongChallenge.Layouts>(
            Resources.Load<TextAsset>("challenge-layouts").text).layouts;
        var random = new System.Random(254);
        Require(layouts.Length == 3, "Expected three official layouts");
        foreach (var layout in layouts)
        {
            var first = MahjongChallenge.Deal(layout, random);
            var second = MahjongChallenge.Deal(layout, random);
            Require(!first.tiles.Select(tile => tile.face).SequenceEqual(second.tiles.Select(tile => tile.face)), "Repeated deal");
            var round = new MahjongRound(first, false);
            foreach (var tile in first.tiles.Reverse())
            {
                Require(round.TryPick(tile) == null, "Rejected legal replay");
                round.FinishPick();
            }
            Require(round.Cleared && round.Runs == 48 && round.Triples == 32, "Deal did not clear");
        }

        var board = MahjongChallenge.Deal(layouts[0], random);
        var tools = new MahjongRound(board, false);
        var picked = board.tiles.Last();
        Require(tools.TryPick(picked) == null, "Could not take top tile");
        Require(!tools.Undo() && !tools.ShuffleBoard() && tools.ClearTray() == 0, "Tool available during flight");
        tools.FinishPick();
        Require(tools.Undo() && tools.Board.Count == 240 && tools.Tray.Count == 0 && tools.UndoUses == 2, "Undo failed");
        Require(tools.TryPick(picked) == null, "Could not retry pick");
        tools.FinishPick();
        Require(tools.ShuffleBoard() && tools.Tray.Single() == picked && tools.ShuffleUses == 1 && !tools.CanUndo, "Shuffle failed");
        Require(tools.ClearTray() == 1 && tools.Board.Count == 239 && tools.Tray.Count == 0 && tools.ClearUses == 0, "Clear failed");

        var repairBoard = new MahjongBoard { tileWidth = 100, tileHeight = 144, slotCapacity = 6,
            tiles = new[] {
                new MahjongTile { id = 0, suit = "万", rank = 1, face = "character-1" },
                new MahjongTile { id = 1, suit = "筒", rank = 2, face = "dot-2", x = 100 },
                new MahjongTile { id = 2, suit = "条", rank = 3, face = "bamboo-3", x = 200 },
            } };
        var repaired = MahjongChallenge.Repair(repairBoard.tiles, Array.Empty<MahjongTile>(), repairBoard, random);
        Require(repaired != null && repaired.Select(tile => tile.x).SequenceEqual(repairBoard.tiles.Select(tile => tile.x)),
            "Repair failed to preserve positions");

        var failBoard = new MahjongBoard { tileWidth = 100, tileHeight = 144, slotCapacity = 6,
            tiles = Enumerable.Range(0, 6).Select(index => new MahjongTile
                { id = index, suit = "字", rank = index + 1, face = "test", x = index * 100 }).ToArray() };
        var failed = new MahjongRound(failBoard, false);
        foreach (var tile in failBoard.tiles)
        {
            Require(failed.TryPick(tile) == null, "Could not construct full tray");
            failed.FinishPick();
        }
        Require(failed.Stuck && !failed.CanUndo && !failed.CanClear, "Full tray must end the challenge");
        Debug.Log("MAHJONG_CHALLENGE_OK: random layouts, solvable deals, tools, repair, and failure.");
    }

    private static void Require(bool condition, string message)
    {
        if (!condition) throw new InvalidOperationException(message);
    }
}
#endif
