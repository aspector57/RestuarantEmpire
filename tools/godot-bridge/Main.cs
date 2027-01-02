// Our own rules, unchanged, live inside Godot .NET: no browser, one call a frame. Run with run.py. A measurement, not the start of a migration.
using Godot; using System; using System.Diagnostics; using System.Collections.Generic; using System.Linq; using System.Text.Json;
public partial class Main : Node {
  Func<string,string> js; double tickMs, worst, parseMs; int frames, events, plates; string engine; HashSet<string> seen=new(); HashSet<int> seated=new(); int errors, paid;
  Stopwatch wall=new();
  static string Read(string p)=>System.IO.File.ReadAllText(p);
  public override void _Ready(){
    engine=OS.GetEnvironment("JSHOST"); var t=Stopwatch.StartNew(); var core=Read(OS.GetEnvironment("CORE"));
    if(engine=="v8"){ var v=new Microsoft.ClearScript.V8.V8ScriptEngine(); v.Execute(core); js=s=>v.Evaluate(s) as string; }
    else { var j=new Jint.Engine(); j.Execute(core); js=s=>j.Evaluate(s).ToString(); }
    GD.Print($"{engine}: rules loaded in {t.ElapsedMilliseconds} ms, Godot {Engine.GetVersionInfo()["string"]}");
    t.Restart(); var d=js("SIM.start({seed:11});for(let d=0;d<30;d++){G.interrupt=null;advance(1,false);}JSON.stringify(SIM.save())"); var thirty=t.ElapsedMilliseconds;
    System.IO.File.WriteAllText(OS.GetEnvironment("OUT"),d); GD.Print($"{engine}: 30 days skipped, {thirty/30.0:F1} ms/day, save {d.Length/1024} KB");
    var save=Read(OS.GetEnvironment("FIXTURE"));
    js("globalThis.fix="+save+";SIM.load(fix.save).ok+''");
    t.Restart(); js("for(let d=0;d<10;d++){G.interrupt=null;advance(1,false);}''"); GD.Print($"{engine}: expansion save loads; {t.ElapsedMilliseconds/10.0:F1} ms/day");
    js("SIM.do('setFloorPlan',{plan:starterFloorPlan()});G.interrupt=null;SIM.open();globalThis.frame=ms=>{const r=SIM.tick(ms,3);if(r&&r.stopped){const c=r.stopped.choices.find(c=>c.affordable);if(c)SIM.answer(r.stopped.uid,c.index)}return JSON.stringify(r)};''");
    wall.Start();
  }
  void Take(JsonElement list){ foreach(var e in list.EnumerateArray()){ if(!seen.Add(e.GetProperty("key").ToString()))continue; events++;
    switch(e.GetProperty("type").GetString()){ case "seated": if(!seated.Add(e.GetProperty("party").GetInt32()))errors++; break; case "plate_served":plates++; if(!seated.Contains(e.GetProperty("party").GetInt32()))errors++; break; case "paid":paid++;break; case "table_free": if(!seated.Remove(e.GetProperty("party").GetInt32()))errors++; break; } } }
  public override void _Process(double delta){
    var t=Stopwatch.StartNew(); var r=js("frame(16.67)"); var a=t.Elapsed.TotalMilliseconds; bool done;
    using(var doc=JsonDocument.Parse(r)){ Take(doc.RootElement.GetProperty("events")); done=doc.RootElement.GetProperty("done").GetBoolean(); }
    if(frames%30==0) js("JSON.stringify(SIM.room())");
    var all=t.Elapsed.TotalMilliseconds; if(frames>60){tickMs+=all; worst=Math.Max(worst,all);} frames++;
    if(done||frames>40000){ using(var doc=JsonDocument.Parse(js("JSON.stringify(SIM.close())"))) Take(doc.RootElement.GetProperty("events"));
      GD.Print($"{engine}: service {frames} frames, bridge mean {tickMs/(frames-61):F3} ms, worst {worst:F2} ms; events {events}, plates {plates}, paid {paid}, still seated {seated.Count}, errors {errors}");
      var ok=js("(()=>{const s=JSON.stringify(SIM.save());const c=G.cash;const r=SIM.load(JSON.parse(s)).ok;return String(r&&G.cash===c)+' sites '+G.sites.length})()"); GD.Print($"{engine}: save, reload, same cash: {ok}"); GetTree().Quit(); }
  }
}
