using System;
using System.Collections.Generic;
using System.Linq;

internal static class MahjongChallenge
{
    [Serializable]
    internal sealed class Layouts
    {
        public MahjongBoard[] layouts;
    }

    private static readonly string[] Suits = { "万", "筒", "条", "字", "花", "季" };
    private static readonly string[][] Names = {
        Numbered("character"), Numbered("dot"), Numbered("bamboo"),
        new[] { "green", "red", "white", "wind-east", "wind-south", "wind-west", "wind-north" },
        new[] { "plum", "orchid", "bamboo", "chrysanthemum" },
        new[] { "spring", "summer", "autumn", "winter" }
    };
    internal static IEnumerable<string> FaceNames => Names.SelectMany(group => group);
    private static readonly int[] RunStarts = { 1, 2, 4, 7 };
    private static readonly int[] TripleRanks = { 1, 5, 6, 7, 8, 9 };

    private static string[] Numbered(string prefix) =>
        Enumerable.Range(1, 9).Select(rank => prefix + "-" + rank).ToArray();

    private static MahjongTile Face(int suit, int rank) => new MahjongTile
    {
        suit = Suits[suit], rank = rank, face = Names[suit][rank - 1],
    };

    private static MahjongTile WithFace(MahjongTile position, MahjongTile face) => new MahjongTile
    {
        id = position.id, x = position.x, y = position.y, layer = position.layer,
        suit = face.suit, rank = face.rank, face = face.face,
    };

    private static void Shuffle<T>(IList<T> items, Random random)
    {
        for (int i = items.Count - 1; i > 0; i--)
        {
            int j = random.Next(i + 1);
            (items[i], items[j]) = (items[j], items[i]);
        }
    }

    private static MahjongTile[] Faces(Random random)
    {
        var groups = new List<MahjongTile[]>();
        for (int suit = 0; suit < 3; suit++)
        {
            foreach (int low in RunStarts)
                for (int i = 0; i < 4; i++)
                    groups.Add(new[] { Face(suit, low), Face(suit, low + 1), Face(suit, low + 2) });
            for (int i = 0; i < (suit == 2 ? 5 : 6); i++)
            {
                var face = Face(suit, TripleRanks[random.Next(TripleRanks.Length)]);
                groups.Add(new[] { face, face, face });
            }
        }
        for (int suit = 3; suit < Suits.Length; suit++)
            for (int rank = 1; rank <= Names[suit].Length; rank++)
            {
                var face = Face(suit, rank);
                groups.Add(new[] { face, face, face });
            }
        Shuffle(groups, random);
        foreach (var group in groups) Shuffle(group, random);
        return groups.SelectMany(group => group).ToArray();
    }

    public static MahjongBoard Deal(MahjongBoard layout, Random random)
    {
        while (true)
        {
            var faces = Faces(random);
            var positions = layout.tiles.GroupBy(tile => tile.layer).SelectMany(layer =>
            {
                var shuffled = layer.ToArray();
                Shuffle(shuffled, random);
                return shuffled;
            }).ToArray();
            var board = new MahjongBoard
            {
                tileWidth = 100, tileHeight = 144, slotCapacity = 6,
                tiles = positions.Select((position, index) =>
                {
                    var tile = WithFace(position, faces[index]);
                    tile.id = index;
                    return tile;
                }).ToArray(),
            };
            if (CanReplay(board.tiles, board.tiles.Reverse(), Array.Empty<MahjongTile>(), board))
                return board;
        }
    }

    private static bool CanReplay(IEnumerable<MahjongTile> tiles, IEnumerable<MahjongTile> order,
        IEnumerable<MahjongTile> initialTray, MahjongBoard data)
    {
        var remaining = tiles.ToList();
        var tray = initialTray.ToList();
        foreach (var tile in order)
        {
            if (remaining.Any(upper => upper.layer > tile.layer &&
                Math.Abs(upper.x - tile.x) < data.tileWidth &&
                Math.Abs(upper.y - tile.y) < data.tileHeight)) return false;
            remaining.Remove(tile);
            tray.Add(tile);
            MahjongRound.RemoveMatch(tray);
            if (tray.Count >= data.slotCapacity) return false;
        }
        return remaining.Count == 0 && tray.Count == 0;
    }

    private static bool SameFace(MahjongTile a, MahjongTile b) => a.suit == b.suit && a.rank == b.rank;

    public static MahjongTile[] ShuffleBoard(IReadOnlyList<MahjongTile> board, Random random)
    {
        if (board.Count < 2 || board.All(tile => SameFace(tile, board[0]))) return null;
        var faces = board.ToArray();
        do Shuffle(faces, random);
        while (faces.Where((face, index) => !SameFace(face, board[index])).Any() == false);
        return board.Select((position, index) => WithFace(position, faces[index])).ToArray();
    }

    private static bool CanPartition(IEnumerable<MahjongTile> tiles)
    {
        foreach (var group in tiles.GroupBy(tile => tile.suit))
        {
            var counts = new int[9];
            foreach (var tile in group) counts[tile.rank - 1]++;
            if (Array.IndexOf(Suits, group.Key) < 3)
            {
                if (!Consume(counts, new HashSet<string>())) return false;
            }
            else if (counts.Any(count => count % 3 != 0)) return false;
        }
        return true;
    }

    private static bool Consume(int[] counts, HashSet<string> deadEnds)
    {
        int first = Array.FindIndex(counts, count => count > 0);
        if (first < 0) return true;
        if (!deadEnds.Add(string.Join(",", counts))) return false;
        if (counts[first] >= 3)
        {
            counts[first] -= 3;
            if (Consume(counts, deadEnds)) return true;
            counts[first] += 3;
        }
        if (first + 2 < counts.Length && counts[first + 1] > 0 && counts[first + 2] > 0)
        {
            for (int index = first; index <= first + 2; index++) counts[index]--;
            if (Consume(counts, deadEnds)) return true;
            for (int index = first; index <= first + 2; index++) counts[index]++;
        }
        return false;
    }

    private static List<MahjongTile> CompleteTray(List<MahjongTile> tray, int available, int capacity)
    {
        if (tray.Count == 0) return new List<MahjongTile>();
        foreach (var tile in tray)
        {
            var choices = new List<MahjongTile[]> { new[] { tile, tile, tile } };
            int suit = Array.IndexOf(Suits, tile.suit);
            if (suit < 3)
                for (int low = Math.Max(1, tile.rank - 2); low <= Math.Min(7, tile.rank); low++)
                    choices.Add(new[] { Face(suit, low), Face(suit, low + 1), Face(suit, low + 2) });
            foreach (var choice in choices)
            {
                var unmatched = new List<MahjongTile>(tray);
                var additions = new List<MahjongTile>();
                foreach (var face in choice)
                {
                    int index = unmatched.FindIndex(other => SameFace(face, other));
                    if (index < 0) additions.Add(face);
                    else unmatched.RemoveAt(index);
                }
                if (additions.Count > Math.Min(available, capacity - tray.Count)) continue;
                var next = new List<MahjongTile>(tray);
                foreach (var face in additions)
                {
                    next.Add(face);
                    MahjongRound.RemoveMatch(next);
                }
                if (next.Count >= tray.Count) continue;
                var rest = CompleteTray(next, available - additions.Count, capacity);
                if (rest != null)
                {
                    additions.AddRange(rest);
                    return additions;
                }
            }
        }
        return null;
    }

    public static MahjongTile[] Repair(IReadOnlyList<MahjongTile> board, IReadOnlyList<MahjongTile> tray,
        MahjongBoard data, Random random)
    {
        if (board.Count == 0 || board.Count > 48 || tray.Count >= data.slotCapacity ||
            (board.Count + tray.Count) % 3 != 0 || CanPartition(board.Concat(tray))) return null;
        var completion = CompleteTray(tray.ToList(), board.Count, data.slotCapacity);
        if (completion == null) return null;
        var order = Enumerable.Range(0, board.Count).OrderByDescending(index => board[index].layer).ToArray();
        var faces = completion.Concat(Faces(random).Take(board.Count - completion.Count)).ToArray();
        var repaired = board.ToArray();
        for (int index = 0; index < order.Length; index++)
            repaired[order[index]] = WithFace(board[order[index]], faces[index]);
        return CanReplay(repaired, order.Select(index => repaired[index]), tray, data) ? repaired : null;
    }
}
