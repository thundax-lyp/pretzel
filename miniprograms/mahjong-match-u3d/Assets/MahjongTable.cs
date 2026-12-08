using System.Collections.Generic;
using UnityEngine;

public sealed class MahjongTable : MonoBehaviour
{
    private const float TileThickness = 0.083f;
    private const float FlightTime = 0.24f;
    private static readonly Color Jade = new Color(0.24f, 0.49f, 0.43f);
 private static readonly Color Highlight = new Color(0.98f, 0.72f, 0.32f);
    private readonly Dictionary<string, Texture2D> faces = new Dictionary<string, Texture2D>();
    private readonly Dictionary<string, Material> faceMaterials = new Dictionary<string, Material>();
    private readonly Dictionary<MahjongTile, Renderer> bodies = new Dictionary<MahjongTile, Renderer>();
    private MahjongRound round;
    private MahjongBoard initialBoard;
    private MahjongBoard[] challengeLayouts;
    private int nextLayout;
    private readonly System.Random random = new System.Random();
    private Camera cameraView;
    private GameObject pile;
    private GameObject cloth;
    private Mesh faceMesh;
    private Mesh cubeMesh;
    private Material bodyMaterial;
    private Material guidedMaterial;
 private Material clothMaterial;
    private AudioSource audioSource;
    private AudioClip pickSound;
    private AudioClip matchSound;
    private AudioClip clearSound;
    private bool tutorial;
    private MahjongTile flying;
    private float flightStart;
    private int runs;
    private int triples;
    private string message;
    private MahjongResultView resultView;
    private readonly MahjongPlatform platform = new MahjongPlatform();
    private MahjongHomeView homeView;
    private MahjongClassicView classic;
    private bool showingSettings;
    private MahjongSettingsView settingsView;
    private AudioSource musicSource;
    private int musicVolume;
    private int soundVolume;
    private int volumeDrag = -1;
    private int settingsNotice = -1;
    private bool nativeFeedback;
    private const string MusicKey = "mahjong-match.music-volume";
    private const string SoundKey = "mahjong-match.sound-volume";
    private bool showingCollection;
    private bool resultRankRequested;
    private bool atHome;
    private bool showingRank;
    private bool confirmHome;
    private bool completionRecorded;
    private MahjongTool? pendingToolShare;
    private int rankTab;
    private string platformNotice;
    private bool ShowingResult => !tutorial && flying == null && (round.Cleared || round.Stuck);

    private void Start()
    {
        cameraView = new GameObject("Table Camera").AddComponent<Camera>();
 cameraView.gameObject.AddComponent<AudioListener>();
 cameraView.transform.SetParent(transform);
 cameraView.orthographic = true;
        cameraView.clearFlags = CameraClearFlags.SolidColor;
        cameraView.backgroundColor = new Color(0.035f, 0.11f, 0.105f);
        cameraView.transform.rotation = Quaternion.Euler(66, 0, 0);
        cameraView.nearClipPlane = 0.1f;
        cameraView.farClipPlane = 50;

        Shader lit = Resources.Load<Shader>("TableSurface");
        bodyMaterial = new Material(lit) { color = Jade };
        guidedMaterial = new Material(lit) { color = Highlight };
        clothMaterial = new Material(lit) { color = new Color(0.10f, 0.27f, 0.23f) };
 faceMesh = new Mesh
        {
            vertices = new[]
    {
                new Vector3(-0.5f, 0, -0.5f), new Vector3(-0.5f, 0, 0.5f),
                new Vector3(0.5f, 0, 0.5f), new Vector3(0.5f, 0, -0.5f),
            },
            uv = new[] { Vector2.zero, Vector2.up, Vector2.one, Vector2.right },
 triangles = new[] { 0, 1, 2, 0, 2, 3 },
        };
        faceMesh.RecalculateNormals();
        cubeMesh = CreateCubeMesh(faceMesh.vertices);

        audioSource = gameObject.AddComponent<AudioSource>();
 audioSource.playOnAwake = false;
        musicSource = gameObject.AddComponent<AudioSource>();
        musicSource.playOnAwake = false;
        musicSource.loop = true;
        musicSource.clip = Resources.Load<AudioClip>("table-music");
        musicVolume = Mathf.Clamp(PlayerPrefs.GetInt(MusicKey, 100), 0, 100);
        soundVolume = Mathf.Clamp(PlayerPrefs.GetInt(SoundKey, 100), 0, 100);
        musicSource.volume = 0.24f * musicVolume / 100;
        audioSource.volume = soundVolume / 100f;
        pickSound = Resources.Load<AudioClip>("tile-select");
        matchSound = Resources.Load<AudioClip>("tile-match");
        clearSound = Resources.Load<AudioClip>("round-clear");

        cloth = CreateBox("Felt", transform, clothMaterial).gameObject;
        classic = new MahjongClassicView();
        homeView = new MahjongHomeView(classic);
        settingsView = new MahjongSettingsView(classic);
        platform.Initialize();
        StartRound(true);
        ReturnHome();
    }

    private static Mesh CreateCubeMesh(Vector3[] topFace)
    {
        var rotations = new[] {
            Quaternion.identity, Quaternion.Euler(180, 0, 0),
            Quaternion.Euler(90, 0, 0), Quaternion.Euler(-90, 0, 0),
            Quaternion.Euler(0, 0, 90), Quaternion.Euler(0, 0, -90),
        };
        var vertices = new Vector3[24];
        var triangles = new int[36];
        int[] faceTriangles = { 0, 1, 2, 0, 2, 3 };
        for (int side = 0; side < rotations.Length; side++)
        {
            for (int corner = 0; corner < topFace.Length; corner++)
                vertices[side * 4 + corner] = rotations[side] * (topFace[corner] + Vector3.up * 0.5f);
            for (int index = 0; index < faceTriangles.Length; index++)
                triangles[side * 6 + index] = side * 4 + faceTriangles[index];
        }
        var mesh = new Mesh { vertices = vertices, triangles = triangles };
        mesh.RecalculateNormals();
        return mesh;
    }

    private MeshRenderer CreateBox(string name, Transform parent, Material material)
    {
        var box = new GameObject(name);
        box.transform.SetParent(parent, false);
        box.AddComponent<MeshFilter>().sharedMesh = cubeMesh;
        var renderer = box.AddComponent<MeshRenderer>();
        renderer.sharedMaterial = material;
        return renderer;
    }

    private void StartRound(bool teaching)
    {
        tutorial = teaching;
        if (teaching)
            initialBoard = JsonUtility.FromJson<MahjongBoard>(Resources.Load<TextAsset>("tutorial").text);
        else
        {
            challengeLayouts ??= JsonUtility.FromJson<MahjongChallenge.Layouts>(
                Resources.Load<TextAsset>("challenge-layouts").text).layouts;
            initialBoard = MahjongChallenge.Deal(challengeLayouts[nextLayout], random);
            nextLayout = (nextLayout + 1) % challengeLayouts.Length;
        }
        RestartRound();
    }

    private void RestartRound()
    {
        CancelToolShare();
        platform.CloseRank();
        resultRankRequested = false;
        round = new MahjongRound(initialBoard, tutorial, platform.SupportsToolShare());
        runs = 0;
        triples = 0;
        flying = null;
        message = "";
        atHome = false;
        platformNotice = "";
        completionRecorded = false;
        DrawBoard();
    }

    private void DrawBoard()
    {
        if (pile != null)
        {
            pile.SetActive(false);
            Destroy(pile);
        }

        bodies.Clear();
        pile = new GameObject("Tile Pile");
        pile.transform.SetParent(transform);
        MahjongBoard data = initialBoard;
        int minX = data.tiles[0].x;
        int minY = data.tiles[0].y;
        int maxX = minX;
        int maxY = minY;
        int top = 0;
 foreach (MahjongTile tile in data.tiles)
        {
            minX = Mathf.Min(minX, tile.x);
            minY = Mathf.Min(minY, tile.y);
            maxX = Mathf.Max(maxX, tile.x);
 maxY = Mathf.Max(maxY, tile.y);
            top = Mathf.Max(top, tile.layer);
        }

        float centerX = (minX + maxX) * 0.5f;
        float centerY = (minY + maxY) * 0.5f;
        float width = data.tileWidth / 100f;
        float depth = data.tileHeight / 100f;
        foreach (MahjongTile tile in round.Board)
        {
            var body = CreateBox(tile.face + " " + tile.id, pile.transform, bodyMaterial);
 body.transform.localPosition = new Vector3(
                (tile.x - centerX) / 100f, tile.layer * TileThickness + TileThickness * 0.5f,
               (tile.y - centerY) / 100f);
 body.transform.localScale = new Vector3(width * 0.92f, TileThickness, depth * 0.87f);
            bodies.Add(tile, body);

            var face = new GameObject("Printed Face");
 face.transform.SetParent(body.transform, false);
 face.transform.localPosition = new Vector3(0, 0.501f, 0);
 face.AddComponent<MeshFilter>().sharedMesh = faceMesh;
 face.AddComponent<MeshRenderer>().sharedMaterial = FaceMaterial(tile.face);
        }

        float tableWidth = (maxX - minX) / 100f + width + 0.24f;
        float tableDepth = (maxY - minY) / 100f + depth + 0.24f;
 cloth.transform.position = new Vector3(0, -0.09f, 0);
 cloth.transform.localScale = new Vector3(tableWidth, 0.16f, tableDepth);
        cameraView.transform.position = new Vector3(0, (top + 1) * TileThickness / 2f, 0)
            - cameraView.transform.forward * 18;
        FitCamera();
 RefreshGuides();
    }

    private Texture2D Face(string name)
  {
        if (!faces.TryGetValue(name, out Texture2D face))
 {
            face = Resources.Load<Texture2D>("Faces/" + name);
           faces.Add(name, face);
        }
        return face;
 }

    private Material FaceMaterial(string name)
    {
        if (!faceMaterials.TryGetValue(name, out Material material))
        {
            material = new Material(Resources.Load<Shader>("PrintedTile")) { mainTexture = Face(name) };
            faceMaterials.Add(name, material);
 }
        return material;
    }

    private void FitCamera()
  {
        // The viewport fits the entire footprint, including the lowest and highest layers.
        const float aspect = 0.57f;
   float width = Mathf.Min(Screen.width, Screen.height * aspect);
    cameraView.pixelRect = new Rect((Screen.width - width) * 0.5f, Screen.height * 0.205f,
            width, Screen.height * 0.64f);
       cameraView.aspect = width / (Screen.height * 0.64f);
 float projectedHeight = cloth.transform.localScale.z * 0.914f + 0.40f;
        cameraView.orthographicSize = Mathf.Max(projectedHeight * 0.5f,
 cloth.transform.localScale.x / (2 * cameraView.aspect)) * 1.03f;
 }

    private void RefreshGuides()
    {
        string suit = round.GuidedSuit;
        foreach (MahjongTile tile in round.Board)
        {
            bodies[tile].sharedMaterial = suit == tile.suit && !round.Covered(tile)
                ? guidedMaterial
     : bodyMaterial;
        }
    }

    private void Update()
  {
        FitCamera();
        if (flying != null && Time.unscaledTime - flightStart >= FlightTime)
        {
 flying = null;
            MahjongMatch match = round.FinishPick();
            runs = round.Runs;
            triples = round.Triples;
            RecordCompletion();

            if (match != MahjongMatch.None)
            {
                message = match == MahjongMatch.Run ? "Sequence matched" : "Triple matched";
         audioSource.PlayOneShot(round.Cleared ? clearSound : matchSound);
            }
            if (round.Repaired)
            {
                message = "No valid groups left. Board refreshed.";
                DrawBoard();
            }
            else
                RefreshGuides();
        }

        if (pendingToolShare.HasValue && platform.TakeToolShareReturn())
        {
            round.ClaimTool(pendingToolShare.Value);
            pendingToolShare = null;
        }

        if (ShowingResult && !resultRankRequested)
        {
            CancelToolShare();
            resultRankRequested = true;
            platform.ShowRank(0, true);
        }
        if (showingSettings)
        {
            if (platform.SettingsServiceFailed()) settingsNotice = 10;
            if (UpdateVolumeDrag()) return;
        }
        if (TryPointer(out Vector2 pointer))
        {
            if (musicVolume > 0 && !musicSource.isPlaying) musicSource.Play();
            HandlePointer(pointer);
        }
  }

    private void HandlePointer(Vector2 pointer)
    {
        Vector2 guiPointer = new Vector2(pointer.x, Screen.height - pointer.y);
        if (showingRank)
        {
            if (homeView.RankControl(0).Contains(guiPointer)) OpenRank(0);
            else if (homeView.RankControl(1).Contains(guiPointer)) OpenRank(1);
            else if (homeView.RankControl(2).Contains(guiPointer)) OpenRank(rankTab);
            else if (homeView.RankControl(3).Contains(guiPointer)) platform.RankPage(-1);
            else if (homeView.RankControl(4).Contains(guiPointer)) platform.RankPage(1);
            else if (homeView.RankControl(5).Contains(guiPointer))
            {
                platform.CloseRank();
                showingRank = false;
                platformNotice = "";
                if (ShowingResult) platform.ShowRank(0, true);
            }
            return;
        }

        if (showingSettings)
        {
            if (MahjongSettingsView.Back(atHome).Contains(guiPointer) ||
                !MahjongSettingsView.Panel(atHome).Contains(guiPointer))
                CloseSettings();
            else if (!atHome && MahjongSettingsView.Leave(false).Contains(guiPointer))
            {
                CloseSettings();
                if (round.Cleared) ReturnHome();
                else confirmHome = true;
            }
            else if (MahjongSettingsView.Feedback(atHome).Contains(guiPointer) && !nativeFeedback)
                settingsNotice = 8;
            else if (MahjongSettingsView.Contact(atHome).Contains(guiPointer))
                settingsNotice = platform.OpenSettingsService(false) ? -1 : 9;
            else if (MahjongSettingsView.Privacy(atHome).Contains(guiPointer))
                settingsNotice = platform.OpenSettingsService(true) ? -1 : 9;
            return;
        }

        if (showingCollection)
        {
            if (MahjongClassicView.At(209, 870, 174, 60).Contains(guiPointer)) showingCollection = false;
            return;
        }

        if (atHome)
        {
            if (homeView.MenuButton.Contains(guiPointer)) OpenSettings();
            else if (homeView.CollectionButton.Contains(guiPointer)) showingCollection = true;
            else if (homeView.StartButton.Contains(guiPointer)) StartRound(!platform.TutorialDone);
            else if (homeView.RankButton.Contains(guiPointer)) OpenRank(0);
            else if (homeView.ShareButton.Contains(guiPointer)) ShareGame();
            return;
        }

        if (confirmHome)
        {
            if (homeView.ConfirmControl(true).Contains(guiPointer)) ReturnHome();
            else if (homeView.ConfirmControl(false).Contains(guiPointer)) confirmHome = false;
            return;
        }

        if (ShowingResult)
        {
            resultView ??= new MahjongResultView();
            if (resultView.SecondaryRect(0).Contains(guiPointer)) ReturnHome();
            else if (resultView.RankRect.Contains(guiPointer)) platform.ShowRank(0, true);
            else if (round.Cleared && resultView.ShareRect.Contains(guiPointer)) ShareGame();
            else if (resultView.ActionRect.Contains(guiPointer))
            {
                if (round.Cleared) StartRound(false);
                else RestartRound();
            }
            return;
        }

        if (flying != null) return;
        if (MahjongClassicView.Menu.Contains(guiPointer))
            OpenSettings();
        else if (tutorial && MahjongClassicView.TutorialButton.Contains(guiPointer))
        {
            if (round.Cleared) StartRound(false);
            else RestartRound();
        }
        else if (!tutorial && MahjongClassicView.Tool(0).Contains(guiPointer))
        {
            if (TryShareForTool(MahjongTool.Shuffle)) return;
            if (round.ShuffleBoard())
            {
                message = "Board shuffled. Tray kept.";
                DrawBoard();
            }
        }
        else if (!tutorial && MahjongClassicView.Tool(1).Contains(guiPointer))
        {
            if (TryShareForTool(MahjongTool.Clear)) return;
            int removed = round.ClearTray();
            if (removed > 0)
            {
                message = round.Repaired ? "Tray cleared. Board refreshed." : $"Removed {removed} from tray";
                if (round.Cleared) audioSource.PlayOneShot(clearSound);
                RecordCompletion();
                DrawBoard();
            }
        }
        else if (!tutorial && MahjongClassicView.Tool(2).Contains(guiPointer))
        {
            if (TryShareForTool(MahjongTool.Undo)) return;
            if (round.Undo())
            {
                runs = round.Runs;
                triples = round.Triples;
                message = "Last pick undone";
                DrawBoard();
            }
        }
        else
            PickAt(pointer);
    }

    private void OpenSettings()
    {
        showingSettings = true;
        settingsNotice = -1;
        nativeFeedback = platform.ShowFeedback(MahjongSettingsView.Feedback(atHome));
    }

    private void CloseSettings()
    {
        if (nativeFeedback) platform.HideFeedback();
        nativeFeedback = false;
        showingSettings = false;
        volumeDrag = -1;
    }

    private bool UpdateVolumeDrag()
    {
        bool touching = Input.touchCount > 0;
        Touch touch = touching ? Input.GetTouch(0) : default;
        Vector2 pointer = touching ? touch.position : (Vector2)Input.mousePosition;
        bool pressed = touching ? touch.phase == TouchPhase.Began : Input.GetMouseButtonDown(0);
        bool released = touching ? touch.phase == TouchPhase.Ended : Input.GetMouseButtonUp(0);
        if (pressed)
        {
            Vector2 point = new Vector2(pointer.x, Screen.height - pointer.y);
            for (int channel = 0; channel < 2; channel++)
                if (MahjongSettingsView.Slider(atHome, channel).Contains(point))
                    volumeDrag = channel;
        }
        if (volumeDrag < 0) return false;
        if ((touching && touch.phase == TouchPhase.Canceled) ||
            (!touching && !released && !Input.GetMouseButton(0)))
        {
            volumeDrag = -1;
            return true;
        }
        int value = MahjongSettingsView.Volume(atHome, volumeDrag, pointer.x);
        if (volumeDrag == 0)
        {
            musicVolume = value;
            musicSource.volume = 0.24f * value / 100;
            if (value == 0) musicSource.Pause();
            else if (!musicSource.isPlaying) musicSource.Play();
        }
        else
        {
            soundVolume = value;
            audioSource.volume = value / 100f;
        }
        if (released)
        {
            PlayerPrefs.SetInt(volumeDrag == 0 ? MusicKey : SoundKey, value);
            PlayerPrefs.Save();
            if (volumeDrag == 1) audioSource.PlayOneShot(pickSound);
            volumeDrag = -1;
        }
        return true;
    }

    private void ReturnHome()
    {
        CancelToolShare();
        platform.CloseRank();
        atHome = true;
        CloseSettings();
        confirmHome = false;
        platformNotice = "";
        pile.SetActive(false);
    }

    private void OpenRank(int tab)
    {
        if (!showingRank) platform.CloseRank();
        showingRank = true;
        rankTab = tab;
        platformNotice = platform.ShowRank(tab) ? "" : "Friends list available in WeChat";
    }

    private void ShareGame()
    {
        platformNotice = platform.Share() ? "" : "Sharing is available in WeChat";
    }

    private void RecordCompletion()
    {
        if (!round.Cleared || completionRecorded) return;
        completionRecorded = true;
        if (tutorial) platform.FinishTutorial();
        else platform.RecordClear();
    }

    private bool TryShareForTool(MahjongTool tool)
    {
        if (!round.CanClaimTool(tool)) return false;
        if (!pendingToolShare.HasValue && platform.StartToolShare()) pendingToolShare = tool;
        return true;
    }

    private void CancelToolShare()
    {
        if (!pendingToolShare.HasValue) return;
        pendingToolShare = null;
        platform.CancelToolShare();
    }

    private void OnDestroy()
    {
        CancelToolShare();
        platform.CloseRank();
        Destroy(cubeMesh);
    }

    private void PickAt(Vector2 pointer)
    {
        if (flying != null) return;
        classic.Measure(initialBoard);
        var guiPoint = new Vector2(pointer.x, Screen.height - pointer.y);
        var tiles = MahjongClassicView.PaintOrder(round);
        MahjongTile tile = null;
        for (int index = tiles.Length - 1; index >= 0; index--)
        {
            if (!classic.TileRect(tiles[index]).Contains(guiPoint)) continue;
            tile = tiles[index];
            break;
        }
        if (tile == null) return;

        string failure = round.TryPick(tile);
        if (failure != null)
        {
            if (!round.Cleared && !round.Stuck) message = failure;
            return;
        }

      message = "";
        flying = tile;
        flightStart = Time.unscaledTime;
 bodies[tile].gameObject.SetActive(false);
 audioSource.PlayOneShot(pickSound);
    }

    private static bool TryPointer(out Vector2 position)
    {
        if (Input.touchCount > 0)
        {
            Touch touch = Input.GetTouch(0);
     position = touch.position;
            return touch.phase == TouchPhase.Ended;
        }
        position = Input.mousePosition;
        return Input.GetMouseButtonUp(0);
 }

    private int Hint()
    {
        if (tutorial && round.Cleared) return 14;
        if (round.Board.Count == 0 && !round.Cleared && !round.Stuck) return 13;
        if (message == "This tile is covered") return 8;
        if (message == "Board shuffled. Tray kept.") return 9;
        if (message.StartsWith("Removed ")) return 10;
        if (message == "Last pick undone") return 11;
        if (round.Repaired) return 12;
        if (round.GuidedSuit == "万") return 4;
        if (round.GuidedSuit == "筒") return 5;
        if (message == "Sequence matched") return 6;
        if (message == "Triple matched") return 7;
        return -1;
    }

    private void OnGUI()
    {
        if (round == null) return;
        if (atHome)
            homeView.DrawHome(platformNotice);
        else
        {
            classic.Measure(initialBoard);
            classic.Draw(round, new MahjongDisplay(Face, tutorial, Hint(), flying,
                (Time.unscaledTime - flightStart) / FlightTime));
        }

        if (ShowingResult && !atHome)
        {
            bool won = round.Cleared;
            (resultView ??= new MahjongResultView()).Draw(round, Face(won ? "red" : "dot-2"),
                Face(won ? "green" : "character-7"), platform.RankTexture, classic);
        }

        if (showingSettings) settingsView.Draw(atHome, tutorial, musicVolume, soundVolume, settingsNotice);
        if (confirmHome) homeView.DrawConfirm();
        if (showingCollection) homeView.DrawCollection(Face, platform.TotalClears);
        if (showingRank) homeView.DrawRank(platform.RankTexture, rankTab);
    }
}
