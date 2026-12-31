using System;
using System.IO;
using System.Reflection;
using System.Threading;

// Test-only .NET startup hook. Inspect public game state, never emit a password.
public class StartupHook
{
    static object Read(object target,string key)
    {
        Type type = target as Type ?? target.GetType();
        object instance = target is Type ? null : target;
        return type.GetField(key)?.GetValue(instance) ?? type.GetProperty(key)?.GetValue(instance);
    }

    public static void Initialize()
    {
        new Thread(() => {
            while (true) {
                Thread.Sleep(500);
                try {
                    if (!File.Exists("/tmp/probe-request")) continue;
                    Type main=null, net=null, shock=null;
                    foreach (var a in AppDomain.CurrentDomain.GetAssemblies()) {
                        main ??= a.GetType("Terraria.Main");
                        net ??= a.GetType("Terraria.Netplay");
                        shock ??= a.GetType("TShockAPI.TShock");
                    }
                    if (main==null || net==null) continue;
                    var settings=shock==null ? null : Read(Read(shock,"Config"),"Settings");
                    var limit=settings==null ? Read(main,"maxNetPlayers") : Read(settings,"MaxSlots");
                    var password=Read(settings ?? net,"ServerPassword");
                    if (password is not string value || limit==null) continue;
                    File.WriteAllText("/tmp/probe-result",$"{limit}:{value.Length>0}");
                    return;
                } catch (Exception) { return; }
            }
        }) {IsBackground=true}.Start();
    }
}
