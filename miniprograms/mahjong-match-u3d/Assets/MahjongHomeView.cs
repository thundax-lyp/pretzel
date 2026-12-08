using System;
using System.Linq;
using UnityEngine;

internal sealed class MahjongHomeView
{
    private static readonly Color Cream = new Color32(255, 245, 222, 255);
    private static readonly Color Gold = new Color32(255, 216, 138, 255);
    private static readonly Color PanelColor = new Color32(8, 44, 34, 255);
    private static readonly Color Jade = new Color32(22, 79, 58, 255);
    private readonly Texture2D background = MahjongClassicView.Load("Home/home-background");
    private readonly Texture2D controls = MahjongClassicView.Load("Home/home-controls");
    private const int ShareUnavailableLabel = 39;
    private readonly MahjongClassicView classic;
    private static Rect At(float x, float y, float w, float h) => MahjongClassicView.At(x, y, w, h);

    public MahjongHomeView(MahjongClassicView classic) => this.classic = classic;

    public Rect StartButton => MahjongClassicView.At(76, 923, 440, 112);
    public Rect CollectionButton => MahjongClassicView.At(66, 1054, 135, 136);
    public Rect RankButton => MahjongClassicView.At(228, 1054, 136, 136);
    public Rect ShareButton => MahjongClassicView.At(390, 1054, 136, 136);
    public Rect MenuButton => MahjongClassicView.At(28, 84, 77, 77);
    public Rect RankControl(int index) => index < 3
        ? MahjongClassicView.At(90 + index * 140, 417, 130, 44)
        : MahjongClassicView.At(90 + (index - 3) * 140, 864, 130, 46);
    public Rect ConfirmControl(bool accept) => MahjongClassicView.At(accept ? 315 : 111, 675, 166, 56);

    public void DrawHome(Func<string, Texture2D> face, bool shareUnavailable)
    {
        GUI.DrawTexture(At(0, 0, 592, 1280), background);
        MahjongClassicView.Raised(MenuButton, 24, new Color32(255, 252, 227, 255), new Color32(119, 199, 176, 255));
        MahjongClassicView.DrawMenuBars(MenuButton, MahjongClassicView.Ink);
        DrawControl(At(54, 201, 484, 121), new Rect(0, 0, 512, 128));

        MahjongClassicView.Rounded(At(70, 731, 452, 93), 46, new Color32(45, 129, 104, 55));
        MahjongClassicView.Rounded(At(87, 685, 418, 106), 52, new Color32(76, 183, 145, 255));
        MahjongClassicView.Rounded(At(87, 666, 418, 99), 49, new Color32(132, 221, 158, 255));
        MahjongResultView.DrawBadge(At(97, 474, 144, 205), face("bamboo-2"), -16);
        MahjongResultView.DrawBadge(At(351, 478, 144, 205), face("dot-5"), 17);
        MahjongResultView.DrawBadge(At(207, 418, 178, 251), face("red"), 0);

        MahjongClassicView.Raised(StartButton, 34, new Color32(255, 215, 93, 255), new Color32(218, 157, 49, 255));
        MahjongClassicView.Rounded(At(102, 939, 44, 14), 7, new Color32(255, 243, 178, 255));
        DrawControl(At(96, 941, 400, 62), new Rect(0, 128, 512, 80), MahjongClassicView.Ink);
        DrawHomeShortcut(CollectionButton, 0, new Color32(236, 181, 111, 255));
        DrawHomeShortcut(RankButton, 1, new Color32(157, 209, 242, 255));
        DrawHomeShortcut(ShareButton, 2, new Color32(157, 218, 180, 255));
        if (shareUnavailable) classic.Label(ShareUnavailableLabel, At(70, 1195, 452, 27), MahjongClassicView.Ink);
    }

    private void DrawHomeShortcut(Rect target, int index, Color face)
    {
        MahjongClassicView.Raised(target, 25, new Color32(255, 253, 236, 255), new Color32(222, 210, 174, 255));
        var icon = new Rect(target.x + target.width * 0.22f, target.y + target.height * 0.1f,
            target.width * 0.56f, target.height * 0.56f);
        MahjongClassicView.Rounded(icon, 19, face);
        DrawControl(icon, new Rect(index * 128 + 27, 211, 74, 68), MahjongClassicView.Ink);
        DrawControl(new Rect(target.x + target.width * 0.08f, target.y + target.height * 0.69f,
            target.width * 0.84f, target.height * 0.26f), new Rect(index * 128, 269, 128, 52), MahjongClassicView.Ink);
    }

    public void DrawRank(Texture2D ranking, int tab)
    {
        Panel(MahjongClassicView.At(42, 305, 508, 665));
        classic.Label(24, MahjongClassicView.At(90, 330, 410, 64), Gold);
        for (int index = 0; index < 6; index++)
            Button(RankControl(index), 18 + index, index == tab);
        if (ranking != null)
            GUI.DrawTextureWithTexCoords(MahjongClassicView.At(73, 475, 446, 385), ranking, new Rect(0, 1, 1, -1));
        else
            classic.Label(16, MahjongClassicView.At(90, 644, 410, 40), Cream);
    }

    public void DrawCollection(Func<string, Texture2D> face, int clears)
    {
        Panel(MahjongClassicView.At(42, 296, 508, 700));
        classic.Label(27, MahjongClassicView.At(140, 321, 312, 58), Gold);
        int index = 0;
        foreach (string name in MahjongChallenge.FaceNames)
        {
            Rect tile = MahjongClassicView.At(77 + index % 7 * 63, 389 + index / 7 * 70, 55, 64);
            if (index < clears) GUI.DrawTexture(tile, face(name), ScaleMode.ScaleToFit);
            else MahjongClassicView.Rounded(tile, 7, Jade);
            index++;
        }
        Button(MahjongClassicView.At(209, 870, 174, 60), 23, false);
    }

    public void DrawConfirm()
    {
        Panel(MahjongClassicView.At(44, 482, 504, 278));
        classic.Label(15, MahjongClassicView.At(78, 549, 436, 57), Cream);
        Button(ConfirmControl(false), 25, false);
        Button(ConfirmControl(true), 26, true);
    }

    private void DrawControl(Rect target, Rect source, Color? tint = null)
    {
        GUI.color = tint ?? Color.white;
        MahjongClassicView.Atlas(target, controls, source);
        GUI.color = Color.white;
    }

    internal void Button(Rect target, int label, bool active)
    {
        MahjongClassicView.Rounded(target, 13, new Color32(135, 107, 57, 255));
        MahjongClassicView.Rounded(new Rect(target.x + 2, target.y + 2, target.width - 4, target.height - 4),
            11, active ? new Color32(124, 92, 43, 255) : Jade);
        classic.Label(label, new Rect(target.x + 2, target.y + target.height * 0.16f,
            target.width - 4, target.height * 0.68f), Cream);
    }

    internal static void Panel(Rect rect)
    {
        MahjongClassicView.Rounded(MahjongClassicView.At(0, 0, 592, 1280), 0, new Color(0, 0, 0, 0.71f));
        MahjongClassicView.Rounded(rect, 27, new Color32(188, 148, 74, 255));
        var inner = new Rect(rect.x + 2, rect.y + 2, rect.width - 4, rect.height - 4);
        MahjongClassicView.Rounded(inner, 25, PanelColor);
        var border = new Rect(rect.x + 9, rect.y + 9, rect.width - 18, rect.height - 18);
        MahjongClassicView.Rounded(border, 22, new Color32(55, 91, 70, 255));
        MahjongClassicView.Rounded(new Rect(border.x + 1, border.y + 1, border.width - 2, border.height - 2),
            21, PanelColor);
    }
}
