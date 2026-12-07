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
    private readonly Texture2D menu = MahjongClassicView.Load("Classic/home-menu");
    private readonly MahjongClassicView classic;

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

    public void DrawHome(string notice)
    {
        GUI.DrawTexture(MahjongClassicView.At(0, 0, 592, 1280), background, ScaleMode.ScaleAndCrop);
        MahjongClassicView.Atlas(MenuButton, menu, new Rect(7, 7, 96, 97));
        DrawControl(StartButton, new Rect(94, 889, 562, 137));
        DrawControl(CollectionButton, new Rect(81, 1064, 175, 171));
        DrawControl(RankButton, new Rect(288, 1064, 175, 171));
        DrawControl(ShareButton, new Rect(495, 1064, 175, 171));
        if (!string.IsNullOrEmpty(notice)) GUI.Label(MahjongClassicView.At(70, 1195, 455, 32), notice);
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

    private void DrawControl(Rect target, Rect source)
    {
        source.position -= new Vector2(85, 885);
        MahjongClassicView.Atlas(target, controls, source);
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
