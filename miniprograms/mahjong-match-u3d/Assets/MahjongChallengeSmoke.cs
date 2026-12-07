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
        var classic = new MahjongClassicView();
        classic.Measure(board, new Vector2Int(592, 1280));
        var original = classic.TileRect(board.tiles.Last());
        classic.Measure(board, new Vector2Int(296, 640));
        var resized = classic.TileRect(board.tiles.Last());
        Require(Vector2.Distance(resized.center, original.center / 2) < 0.01f &&
            Vector2.Distance(resized.size, original.size / 2) < 0.01f,
            "Tile drawing and hit bounds must follow the current viewport");
        classic.Measure(board, new Vector2Int(296, 1280));
        Require(board.tiles.All(tile => {
            var rect = classic.TileRect(tile);
            return rect.xMin > 0 && rect.xMax < 296 && rect.yMin > 0 && rect.yMax < 1280;
        }), "A narrow viewport must keep the entire pile reachable");
        Debug.Log("MAHJONG_LAYOUT_OK: viewport resize updates the shared tile bounds.");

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
        var recoverable = new MahjongRound(failBoard, false, true);
        for (int i = 0; i < 3; i++)
        {
            Require(recoverable.TryPick(failBoard.tiles[0]) == null, "Could not pick for undo");
            recoverable.FinishPick();
            Require(recoverable.Undo(), "Could not exhaust the free undo uses");
        }
        Require(recoverable.TryPick(failBoard.tiles[0]) == null, "Could not pick for clear");
        recoverable.FinishPick();
        Require(recoverable.ClearTray() == 1, "Could not exhaust the free clear use");
        foreach (var tile in failBoard.tiles.Skip(1))
        {
            Require(recoverable.TryPick(tile) == null, "Could not construct empty pile");
            recoverable.FinishPick();
        }
        Require(recoverable.Board.Count == 0 && recoverable.Tray.Count == 5 &&
            !recoverable.CanClear && !recoverable.CanUndo && !recoverable.Stuck,
            "An empty pile must allow a share recovery");
        Require(recoverable.ClaimTool(MahjongTool.Clear) && recoverable.ClearTray() == 3,
            "A share return must restore one clear use");
        Require(!recoverable.ClaimTool(MahjongTool.Clear) && recoverable.Stuck,
            "A consumed share reward cannot be claimed again");
        var replay = new MahjongRound(board, false, true);
        Require(replay.ShuffleBoard() && replay.ShuffleBoard(), "Could not exhaust shuffle");
        Require(replay.ClaimTool(MahjongTool.Shuffle) && replay.ShuffleBoard() &&
            !replay.ClaimTool(MahjongTool.Shuffle), "Shuffle reward must be single-use");
        for (int i = 0; i < 4; i++)
        {
            Require(replay.TryPick(replay.Board.Last()) == null, "Could not pick for rewarded undo");
            replay.FinishPick();
            if (i == 3) Require(replay.ClaimTool(MahjongTool.Undo), "Could not claim exhausted undo");
            Require(replay.Undo(), "Could not use undo");
        }
        Require(replay.TryPick(replay.Board.Last()) == null, "Could not verify exhausted undo");
        replay.FinishPick();
        Require(!replay.ClaimTool(MahjongTool.Undo), "Undo reward must be single-use");
        Debug.Log("MAHJONG_TOOL_SHARE_OK: empty pile recovery and one claim per tool.");
        Debug.Log("MAHJONG_CHALLENGE_OK: random layouts, solvable deals, tools, repair, and failure.");
    }

    private static void Require(bool condition, string message)
    {
        if (!condition) throw new InvalidOperationException(message);
    }
}
#endif
