using UnityEngine;

internal sealed class MahjongResultView
{
    private readonly Texture2D buttons = Resources.Load<Texture2D>("Result/settings-buttons");
    private readonly Texture2D lettering = Resources.Load<Texture2D>("Result/result-lettering");
    private bool won;
    private static Rect At(float x, float y, float w, float h) => MahjongClassicView.At(x, y, w, h);

    public static Rect TutorialAction => At(161, 731, 270, 72);

    public void DrawTutorial(MahjongClassicView classic, Texture2D firstTile, Texture2D secondTile, Texture2D thirdTile)
    {
        MahjongClassicView.Rounded(At(0, 0, 592, 1280), 0, new Color(0.07f, 0.20f, 0.18f, 0.59f));
        MahjongClassicView.Raised(At(69, 433, 454, 414), 34, new Color32(255, 249, 225, 255),
            new Color32(217, 184, 120, 255));
        MahjongClassicView.Rounded(At(88, 453, 416, 102), 24, new Color32(255, 229, 151, 255));
        classic.Label(14, At(99, 471, 394, 66), MahjongClassicView.Ink);
        MahjongClassicView.Rounded(At(155, 581, 282, 119), 57, new Color32(224, 244, 219, 255));
        MahjongClassicView.Rounded(At(126, 601, 13, 13), 3, new Color32(238, 135, 117, 255));
        MahjongClassicView.Rounded(At(149, 654, 9, 9), 3, new Color32(87, 175, 192, 255));
        MahjongClassicView.Rounded(At(451, 580, 12, 12), 4, new Color32(87, 175, 192, 255));
        MahjongClassicView.Rounded(At(443, 661, 11, 11), 3, new Color32(238, 135, 117, 255));
        DrawBadge(At(181, 584, 68, 101), firstTile, -9);
        DrawBadge(At(262, 574, 68, 101), secondTile, 0);
        DrawBadge(At(343, 584, 68, 101), thirdTile, 9);

        MahjongClassicView.Raised(TutorialAction, 24, new Color32(122, 218, 144, 255), new Color32(70, 166, 112, 255));
        classic.Label(3, At(178, 746, 236, 36), MahjongClassicView.Ink);
    }

    public Rect ActionRect => won ? At(388, 878, 138, 60) : At(307, 882, 191, 60);
    public Rect SecondaryRect(int index) => won ? At(68, 878, 138, 60) : At(96, 882, 190, 60);
    public Rect ShareRect => At(227, 878, 138, 60);
    public Rect RankRect => At(87, 546, 419, 281);

    public void Draw(MahjongRound round, Texture2D leftTile, Texture2D rightTile,
        Texture2D ranking, MahjongClassicView classic)
    {
        won = round.Cleared;
        MahjongHomeView.Panel(At(42, 300, 508, 680));
        DrawBadge(At(86, 346, 58, 89), leftTile, -18);
        DrawBadge(At(445, 346, 58, 89), rightTile, 18);
        DrawAtlas(At(102, 341, 388, 94), lettering, new Rect(0, won ? 448 : 0, 512, 120));

        int[] values = won
            ? new[] { round.Runs, round.Triples, round.Board.Count + round.Tray.Count, round.ClearedWithTool }
            : new[] { round.Runs, round.Triples, round.Board.Count + round.Tray.Count };
        float spacing = won ? 106 : 132;
        for (int index = 0; index < values.Length; index++)
        {
            float center = 296 + (index - (values.Length - 1) / 2f) * spacing;
            MahjongClassicView.Rounded(At(center - (spacing - 10) / 2, 451, spacing - 10, 73),
                17, new Color32(22, 79, 58, 255));
            Rect caption = index == 3 ? new Rect(512, 568, 256, 80) : new Rect(index * 256, 200, 256, 80);
            DrawAtlas(At(center - 52, 456, 104, 31), lettering, caption);
            string digits = values[index].ToString();
            for (int column = 0; column < digits.Length; column++)
            {
                float x = center + (column - digits.Length / 2f) * 14;
                DrawAtlas(At(x, 489, 14, 28), lettering, new Rect((digits[column] - '0') * 64, 120, 64, 80));
            }
        }
        DrawAtlas(At(171, 530, 250, 51), lettering, new Rect(0, 280, 256, 80));
        if (ranking != null)
            GUI.DrawTextureWithTexCoords(At(86, 579, 420, 247), ranking, new Rect(0, 1, 1, -1));
        else
        {
            classic.Label(16, At(96, 641, 400, 47), Color.white);
            MahjongClassicView.Rounded(At(89, 782, 414, 40), 0, new Color32(228, 240, 188, 255));
            classic.Label(33, At(112, 788, 148, 28), new Color32(23, 61, 41, 255));
        }

        Action(SecondaryRect(0), new Rect(256, 280, 256, 80), false);
        if (won) Action(ShareRect, new Rect(0, 568, 256, 80), false);
        Action(ActionRect, won ? new Rect(256, 568, 256, 80) : new Rect(512, 280, 256, 80), true);
    }

    internal static void DrawBadge(Rect rect, Texture2D tile, float angle)
    {
        Matrix4x4 saved = GUI.matrix;
        GUIUtility.RotateAroundPivot(angle, rect.center);
        GUI.DrawTexture(rect, tile, ScaleMode.ScaleToFit);
        GUI.matrix = saved;
    }

    private void Action(Rect rect, Rect caption, bool primary)
    {
        DrawAtlas(rect, buttons, primary ? new Rect(17, 33, 594, 160) : new Rect(17, 211, 592, 163));
        DrawAtlas(new Rect(rect.x + rect.width * 0.11f, rect.y + rect.height * 0.16f, rect.width * 0.78f,
            rect.height * 0.69f), lettering, caption);
    }

    private void DrawAtlas(Rect dst, Texture2D atlas, Rect src)
    {
        float width = atlas == lettering ? 768 : 630;
        float height = atlas == lettering ? 648 : 575;
        var uv = new Rect(src.x / width, 1 - src.yMax / height, src.width / width, src.height / height);
        GUI.DrawTextureWithTexCoords(dst, atlas, uv);
    }
}
