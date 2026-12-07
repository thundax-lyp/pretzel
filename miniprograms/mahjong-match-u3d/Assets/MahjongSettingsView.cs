using UnityEngine;
using static MahjongClassicView;

internal sealed class MahjongSettingsView
{
    private const float Scale = 592f / 750;
    private static readonly Color Ivory = new Color32(255, 244, 216, 255);
    private static readonly Color Gold = new Color32(235, 194, 106, 255);
    private static readonly Color Dark = new Color32(4, 30, 23, 255);
    private static readonly Color Row = new Color32(12, 56, 42, 255);
    private static readonly Rect GoldButton = new Rect(17, 33, 594, 160);
    private static readonly Rect JadeButton = new Rect(17, 211, 592, 163);
    private static readonly Rect RedButton = new Rect(17, 391, 593, 163);
    private readonly Texture2D panel = Resources.Load<Texture2D>("Result/settings-panel");
    private readonly Texture2D buttons = Resources.Load<Texture2D>("Result/settings-buttons");
    private readonly MahjongClassicView classic;

    public MahjongSettingsView(MahjongClassicView classic) => this.classic = classic;

    private static int Height(bool home) => home ? 664 : 762;
    private static float Top(bool home) => 640 - Height(home) * Scale / 2;

    private static Rect Placed(bool home, float x, float y, float width, float height) =>
        At(296 + (x - width / 2) * Scale, Top(home) + (y - height / 2) * Scale,
            width * Scale, height * Scale);

    public static Rect Panel(bool home) => Placed(home, 0, Height(home) / 2f, 620, Height(home));

    private static Rect Button(bool home, float x, float y, float width, Rect art) =>
        Placed(home, x, y, width, width * art.height / art.width);

    public static Rect Feedback(bool home) => Button(home, -128, 388, 236, JadeButton);
    public static Rect Contact(bool home) => Button(home, 128, 388, 236, JadeButton);
    public static Rect Privacy(bool home) => Button(home, 0, 463, 208, JadeButton);
    public static Rect Leave(bool home) => Button(home, 0, 537, 270, RedButton);
    public static Rect Back(bool home) => Button(home, 0, Height(home) - 64, 218, GoldButton);
    public static Rect Slider(bool home, int channel) => Placed(home, 43, 178 + channel * 86, 397, 66);

    public static int Volume(bool home, int channel, float position)
    {
        Rect track = Placed(home, 43, 178 + channel * 86, 357, 14);
        return Mathf.RoundToInt(Mathf.InverseLerp(track.xMin, track.xMax, position) * 100);
    }

    public void Draw(bool home, bool tutorial, int music, int sound, int notice)
    {
        Rounded(At(0, 0, 592, 1280), 0, new Color32(0, 13, 9, 194));
        Slice(Panel(home), panel, 118, 118 * Scale, 608, 760);
        DrawButton(Placed(home, 0, 65, 274, 72), GoldButton);
        Text(home, 0, 0, 65, 46, Dark);
        VolumeRow(home, 0, music);
        VolumeRow(home, 1, sound);
        Rounded(Placed(home, 0, 331, 490, 2), 0, new Color32(123, 113, 67, 255));
        DrawButton(Feedback(home), JadeButton);
        Text(home, 1, -128, 388, 33, Ivory);
        DrawButton(Contact(home), JadeButton);
        Text(home, 2, 128, 388, 33, Ivory);
        DrawButton(Privacy(home), JadeButton);
        Text(home, 3, 0, 463, 33, Ivory);
        if (!home)
        {
            DrawButton(Leave(home), RedButton);
            Text(home, tutorial ? 5 : 4, 0, 537, 33, Ivory);
        }
        DrawButton(Back(home), GoldButton);
        Text(home, home ? 6 : 7, 0, Height(home) - 64, 33, Dark);
        if (notice >= 0) Text(home, notice, 0, Height(home) - 116, 22, Ivory);
    }

    private void DrawButton(Rect target, Rect artwork)
    {
        var uv = new Rect(artwork.x / 630, 1 - artwork.yMax / 575, artwork.width / 630, artwork.height / 575);
        GUI.DrawTextureWithTexCoords(target, buttons, uv);
    }

    private void Text(bool home, int row, float x, float y, float size, Color ink) =>
        classic.ParityText(row, 296 + x * Scale, Top(home) + y * Scale, size * Scale / (row < 8 ? 44 : 34), ink);

    private void VolumeRow(bool home, int channel, int volume)
    {
        float y = 178 + channel * 86;
        Rounded(Placed(home, 0, y, 520, 69), 20 * Scale, Row);
        Rect track = Placed(home, 43, y, 357, 14);
        Rounded(track, 7 * Scale, Dark);
        float fill = 357 * volume / 100f;
        if (volume > 0)
            Rounded(Placed(home, 43 - (357 - fill) / 2, y, fill, 14), Mathf.Min(7, fill / 2) * Scale, Gold);
        Rounded(Placed(home, 43 - 357 / 2f + fill, y, 30, 30), 15 * Scale, Ivory);
        Atlas(Placed(home, -199, y, 48, 48), AudioIcons, new Rect(channel * 96, 0, 96, 96));
    }

    private Texture2D audioIcons;
    private Texture2D AudioIcons => audioIcons ??= Load("Classic/audio-icons");
}
