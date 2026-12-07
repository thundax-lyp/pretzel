using System;
using System.Runtime.InteropServices;
using UnityEngine;
#if (UNITY_WEBGL || WEIXINMINIGAME) && !UNITY_EDITOR
using WeChatWASM;
#endif

internal sealed class MahjongPlatform
{
    private const string TotalKey = "mahjong-match.total-clears";
    private const string TutorialKey = "mahjong-match.tutorial-completed";
    public Texture2D RankTexture { get; private set; }
    private bool ready;

#if (UNITY_WEBGL || WEIXINMINIGAME) && !UNITY_EDITOR
    [DllImport("__Internal")] private static extern int MahjongTutorialDone();
    [DllImport("__Internal")] private static extern void MahjongFinishTutorial();
    [DllImport("__Internal")] private static extern void MahjongRecordClear();
    [DllImport("__Internal")] private static extern int MahjongTotalClears();
    [DllImport("__Internal")] private static extern int MahjongShare();
    [DllImport("__Internal")] private static extern int MahjongCanShareTool();
    [DllImport("__Internal")] private static extern int MahjongToolShareStart();
    [DllImport("__Internal")] private static extern int MahjongToolShareTakeReturn();
    [DllImport("__Internal")] private static extern void MahjongToolShareCancel();
    [DllImport("__Internal")] private static extern int MahjongSettingsService(int privacy);
    [DllImport("__Internal")] private static extern int MahjongSettingsServiceFailed();
    [DllImport("__Internal")] private static extern int MahjongFeedback(float x, float y, float width, float height);
    [DllImport("__Internal")] private static extern void MahjongFeedbackClose();
    [DllImport("__Internal")] private static extern void MahjongRank(int tab, int preview);
    [DllImport("__Internal")] private static extern void MahjongRankPage(int step);
    [DllImport("__Internal")] private static extern void MahjongRankClose();
#endif

    public void Initialize()
    {
#if (UNITY_WEBGL || WEIXINMINIGAME) && !UNITY_EDITOR
        WX.InitSDK(_ => ready = true);
#endif
    }

    public bool TutorialDone
    {
        get
        {
#if (UNITY_WEBGL || WEIXINMINIGAME) && !UNITY_EDITOR
            return MahjongTutorialDone() != 0;
#else
            return PlayerPrefs.GetInt(TutorialKey, 0) != 0;
#endif
        }
    }

    public void FinishTutorial()
    {
#if (UNITY_WEBGL || WEIXINMINIGAME) && !UNITY_EDITOR
        MahjongFinishTutorial();
#else
        PlayerPrefs.SetInt(TutorialKey, 1);
        PlayerPrefs.Save();
#endif
    }

    public void RecordClear()
    {
#if (UNITY_WEBGL || WEIXINMINIGAME) && !UNITY_EDITOR
        MahjongRecordClear();
#else
        PlayerPrefs.SetInt(TotalKey, TotalClears + 1);
        PlayerPrefs.Save();
#endif
    }

    public int TotalClears
    {
        get
        {
#if (UNITY_WEBGL || WEIXINMINIGAME) && !UNITY_EDITOR
            return MahjongTotalClears();
#else
            return PlayerPrefs.GetInt(TotalKey, 0);
#endif
        }
    }

    public bool OpenSettingsService(bool privacy)
    {
#if (UNITY_WEBGL || WEIXINMINIGAME) && !UNITY_EDITOR
        return MahjongSettingsService(privacy ? 1 : 0) != 0;
#else
        return false;
#endif
    }

    public bool SettingsServiceFailed()
    {
#if (UNITY_WEBGL || WEIXINMINIGAME) && !UNITY_EDITOR
        return MahjongSettingsServiceFailed() != 0;
#else
        return false;
#endif
    }

    public bool ShowFeedback(Rect rect)
    {
#if (UNITY_WEBGL || WEIXINMINIGAME) && !UNITY_EDITOR
        return MahjongFeedback(rect.x / Screen.width, rect.y / Screen.height,
            rect.width / Screen.width, rect.height / Screen.height) != 0;
#else
        return false;
#endif
    }

    public void HideFeedback()
    {
#if (UNITY_WEBGL || WEIXINMINIGAME) && !UNITY_EDITOR
        MahjongFeedbackClose();
#endif
    }

    public bool SupportsToolShare()
    {
#if (UNITY_WEBGL || WEIXINMINIGAME) && !UNITY_EDITOR
        return MahjongCanShareTool() != 0;
#else
        return false;
#endif
    }

    public bool StartToolShare()
    {
#if (UNITY_WEBGL || WEIXINMINIGAME) && !UNITY_EDITOR
        return MahjongToolShareStart() != 0;
#else
        return false;
#endif
    }

    public bool TakeToolShareReturn()
    {
#if (UNITY_WEBGL || WEIXINMINIGAME) && !UNITY_EDITOR
        return MahjongToolShareTakeReturn() != 0;
#else
        return false;
#endif
    }

    public void CancelToolShare()
    {
#if (UNITY_WEBGL || WEIXINMINIGAME) && !UNITY_EDITOR
        MahjongToolShareCancel();
#endif
    }

    public bool Share()
    {
#if (UNITY_WEBGL || WEIXINMINIGAME) && !UNITY_EDITOR
        return MahjongShare() != 0;
#else
        return false;
#endif
    }

    public bool ShowRank(int tab, bool preview = false)
    {
#if (UNITY_WEBGL || WEIXINMINIGAME) && !UNITY_EDITOR
        if (!ready) return false;
        try
        {
            if (RankTexture == null)
            {
                RankTexture = new Texture2D(560, preview ? 330 : 490, TextureFormat.RGBA32, false);
                RankTexture.SetPixels32(new Color32[RankTexture.width * RankTexture.height]);
                RankTexture.Apply();
                WX.GetOpenDataContext();
                WX.ShowOpenData(RankTexture, 0, 0, RankTexture.width, RankTexture.height);
            }
            MahjongRank(tab, preview ? 1 : 0);
            return true;
        }
        catch (Exception error)
        {
            Debug.LogWarning("Mahjong rank could not open: " + error.GetType().Name);
            CloseRank();
        }
#endif
        return false;
    }

    public void RankPage(int step)
    {
#if (UNITY_WEBGL || WEIXINMINIGAME) && !UNITY_EDITOR
        if (RankTexture != null) MahjongRankPage(step);
#endif
    }

    public void CloseRank()
    {
#if (UNITY_WEBGL || WEIXINMINIGAME) && !UNITY_EDITOR
        if (RankTexture == null) return;
        MahjongRankClose();
        WX.HideOpenData();
        UnityEngine.Object.Destroy(RankTexture);
        RankTexture = null;
#endif
    }
}
