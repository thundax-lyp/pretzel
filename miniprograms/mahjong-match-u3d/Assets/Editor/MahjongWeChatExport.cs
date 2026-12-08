using System;
using System.IO;
using System.Linq;
using System.Reflection;
using UnityEditor;
using LitJson;
using UnityEngine;

public static class MahjongWeChatExport
{
    private static FieldInfo Field(object instance, string name) =>
 instance.GetType().GetField(name, BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance)
        ?? throw new MissingFieldException(instance.GetType().FullName, name);

 private static void Set(object instance, string name, object value) =>
        Field(instance, name).SetValue(instance, value);

 public static void Run()
    {
 Debug.Log("MAHJONG_ACTIVE_TARGET: " + EditorUserBuildSettings.activeBuildTarget);
        string appId = Environment.GetEnvironmentVariable("MAHJONG_MATCH_WECHAT_GAME_APP_ID");
        string target = Environment.GetEnvironmentVariable("MAHJONG_WECHAT_OUTPUT");
  if (string.IsNullOrEmpty(appId) || string.IsNullOrEmpty(target))
         throw new InvalidOperationException("Missing private AppID or output directory");

        var exporter = AppDomain.CurrentDomain.GetAssemblies()
            .Select(assembly => assembly.GetType("WeChatWASM.WXConvertCore"))
 .FirstOrDefault(type => type != null)
            ?? throw new InvalidOperationException("WeChat SDK did not load for active build target");
        var settings = exporter.GetProperty("config", BindingFlags.Public | BindingFlags.Static)
 .GetValue(null);
        var project = Field(settings, "ProjectConf").GetValue(settings);
        var compile = Field(settings, "CompileOptions").GetValue(settings);
        var sdk = Field(settings, "SDKOptions").GetValue(settings);
 Set(sdk, "UseFriendRelation", true);
        Set(sdk, "UseMiniGameChat", false);
        Set(project, "Appid", appId);
        Set(project, "projectName", "三缺一吗·3D原型");
  Set(project, "DST", target);
        Set(project, "relativeDST", Path.GetRelativePath(Directory.GetParent(Application.dataPath).FullName, target));
        Set(project, "assetLoadType", 1);
 Set(project, "compressDataPackage", true);
        var orientation = Field(project, "Orientation");
 orientation.SetValue(project, orientation.FieldType.IsEnum ? Enum.ToObject(orientation.FieldType, 0) : (object)0);
 Set(compile, "DevelopBuild", false);
        Set(compile, "AutoProfile", false);
        Set(compile, "Webgl2", true);
     PlayerSettings.defaultInterfaceOrientation = UIOrientation.Portrait;
 EditorUtility.SetDirty((UnityEngine.Object)settings);
 AssetDatabase.SaveAssets();

        var result = exporter.GetMethod("DoExport", new[] { typeof(bool) }).Invoke(null, new object[] { true });
 Debug.Log("MAHJONG_WECHAT_EXPORT_RESULT: " + result);
        if (result.ToString() != "SUCCEED")
            throw new InvalidOperationException("WeChat export did not succeed");
        string minigame = Path.Combine(target, "minigame");
        string openData = Path.Combine(minigame, "open-data");
        string gamePath = Path.Combine(minigame, "game.json");
        JsonData game = JsonMapper.ToObject(File.ReadAllText(gamePath));
        game["plugins"].Remove("Layout");
        File.WriteAllText(gamePath, game.ToJson());
        if (!Directory.Exists(openData)) throw new DirectoryNotFoundException("WeChat open-data context missing");
        File.Copy(Path.Combine(Application.dataPath, "Editor", "WeChat", "rank-index.js"),
            Path.Combine(openData, "index.js"), true);
        foreach (string directory in new[] { "data", "render" })
        {
            string unused = Path.Combine(openData, directory);
            if (Directory.Exists(unused)) Directory.Delete(unused, true);
        }
        File.Delete(Path.Combine(openData, "loading.js"));
        ConfigureLoading(minigame);
        ConfigureOpenDataModule(minigame);
 }

    private static void ConfigureLoading(string minigame)
    {
        const string imagePath = "wx-game-kit/images/mahjong-loading.png";
        File.Copy(Path.Combine(Application.dataPath, "Editor", "WeChat", "mahjong-loading.png"),
            Path.Combine(minigame, imagePath), true);

        string configPath = Path.Combine(minigame, "wx-game-kit", "config.json");
        JsonData config = JsonMapper.ToObject(File.ReadAllText(configPath));
        JsonData loading = config["loadingPage"];
        loading["materialConfig"]["backgroundImage"] = imagePath;
        loading["materialConfig"]["iconImage"] = "";
        loading["iconConfig"]["visible"] = false;
        loading["designWidth"] = 607;
        loading["designHeight"] = 1080;
        loading["scaleMode"] = "SHOW_ALL";
        File.WriteAllText(configPath, config.ToJson());
    }

    private static void ConfigureOpenDataModule(string minigame)
    {
        // WXGameKit can leave its Module property unset in the simulator.
        const string assignment = "Module['GL'] = GL;";
        string frameworkPath = Path.Combine(minigame, "framework.js");
        string framework = File.ReadAllText(frameworkPath);
        if (!framework.Contains(assignment))
            throw new InvalidOperationException("Could not locate the exported GL runtime");
        File.WriteAllText(frameworkPath, framework.Replace(assignment,
            assignment + " GameGlobal.MahjongOpenDataModule = Module;"));

        string openDataBridge = Path.Combine(minigame, "wx-game-kit", "wx-wasm-sdk", "open-data.js");
        string bridge = File.ReadAllText(openDataBridge);
        const string sdkModule = "const { GL } = WXGameKit.Module;\n  const Module = WXGameKit.Module;";
        if (!bridge.Contains(sdkModule))
            throw new InvalidOperationException("Could not locate the SDK open-data GL bridge");
        const string uploadStart = "  if (!textureObject) {";
        const string nextFrame = "  timerId = requestAnimationFrame(hookUnityRender);";
        if (!bridge.Contains(uploadStart) || !bridge.Contains(nextFrame))
            throw new InvalidOperationException("Could not locate the SDK texture upload");
        bridge = bridge.Replace(uploadStart,
            "  const previousTexture = gl.getParameter(gl.TEXTURE_BINDING_2D);\n  try {\n" + uploadStart)
            .Replace(nextFrame,
                "  } finally {\n    gl.bindTexture(gl.TEXTURE_2D, previousTexture);\n  }\n" + nextFrame);
        File.WriteAllText(openDataBridge, bridge.Replace(sdkModule,
            "const Module = WXGameKit.Module || GameGlobal.MahjongOpenDataModule;\n  " +
            "if (!Module || !Module.GL || !Module.GL.currentContext) return;\n  const { GL } = Module;"));
    }
}
