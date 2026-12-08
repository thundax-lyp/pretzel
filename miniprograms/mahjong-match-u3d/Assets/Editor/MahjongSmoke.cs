using System;
using System.Linq;
using UnityEditor;
using UnityEngine;

public static class MahjongSmoke
{
    [MenuItem("Mahjong/Verify Fixed Boards")]
    public static void Verify()
    {
        int tutorialOrders = VerifyTutorial();
        VerifyFullBoard();
        Debug.Log($"MAHJONG_SMOKE_OK: {tutorialOrders} tutorial orders and 240-tile board cleared.");
    }

    private static MahjongBoard LoadBoard(string name) =>
        JsonUtility.FromJson<MahjongBoard>(Resources.Load<TextAsset>(name).text);

    private static int VerifyTutorial()
    {
        MahjongBoard data = LoadBoard("tutorial");
        Require(data.tiles.Length == 12 && data.slotCapacity == 6, "Wrong tutorial board or tray size");
        Require(data.tiles.All(tile => tile.layer == 0 && tile.suit == "万"), "Unexpected tutorial tiles");
        Require(data.tiles.GroupBy(tile => tile.y)
            .Count(row => row.Select(tile => tile.x).Distinct().Count() == 4) == 3 &&
            data.tiles.Select(tile => tile.x).Distinct().Count() == 4, "Tutorial is not a 4 by 3 grid");

        var groups = data.tiles.GroupBy(tile => tile.rank).OrderBy(group => group.Key).ToArray();
        Require(groups.Select(group => group.Key).SequenceEqual(new[] { 1, 2, 3 }) &&
            groups.All(group => group.Count() == 4), "Tutorial needs four copies of ranks one, two, and three");

        // Copies of a rank are interchangeable because all tutorial tiles are on the same layer.
        var rankTiles = groups.Select(group => group.ToArray()).ToArray();
        var used = new int[rankTiles.Length];
        var order = new MahjongTile[data.tiles.Length];
        int checkedOrders = 0;
        void Visit(int step)
        {
            if (step == order.Length)
            {
                var round = Replay(data, order, true);
                Require(round.Runs + round.Triples == 4, "Tutorial replay did not make four groups");
                checkedOrders++;
                return;
            }

            for (int rank = 0; rank < rankTiles.Length; rank++)
            {
                if (used[rank] == rankTiles[rank].Length) continue;
                order[step] = rankTiles[rank][used[rank]++];
                Visit(step + 1);
                used[rank]--;
            }
        }

        Visit(0);
        Require(checkedOrders == 34650, "Did not replay every distinct tutorial order");
        return checkedOrders;
    }

    private static void VerifyFullBoard()
    {
        MahjongBoard data = LoadBoard("full-board");
        Require(data.tiles.Length == 240, "Wrong challenge board size");
        var round = Replay(data, data.tiles.Reverse().ToArray(), false);
        Require(round.Runs == 48 && round.Triples == 32,
            $"Challenge replay got {round.Runs} sequences and {round.Triples} triples");
    }

    private static MahjongRound Replay(MahjongBoard data, MahjongTile[] order, bool tutorial)
    {
        var round = new MahjongRound(data, tutorial);
        for (int step = 0; step < order.Length; step++)
        {
            MahjongTile tile = order[step];
            string failure = round.TryPick(tile);
            if (failure != null)
                throw new InvalidOperationException($"Replay step {step + 1}, tile {tile.id}: {failure}");
            if (step + 1 < order.Length)
                Require(round.TryPick(round.Board[0]) == "Pick unavailable",
                    "Second pick was accepted during settlement");
            round.FinishPick();
            Require(!round.Stuck, "Legal replay got stuck");
        }

        Require(round.Cleared, "Replay did not clear the board and tray");
        return round;
    }

    private static void Require(bool valid, string message)
    {
        if (!valid) throw new InvalidOperationException(message);
    }
}
