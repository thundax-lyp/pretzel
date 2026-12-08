using System;
using System.Linq;
using UnityEditor;
using UnityEngine;

public static class MahjongSmoke
{
    [MenuItem("Mahjong/Verify Fixed Boards")]
 public static void Verify()
    {
        VerifyBoard("tutorial", true, 12, 4, 0);
        VerifyBoard("full-board", false, 240, 48, 32);
        Debug.Log("MAHJONG_SMOKE_OK: tutorial and 240-tile board cleared.");
    }

    private static void VerifyBoard(string name, bool tutorial, int size, int expectedRuns, int expectedTriples)
    {
        var data = JsonUtility.FromJson<MahjongBoard>(Resources.Load<TextAsset>(name).text);
        Require(data.tiles.Length == size, "Wrong board size");
        var round = new MahjongRound(data, tutorial);
        if (tutorial)
        {
            Require(data.tiles.All(tile => tile.layer == 0), "Tutorial tiles are stacked");
            Require(data.tiles.Select(tile => tile.x).Distinct().Count() == 4 &&
                data.tiles.GroupBy(tile => tile.y).Count(row => row.Select(tile => tile.x).Distinct().Count() == 4) == 3,
                "Tutorial is not a 4 by 3 grid");
        }

        int runs = 0;
        int triples = 0;
        for (int step = 0; step < size; step++)
        {
            int index = size - 1 - step;
            MahjongTile tile = data.tiles[index];
            string failure = round.TryPick(tile);
            Require(failure == null, $"{name}: tile {tile.id}: {failure}");
            if (step + 1 < size)
           Require(round.TryPick(round.Board[0]) == "Pick unavailable",
                    "Second pick was accepted during settlement");
            MahjongMatch match = round.FinishPick();
            if (match == MahjongMatch.Run) runs++;
            if (match == MahjongMatch.Triple) triples++;
 Require(!round.Stuck, "Legal replay got stuck");
        }

   Require(round.Cleared, $"{name}: replay did not clear the board");
        Require(runs == expectedRuns && triples == expectedTriples,
            $"{name}: got {runs} sequences and {triples} triples");
    }

    private static void Require(bool valid, string message)
    {
        if (!valid) throw new InvalidOperationException(message);
    }
}
