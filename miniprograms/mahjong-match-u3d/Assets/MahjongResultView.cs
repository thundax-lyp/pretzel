using UnityEngine;

internal sealed class MahjongResultView
{
    private readonly Texture2D buttons = Resources.Load<Texture2D>("Result/settings-buttons");
    private readonly Texture2D lettering = Resources.Load<Texture2D>("Result/result-lettering");
    private bool won;
    private static Rect At(float x, float y, float w, float h) => MahjongClassicView.At(x, y, w, h);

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

    private static void DrawBadge(Rect rect, Texture2D tile, float angle)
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
