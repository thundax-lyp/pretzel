using System;
using System.Linq;
using UnityEngine;

internal sealed class MahjongClassicView
{
    private static readonly Color Cream = new Color32(255, 245, 222, 255);
    internal static readonly Color Ink = new Color32(24, 72, 64, 255);
    private static readonly Color DisabledTile = new Color32(145, 167, 154, 255);
    private readonly Texture2D cloth = Load("Classic/table");
    private readonly Texture2D emblem = Load("Classic/table-emblem");
    private static readonly Color32 ToolOutline = new Color32(21, 39, 63, 255);
    private readonly Texture2D tools = Load("Classic/tools");
    private readonly Texture2D toolFace = CreateToolFace();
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
    private MahjongTool lastUsedTool;
    private float toolFeedbackTime = float.NegativeInfinity;

    public void PlayToolFeedback(MahjongTool tool)
    {
        lastUsedTool = tool;
        toolFeedbackTime = Time.unscaledTime;
    }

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

    private static Rect Slot(int index) => At(119 + index * 60, 164, 55, 82);
    private const float ToolBodyTop = 1100;
    private const float ToolBodyHeight = 96;
    private const float ToolLabelTop = ToolBodyTop + ToolBodyHeight;

    private static float ToolLeft(int index) => 73 + index * 153;
    internal static Rect Tool(int index) => At(ToolLeft(index), ToolBodyTop, 145, ToolLabelTop + 28 - ToolBodyTop);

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
        GUI.DrawTexture(At(0, 0, 592, 1280), cloth);
        Raised(Menu, 18, new Color32(72, 192, 171, 255), new Color32(44, 151, 132, 255));
        DrawMenuBars(Menu, Color.white);
        GUI.DrawTexture(At(224, 58, 144, 61), emblem);
        Rounded(At(231, 124, 130, 27), 13, new Color32(190, 230, 215, 255));
        string count = (round.Board.Count + round.Tray.Count).ToString();
        float x = 296 - (36 + 10 * count.Length + 18 + 8) / 2f;
        ParityText(11, x + 18, 138, 0.43f, Ink);
        x += 40;
        foreach (char digit in count)
        {
            ParityText(13 + digit - '0', x + 5, 138, 0.43f, Ink);
            x += 10;
        }
        ParityText(12, x + 13, 138, 0.43f, Ink);

        Raised(At(98, 156, 396, 98), 24, new Color32(255, 253, 243, 255), new Color32(206, 222, 196, 255));
        for (int index = 0; index < 6; index++)
        {
            Rect slot = Slot(index);
            Rounded(slot, 9, new Color32(184, 217, 200, 255));
            Rounded(new Rect(slot.x + 2, slot.y + 3, slot.width - 4, slot.height - 4), 7,
                new Color32(215, 237, 222, 255));
        }

        Raised(board, 27, new Color32(255, 253, 238, 255), new Color32(224, 201, 154, 255));
        var inset = At(0, 0, 9, 9).size;
        Rounded(new Rect(board.position + inset, board.size - inset * 2), 20, new Color32(149, 207, 176, 255));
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
            Rounded(At(47, 1069, 498, 110), 22, new Color32(232, 240, 217, 255));
            Label(2, At(65, 1079, 462, 28), Ink);
            Label(4, At(65, 1110, 462, 28), Ink);
            Label(5, At(65, 1141, 462, 28), Ink);
        }
        else if (display.Hint >= 0)
        {
            Rounded(At(47, 1069, 498, 44), 19, new Color32(232, 240, 217, 255));
            Label(display.Hint, At(65, 1073, 462, 35), Ink);
        }
        if (!display.Tutorial)
        {
            var available = new[] { round.CanShuffle, round.CanClear, round.CanUndo };
            for (int index = 0; index < 3; index++)
            {
                Rect target = Tool(index);
                var tool = (MahjongTool)index;
                bool claimable = round.CanClaimTool(tool);
                bool enabled = available[index] || claimable;
                Color outline = enabled ? ToolOutline : new Color32(98, 108, 123, 255);
                Color face = enabled ? new Color32(65, 161, 247, 255) : new Color32(161, 183, 203, 255);
                Color edge = enabled ? new Color32(18, 108, 198, 255) : new Color32(134, 154, 177, 255);
                float toolLeft = ToolLeft(index);

                Rounded(At(toolLeft + 10.5f, ToolBodyTop + 4, 124, ToolBodyHeight), 28, new Color32(13, 36, 59, 136));
                Rounded(At(toolLeft + 10.5f, ToolBodyTop, 124, ToolBodyHeight), 28, outline);
                Rounded(At(toolLeft + 13.5f, ToolBodyTop + 3, 118, ToolBodyHeight - 6), 25, edge);
                Rect faceRect = At(toolLeft + 14.5f, ToolBodyTop + 4, 116, ToolBodyHeight - 16);
                if (enabled)
                    GUI.DrawTexture(faceRect, toolFace, ScaleMode.StretchToFill, true, 0, Color.white, 0,
                        At(0, 0, 24, 0).width);
                else
                    Rounded(faceRect, 24, face);
                Rounded(At(toolLeft + 26.5f, ToolBodyTop + 10, 23, 5), 2.5f, new Color32(245, 253, 255, 255));
                Rounded(At(toolLeft + 53.5f, ToolBodyTop + 11, 5, 3), 1.5f, new Color32(217, 247, 255, 255));
                float now = Time.unscaledTime;
                float idlePhase = Mathf.Repeat(now - index * 1.45f, 4.35f);
                float idle = display.AnimateTools && enabled
                    ? Mathf.Sin(Mathf.Clamp01(idlePhase / 0.9f) * Mathf.PI)
                    : 0f;
                float feedback = display.AnimateTools && lastUsedTool == tool
                    ? Mathf.Sin(Mathf.Clamp01((now - toolFeedbackTime) / 0.32f) * Mathf.PI)
                    : 0f;
                float iconScale = 1f + idle * 0.07f - feedback * 0.16f;
                const float iconWidth = 89;
                const float iconHeight = iconWidth * 81 / 105;
                float iconTop = ToolBodyTop + (ToolBodyHeight - iconHeight) / 2 - 1.5f;
                Rect icon = At(toolLeft + (145 - iconWidth) / 2, iconTop - idle * 4f + feedback * 3f,
                    iconWidth, iconHeight);
                Vector2 iconSize = icon.size * iconScale;

                GUI.color = enabled ? Color.white : new Color(1f, 1f, 1f, 0.52f);
                Atlas(new Rect(icon.center - iconSize * 0.5f, iconSize), tools, new Rect(index * 256 + 38, 14, 180, 144));
                GUI.color = Color.white;
                Atlas(At(toolLeft + 15, ToolLabelTop, 115, 28), tools, new Rect(index * 256, 160, 256, 96));

                DrawToolBadge(toolLeft + 109.5f, claimable ? 1 : round.ToolUses(tool), claimable, enabled);
            }
        }
    }

    private void DrawToolBadge(float x, int uses, bool claimable, bool enabled)
    {
        Color edge = enabled ? ToolOutline : new Color32(98, 108, 123, 255);
        Color face = enabled ? new Color32(255, 226, 120, 255) : new Color32(234, 239, 245, 255);
        Color ink = enabled ? ToolOutline : new Color32(72, 83, 103, 255);
        float width = claimable ? 37 : 28;
        float y = ToolBodyTop - 4;
        Rounded(At(x - 2, y - 2, width + 4, 32), 16, new Color32(255, 246, 212, 255));
        Rounded(At(x, y, width, 28), 14, edge);
        Rounded(At(x + 2, y + 2, width - 4, 24), 12,
            enabled ? new Color32(253, 187, 82, 255) : new Color32(181, 191, 203, 255));
        Rounded(At(x + 3, y + 3, width - 6, 19), 10, face);
        if (claimable)
        {
            Rounded(At(x + 7, y + 13, 9, 2), 1, ink);
            Rounded(At(x + 10.5f, y + 9.5f, 2, 9), 1, ink);
        }
        Digit((char)('0' + uses), At(x + (claimable ? 18 : 7), y + 5, 14, 18), ink);
    }

    private static Texture2D CreateToolFace()
    {
        const int height = 64;
        var pixels = new Color[height];
        var bottom = new Color32(41, 151, 242, 255);
        var middle = new Color32(59, 185, 249, 255);
        var top = new Color32(107, 223, 255, 255);
        for (int row = 0; row < height; row++)
        {
            float t = row / (height - 1f);
            pixels[row] = t < 0.48f ? Color.Lerp(bottom, middle, t / 0.48f)
                : Color.Lerp(middle, top, (t - 0.48f) / 0.52f);
        }
        var texture = new Texture2D(1, height, TextureFormat.RGBA32, false)
        {
            filterMode = FilterMode.Bilinear, wrapMode = TextureWrapMode.Clamp,
        };
        texture.SetPixels(pixels);
        texture.Apply(false, true);
        return texture;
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
    public readonly bool AnimateTools;

    public MahjongDisplay(Func<string, Texture2D> face, bool tutorial, int hint, MahjongTile flying, float flightProgress,
        bool animateTools)
    {
        Face = face;
        Tutorial = tutorial;
        Hint = hint;
        Flying = flying;
        FlightProgress = flightProgress;
        AnimateTools = animateTools;
    }
}
