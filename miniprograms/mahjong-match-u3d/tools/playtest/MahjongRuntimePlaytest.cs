using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using UnityEngine;

public sealed class MahjongRuntimePlaytest : MonoBehaviour
{
    private static readonly BindingFlags Private = BindingFlags.Instance | BindingFlags.NonPublic;

 [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    private static void Launch()
    {
        if (Environment.GetCommandLineArgs().Contains("-mahjong-playtest"))
          new GameObject("Runtime Playtest").AddComponent<MahjongRuntimePlaytest>();
    }

 private static T Field<T>(MahjongTable table, string name) =>
 (T)typeof(MahjongTable).GetField(name, Private).GetValue(table);

  private static void Call(MahjongTable table, string method, object value) =>
        typeof(MahjongTable).GetMethod(method, Private).Invoke(table, new[] { value });

    private static void Require(bool condition, string message)
    {
        if (!condition)
        {
 Debug.LogError("MAHJONG_PLAYTEST_FAILED: " + message);
 Application.Quit(2);
            throw new InvalidOperationException(message);
        }
    }

    private IEnumerator Start()
    {
        Application.runInBackground = true;
        yield return null;
        string path = Environment.GetEnvironmentVariable("MAHJONG_CAPTURE_DIR");
 var table = FindObjectOfType<MahjongTable>();
        var round = Field<MahjongRound>(table, "round");
        var camera = Field<Camera>(table, "cameraView");
        var bodies = Field<Dictionary<MahjongTile, Renderer>>(table, "bodies");
 var audio = table.GetComponent<AudioSource>();
        var tiles = round.Board.ToArray();
        int[] order = { 9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8 };
        Require(tiles.Length == 12 && round.Tray.Count == 0, "Bad tutorial start");
        yield return Capture(path, "tuanjie-tutorial-start");

        for (int step = 0; step < order.Length; step++)
        {
            var tile = tiles[order[step]];
            var body = bodies[tile];
 Vector3 center = body.transform.position;
            var pointer = (Vector2)camera.WorldToScreenPoint(center);
 Physics.SyncTransforms();
 Require(Physics.Raycast(camera.ScreenPointToRay(pointer), out var hit) &&
                hit.collider.gameObject == body.gameObject, "Wrong tile raycast at step " + (step + 1));
 Call(table, "PickAt", pointer);
 Require(round.Board.Count == 11 - step && round.Tray.Count == step % 3 + 1 &&
                round.Tray.Last() == tile && Field<MahjongTile>(table, "flying") == tile &&
 !body.gameObject.activeSelf && audio.isPlaying, "Pick, tray, flight or audio failed");
            Debug.Log($"MAHJONG_CLICK {step + 1}/12 {tile.face} -> tray={round.Tray.Count}");
            if (step == 0) yield return Capture(path, "tuanjie-in-flight");

  float deadline = Time.realtimeSinceStartup + 3;
            while (Field<MahjongTile>(table, "flying") != null && Time.realtimeSinceStartup < deadline)
                yield return null;
            Require(Field<MahjongTile>(table, "flying") == null, "Flight did not settle");
            int settledGroups = (step + 1) / 3;
            Require(round.Tray.Count == (step + 1) % 3 &&
                Field<int>(table, "runs") == (settledGroups + 1) / 2 &&
                Field<int>(table, "triples") == settledGroups / 2, "Wrong settled tray or match");
            if (step == 0) yield return Capture(path, "tuanjie-tray-check");
       if (step == 2) yield return Capture(path, "tuanjie-sequence");
            if (step == 5) yield return Capture(path, "tuanjie-triple");
        }

 Require(round.Cleared && round.Board.Count == 0 && round.Tray.Count == 0, "Did not clear");
        Debug.Log("MAHJONG_TUTORIAL_OK 12 picks, 2 sequences, 2 triples, board=0, tray=0");
        yield return Capture(path, "tuanjie-tutorial-cleared");
 Call(table, "StartRound", false);
        var full = Field<MahjongRound>(table, "round");
 Require(full.Board.Count == 240 && full.Board.Select(tile => tile.layer).Distinct().Count() == 9 &&
            full.Tray.Count == 0, "Bad full board");
        yield return Capture(path, "tuanjie-full-board");
        Debug.Log("MAHJONG_FULL_OK 240 tiles, 9 layers, " + Screen.width + "x" + Screen.height);
 }

    private static IEnumerator Capture(string directory, string name)
    {
        yield return new WaitForEndOfFrame();
 var texture = ScreenCapture.CaptureScreenshotAsTexture();
 File.WriteAllBytes(Path.Combine(directory, name + ".png"), texture.EncodeToPNG());
        Destroy(texture);
    }
}
