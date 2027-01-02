using System.Text.Json;
using var doc = JsonDocument.Parse(File.ReadAllText(args[0]));
var seen = new HashSet<string>();
var seated = new HashSet<int>();
int count=0, plates=0, paid=0, missing=0, peak=0, errors=0;
decimal sales=0;
for(int replay=0; replay<2; replay++)
foreach(var e in doc.RootElement.GetProperty("ev").EnumerateArray()){
 if(!seen.Add(e.GetProperty("key").GetString()!)) continue;
 int Party()=>e.GetProperty("party").GetInt32();
 switch(e.GetProperty("type").GetString()){
 case "seated":
  count++; if(!seated.Add(Party()))errors++;
  if(e.GetProperty("tables").ValueKind==JsonValueKind.Null)missing++;
  peak=Math.Max(peak,seated.Count);break;
 case "plate_served": plates++;if(!seated.Contains(Party()))errors++;break;
 case "paid": paid++;sales+=e.GetProperty("amount").GetDecimal();if(!seated.Contains(Party()))errors++;break;
 case "table_free":if(!seated.Remove(Party()))errors++;break;
 }
}
Console.WriteLine(JsonSerializer.Serialize(new {events=seen.Count,count,plates,paid,sales,missing,peak,errors,remaining=seated.Count}));
if(errors!=0||seated.Count!=0||count==0||plates==0||paid==0) Environment.ExitCode=1;