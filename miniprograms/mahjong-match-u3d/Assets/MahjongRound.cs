using System;
using System.Collections.Generic;

[Serializable]
public sealed class MahjongBoard
{
    public int tileWidth;
    public int tileHeight;
    public int slotCapacity;
    public MahjongTile[] tiles;
}

[Serializable]
public sealed class MahjongTile
{
 public int id;
    public string suit;
    public int rank;
 public int x;
    public int y;
    public int layer;
    public string face;
}

public enum MahjongMatch { None, Run, Triple }

public enum MahjongTool { Shuffle, Clear, Undo }

public sealed class MahjongRound
{
    private readonly MahjongBoard data;
    private readonly bool tutorial;
    private readonly bool supportsToolShare;
    private readonly bool[] claimedTools = new bool[3];
    private readonly List<MahjongTile> board;
    private readonly List<MahjongTile> tray = new List<MahjongTile>();
    private bool settling;
    private readonly Random random = new Random();
    private MahjongTile[] previousBoard;
    private MahjongTile[] previousTray;
    private int previousRuns;
    private int previousTriples;
    public int Runs { get; private set; }
    public int Triples { get; private set; }
    public int ClearedWithTool { get; private set; }
    public int ShuffleUses { get; private set; } = 2;
    public int ClearUses { get; private set; } = 1;
    public int UndoUses { get; private set; } = 3;
    public bool Repaired { get; private set; }
    public bool CanShuffle => CanApplyTool(MahjongTool.Shuffle) && ShuffleUses > 0;
    public bool CanClear => CanApplyTool(MahjongTool.Clear) && ClearUses > 0;
    public bool CanUndo => CanApplyTool(MahjongTool.Undo) && UndoUses > 0;

    public int ToolUses(MahjongTool tool) => tool switch
    {
        MahjongTool.Shuffle => ShuffleUses,
        MahjongTool.Clear => ClearUses,
        MahjongTool.Undo => UndoUses,
        _ => throw new ArgumentOutOfRangeException(nameof(tool))
    };

    private bool CanApplyTool(MahjongTool tool)
    {
        if (tutorial || settling || Cleared || tray.Count >= data.slotCapacity) return false;
        return tool switch
        {
            MahjongTool.Shuffle => board.Exists(tile => tile.suit != board[0].suit || tile.rank != board[0].rank),
            MahjongTool.Clear => tray.Count > 0,
            MahjongTool.Undo => previousBoard != null,
            _ => false
        };
    }

    public bool CanClaimTool(MahjongTool tool) =>
        supportsToolShare && CanApplyTool(tool) && ToolUses(tool) == 0 && !claimedTools[(int)tool];

    public bool ClaimTool(MahjongTool tool)
    {
        if (!CanClaimTool(tool)) return false;
        claimedTools[(int)tool] = true;
        switch (tool)
        {
            case MahjongTool.Shuffle: ShuffleUses++; break;
            case MahjongTool.Clear: ClearUses++; break;
            case MahjongTool.Undo: UndoUses++; break;
        }
        return true;
    }

    public MahjongRound(MahjongBoard data, bool tutorial, bool supportsToolShare = false)
    {
        this.data = data;
        this.tutorial = tutorial;
        this.supportsToolShare = supportsToolShare;
        board = new List<MahjongTile>(data.tiles);
    }

    public IReadOnlyList<MahjongTile> Board => board;
    public IReadOnlyList<MahjongTile> Tray => tray;
    public bool Cleared => board.Count == 0 && tray.Count == 0;
    public bool Stuck => !settling && !Cleared && (tray.Count >= data.slotCapacity || (board.Count == 0 && !CanClear && !CanUndo &&
        !CanClaimTool(MahjongTool.Clear) && !CanClaimTool(MahjongTool.Undo)));

    public string GuidedSuit
    {
 get
        {
            if (!tutorial) return null;
 if (board.Exists(tile => tile.layer == 1)) return "万";
 return board.Exists(tile => tile.suit == "筒") ? "筒" : null;
   }
    }

    public bool Covered(MahjongTile tile)
    {
  return board.Exists(upper =>
            upper.layer > tile.layer &&
            Math.Abs(upper.x - tile.x) < data.tileWidth &&
      Math.Abs(upper.y - tile.y) < data.tileHeight);
    }

 public string TryPick(MahjongTile tile)
    {
        if (settling || Cleared || Stuck || !board.Contains(tile)) return "Pick unavailable";
        if (Covered(tile)) return "This tile is covered";
        string guide = GuidedSuit;
        if (guide != null && tile.suit != guide) return "Follow the highlighted tiles";

        previousBoard = board.ToArray();
        previousTray = tray.ToArray();
        previousRuns = Runs;
        previousTriples = Triples;
        board.Remove(tile);
        tray.Add(tile);
    settling = true;
        return null;
    }

    public MahjongMatch FinishPick()
    {
        if (!settling) return MahjongMatch.None;
        settling = false;
        MahjongMatch match = RemoveMatch(tray);
        if (match == MahjongMatch.Run) Runs++;
        if (match == MahjongMatch.Triple) Triples++;
        Repaired = false;
        if (!tutorial && (match != MahjongMatch.None || board.Count == 48)) Repair();
        return match;
    }

    public bool ShuffleBoard()
    {
        if (!CanShuffle) return false;
        var shuffled = MahjongChallenge.ShuffleBoard(board, random);
        if (shuffled == null) return false;
        Replace(board, shuffled);
        ShuffleUses--;
        previousBoard = null;
        return true;
    }

    public int ClearTray()
    {
        if (!CanClear) return 0;
        int count = Math.Min(3, tray.Count);
        tray.RemoveRange(0, count);
        ClearedWithTool += count;
        ClearUses--;
        previousBoard = null;
        Repaired = false;
        Repair();
        return count;
    }

    public bool Undo()
    {
        if (!CanUndo) return false;
        Replace(board, previousBoard);
        Replace(tray, previousTray);
        Runs = previousRuns;
        Triples = previousTriples;
        UndoUses--;
        previousBoard = null;
        Repaired = false;
        return true;
    }

    private void Repair()
    {
        var repaired = MahjongChallenge.Repair(board, tray, data, random);
        if (repaired == null) return;
        Replace(board, repaired);
        Repaired = true;
    }

    private static void Replace(List<MahjongTile> target, MahjongTile[] tiles)
    {
        target.Clear();
        target.AddRange(tiles);
    }

    internal static MahjongMatch RemoveMatch(List<MahjongTile> tray)
    {
        for (int first = 0; first < tray.Count - 2; first++)
        for (int second = first + 1; second < tray.Count - 1; second++)
        for (int third = second + 1; third < tray.Count; third++)
        {
 MahjongMatch match = Match(tray[first], tray[second], tray[third]);
           if (match == MahjongMatch.None) continue;
 tray.RemoveAt(third);
            tray.RemoveAt(second);
 tray.RemoveAt(first);
            return match;
        }
 return MahjongMatch.None;
    }

    private static MahjongMatch Match(MahjongTile first, MahjongTile second, MahjongTile third)
 {
        if (first.suit != second.suit || first.suit != third.suit) return MahjongMatch.None;
        int a = first.rank;
        int b = second.rank;
        int c = third.rank;
        if (a == b && a == c) return MahjongMatch.Triple;
        if (first.suit != "万" && first.suit != "筒" && first.suit != "条")
            return MahjongMatch.None;

        int min = Math.Min(a, Math.Min(b, c));
        int max = Math.Max(a, Math.Max(b, c));
        return max == min + 2 && a + b + c == 3 * (min + 1)
            ? MahjongMatch.Run
            : MahjongMatch.None;
    }
}
