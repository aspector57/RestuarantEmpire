/* HOUSE EVENTS -- things that happen during a service and ask something of you.
   The night itself raises them (rules.js calls runAgenda), so a watched night pauses to ask and a
   skipped one takes your standing order for that kind, or the cautious choice, at the same minute.
   Chance comes from S.eventLuck, a stream of its own. Choices can leave a thread that returns days
   later. No page code. */
"use strict";

const EVENTS_PACE = {
  settleDays: 14,        // the opening fortnight is the busiest
  earlyDays: 60,
  second: { opening:0.55, early:0.15 },     // chance of a second decision on a night
  later: 0.4,                               // chance of any, once established
  gap: 60                                   // minutes between two on one night
};

/* ---------- what a choice can do ---------- */
function spend(n){ G.cash -= n; G.ledger.running = (G.ledger.running || 0) + n; }
function earn(n){ G.cash += n; G.ledger.revenue += n; }
function nudge(x){ G.rep.standing = clamp01(G.rep.standing + x); }
const TALK = 0.25;          // one evening is worth a night or so of diners telling people, not a week
function talk(n){ G.rep.word = Math.max(0, (G.rep.word == null ? G.rep.meals : G.rep.word) + n * TALK); }
function cheer(people, x){ for(const p of people) p.morale = clamp01((p.morale == null ? 0.8 : p.morale) + x); }
function everyone(){ return [...G.cooks, ...G.servers]; }
function hired(){ return everyone().filter(p => !(G.chefIsYou && p === G.cooks[0])); }
function later(id, days, data){ (G.threads || (G.threads = [])).push({ id, due: G.day + days, data: data || {} }); }
/* A table that was not going to walk in otherwise. `share` of its bill goes back to them. */
function seatExtra(S, size, share){
  const before = S.d.revenue, covers = S.d.covers;
  partyArrives(S, S.m, size);
  const bill = S.d.revenue - before;
  if(share) spend(bill * share);        // comped: the bill is rung up and you pay it back
  return { bill, seated: S.d.covers - covers };
}
function sour(S, x){ S.goodwill = Math.min(S.goodwill, x); }
function faceFrom(S, kind, dish, extra){
  const p = newGuest(Object.assign({ kind, size:2, taste:null, patience:30, dish, mood:"delighted",
                                     occasion:null, why:null }, extra), S.eventLuck);
  if(p) p.next = G.day + 5 + Math.floor(S.eventLuck() * 6);
  return p;
}
function bestSeller(){
  const on = [...G.onMenu].map(id => RECIPES.find(r => r.id === id)).filter(r => r && !r.licence);
  return on.sort((a, b) => (G.sold[b.id] || 0) - (G.sold[a.id] || 0))[0] || null;
}
function kitchenSkill(){ return avgSkill(cooksOn()); }
const pickFrom = (S, list) => list.length ? list[Math.floor(S.eventLuck() * list.length)] : null;

/* ---------- the events ----------
   when(S)  -> what it is about, or null if it cannot happen tonight
   tell(f)  -> { title, body, why }
   choices(S, f) -> [{ label, hint, run() -> what happened }]
   safe     -> the choice taken when nobody answers
   routine  -> may be given a standing order                                                     */
const HOUSE_EVENTS = [
  {
    id:"opening-friends", opening:true, once:true, safe:1,
    when: () => ({}),
    tell: () => ({ title:"Your old kitchen friends are at the door.",
      body:"Six people you cooked beside for years, come to see your first night. They are expecting to be looked after.",
      why:"They eat out constantly and they talk." }),
    choices: (S) => [
      { label:"Feed them on the house", hint:"No takings from six seats. They will remember it.",
        run(){ const t = seatExtra(S, 6, 1); talk(500); later("friends-return", 7, { warmth:2 });
               return `Your friends ate for nothing (${formatMoney(t.bill)} of food and seats).`; } },
      { label:"Half price", hint:"Some takings, some goodwill.",
        run(){ const t = seatExtra(S, 6, 0.5); talk(220); later("friends-return", 9, { warmth:1 });
               return `Your friends paid half: ${formatMoney(t.bill / 2)}.`; } },
      { label:"Charge them like anyone", hint:"Full takings tonight. Nothing after.",
        run(){ const t = seatExtra(S, 6, 0); cheer(everyone(), -0.02);
               return `Your friends paid the full ${formatMoney(t.bill)}, a little surprised.`; } }
    ]
  },
  {
    id:"friends-return", follow:true, safe:0,
    when: () => ({}),
    tell: (f) => ({ title:"Your friends are back, and they have brought colleagues.",
      body: f.warmth > 1 ? "Eight of them this time. \"I told everyone at work.\"" : "Four of them, asking if there is room.",
      why:"This is what that first night bought." }),
    choices: (S, f) => [
      { label:"Squeeze them all in", hint:"A big table now; the room is served a little worse.",
        run(){ const t = seatExtra(S, f.warmth > 1 ? 8 : 4, 0); sour(S, 0.96); talk(250);
               if(G.guests.length < GUESTS.most) faceFrom(S, "Local", t.seated ? (bestSeller() || {}).id : null);
               return `Took the whole table: ${formatMoney(t.bill)}.`; } },
      { label:"Seat four and apologize", hint:"Protect the service.",
        run(){ const t = seatExtra(S, 4, 0); talk(80); return `Seated four of them: ${formatMoney(t.bill)}.`; } }
    ]
  },
  {
    id:"off-menu", minDay:1, cooldown:9, routine:true, safe:2,
    when(S){
      const r = pickFrom(S, RECIPES.filter(r => !G.onMenu.has(r.id) && !r.licence && (G.stations[r.station] || []).length));
      if(r) return { dish:r.id, name:r.name, cost:Math.ceil(plateCost(r) * 2 + 4) };
      return { dish:null, name:pickFrom(S, CRAVINGS), cost:14 };      // a kitchen that already cooks all it can
    },
    tell: (f) => ({ title:`A guest asks if you could make ${f.name}.`,
      body:"It is not on the card. They say a place they used to love did it, and it has been years.",
      why:"Get it right and you may have somebody for life. Get it wrong in front of them and they will say so." }),
    choices: (S, f) => [
      { label:"Cook it for them", hint:`About ${formatMoney(f.cost)} in ingredients. Depends on your kitchen.`,
        run(){
          spend(f.cost); sour(S, 0.98);
          if(S.eventLuck() < 0.35 + kitchenSkill() * 0.6){
            talk(300); nudge(0.004); faceFrom(S, "Local", f.dish || (bestSeller() || {}).id);
            if(f.dish) later("asked-again", 8, f);
            return `The ${f.name} came out beautifully. They have promised to be back.`;
          }
          nudge(-0.006);
          return `The ${f.name} did not come out right, and they could tell.`;
        } },
      { label:"Offer your best dish instead", hint:"Costs a plate; safe.",
        run(){ spend(6); talk(90); return "They took the recommendation, on the house, and seemed happy enough."; } },
      { label:"Say it is not on the card", hint:"Costs nothing.",
        run(){ return "They ordered from the card without much enthusiasm."; } }
    ]
  },
  {
    id:"asked-again", follow:true, safe:1,
    when(S, f){ return G.onMenu.has(f.dish) ? null : f; },
    tell: (f) => ({ title:`People are asking for the ${f.name}.`,
      body:"Word of the plate you made has got round. Your server has been asked twice tonight.",
      why:"Adding it puts another thing on the pass." }),
    choices: (S, f) => [
      { label:"Put it on the card", hint:"Another dish to stock and cook.",
        run(){ G.onMenu.add(f.dish); talk(250); for(const k in RECIPES.find(r => r.id === f.dish).ing) orderStock(k, 12);
               return `${f.name} is on the card now.`; } },
      { label:"Keep it as a secret for regulars", hint:"Small, steady goodwill; no new work.",
        run(){ nudge(0.004); talk(100); return `${f.name} stays off the card, for those who know to ask.`; } }
    ]
  },
  {
    id:"blogger", minDay:2, cooldown:30, safe:1,
    when: () => G.onMenu.size ? { dish:(bestSeller() || {}).name } : null,
    tell: () => ({ title:"A local food blogger is photographing the menu.",
      body:"Their posts get read on this street. They have not asked for anything yet.",
      why:"The write-up appears in a few days, and it will be about the food they actually got." }),
    choices: (S) => [
      { label:"Send out a tasting on the house", hint:"$35. A bigger story, good or bad.",
        run(){ spend(35); later("post", 3, { reach:2 }); return "Sent three plates over. Now it is up to the food."; } },
      { label:"Treat them like anyone", hint:"A smaller story.",
        run(){ later("post", 3, { reach:1 }); return "They ate, paid and left, still typing."; } },
      { label:"Ask them not to photograph the room", hint:"No story at all. Your guests appreciate it.",
        run(){ sour(S, 1); nudge(0.002); return "They put the camera away, a little put out."; } }
    ]
  },
  {
    id:"post", follow:true, quiet:true, safe:0,
    when: () => ({}),
    tell: () => ({ title:"", body:"", why:"" }),
    choices: (S, f) => [
      { label:"Read it", run(){
          const quality = clamp01(ingredientQuality() * 0.4 + kitchenSkill() * 0.6);
          const good = quality >= 0.55;
          nudge((good ? 0.008 : -0.008) * f.reach); talk(good ? 250 * f.reach : 0);
          return good ? "The blogger's post is up: \"Worth crossing town for.\"" : "The blogger's post is up: \"Nice room. The food is not there yet.\"";
        } }
    ]
  },
  {
    id:"birthday-table", minDay:1, cooldown:8, routine:true, safe:2,
    when: () => ({}),
    tell: () => ({ title:"Table three is celebrating a birthday.",
      body:"One of them has just whispered it to your server.",
      why:"A small thing now is the kind of evening people tell, and come back for." }),
    choices: (S) => [
      { label:"Dessert with a candle", hint:"$6.",
        run(){ spend(GUESTS.treatCost); talk(120); faceFrom(S, "Local", (bestSeller() || {}).id, { occasion:"birthday" });
               return "A candle, a dessert and a delighted table."; } },
      { label:"Get the whole staff to sing", hint:"Free, but the floor stops for two minutes.",
        run(){ sour(S, 0.97); talk(220); if(S.eventLuck() < 0.6) faceFrom(S, "Family", (bestSeller() || {}).id, { occasion:"birthday" });
               return "The whole room joined in. Service fell a little behind."; } },
      { label:"Just wish them well", hint:"Costs nothing.", run(){ return "Your server wished them a happy birthday."; } }
    ]
  },
  {
    id:"wrong-plate", minDay:1, cooldown:10, routine:true, safe:1,
    when: () => { const r = bestSeller(); return r ? { name:r.name, price:G.prices[r.id], cost:plateCost(r) } : null; },
    tell: (f) => ({ title:`A guest says their ${f.name} is not right.`,
      body:"They are not rude about it, but the next table is listening.",
      why:"What the room sees you do matters as much as the plate." }),
    choices: (S, f) => [
      { label:"Take it off the bill", hint:`Lose ${formatMoney(f.price)}. They leave happy.`,
        run(){ spend(f.price); nudge(0.004); talk(80); return "Taken off the bill with an apology. They noticed."; } },
      { label:"Cook it again", hint:"Food and pass time.",
        run(){ spend(f.cost); sour(S, 0.985); return "A fresh plate went out. It set the pass back a little."; } },
      { label:"Explain that is how it is served", hint:"Keep the money. It may come back on you.",
        run(){ if(S.eventLuck() < 0.5) later("bad-review", 4, {}); return "They ate it, unconvinced."; } }
    ]
  },
  {
    id:"bad-review", follow:true, quiet:true, safe:0,
    when: () => ({}), tell: () => ({ title:"", body:"", why:"" }),
    choices: () => [ { label:"Read it", run(){ nudge(-0.015); return "The guest you argued with has left a sharp review."; } } ]
  },
  {
    id:"recipe-idea", minDay:3, cooldown:25, safe:1,
    when(S){
      const who = pickFrom(S, hired());
      const ideas = SECRETS.filter(s => G.onMenu.has(s.dish) && !secretOwned(s.id));
      const idea = pickFrom(S, ideas);
      return who && idea ? { who:who.name, id:who.id, secret:idea.id, idea:idea.name,
                             dish:RECIPES.find(r => r.id === idea.dish).name } : null;
    },
    tell: (f) => ({ title:`${f.who} has an idea for the ${f.dish}.`,
      body:`"${f.idea} on it. Let me try it this week — if it does not work, I will drop it."`,
      why:"Saying yes costs a trial and tells them their ideas count." }),
    choices: (S, f) => [
      { label:"Run the trial", hint:"$60 of ingredients. It may not come off.",
        run(){ spend(60); cheer(everyone().filter(p => p.id === f.id), 0.2); later("trial-result", 6, f);
               return `${f.who} is working on ${f.idea.toLowerCase()} for the ${f.dish}.`; } },
      { label:"Not just now", hint:"No cost.", run(){ return `Told ${f.who} to hold that thought.`; } },
      { label:"Keep to your own recipes", hint:"They will not like it.",
        run(){ cheer(everyone().filter(p => p.id === f.id), -0.15); return `${f.who} did not take that well.`; } }
    ]
  },
  {
    id:"trial-result", follow:true, safe:0,
    when(S, f){ return everyone().some(p => p.id === f.id) && !secretOwned(f.secret) ? f : null; },
    tell: (f) => ({ title:`${f.who} has the ${f.idea.toLowerCase()} ready.`,
      body:`A plate of the new ${f.dish} is waiting on the pass for you to taste.`, why:"If it is good, it stays yours." }),
    choices: (S, f) => [
      { label:"Taste it", hint:"Better cooks, better odds.",
        run(){
          if(S.eventLuck() < 0.45 + kitchenSkill() * 0.55){
            secretsOf().owned[f.secret] = G.day; nudge(0.004);
            cheer(everyone().filter(p => p.id === f.id), 0.15);
            return `It works. ${f.idea} can go on the ${f.dish} from now on (Menu tab).`;
          }
          return `It does not work yet. ${f.who} takes it better than expected.`;
        } }
    ]
  },
  {
    id:"supplier-deal", minDay:2, cooldown:30, routine:true, safe:2,
    when: () => G.deal && G.deal.until >= G.day ? null : { supplier:supplierOf().name },
    tell: (f) => ({ title:`${f.supplier} is offering you a deal.`,
      body:"Pay $220 now and everything you order is 15% cheaper for three weeks. Or take a crate of what you use, today, at half price.",
      why:"The discount only pays if you are busy enough. The crate only pays if you use it before it turns." }),
    choices: (S) => [
      { label:"Buy the three-week discount", hint:"$220 up front.",
        run(){ spend(220); G.deal = { until:G.day + 21, factor:0.85 }; return "Three weeks at 15% off."; } },
      { label:"Take the half-price crate", hint:"More stock now; some may spoil.",
        run(){ let cost = 0; for(const id of menuIngredients()){ const before = G.cash; const paid = orderStock(id, 15);
                 G.cash = before - paid / 2; G.ledger.food -= paid / 2; cost += paid / 2; }
               return `Took the crate for ${formatMoney(cost)}.`; } },
      { label:"No, thank you", hint:"Order as usual.", run(){ return "Passed on the offer."; } }
    ]
  },
  {
    id:"short-delivery", minDay:4, cooldown:25, safe:1,
    when(S){
      const dishes = menuFor(daypartAt(Math.floor(S.m / 60))).filter(r => !r.licence);
      const r = dishes.length > 1 ? pickFrom(S, dishes) : null;
      if(!r) return null;
      const id = pickFrom(S, Object.keys(r.ing));
      return { dish:r.id, name:r.name, id, what:id.replace(/-/g, " "), premium:Math.ceil(unitPrice(id) * 25 * 1.6) };
    },
    tell: (f) => ({ title:`The ${f.what} delivery has not turned up.`,
      body:`Your supplier has let you down, and the ${f.name} needs it.`, why:"Every option costs something different." }),
    choices: (S, f) => [
      { label:"Buy from the market", hint:`About ${formatMoney(f.premium)}, well over the usual price.`,
        run(){ const paid = orderStock(f.id, 25); spend(paid * 0.6); return `Bought ${f.what} at the market.`; } },
      { label:`Take the dish off tonight`, hint:"Lose its sales; keep your standards.",
        run(){ G.pulledTonight = (G.pulledTonight || []).concat([f.dish]); return `No ${f.name} tonight.`; } },
      { label:"Make do with what is in", hint:"Nobody may notice.",
        run(){ sour(S, 0.95); if(S.eventLuck() < 0.3) later("bad-review", 3, {}); return `Stretched the ${f.what} thin.`; } }
    ]
  },
  {
    id:"cold-oven", minDay:6, cooldown:35, safe:0,
    when(S){
      const st = pickFrom(S, Object.keys(G.stations).filter(k => !STORAGE_STATIONS_JS[k] && G.stations[k].some(u => !u.down)));
      return st ? { st, what:st.replace(/-/g, " ") } : null;
    },
    tell: (f) => ({ title:`Something is wrong with the ${f.what}.`,
      body:"It is running unevenly. It might last the night; it might not.", why:"A unit that dies mid-service runs at half pace." }),
    choices: (S, f) => [
      { label:"Call somebody out tonight", hint:"$150, and it is dealt with.",
        run(){ spend(150); return `The engineer sorted the ${f.what} before the rush.`; } },
      { label:"Nurse it through", hint:"Free if you are lucky.",
        run(){ const u = G.stations[f.st].find(x => !x.down);
               if(u && S.eventLuck() < 0.45){ u.down = true; return `The ${f.what} gave out mid-service. It needs repairing.`; }
               return `The ${f.what} held.`; } },
      { label:"Ask your cook to fix it after close", hint:"Unpaid evening; may not work.",
        run(){ cheer(G.cooks, -0.08); if(S.eventLuck() < 0.5){ spend(150); return "They could not fix it, and the engineer came anyway."; }
               return "Fixed with a spare part and a late night."; } }
    ]
  },
  {
    id:"booking", minDay:3, cooldown:16, safe:2,
    when: () => G.seats >= 10 ? {} : null,
    tell: () => ({ title:"Somebody wants to book a table for eight.",
      body:"Three nights from now, for a leaving party.", why:"A promised table is a promise." }),
    choices: (S) => [
      { label:"Take it, with a $60 deposit", hint:"They might book elsewhere.",
        run(){ if(S.eventLuck() < 0.25) return "They would not leave a deposit, and went elsewhere.";
               earn(60); later("booked", 3, { sure:true }); return "Booked, deposit taken."; } },
      { label:"Take it on trust", hint:"One in four do not turn up.",
        run(){ later("booked", 3, { sure:false }); return "Booked."; } },
      { label:"Keep the tables for walk-ins", hint:"No risk.", run(){ return "Turned the booking down."; } }
    ]
  },
  {
    id:"booked", follow:true, safe:0,
    when: () => ({}),
    tell: () => ({ title:"The party of eight is due.", body:"Their table has been waiting.", why:"" }),
    choices: (S, f) => [
      { label:"Seat them", run(){
          if(!f.sure && S.eventLuck() < 0.25){ sour(S, 0.99); return "The party of eight never showed. The table sat empty."; }
          const t = seatExtra(S, 8, 0); talk(120); if(S.eventLuck() < 0.5) faceFrom(S, "BusinessLuncher", (bestSeller() || {}).id);
          return `The party of eight came: ${formatMoney(t.bill)}.`;
        } }
    ]
  },
  {
    id:"proposal", minDay:8, cooldown:60, safe:1,
    when: () => ({}),
    tell: () => ({ title:"A guest wants to propose at their table tonight.",
      body:"They have a ring, very little money left over, and no plan.", why:"People remember where it happened for the rest of their lives." }),
    choices: (S) => [
      { label:"Make an occasion of it", hint:"$45: flowers and a bottle.",
        run(){ spend(45); talk(450); nudge(0.006); faceFrom(S, "RomanticCouple", (bestSeller() || {}).id);
               return "They said yes. Half the room cried."; } },
      { label:"Give them the quiet corner", hint:"Free.",
        run(){ talk(120); if(S.eventLuck() < 0.5) faceFrom(S, "RomanticCouple", (bestSeller() || {}).id); return "They said yes, quietly."; } },
      { label:"Stay out of it", hint:"Nothing risked.", run(){ return "It happened without you."; } }
    ]
  },
  {
    id:"late-table", minDay:2, cooldown:12, routine:true, safe:1,
    when(S){ const w = serviceAt(Math.floor(S.m / 60)); return w ? {} : null; },
    tell: () => ({ title:"A table of four wants in as the kitchen is slowing down.",
      body:"Your staff have started wiping down.", why:"Takings against the crew's evening." }),
    choices: (S) => [
      { label:"Take them", hint:"Four more covers; the crew stay late.",
        run(){ const t = seatExtra(S, 4, 0); cheer(hired(), -0.05); return `Took the late table: ${formatMoney(t.bill)}.`; } },
      { label:"Turn them away kindly", hint:"Nothing changes.", run(){ return "Sent the late table on, politely."; } },
      { label:"Offer drinks and dessert only", hint:"A little money, little fuss.",
        run(){ earn(28); talk(40); return "They stayed for something sweet: $28."; } }
    ]
  },
  {
    id:"festival", minDay:9, cooldown:80, safe:2,
    when: () => ({}),
    tell: () => ({ title:"The street festival is in four days.",
      body:"Stallholders are signing up tonight.", why:"More people than usual will be walking past." }),
    choices: () => [
      { label:"Take a stall", hint:"$200 and a tired crew; many more people hear of you.",
        run(){ spend(200); later("festival-day", 4, { stall:true }); return "Signed up for a stall."; } },
      { label:"Put tables out front", hint:"$40. More walk-ins that day.",
        run(){ spend(40); later("festival-day", 4, { stall:false }); return "Tables are going out front for the festival."; } },
      { label:"Carry on as usual", hint:"No cost.", run(){ return "You will let the festival pass by."; } }
    ]
  },
  {
    id:"festival-day", follow:true, safe:0,
    when: () => ({}),
    tell: (f) => ({ title:"Festival night.", body: f.stall ? "The stall has a queue." : "The pavement is packed.", why:"" }),
    choices: (S, f) => [
      { label:"Open the doors wide", run(){
          if(f.stall){ talk(1400); earn(180); cheer(hired(), -0.08); return "The stall took $180 and a lot of people now know your name."; }
          S.boost = 1.4; return "The festival crowd is spilling in.";
        } }
    ]
  },
  {
    id:"rival-launch", minDay:12, cooldown:70, safe:2,
    when: () => rivalOpen() && G.rival.site === G.site.id && G.rival.health > 0.25 ? { who:rivalFirst(), place:G.rival.name } : null,
    tell: f => ({ title:`${f.who} has announced a big night this week.`,
      body:"New dishes, music, the first glass free. There are posters all down the street.",
      why:"Some of your guests will go and look. The question is what they come back to." }),
    choices: (S, f) => [
      { label:"Put on something better tonight", hint:"$130. Steal the talk. They will not like it.",
        run(){ spend(130); S.boost = 1.2; talk(500); moveRegard(-6); rivalRemember("you upstaged their big night");
               return `Your street was talking about you, not ${f.who}.`; } },
      { label:"Send flowers and go along", hint:"$40. Good manners, and a look at their kitchen.",
        run(){ spend(40); moveRegard(8); rivalRemember("you came to their big night"); S.boost = 0.94;
               const p = pickFrom(S, hired().filter(p => p.role === "cook")); if(p) p.potential = Math.min(1, (p.potential || p.skill) + 0.02);
               return p ? `${f.who} was touched, and ${p.name} came back with ideas.` : `${f.who} was touched that you came.`; } },
      { label:"Mind your own room", hint:"A slightly quieter night.", run(){ S.boost = 0.94; return `Left ${f.who} to their big night.`; } }
    ]
  },
  {
    id:"holiday-parties", minDay:2, cooldown:300, safe:1,
    when: () => seasonOf(G.day) === "winter" ? {} : null,
    tell: () => ({ title:"The offices nearby are booking their holiday parties.",
      body:"Big tables, set budgets, and everybody wants the same week.", why:"Groups fill the room. They also fill the kitchen all at once." }),
    choices: () => [
      { label:"Offer a set menu for groups", hint:"$90 for menus. Two big tables on their way, and a busy pass.",
        run(){ spend(90); later("booked", 4, { sure:true }); later("booked", 9, { sure:true }); return "Two office parties are booked in."; } },
      { label:"Keep the room for your regulars", hint:"No parties. The regulars notice.",
        run(){ for(const p of G.guests.filter(isRegular)) p.loyalty = clamp01(p.loyalty + 0.04); nudge(0.004); return "The regulars had somewhere quiet to go."; } }
    ]
  },
  {
    id:"warm-week", minDay:2, cooldown:300, safe:2,
    when: () => seasonOf(G.day) === "summer" ? {} : null,
    tell: () => ({ title:"The first properly warm week of the year.",
      body:"The whole street is out walking and nobody wants to sit indoors.", why:"People go where they can see other people eating." }),
    choices: S => [
      { label:"Put tables on the pavement", hint:"$110 and a stretched floor. A lot of passing trade tonight.",
        run(){ spend(110); S.boost = 1.35; cheer(hired().filter(p => p.role === "server"), -0.05); talk(300); return "The tables outside never emptied."; } },
      { label:"Close early and give the crew the evening", hint:"You lose the late trade. They will remember it.",
        run(){ S.boost = 0.5; cheer(hired(), 0.18); return "The crew had an evening in the sun."; } },
      { label:"Carry on as usual", hint:"A little quieter indoors.", run(){ S.boost = 0.92; return "It was a quiet, warm night."; } }
    ]
  },
  {
    id:"raise", minDay:14, cooldown:21, safe:1, waits:true,
    when(S){
      const p = pickFrom(S, hired().filter(p => p.wage < marketWage(p) * 1.08));
      return p ? { who:p.name, id:p.id, to:Math.round(p.wage * 1.08 * 100) / 100 } : null;
    },
    tell: (f) => ({ title:`${f.who} asks for a word after the rush.`,
      body:`"I have been carrying a lot lately. I would like to be on $${f.to.toFixed(2)}."`,
      why:"Pay, a promise, or a no. Each is remembered." }),
    choices: (S, f) => {
      const one = () => everyone().filter(p => p.id === f.id);
      return [
        { label:"Agree", hint:"8% more, from tonight.",
          run(){ for(const p of one()){ p.wage = f.to; cheer([p], 0.25); } return `${f.who} is on $${f.to.toFixed(2)} and visibly pleased.`; } },
        { label:"Promise to look at it next month", hint:"Buys time. You will be asked.",
          run(){ later("raise-due", 30, f); return `Told ${f.who} you would look at it in a month.`; } },
        { label:"Say no", hint:"Saves the money.",
          run(){ cheer(one(), -0.25); return `${f.who} went back to work without saying much.`; } }
      ];
    }
  },
  {
    id:"raise-due", follow:true, safe:1, waits:true,
    when(S, f){ const p = everyone().find(p => p.id === f.id); return p && p.wage < f.to ? f : null; },
    tell: (f) => ({ title:`${f.who} has not forgotten.`, body:"\"You said a month.\"", why:"This is your word." }),
    choices: (S, f) => {
      const one = () => everyone().filter(p => p.id === f.id);
      return [
        { label:"Keep your word", hint:`$${f.to.toFixed(2)} an hour.`,
          run(){ for(const p of one()){ p.wage = f.to; cheer([p], 0.3); } return `${f.who} got the raise you promised.`; } },
        { label:"Not yet", hint:"They will take it personally.",
          run(){ cheer(one(), -0.4); cheer(everyone(), -0.05); return `${f.who} feels strung along, and has told the others.`; } }
      ];
    }
  }
];

/* What a loyal guest might bring. Named, so the answer is remembered by somebody. */
const loyalOnes = brings => G.guests.filter(p => isRegular(p) && p.loyalty >= 0.7 && personaOf(p).brings === brings);
const theOne = f => G.guests.find(p => p.id === f.pid);
function warm(f, by, what){ const p = theOne(f); if(p){ p.loyalty = +clamp01(p.loyalty + by).toFixed(3); guestMoment(p, what); } }
HOUSE_EVENTS.push(
  {
    id:"regular-catering", minDay:20, cooldown:30, safe:2, waits:true,
    when(S){ const p = pickFrom(S, loyalOnes("catering"));
             return p ? { pid:p.id, who:p.name, job:p.job, fee:Math.round(300 + p.budget * 12) } : null; },
    tell: f => ({ title:`${f.who} asks if you would cater for them.`,
      body:`A dinner for twelve at home, five days from now. They are a ${f.job} and they trust you with it.`,
      why:"Good money, and a night when your best hands are somewhere else." }),
    choices: (S, f) => [
      { label:"Take the job", hint:`${formatMoney(f.fee)}. Your crew work the extra day.`,
        run(){ later("catering-day", 5, f); warm(f, 0.1, "you agreed to cater their dinner"); return `Agreed to cater for ${f.who}.`; } },
      { label:"Offer the room instead", hint:"Less money, nothing risked.",
        run(){ if(S.eventLuck() < 0.5){ const t = seatExtra(S, 8, 0); warm(f, 0.04, "had their dinner in your room");
                 return `${f.who} took the room: ${formatMoney(t.bill)}.`; }
               warm(f, -0.05, "you would not come to them"); return `${f.who} went elsewhere for it.`; } },
      { label:"Say you cannot", hint:"They will understand, mostly.",
        run(){ warm(f, -0.04, "you turned down their dinner"); return `Told ${f.who} you cannot.`; } }
    ]
  },
  {
    id:"catering-day", follow:true, safe:0,
    when: () => ({}),
    tell: f => ({ title:`${f.who}'s dinner is today.`, body:"The boxes are packed.", why:"" }),
    choices: (S, f) => [
      { label:"Send it out", run(){
          const good = S.eventLuck() < 0.4 + kitchenSkill() * 0.6;
          earn(good ? f.fee : Math.round(f.fee / 2)); cheer(hired(), -0.04);
          if(good){ talk(400); nudge(0.004); warm(f, 0.1, "you catered their dinner and it went beautifully");
                    return `${f.who}'s dinner went beautifully: ${formatMoney(f.fee)}.`; }
          warm(f, -0.12, "the dinner you catered went wrong");
          return `${f.who}'s dinner went badly. They paid half.`;
        } }
    ]
  },
  {
    id:"regular-party", minDay:14, cooldown:24, safe:1,
    when(S){ const p = pickFrom(S, loyalOnes("party")); return p ? { pid:p.id, who:p.name, job:p.job } : null; },
    tell: f => ({ title:`${f.who} has brought the whole family.`,
      body:"Nine of them, no warning, and obviously proud to be showing you off.",
      why:"They will remember how this went in front of their people." }),
    choices: (S, f) => [
      { label:"Make room and a fuss", hint:"$30 of extras; the room waits a little.",
        run(){ const t = seatExtra(S, 9, 0); spend(30); sour(S, 0.97); talk(250); warm(f, 0.12, "you made a fuss of their family");
               return `${f.who}'s family filled the room: ${formatMoney(t.bill)}.`; } },
      { label:"Seat who you can", hint:"Less trouble, less warmth.",
        run(){ const t = seatExtra(S, 5, 0); warm(f, 0, "you fitted in part of their family"); return `Seated five of them: ${formatMoney(t.bill)}.`; } },
      { label:"Say you are full", hint:"Honest, and awkward.",
        run(){ warm(f, -0.15, "you turned their family away"); return `${f.who} took the family somewhere else.`; } }
    ]
  },
  {
    id:"regular-friend", minDay:10, cooldown:20, safe:1,
    when(S){ const p = pickFrom(S, loyalOnes("friend"));
             return p ? { pid:p.id, who:p.name, job:p.job } : null; },
    tell: f => ({ title:`${f.who} has brought somebody to meet you.`,
      body:"\"I have been telling them about this place for weeks.\"", why:"A new face, if the welcome is right." }),
    choices: (S, f) => [
      { label:"Go out and welcome them", hint:"Your time, and a round on the house ($14).",
        run(){ spend(14); warm(f, 0.08, "you welcomed their friend yourself");
               const n = faceFrom(S, (theOne(f) || {}).kind || "Local", (theOne(f) || {}).favorite, {});
               if(n) guestMoment(n, `was brought in by ${f.who}`);
               return `${f.who}'s friend left already planning to come back.`; } },
      { label:"Let the floor look after them", hint:"Costs nothing.",
        run(){ if(S.eventLuck() < 0.3) faceFrom(S, "Local", (theOne(f) || {}).favorite, { mood:"content" });
               return `${f.who} and their friend had a pleasant evening.`; } }
    ]
  }
);

function eventById(id){ return HOUSE_EVENTS.find(e => e.id === id); }

/* ---------- the director ---------- */
/* What tonight holds. Follow-ups that have come due, then one or two new things. */
const CRAVINGS = ["their grandmother's chicken soup", "a plain omelet", "an onion tart from their honeymoon", "rice pudding", "a dish they can only half describe"];
/* The first day of a game is in spring. Ninety days to a season. */
function seasonOf(day){ return ["spring", "summer", "fall", "winter"][Math.floor(((day - 1) % 360) / 90)]; }
function planTonight(S){
  const hours = openHoursRange();
  if(!hours) return [];
  const luck = S.eventLuck, at = openMinuteAt, doors = openMinuteList()[0];
  const out = [];
  const due = (G.threads || []).filter(t => t.due <= G.day);
  G.threads = (G.threads || []).filter(t => t.due > G.day).concat(due.slice(2));      // a third waits for tomorrow
  for(const t of due.slice(0, 2)) out.push({ id:t.id, data:t.data, at:at(0.25 + out.length * 0.3) });

  const opening = G.day <= 2 && !Object.keys(G.eventsSeen || {}).length;
  let want;
  if(opening) want = 2;
  else if(G.day <= EVENTS_PACE.settleDays) want = 1 + (luck() < EVENTS_PACE.second.opening ? 1 : 0);
  else if(G.day <= EVENTS_PACE.earlyDays) want = 1 + (luck() < EVENTS_PACE.second.early ? 1 : 0);
  else want = luck() < EVENTS_PACE.later ? 1 : 0;
  want = Math.max(0, want - out.length);

  const seen = G.eventsSeen || (G.eventsSeen = {});
  const fresh = HOUSE_EVENTS.filter(e => !e.follow && !e.opening && G.day >= e.minDay &&
    !(seen[e.id] != null && G.day - seen[e.id] < e.cooldown));
  const picks = [];
  if(opening && want){ picks.push(eventById("opening-friends")); want--; }
  while(want-- > 0 && fresh.length){
    // Ones not met before, or longest ago, are likelier: variety beats a fair die.
    const weights = fresh.map(e => seen[e.id] == null ? 3 : Math.min(2, (G.day - seen[e.id]) / e.cooldown - 0.5));
    let roll = luck() * weights.reduce((a, b) => a + b, 0), i = 0;
    while(i < fresh.length - 1 && (roll -= weights[i]) >= 0) i++;
    picks.push(fresh.splice(i, 1)[0]);
  }
  picks.forEach((e, i) => {
    seen[e.id] = G.day;
    const share = e.id === "opening-friends" ? 0.08 : e.id === "late-table" ? 0.82
                : (i + out.length === 0 ? 0.15 + luck() * 0.2 : 0.55 + luck() * 0.2);
    // The first question of the game comes within half an hour however long the doors are open.
    out.push({ id:e.id, data:null, at: e.id === "opening-friends" ? Math.min(at(share), doors + 25) : at(share) });
  });
  out.sort((a, b) => a.at - b.at);
  for(let i = 1; i < out.length; i++) out[i].at = Math.min(hours.to - 1, Math.max(out[i].at, out[i-1].at + EVENTS_PACE.gap));
  return out;
}

function decide(S, ask, index, auto){
  S.ask = null;
  const e = eventById(ask.kind);
  if(auto && e.waits && (G.policies || {})[ask.kind] == null){
    if(e.follow) later(e.id, 7, ask.data);          // they will ask again
    return;
  }
  const choice = ask.acts[index] || ask.acts[ask.safe];
  const said = choice.run();
  emit(S, S.m, "house_event_decided", { party:null, id:ask.kind, choice:index, auto });
  S.happened.push({ id:ask.kind, title:ask.title, choice:choice.label, said, auto });
  if(said) say(auto ? "" : "you", siteLabel() + (auto && ask.title ? `${ask.title} ${said}` : said));
}

/* Anything due at this minute. Returns true if the night has to wait for the player. */
function runAgenda(S, m){
  if(S.ask){ S.m = m; decide(S, S.ask, (G.policies || {})[S.ask.kind] ?? S.ask.safe, true); }   // asked and not answered
  while(S.agenda.length && S.agenda[0].at <= m){
    const due = S.agenda.shift(), e = eventById(due.id);
    if(!e) continue;
    S.m = m;
    let found = e.when(S, due.data);
    if(!found) continue;
    found = Object.assign({}, due.data, found);        // what a follow-up remembers
    const acts = e.choices(S, found);
    const ask = Object.assign({ kind:e.id, data:due.data, event:true, routine:!!e.routine, safe:e.safe }, e.tell(found));
    ask.acts = acts.map(a => ({ label:a.label, hint:a.hint || "", run:a.run }));
    ask.acts.forEach((a, i) => a.fn = () => { if(S.ask === ask) onNight(S, () => decide(S, ask, i, false)); });
    const standing = (G.policies || {})[e.id] ?? (e.routine && managerOf() ? e.safe : undefined);
    if(!e.quiet) emit(S, m, "house_event", { party:null, id:e.id, title:ask.title,
                                            choices:ask.acts.map(a => a.label), asked: !!S.watched && standing == null });
    if(S.watched && !e.quiet && standing == null && ask.acts.length > 1){ S.ask = ask; return true; }
    decide(S, ask, standing ?? e.safe, true);
  }
  return false;
}

/* THE END OF THE DAY, in a few lines: what happened, the biggest reason trade was lost, who is worth
   remembering, and what tomorrow holds. Read from G.lastNight; nothing is computed twice. */
const LOST_BECAUSE = {
  walked:n => `${n} sat down and gave up waiting. The kitchen could not keep up.`,
  wait:n => `${n} saw the wait and went elsewhere.`,
  full:n => `${n} found no free table.`,
  price:n => `${n} read the prices and kept walking.`
};
function dayReport(){
  const last = G.lastNight;
  if(!last) return null;
  const lost = Object.entries(last.lost).sort((a, b) => b[1] - a[1])[0];
  const moments = G.career.news && G.career.news.day === G.day ? G.career.news.lines.slice() : [];
  for(const v of last.guests){
    const p = v.id && G.guests.find(x => x.id === v.id);
    if(v.critic) moments.push("A food critic may have been in.");
    else if(p && v.gripe) moments.push(`${p.name}: ${v.gripe}`);
    else if(p && v.occasion && v.mood === "delighted") moments.push(`${p.name} had a ${v.occasion.replace("_", " ")} to remember.`);
    else if(p && isRegular(p) && v.mood === "upset") moments.push(`${p.name} left upset.`);
    else if(p && isRegular(p) && v.mood === "delighted") moments.push(`${p.name} went home delighted.`);
  }
  const tomorrow = [];
  for(const p of G.guests){
    const o = daysToOccasion(p);
    if(isRegular(p) && o.days === 0) tomorrow.push(`It is ${p.name}'s ${o.kind}.`);
    else if(isRegular(p) && p.next <= G.day) tomorrow.push(`${p.name} is likely in.`);
  }
  for(const t of G.threads || []) if(t.due <= G.day){
    const what = { booked:"A party of eight is booked.", "catering-day":`${t.data.who}'s dinner goes out.`,
                   "trial-result":`${t.data.who}'s new plate is ready to taste.`, "raise-due":`${t.data.who} is waiting for an answer on pay.`,
                   "festival-day":"The street festival." }[t.id];
    if(what) tomorrow.unshift(what);
  }
  const due = taxOwed(), left = taxDay() - G.day;
  if(due > 0 && left <= 5) tomorrow.unshift(`Tax of ${formatMoney(due)} is due in ${left} day${left === 1 ? "" : "s"}.`);
  return {
    day:last.day, covers:last.covers, takings:last.takings,
    why: lost && lost[1] >= 4 ? LOST_BECAUSE[lost[0]](lost[1]) : null,
    decisions: last.events.filter(e => e.said).map(e => e.said),
    project: G.projectNews ? G.projectNews.line : null,
    moments: moments.slice(0, 3), tomorrow: tomorrow.slice(0, 3)
  };
}

/* A standing order for a routine event; null clears it. */
function setPolicy(id, index){
  G.policies = G.policies || {};
  if(index == null) delete G.policies[id]; else G.policies[id] = index;
}
