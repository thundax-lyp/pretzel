using System;
using System.Linq;
using UnityEngine;

internal sealed class MahjongClassicView
{
    private static readonly Color Brass = new Color32(135, 107, 57, 255);
    private static readonly Color Jade = new Color32(8, 51, 37, 255);
    private static readonly Color Felt = new Color32(22, 79, 58, 255);
    internal static readonly Color Ink = new Color32(24, 72, 64, 255);
    private static readonly Color Cream = new Color32(255, 245, 222, 255);
    private static readonly Color Gold = new Color32(235, 194, 106, 255);
    private static readonly Color DisabledTile = new Color32(145, 167, 154, 255);
    private readonly Texture2D table = Load("Classic/table");
    private readonly Texture2D frame = Load("Classic/table-frame");
    private readonly Texture2D emblem = Load("Classic/table-emblem");
    private readonly Texture2D tools = Load("Classic/tools");
    private readonly Texture2D parityType = Load("Classic/parity-type");
    private readonly Texture2D labels = Load("Classic/labels");
    private MahjongBoard measuredBoard;
    private Vector2Int measuredViewport;
    private Rect board;
    private float tileScale;
    private float centerX;
    private float centerY;
    private int tileWidth;
    private int tileHeight;

    internal static Texture2D Load(string path)
    {
        var texture = new Texture2D(2, 2, TextureFormat.RGBA32, false)
        {
            filterMode = FilterMode.Bilinear, wrapMode = TextureWrapMode.Clamp
        };
        if (!texture.LoadImage(Resources.Load<TextAsset>(path).bytes, true))
            throw new InvalidOperationException("Unable to load " + path);
        return texture;
    }

    internal static Rect At(float x, float y, float w, float h) =>
        new Rect(x * Screen.width / 592f, y * Screen.height / 1280f,
            w * Screen.width / 592f, h * Screen.height / 1280f);

    internal static Rect Menu => At(26, 58, 61, 57);
    internal static Rect Slot(int index) => At(119 + index * 60, 164, 55, 82);
    internal static Rect Tool(int index) => At(73 + index * 153, 1119, 145, 99);

    public void Measure(MahjongBoard data) => Measure(data, new Vector2Int(Screen.width, Screen.height));

    internal void Measure(MahjongBoard data, Vector2Int viewport)
    {
        if (measuredBoard == data && measuredViewport == viewport) return;
        measuredBoard = data;
        measuredViewport = viewport;

        int minX = data.tiles.Min(tile => tile.x), maxX = data.tiles.Max(tile => tile.x);
        int minY = data.tiles.Min(tile => tile.y), maxY = data.tiles.Max(tile => tile.y);
        centerX = (minX + maxX) / 2f;
        centerY = (minY + maxY) / 2f;
        tileWidth = data.tileWidth;
        tileHeight = data.tileHeight;
        float horizontal = viewport.x / 592f;
        float vertical = viewport.y / 1280f;
        var available = new Rect(24 * horizontal, 310 * vertical, 544 * horizontal, 758 * vertical);
        float width = maxX - minX + tileWidth + 72;
        float height = maxY - minY + tileHeight + 72;
        tileScale = Mathf.Min(available.width / width, 766 * vertical / height);
        float frameHeight = Mathf.Min(height * tileScale, available.height);
        board = new Rect(available.x, available.center.y - frameHeight / 2, available.width, frameHeight);
    }

    public static MahjongTile[] PaintOrder(MahjongRound round) => round.Board
        .OrderBy(tile => tile.layer).ThenByDescending(tile => tile.y).ThenBy(tile => tile.x).ToArray();

    public Rect TileRect(MahjongTile tile)
    {
        float centerScreenX = board.center.x + (tile.x - centerX) * tileScale;
        float centerScreenY = board.center.y - (tile.y - centerY) * tileScale;
        return new Rect(centerScreenX - tileWidth * tileScale / 2, centerScreenY - tileHeight * tileScale / 2,
            tileWidth * tileScale, tileHeight * tileScale);
    }

    public void Draw(MahjongRound round, MahjongDisplay display)
    {
        GUI.DrawTexture(At(0, 0, 592, 1280), table);
        GUI.DrawTexture(At(224, 58, 144, 61), emblem);
        Rounded(Menu, 15, Brass);
        Rounded(At(27, 59, 57, 54), 14, Jade);
        for (int line = 0; line < 3; line++) Rounded(At(43, 75 + line * 8, 25, 4), 2, Cream);
        string count = (round.Board.Count + round.Tray.Count).ToString();
        float x = 296 - (36 + 10 * count.Length + 18 + 8) / 2f;
        ParityText(11, x + 18, 138, 0.43f, Gold);
        x += 40;
        foreach (char digit in count)
        {
            ParityText(13 + digit - '0', x + 5, 138, 0.43f, Gold);
            x += 10;
        }
        ParityText(12, x + 13, 138, 0.43f, Gold);

        Rounded(At(98, 160, 396, 100), 17, new Color32(0, 16, 12, 180));
        Rounded(At(98, 156, 396, 98), 17, Brass);
        Rounded(At(101, 159, 390, 92), 14, Jade);
        for (int index = 0; index < 6; index++)
        {
            Rect slot = Slot(index);
            Rounded(slot, 8, new Color32(43, 103, 78, 255));
            Rounded(new Rect(slot.x + 2, slot.y + 2, slot.width - 4, slot.height - 4), 6, Felt);
        }

        Slice(board, frame, 44, 34.73f, 360, 360);
        foreach (var tile in PaintOrder(round))
        {
            if (round.Covered(tile)) GUI.color = DisabledTile;
            GUI.DrawTexture(TileRect(tile), display.Face(tile.face));
            GUI.color = Color.white;
        }

        for (int index = 0; index < round.Tray.Count; index++)
        {
            var tile = round.Tray[index];
            Rect slot = At(116.5f + index * 60, 160, 60, 90);
            if (display.Flying == tile)
            {
                Rect from = TileRect(tile);
                float t = Mathf.SmoothStep(0, 1, display.FlightProgress);
                slot = new Rect(Vector2.Lerp(from.position, slot.position, t), Vector2.Lerp(from.size, slot.size, t));
            }
            GUI.DrawTexture(slot, display.Face(tile.face));
        }

        if (display.Tutorial && !round.Cleared)
        {
            Rounded(At(47, 1069, 498, 110), 22, new Color32(3, 31, 22, 225));
            Label(2, At(65, 1079, 462, 28), Cream);
            Label(4, At(65, 1110, 462, 28), Cream);
            Label(5, At(65, 1141, 462, 28), Cream);
        }
        else if (display.Hint >= 0)
        {
            Rounded(At(47, 1069, 498, 44), 19, new Color32(3, 31, 22, 225));
            Label(display.Hint, At(65, 1073, 462, 35), Cream);
        }
        if (!display.Tutorial)
        {
            var available = new[] { round.CanShuffle, round.CanClear, round.CanUndo };
            for (int index = 0; index < 3; index++)
            {
                Rect target = Tool(index);
                var tool = (MahjongTool)index;
                bool claimable = round.CanClaimTool(tool);
                if (!available[index] && !claimable) GUI.color = new Color(0.63f, 0.68f, 0.65f);
                Atlas(target, tools, new Rect(index * 320, 156, 320, 220));
                GUI.color = Color.white;
                Rounded(new Rect(target.xMax - target.width * 0.23f, target.y + 3, target.width * 0.18f,
                    target.height * 0.27f), 10, Jade);
                var digit = new Rect(target.xMax - target.width * 0.18f, target.y + 6,
                    target.width * 0.09f, target.height * 0.22f);
                if (claimable)
                {
                    float stroke = digit.width * 0.12f;
                    float plusX = digit.x - stroke * 0.5f;
                    float y = digit.center.y;
                    float size = stroke * 4;
                    Rounded(new Rect(plusX - size / 2, y - stroke / 2, size, stroke), 0, Color.white);
                    Rounded(new Rect(plusX - stroke / 2, y - size / 2, stroke, size), 0, Color.white);
                }
                Digit(claimable ? '1' : (char)('0' + round.ToolUses(tool)), digit, Color.white);
            }
        }
    }

    internal static void Rounded(Rect rect, float radius, Color color)
    {
        GUI.DrawTexture(rect, Texture2D.whiteTexture, ScaleMode.StretchToFill, true, 0, color, 0,
            radius * Screen.width / 592f);
    }

    internal static void Raised(Rect rect, float radius, Color face, Color baseColor)
    {
        float depth = At(0, 0, 0, 6).height;
        Rounded(new Rect(rect.x, rect.y + depth, rect.width, rect.height - depth), radius, baseColor);
        Rounded(new Rect(rect.x, rect.y, rect.width, rect.height - depth), radius, face);
    }

    internal static void DrawMenuBars(Rect button, Color ink)
    {
        for (int line = 0; line < 3; line++)
            Rounded(new Rect(button.x + button.width * 0.28f, button.y + button.height * (0.29f + line * 0.14f),
                button.width * 0.44f, button.height * 0.07f), 2, ink);
    }

    internal static void Slice(Rect rect, Texture2D texture, float inset, float displayInset, float sourceWidth, float sourceHeight)
    {
        float border = Mathf.Min(At(0, 0, displayInset, 0).width, rect.height * 0.32f);
        float[] xs = { rect.x, rect.x + border, rect.xMax - border, rect.xMax };
        float[] ys = { rect.y, rect.y + border, rect.yMax - border, rect.yMax };
        float insetX = inset * texture.width / sourceWidth;
        float insetY = inset * texture.height / sourceHeight;
        float[] u = { 0, insetX, texture.width - insetX, texture.width };
        float[] v = { 0, insetY, texture.height - insetY, texture.height };
        for (int row = 0; row < 3; row++)
            for (int col = 0; col < 3; col++)
                Atlas(new Rect(xs[col], ys[row], xs[col + 1] - xs[col], ys[row + 1] - ys[row]), texture,
                    new Rect(u[col], v[row], u[col + 1] - u[col], v[row + 1] - v[row]));
    }

    internal void ParityText(int row, float x, float y, float scale, Color color)
    {
        const float width = 512;
        const float height = 64;
        GUI.color = color;
        Atlas(At(x - width * scale / 2, y - height * scale / 2, width * scale, height * scale),
            parityType, new Rect(0, row * height, width, height));
        GUI.color = Color.white;
    }

    internal void Label(int row, Rect target, Color color)
    {
        int[] widths = { 60, 32, 512, 112, 512, 512, 200, 200, 196, 260, 173, 227, 330, 337,
            113, 278, 300, 0, 58, 58, 58, 85, 85, 58, 85, 58, 142, 58, 58, 112, 112,
            112, 141, 113, 58, 58, 58, 112, 58, 220 };
        float sourceWidth = widths[row];
        float width = Mathf.Min(target.width, target.height * sourceWidth / 34);
        var rect = new Rect(target.center.x - width * 0.5f, target.y, width, target.height);
        GUI.color = color;
        Atlas(rect, labels, new Rect((512 - sourceWidth) * 0.5f, row * 34, sourceWidth, 34));
        GUI.color = Color.white;
    }

    private void Digit(char digit, Rect target, Color color)
    {
        GUI.color = color;
        Atlas(target, labels, new Rect((digit - '0') * 24, 17 * 34, 24, 34));
        GUI.color = Color.white;
    }

    internal static void Atlas(Rect dst, Texture2D texture, Rect src)
    {
        var uv = new Rect(src.x / texture.width, 1 - src.yMax / texture.height, src.width / texture.width, src.height / texture.height);
        GUI.DrawTextureWithTexCoords(dst, texture, uv);
    }
}

internal readonly struct MahjongDisplay
{
    public readonly Func<string, Texture2D> Face;
    public readonly bool Tutorial;
    public readonly int Hint;
    public readonly MahjongTile Flying;
    public readonly float FlightProgress;

    public MahjongDisplay(Func<string, Texture2D> face, bool tutorial, int hint, MahjongTile flying, float flightProgress)
    {
        Face = face;
        Tutorial = tutorial;
        Hint = hint;
        Flying = flying;
        FlightProgress = flightProgress;
    }
}
