/* SCENES -- what happens during a service. Each is about something that is really there: a table that is
   sitting down, a plate that really went back, a person on shift, a machine that is really worn.
   If it is not there, it does not happen. The machinery is in events.js, the first night in
   openings.js. Load after events.js. No page code. */
"use strict";

const loyalOnes = brings => G.guests.filter(p => wonRegular(p) && p.loyalty >= 0.7 && personaOf(p).brings === brings);
const theOne = f => G.guests.find(p => p.id === f.pid);
function warm(f, by, what){ const p = theOne(f); if(p){ p.loyalty = +clamp01(p.loyalty + by).toFixed(3); guestMoment(p, what); } }
const oneMain = p => p.plates.filter(x => dishOf(x.dish).cat !== "drink")[0] || p.plates[0];
const serverAt = p => p.server && G.servers.find(s => s.id === p.server);
const bigSpender = (a, b) => b.bill - a.bill;

HOUSE_EVENTS.push(
  /* ---------- at the tables ---------- */
  {
    id:"wrong-plate", live:true, minDay:1, cooldown:10, routine:true, safe:2, best:0, area:"guests", cue:"plate_returned",
    when(S){
      const p = eating(S).find(p => p.plates.some(x => x.remade && !x.comped && x.at <= S.m));
      if(!p) return null;
      const x = p.plates.find(x => x.remade && !x.comped);
      return { party:p, dish:x.dish, name:dishOf(x.dish).name, price:x.price };
    },
    tell: f => ({ title:`The ${f.name} came back.`,
      body:`${capital(tableName(f.party))} sent it back and a fresh one has gone out. They are not rude about it, but the next table is listening.`,
      why:"What the room sees you do matters as much as the plate." }),
    choices: (S, f) => [
      { label:"Take it off the bill", hint:`You lose ${formatMoney(f.price)}. They will tell people you did.`, cost:f.price, cue:"apologize",
        run(){ spend(f.price, "goodwill"); please(S, f.party, 0.12); talk(60); return `The ${f.name} came off the bill.`; } },
      { label:"Go out and say sorry yourself", hint:"Free, but it takes you off the pass for ten minutes.", cue:"chef_visits_table",
        run(){ if(G.chefIsYou) away(S, G.cooks[0], 10); else sour(S, 0.98, 15); please(S, f.party, 0.06); return "You went out and apologized. They warmed up."; } },
      { label:"Leave it at the fresh plate", hint:"They got what they ordered, late.",
        run(){ if(f.party.seen.mood === "upset" && S.eventLuck() < 0.5) later("bad-review", 4, { dish:f.dish, name:f.name, said:f.party.seen.why });
               return "They ate the second one and said no more about it."; } }
    ]
  },
  {
    id:"unhappy-table", live:true, minDay:1, cooldown:8, routine:true, safe:2, best:0, area:"guests", cue:"angry_customer",
    when(S){
      const p = eating(S).filter(p => (p.seen.mood === "upset" || p.seen.mood === "disappointed") && p.seen.why)
                         .sort((a, b) => (guestOf(b) ? 1 : 0) - (guestOf(a) ? 1 : 0) || a.seen.score - b.seen.score)[0];
      return p ? { party:p, said:p.seen.why, cost:Math.round(p.bill * 0.25) } : null;
    },
    tell: f => ({ title:`${capital(tableName(f.party))} is not happy.`, body:`"${f.said}"`,
      why: guestOf(f.party) ? "Somebody who has been coming here. They will remember this one." : "They have not left yet. That is the only good thing about it." }),
    choices: (S, f) => [
      { label:"A quarter off, and an apology", hint:`${formatMoney(f.cost)}. Mends most of it.`, cost:f.cost, cue:"apologize",
        run(){ spend(f.cost, "goodwill"); please(S, f.party, 0.15); talk(30); const g = guestOf(f.party); if(g) guestMoment(g, "had a bad evening put right");
               return `Took ${formatMoney(f.cost)} off and said sorry. They left on better terms.`; } },
      { label:"Dessert on the house", hint:`${formatMoney(f.party.size * GUESTS.treatCost)}. Helps, if dessert is what was missing.`, cost:f.party.size * GUESTS.treatCost, cue:"serve_dessert",
        run(){ spend(f.party.size * GUESTS.treatCost, "goodwill"); please(S, f.party, /too long|waited/.test(f.said) ? 0.04 : 0.09); return "Sent out dessert. It helped a little."; } },
      { label:"Let them finish in peace", hint:"Costs nothing tonight. They will tell somebody.",
        run(){ talk(-60); if(f.party.seen.mood === "upset" && S.eventLuck() < 0.35) later("bad-review", 4, { said:f.said }); return "They finished, paid, and did not look back."; } }
    ]
  },
  {
    id:"bad-review", follow:true, quiet:true, keeps:30,
    when: () => ({}), tell: () => ({ title:"", body:"", why:"" }),
    choices: (S, f) => [ { label:"Read it", run(){ nudge(-0.012); return `A guest you did not put right has left a sharp review: "${f.said || (f.name ? `The ${f.name} had to go back.` : "Not what it should be.")}"`; } } ]
  },
  {
    id:"birthday-table", live:true, minDay:1, cooldown:8, routine:true, safe:2, best:0, area:"guests", cue:"whisper_to_server",
    when(S){
      const p = eating(S).find(p => CELEBRATIONS.has(p.occasion) && !p.treated);
      return p ? { party:p, what:p.occasion, cost:p.size * GUESTS.treatCost } : null;
    },
    tell(f){ const s = serverAt(f.party), g = guestOf(f.party);
      return { title: g ? `It is ${g.name}'s ${f.what}.` : `${capital(tableName(f.party))} is here for ${f.what === "birthday" ? "a birthday" : "an anniversary"}.`,
        body:`One of them has just whispered it to ${s ? s.name : "your server"}.`, why:"A small thing now is the kind of evening people tell, and come back for." }; },
    choices: (S, f) => [
      { label:"Dessert with a candle", hint:`${formatMoney(f.cost)}.`, cost:f.cost, cue:"carry_cake",
        run(){ spend(f.cost, "goodwill"); f.party.treated = true; please(S, f.party, 0.12); noticed(S, "candle", { party:f.party.party, at:S.m }); const g = befriend(S, f.party, 0.08, `had a candle on their ${f.what}`);
               return `A candle and a delighted table.${g && g.visits <= 1 ? ` ${g.name} asked for the number.` : ""}`; } },
      { label:"Get everybody to sing", hint:"Free. The floor stops for a few minutes, and not everybody likes it.", cue:"staff_sing",
        run(){ f.party.treated = true; sour(S, 0.96, 20); const shy = S.eventLuck() < 0.3; please(S, f.party, shy ? -0.05 : 0.12); talk(80);
               if(!shy) befriend(S, f.party, 0.08, `the whole room sang on their ${f.what}`);
               return shy ? "They went very red and asked for the bill early." : "The whole room joined in."; } },
      { label:"Just wish them well", hint:"Costs nothing.", cue:"wave", run(){ return "Your server wished them well."; } }
    ]
  },
  {
    id:"proposal", live:true, minDay:8, cooldown:70, safe:1, area:"guests", cue:"nervous_guest", stays:20,
    when(S){ const p = eating(S).find(p => p.kind === "RomanticCouple" && p.size === 2 && p.occasion === "date_night" && !p.critic && p.seen.mood !== "upset");
             return p ? { party:p } : null; },
    tell: f => ({ title:`Somebody at ${tableName(f.party)} is about to propose.`,
      body:"They caught your server on the way back from the coats. They have a ring, very little money left over, and no plan.",
      why:"People remember where it happened for the rest of their lives." }),
    choices: (S, f) => [
      { label:"Flowers, a bottle, and the lights down", hint:"$45. Lovely if they wanted a scene. Most do.", cost:45, cue:"proposal_scene",
        run(){ spend(45, "goodwill"); const shy = S.eventLuck() < 0.2; please(S, f.party, shy ? 0.02 : 0.25); if(!shy) talk(350);
               befriend(S, f.party, 0.15, "got engaged here"); return shy ? "They said yes, and would rather nobody had looked." : "They said yes. Half the room cried."; } },
      { label:"Keep people away from the table", hint:"Free. A server stands off for a quarter of an hour.", cue:"proposal_quiet",
        run(){ const s = serverAt(f.party); if(s) away(S, s, 15); please(S, f.party, 0.12); befriend(S, f.party, 0.1, "got engaged here"); noticed(S, "quiet_yes", { party:f.party.party, at:S.m }); return "They said yes, quietly."; } },
      { label:"Stay out of it", hint:"Nothing risked.", cue:"proposal_quiet", run(){ please(S, f.party, 0.04); return "They said yes. You heard about it from the table next to them."; } }
    ]
  },
  {
    id:"blogger", live:true, minDay:2, cooldown:30, safe:1, area:"guests", cue:"photograph_food",
    when(S){ const p = eating(S).find(p => (p.kind === "Influencer" || p.kind === "Local") && !p.critic && p.plates.length);
             return p ? { party:p, dish:oneMain(p).dish, name:dishOf(oneMain(p).dish).name, cost:Math.round(plateCost(dishOf(oneMain(p).dish)) * 3 + 8) } : null; },
    tell: f => ({ title:"A local food blogger is photographing their dinner.",
      body:`They are at ${tableName(f.party)}, with the ${f.name} in front of them. Their posts get read on this street.`,
      why:"The write-up comes out in a few days. It will be about the evening they are actually having." }),
    choices(S, f){
      const post = reach => later("post", 3, { dish:f.dish, name:f.name, reach, from:f.party.party, night:G.day }, { });
      const write = (reach, x) => { please(S, f.party, x); post(reach).data.score = f.party.seen.score; };
      return [
        { label:"Send over a tasting", hint:`${formatMoney(f.cost)}. A bigger story, good or bad.`, cost:f.cost, cue:"serve_extra",
          run(){ spend(f.cost, "goodwill"); write(2, kitchenSkill() > 0.45 ? 0.08 : -0.03); return "Sent three small plates over. Now it is up to the food."; } },
        { label:"Treat them like anybody", hint:"A smaller story.", run(){ write(1, 0); return "They ate, paid and left, still typing."; } },
        { label:"Ask them to put the camera away", hint:"No story, for better or worse. The next tables are grateful.", cue:"ask_politely",
          run(){ please(S, f.party, -0.1); for(const p of eating(S).slice(0, 4)) if(p !== f.party) please(S, p, 0.03); return "They put it away, a little put out."; } }
      ];
    }
  },
  {
    id:"post", follow:true, quiet:true, keeps:30,
    when: () => ({}), tell: () => ({ title:"", body:"", why:"" }),
    ahead: (d, n) => n <= 1 ? (d.paper ? "The local paper comes out." : "The food blogger's post is due.") : null,
    choices: (S, f) => [ { label:"Read it", run(){
        // Saves from before kept no score: they are judged as an ordinary evening.
        const score = f.score == null ? 0.6 : f.score, good = score >= 0.66, bad = score < 0.54;
        nudge((good ? 0.008 : bad ? -0.008 : 0) * f.reach); talk((good ? 300 : bad ? 0 : 80) * f.reach);
        const dish = f.name ? `the ${f.name}` : "the food", whose = f.paper ? "The local paper has you in it" : "The blogger's post is up";
        return good ? `${whose}: "Worth crossing town for ${dish}."` : bad ? `${whose}: "Nice room. ${capital(dish)} is not there yet."`
             : `${whose}: "Pleasant enough. ${capital(dish)} was fine."`;
      } } ]
  },
  {
    id:"note-taker", live:true, minDay:20, cooldown:40, safe:2, best:2, area:"guests", cue:"take_notes",
    when(S){ const p = eating(S).find(p => p.critic) || eating(S).find(p => p.size === 1 && p.kind !== "Local");
             const d = p && p.plates.length ? oneMain(p) : null, cost = d ? Math.round(plateCost(dishOf(d.dish)) * 1.5) + 4 : 0;
             return d && awareness() >= GUESTS.critic.known ? { party:p, dish:d.dish, name:dishOf(d.dish).name, cost } : null; },
    tell: f => ({ title:"Somebody is taking notes between courses.",
      body:`They are at ${tableName(f.party)}, and they wrote something down when the ${f.name} arrived. They might be a critic. They might be doing their accounts.`,
      why:"If it is a critic, tonight is the review." }),
    choices: (S, f) => [
      { label:"Send something extra out", hint:`${formatMoney(f.cost)}. A good kitchen shows off. A weak one shows itself up.`, cost:f.cost, cue:"serve_extra",
        run(){ spend(f.cost, "goodwill"); const ok = S.eventLuck() < 0.25 + kitchenSkill() * 0.8; please(S, f.party, ok ? 0.07 : -0.07); if(ok) befriend(S, f.party, 0.1, "was sent something they had not ordered");
               return ok ? "They looked up, tasted it, and wrote for a while." : "They pushed it to one side and wrote something short."; } },
      { label:"Ask what they are writing", hint:"You would know. So would they.", cue:"chef_visits_table",
        run(){ if(f.party.critic){ please(S, f.party, -0.08); return "\"Just notes,\" they said, and closed the book. That was not nobody."; }
               const g = befriend(S, f.party, 0.12, "was asked about the notebook"); return g ? `It was a novel. ${g.name} would like to finish it here.` : "They were doing their accounts, and glad of the company."; } },
      { label:"Leave them be", hint:"The dinner speaks for itself.", run(){ return "Nobody bothered them."; } }
    ]
  },
  {
    id:"celebrity", live:true, minDay:30, cooldown:60, rare:45, safe:2, best:2, area:"guests", cue:"celebrity_arrival", priority:2,
    when(S){ const p = awareness() >= 0.5 && inRoom(S).filter(p => !guestOf(p) && !p.critic && p.size <= 4 && p.served && p.at >= S.m - 20).sort(bigSpender)[0];
             return p ? { party:p, bill:Math.round(p.bill) } : null; },
    tell: f => ({ title:`There is somebody famous at ${tableName(f.party)}.`,
      body:"Your server is fairly sure: a face off the television, or a footballer, nobody can agree. They have not said who they are and have not asked for anything.",
      why:"Whatever happens next, they will tell a great many more people than anybody else will tonight." }),
    choices: (S, f) => [
      { label:"Ask for a photograph", hint:"Everybody will see it. Some of them will see their face in it.", cue:"photo_with_guest",
        run(){ please(S, f.party, -0.25); talk(1600); const kind = S.eventLuck() < 0.4; nudge(kind ? 0.004 : -0.02);
               return kind ? "They smiled for it. It is all over the street already." : "It went round with a caption about being hassled over dinner."; } },
      { label:"Dinner is on you", hint:`${formatMoney(f.bill)}. They will be nice about it. The room will notice who gets looked after.`, cost:f.bill, cue:"comp_table",
        run(){ spend(f.bill, "goodwill"); please(S, f.party, 0.1); talk(1200); for(const p of eating(S)) if(p !== f.party) please(S, p, -0.02);
               return "They thanked you, posted something kind, and left a large tip for the crew."; } },
      { label:"Serve them like anybody else", hint:"What they say depends on the dinner they get.",
        run(){ const s = f.party.seen.score; if(s >= 0.66){ talk(2400); nudge(0.012); befriend(S, f.party, 0.05, "was left to eat in peace");
                 return "On the way out they said it was the first place in months that let them eat in peace. They have told everybody."; }
               if(s < 0.5) nudge(-0.008); return "They ate, paid and left. Nobody has heard a word about it."; } }
    ]
  },
  {
    id:"off-menu", live:true, minDay:1, cooldown:9, routine:true, safe:2, best:0, area:"kitchen", cue:"call_server",
    when(S){
      const p = inRoom(S).find(p => p.served && p.foodAt > S.m && p.size <= 4 && !p.critic);
      if(!p) return null;
      const r = pickFrom(S, RECIPES.filter(r => !G.onMenu.has(r.id) && !r.licence && r.cat !== "drink" && (G.stations[r.station] || []).length));
      return r ? { party:p, dish:r.id, name:r.name, cost:Math.ceil(plateCost(r) * 2 + 4) }
               : { party:p, dish:null, name:pickFrom(S, CRAVINGS), cost:14 };      // a kitchen that already cooks all it can
    },
    tell: f => ({ title:`${capital(tableName(f.party))} asks if you could make ${f.dish ? "a " + f.name : f.name}.`,
      body:"It is not on the card. A place they used to love did it, and it has been years.",
      why:"Get it right and you may have somebody for life. Get it wrong in front of them and they will say so." }),
    choices: (S, f) => [
      { label:"Cook it for them", hint:`About ${formatMoney(f.cost)} in ingredients. ${Math.round((0.35 + kitchenSkill() * 0.6) * 100)}% to come out right, in this kitchen.`, cost:f.cost, cue:"cook_special",
        run(){
          spend(f.cost, "goodwill"); const c = cooksOn()[0]; if(c) away(S, c, 10);
          if(S.eventLuck() < 0.35 + kitchenSkill() * 0.6){
            please(S, f.party, 0.2); talk(120); noticed(S, "off_menu", { party:f.party.party, at:S.m }); const g = befriend(S, f.party, 0.12, `you cooked them ${f.dish ? "a " + f.name : f.name}`);
            if(f.dish) later("asked-again", 8, { dish:f.dish, name:f.name });
            return `It came out beautifully.${g ? ` ${g.name} has promised to be back.` : ""}`;
          }
          please(S, f.party, -0.1); return "It did not come out right, and they could tell.";
        } },
      { label:"Offer your best dish instead", hint:"$6 off it. Safe.", cost:6,
        run(){ spend(6, "goodwill"); please(S, f.party, 0.03); return "They took the recommendation and seemed happy enough."; } },
      { label:"Say it is not on the card", hint:"Costs nothing.", run(){ please(S, f.party, -0.02); return "They ordered from the card without much enthusiasm."; } }
    ]
  },
  {
    id:"asked-again", follow:true, safe:1, area:"kitchen",
    when: (S, f) => G.onMenu.has(f.dish) ? { over:`The ${f.name} people asked about is already on the card.` } : f,
    tell: f => ({ title:`People are asking for the ${f.name}.`,
      body:"Word of the plate you made has got round. Your server has been asked twice.", why:"Adding it puts another thing on the pass." }),
    choices: (S, f) => [
      { label:"Put it on the card", hint:"Another dish to stock and cook.",
        run(){ G.onMenu.add(f.dish); talk(250); for(const k in dishOf(f.dish).ing) orderStock(k, 12); return `The ${f.name} is on the card now.`; } },
      { label:"Keep it for people who know to ask", hint:"A little goodwill, no new work.",
        run(){ nudge(0.003); talk(100); return `The ${f.name} stays off the card, for those who know.`; } }
    ]
  },

  /* ---------- at the door ---------- */
  {
    id:"late-table", minDay:2, cooldown:12, routine:true, safe:1, best:0, area:"guests", cue:"knock_at_door", stays:10, live:true,
    when(S){
      const h = Math.floor(S.m / 60), w = serviceAt(h); if(!w || !hired().length || seatsLeft(S) < 4) return null;
      let left = 0; while(left < 60 && serviceAt(Math.floor((S.m + left) / 60) % 24) === w) left += 5;
      return left <= 45 && left >= 10 && menuFor(daypartAt(h)).length ? { crew:onShift(S).map(p => p.id) } : null;
    },
    tell: () => ({ title:"Four people want a table as the kitchen is slowing down.",
      body:"Your staff have started wiping down.", why:"Takings against the crew's evening." }),
    choices: (S, f) => [
      { label:"Take them", hint:"Four more covers. The crew stay late, and paid for it.", cue:"seat_party",
        run(){ const t = seatExtra(S, 4, 0), crew = everyone().filter(p => f.crew.includes(p.id)), extra = crew.reduce((a, p) => a + p.wage * 0.75, 0);
               if(extra) spend(extra, "wages"); cheer(crew, -0.04); return `Took the late table: ${formatMoney(t.bill)}, less ${formatMoney(extra)} for the extra time.`; } },
      { label:"Turn them away kindly", hint:"Nothing changes.", run(){ return "Sent the late table on, politely."; } }
    ]
  },
  {
    id:"bigparty", minDay:5, cooldown:21, safe:2, best:1, area:"guests", cue:"party_at_door", stays:15,
    when(S){ const free = seatsLeft(S), size = 9 + Math.floor(S.eventLuck() * 4); return free < size && free >= 2 && G.seats >= 10 && menuFor(daypartAt(Math.floor(S.m / 60))).length ? { free, size } : null; },
    tell: f => ({ title:`A party of ${wordFor(f.size)} at the door with no booking.`,
      body:`There are ${wordFor(f.free)} seats free. They will squeeze up if you let them, and they will spend accordingly.`,
      why:"A good night's trade in one go, and a floor looking after nobody else." }),
    choices: (S, f) => [
      { label:"Squeeze them all in", hint:"The whole room is served worse for an hour and a half.", cue:"seat_party",
        run(){ const t = seatExtra(S, f.size, 0); sour(S, 0.9, 90); for(const p of eating(S)) if(p !== t.party) please(S, p, -0.03); return `Took all ${wordFor(f.size)}: ${formatMoney(t.bill)}.`; } },
      { label:`Take ${wordFor(f.free)} of them`, hint:"Some of the money, none of the crush.", cue:"seat_party",
        run(){ const t = seatExtra(S, f.free, 0); return `Seated ${wordFor(f.free)}: ${formatMoney(t.bill)}. The rest went elsewhere, politely.`; } },
      { label:"Turn them away", hint:"The night runs properly.", run(){ return "The trade went next door."; } }
    ]
  },
  {
    id:"booking", minDay:3, cooldown:16, safe:2, best:0, area:"guests", cue:"phone_rings", place:"phone",
    when: () => G.seats >= 10 ? {} : null,
    tell: () => ({ title:"Somebody wants to book a table for eight.",
      body:"Three nights from now, for a leaving party.", why:"You will be turning walk-ins away from those seats." }),
    choices: S => [
      { label:"Take it, with a $60 deposit", hint:"It comes off their bill. One in three will not pay one.", cue:"write_booking",
        run(){ if(S.eventLuck() < 0.33) return "They would not leave a deposit, and went elsewhere."; takeBooking(S, 3, 8, 60, "the leaving party"); return "Booked, and the deposit is in."; } },
      { label:"Take it on trust", hint:"One in four do not turn up.", cue:"write_booking", run(){ takeBooking(S, 3, 8, 0, "the leaving party"); return "Booked."; } },
      { label:"Keep the tables for walk-ins", hint:"No risk.", run(){ return "Turned the booking down."; } }
    ]
  },
  {
    // The table has been held all evening. No question: they come, or they do not.
    id:"booked", follow:true, must:true, quiet:true, share:0.42, priority:3, cue:"escort_to_table",
    when: (S, f) => menuFor(daypartAt(Math.floor(S.m / 60))).length ? {} : null,
    tell: f => ({ title:`${capital(f.who || "the party of eight")} ${f.who ? "is" : "are"} here.`, body:"", why:"" }),
    ahead: (d, n) => `${capital(wordFor(d.seats || 8))} are booked ${whenIs(n)}${d.who ? `: ${d.who}` : ""}.`,
    undo(d){ if(!d.deposit) return "A booking had to be cancelled."; bankIt("deposits", -d.deposit); return `Gave back a ${formatMoney(d.deposit)} deposit.`; },
    choices: (S, f) => [ { label:"Show them to their table", cue:"escort_to_table", run(){
        for(const h of S.holds || []) if(h.why === "booked" && h.to > S.m) { h.to = S.m; break; }
        const size = f.seats || 8, who = f.who || `the party of ${wordFor(size)}`;
        if(f.comes === false || (f.comes == null && !f.sure && S.eventLuck() < 0.25)){
          if(f.deposit){ bankIt("deposits", -f.deposit); earn(f.deposit); return `${capital(who)} never came. You kept the ${formatMoney(f.deposit)} deposit.`; }
          return `${capital(who)} never came. The seats sat empty.`;
        }
        const t = seatExtra(S, size + (f.extra || 0), 0, { guest:theOne(f) });
        if(f.deposit) bankIt("deposits", -f.deposit);                     // already paid, so it comes off what they owe
        if(f.extra) sour(S, 0.95, 60);
        if(f.menu && t.party && t.party.served){ earn(f.menu * t.party.served); t.bill += f.menu * t.party.served; }
        if(t.party && t.party.seen.mood === "delighted") befriend(S, t.party, 0.05, "held a party here");
        return `${capital(who)} came${f.extra ? `, with ${wordFor(f.extra)} more than they said` : ""}: ${formatMoney(t.bill)}${f.deposit ? `, ${formatMoney(f.deposit)} of it already paid` : ""}.`;
      } } ]
  },

  /* ---------- supplies and machines ---------- */
  {
    id:"supplier-deal", minDay:2, cooldown:30, routine:true, safe:2, area:"supplies", cue:"supplier_calls", place:"phone",
    best(S, f){ return f && monthlyFood() * 0.7 * 0.15 > f.fee * 1.1 ? 0 : 2; },
    // Priced on what you have been buying: a bargain or not, depending on the month you are about to have.
    when: S => G.deal && G.deal.until >= G.day ? null : { supplier:supplierOf().name, weekly:Math.round(monthlyFood() / 30 * 7), fee:Math.max(90, Math.round(monthlyFood() * 0.105 * (0.7 + S.eventLuck() * 0.7) / 10) * 10) },
    tell: f => ({ title:`${f.supplier} is offering you a deal.`,
      body:`Pay ${formatMoney(f.fee)} now and everything you order is 15% cheaper for three weeks. Or take a crate of what you use, today, at half price.${f.weekly ? ` You have been spending about ${formatMoney(f.weekly)} a week with them.` : ""}`,
      why:"The discount only pays if you are busy enough. The crate only pays if you use it before it turns." }),
    choices: (S, f) => [
      { label:"Buy the three-week discount", hint:`${formatMoney(f.fee)} up front. It pays if you will buy more than ${formatMoney(f.fee / 0.15)} in that time.`, cost:f.fee,
        run(){ spend(f.fee, "food"); G.deal = { until:G.day + 21, factor:0.85 }; return "Three weeks at 15% off."; } },
      { label:"Take the half-price crate", hint:"More stock now; some may spoil.", cue:"crate_delivered",
        run(){ let cost = 0; for(const id of menuIngredients()){ const paid = orderStock(id, 7); bankIt("food", paid / 2); cost += paid / 2; }
               return cost ? `Took the crate for ${formatMoney(cost)}.` : "There was nowhere to put it."; } },
      { label:"No, thank you", hint:"Order as usual.", run(){ return "Passed on the offer."; } }
    ]
  },
  {
    id:"short-delivery", minDay:4, cooldown:25, safe:1, best:0, area:"supplies", cue:"empty_shelf", place:"kitchen",
    when(S){
      const r = pickFrom(S, menuFor(daypartAt(Math.floor(S.m / 60))).filter(r => r.cat !== "drink"));
      const id = r && Object.keys(r.ing).sort((a, b) => stockOf(b) * unitPrice(b) - stockOf(a) * unitPrice(a))[0];
      const qty = id ? Math.floor(stockOf(id) * 0.7) : 0;
      return qty >= 5 ? { dish:r.id, name:r.name, id2:id, what:id.replace(/-/g, " "), qty, left:Math.floor(stockOf(id) * 0.3 / Math.max(0.01, r.ing[id])) } : null;
    },
    tell: f => ({ title:`Most of the ${f.what} on today's delivery was not fit to use.`,
      body:`Your supplier has taken it back and will refund you. That leaves enough for about ${f.left} of the ${f.name}.`, why:"Run out in front of people, or never offer it." }),
    choices(S, f){
      const back = () => { let q = f.qty; bankIt("food", unitPrice(f.id2) * q); takeStock(f.id2, q); };
      return [
        { label:"Take the dish off tonight", hint:"Lose its sales, and nobody is told no at the table.", cue:"wipe_board",
          run(){ back(); G.pulledTonight = (G.pulledTonight || []).concat([f.dish]); return `No ${f.name} tonight.`; } },
        { label:"Sell what there is", hint:`About ${f.left} plates, then it is gone.`, run(){ back(); return `Carried on with what was left of the ${f.what}.`; } }
      ];
    }
  },
  {
    id:"cold-oven", minDay:6, cooldown:35, safe:0, best:0, area:"kitchen", cue:"equipment_smoking", place:"station",
    when(S){
      const worn = [];
      for(const st in G.stations) if(!STORAGE_STATIONS_JS[st]) G.stations[st].forEach((u, i) => { const c = unitCondition(u); if(!u.down && c < 0.92) worn.push({ st, i, u, c }); });
      const w = worn.sort((a, b) => a.c - b.c)[0]; if(!w) return null;
      const model = EQUIPMENT.find(e => e.id === w.u.id);
      return { unit:{ station:w.st, index:w.i }, fit:w.u.fitted || 0, model:w.u.id, what:model ? model.name : w.st, risk:Math.min(0.75, 0.2 + (1 - w.c)), cost:Math.max(90, Math.round(repairCostOf(w.u) * 0.6)) };
    },
    tell: f => ({ title:`Something is wrong with the ${f.what}.`,
      body:"It is running unevenly. It might last the night; it might not.", why:"A machine that dies mid-service runs at half pace until somebody mends it." }),
    choices(S, f){
      const u = (G.stations[f.unit.station] || [])[f.unit.index], fix = days => { if(u) u.fitted = Math.min(G.day, (u.fitted || 0) + days); };
      return [
        { label:"Call somebody out tonight", hint:`${formatMoney(f.cost)}, and it will run better for months.`, cost:f.cost, cue:"engineer_arrives",
          run(){ spend(f.cost, "repairs"); fix(90); return `The engineer sorted the ${f.what} before the rush.`; } },
        { label:"Nurse it through", hint:`Free, if you are lucky. ${Math.round(f.risk * 100)}% that you are not.`,
          run(){ if(u && S.eventLuck() < f.risk){ u.down = true; slowStation(S, f.unit.station); return `The ${f.what} gave out mid-service. It needs repairing.`; } return `The ${f.what} held.`; } },
        { label:"Mend it yourselves after close", hint:"A late night for the kitchen. Even odds.",
          run(){ cheer(G.cooks.filter(p => hired().includes(p)), -0.06); if(S.eventLuck() < 0.5){ fix(45); return "Fixed with a spare part and a late night."; }
                 spend(f.cost, "repairs"); return "They could not fix it, and the engineer came anyway."; } }
      ];
    }
  },

  /* ---------- trouble: only ever because it is happening ---------- */
  {
    id:"running-out", trouble:true, cooldown:6, safe:1, best:0, area:"supplies", routine:true, cue:"empty_shelf", place:"kitchen",
    when(S){
      const [from, to] = nightSpan(S), elapsed = openMinutesBetween(from, S.m), left = openMinutesBetween(S.m, to);
      if(elapsed < 45 || left < 60) return null;
      for(const r of menuFor(daypartAt(Math.floor(S.m / 60)))){
        const sold = G.soldToday[r.id] || 0;
        if(sold < 3 || r.cat === "drink") continue;
        const plates = platesLeftOf(r), want = willWantOf(r, sold, Math.max(1, minutesOnOffer(r, from, S.m)), minutesOnOffer(r, S.m, to));
        if(plates >= want) continue;
        const short = want - plates, buy = Object.keys(r.ing).map(id => ({ id, qty:Math.ceil(want * r.ing[id] - stockOf(id)) })).filter(b => b.qty > 0 && b.qty <= roomFor(b.id));
        const cost = Math.ceil(buy.reduce((a, b) => a + b.qty * unitPrice(b.id) * 1.6, 0));
        if(buy.length) return { dish:r.id, name:r.name, plates, want, short, cost, buy, price:G.prices[r.id] };
      }
      return null;
    },
    tell: f => ({ title:`The ${f.name} will not see the night out.`,
      body:`Enough for ${f.plates} more, and people will be asking for about ${f.want}.`,
      why:`Those ${f.short} plates would sell for ${formatMoney(f.short * f.price)}. Some of those people will order something else.` }),
    choices: (S, f) => [
      { label:"Send somebody out for more", hint:`${formatMoney(f.cost)} at shop prices, here in half an hour. A server short until then.`, cost:f.cost, cue:"run_to_market",
        run(){ const s = onShift(S).filter(p => G.servers.includes(p)); if(s.length > 1) away(S, s[s.length - 1], 30);
               S.coming = (S.coming || []).concat({ at:S.m + 30, buy:f.buy });
               return `Sent out for more ${f.name}.`; } },
      { label:"Let it run out", hint:"When it is gone, it is gone.", run(){ return `The ${f.name} will run out tonight.`; } }
    ]
  },
  {
    id:"gave-up", trouble:true, cooldown:6, safe:2, best:0, area:"kitchen", routine:true, cue:"queue_impatient", place:"room",
    when(S){
      const gone = S.d.balkedWait + S.d.walkouts, [, to] = nightSpan(S);
      if(gone < 6 || openMinutesBetween(S.m, to) < 60) return null;
      const now = menuFor(daypartAt(Math.floor(S.m / 60))), pinch = passPinch(S, now);
      if(!pinch.station) return null;
      const people = inRoom(S).filter(p => p.foodAt > S.m).reduce((a, p) => a + p.size, 0);
      return { wait:S.d.balkedWait, walked:S.d.walkouts, st:pinch.station.replace(/-/g, " "), dish:now.length > 2 && pinch.hog ? pinch.hog.id : null,
               name:pinch.hog ? pinch.hog.name : null, takes:pinch.hog ? soloCookTime(pinch.hog) : 0, people, cost:Math.max(10, people * 4) };
    },
    tell: f => ({ title:"People are giving up on the wait.",
      body:`${f.wait} read the wait at the door and went elsewhere. ${f.walked} sat down and left hungry. The ${f.st} is the tightest thing in the kitchen.`,
      why: f.name ? `The ${f.name} takes ${f.takes} minutes a plate, the longest on it.` : "" }),
    choices: (S, f) => [
      f.dish ? { label:`Take the ${f.name} off tonight`, hint:"The kitchen speeds up. Some people came for it.", cue:"wipe_board",
                 run(){ G.pulledTonight = (G.pulledTonight || []).concat([f.dish]); return `The ${f.name} is off. The kitchen has room to breathe.`; } }
             : { label:"Stop taking walk-ins for half an hour", hint:"The kitchen catches up. The street sees a closed door.", cue:"close_door",
                 run(){ holdSeats(S, G.seats, S.m, S.m + 30, "catching up"); return "Held the door for half an hour while the kitchen caught up."; } },
      { label:"Drinks for everybody still waiting", hint:`${formatMoney(f.cost)}. It does not make the food come faster.`, cost:f.cost, cue:"serve_drinks",
        run(){ spend(f.cost, "goodwill"); for(const p of inRoom(S)) if(p.foodAt > S.m) please(S, p, 0.07); return "Drinks went round to everybody waiting."; } },
      { label:"Push on", hint:"It will ease when the rush does.", run(){ return "The kitchen pushed on."; } }
    ]
  },
  {
    id:"bad-night", trouble:true, cooldown:8, safe:2, best:0, area:"guests", cue:"room_unhappy", place:"room",
    when(S){
      const n = S.d.covers, [, to] = nightSpan(S);
      if(n < 8 || (S.d.satTotal || 0) / n >= 0.52 || openMinutesBetween(S.m, to) < 45) return null;
      const parts = [["the cooking","food"], ["the wait","speed"], ["the service","service"], ["what it costs","value"], ["the room","room"]], ax = S.d.axes;
      const worst = ax ? parts.sort((a, b) => (1 - ax[b[1]] / n) * W[b[1]] - (1 - ax[a[1]] / n) * W[a[1]])[0][0] : "the cooking";
      const people = eating(S).reduce((a, p) => a + p.size, 0);
      return people ? { sat:(S.d.satTotal || 0) / n, n, worst, people, cost:Math.round(people * 4.5) } : null;
    },
    tell: f => ({ title:"Tonight is going badly.", body:`${f.n} covers in and the room would give it ${(f.sat * 5).toFixed(1)} out of 5. What is dragging it down is ${f.worst}.`,
      why:`${capital(wordFor(f.people))} people are still at their tables. It is not too late with them.` }),
    choices: (S, f) => [
      { label:"Dessert for the whole room", hint:`${formatMoney(f.cost)}.`, cost:f.cost, cue:"serve_dessert",
        run(){ spend(f.cost, "goodwill"); for(const p of eating(S)) please(S, p, 0.09); return "Dessert on the house, for everybody still here."; } },
      { label:"Go round the tables yourself", hint: G.chefIsYou ? "Free, and nobody is cooking your plates while you do." : "Free. A quarter of an hour.", cue:"chef_visits_table",
        run(){ if(G.chefIsYou) away(S, G.cooks[0], 20); for(const p of eating(S)) please(S, p, 0.05); return "You went round every table. It helped a little."; } },
      { label:"Get through it", hint:"Tomorrow is another day.", run(){ return `Got through it. ${capital(f.worst)} is what they will remember.`; } }
    ]
  },

  /* ---------- the street ---------- */
  {
    id:"festival", minDay:9, cooldown:80, safe:2, area:"money", place:"street", cue:"visitor_at_door",
    when: () => ({ helper:G.servers.length > 1 }),
    tell: () => ({ title:"The street festival is in four days.", body:"Stallholders are signing up tonight.", why:"More people than usual will be walking past." }),
    choices: (S, f) => [
      { label:"Take a stall", hint:`$200. Many more people hear of you${f.helper ? ", and a server works it instead of your room" : ""}.`, cost:200,
        run(){ spend(200); later("festival-day", 4, { stall:true }); return "Signed up for a stall."; } },
      { label:"Put tables out front", hint:"$40. More walk-ins that day, if you have the seats for them.", cost:40,
        run(){ spend(40); later("festival-day", 4, { stall:false }); return "Tables are going out front for the festival."; } },
      { label:"Carry on as usual", hint:"No cost.", run(){ return "You will let the festival pass by."; } }
    ]
  },
  {
    id:"festival-day", follow:true, must:true, quiet:true, share:0.02, cue:"festival_crowd",
    when: () => ({}), tell: () => ({ title:"Festival night.", body:"", why:"" }), ahead: (d, n) => `The street festival is ${whenIs(n)}.`,
    choices: (S, f) => [ { label:"Open the doors wide", run(){
        if(!f.stall){ S.boost = 1.4; holdSeats(S, -Math.min(6, Math.max(0, Math.round(G.seats * 0.25))), S.m, 1440, "tables outside"); return "The festival crowd is spilling in."; }
        const s = onShift(S).filter(p => G.servers.includes(p)); if(s.length > 1) away(S, s[s.length - 1], 240);
        const r = bestSeller(), sold = 25 + Math.round(S.eventLuck() * 20), took = r ? Math.round(sold * G.prices[r.id] * 0.6) : 0, food = r ? sold * plateCost(r) : 0;
        if(took){ earn(took); spend(food, "food"); } talk(1400);
        return `The stall sold ${sold} plates for ${formatMoney(took)}, and a lot of people know your name now.`;
      } } ]
  },
  {
    id:"rival-launch", minDay:12, cooldown:70, safe:2, area:"money", place:"street",
    when: () => rivalOpen() && G.rival.site === G.site.id && G.rival.health > 0.25 ? { who:rivalFirst(), place:G.rival.name } : null,
    tell: f => ({ title:`${f.who} is having a big night.`,
      body:"New dishes, music, the first glass free. There are posters all down the street.",
      why:"Some of your guests will go and look. The question is what they come back to." }),
    choices: (S, f) => [
      { label:"Put on something better", hint:"$130. Steal the talk. They will not like it.", cost:130,
        run(){ spend(130); S.boost = 1.2; talk(500); moveRegard(-6); rivalRemember("you upstaged their big night"); return `Your street was talking about you, not ${f.who}.`; } },
      { label:"Send flowers and go along", hint:"$40. Good manners, and a look at their kitchen. You are off the pass for an hour.", cost:40,
        run(){ spend(40); if(G.chefIsYou) away(S, G.cooks[0], 60); moveRegard(8); rivalRemember("you came to their big night"); S.boost = 0.94;
               const p = pickFrom(S, hired().filter(p => p.role === "cook")); if(p) p.potential = Math.min(1, (p.potential || p.skill) + 0.02);
               return p ? `${f.who} was touched, and ${p.name} came back with ideas.` : `${f.who} was touched that you came.`; } },
      { label:"Mind your own room", hint:"A slightly quieter night.", run(){ S.boost = 0.94; return `Left ${f.who} to their big night.`; } }
    ]
  },
  {
    id:"holiday-parties", minDay:2, cooldown:300, safe:1, best:0, area:"money", place:"phone",
    when: () => seasonOf(G.day) === "winter" && G.seats >= 10 ? {} : null,
    tell: () => ({ title:"The offices nearby are booking their holiday parties.",
      body:"Big tables, set budgets, and everybody wants the same week.", why:"Groups fill the room. They also fill the kitchen all at once." }),
    choices: S => [
      { label:"Offer a set menu for groups", hint:"$90 for menus. Two tables of eight, who pay $12 a head more than usual, and those seats held for them.", cost:90,
        run(){ spend(90); takeBooking(S, 4, 8, 60, "an office party", { menu:12 }); takeBooking(S, 9, 8, 60, "an office party", { menu:12 }); return "Two office parties are booked in, deposits paid."; } },
      { label:"Keep the room for your regulars", hint:"No parties. The regulars notice.",
        run(){ const r = G.guests.filter(wonRegular); for(const p of r) p.loyalty = clamp01(p.loyalty + 0.04); if(r.length) nudge(0.004);
               return r.length ? "The regulars had somewhere quiet to go." : "No office parties this year."; } }
    ]
  },
  {
    id:"warm-week", minDay:2, cooldown:300, safe:2, area:"money", place:"street",
    when: () => seasonOf(G.day) === "summer" ? {} : null,
    tell: () => ({ title:"The first properly warm week of the year.",
      body:"The whole street is out walking and nobody wants to sit indoors.", why:"People go where they can see other people eating." }),
    choices: S => [
      { label:"Put tables on the pavement", hint:"$110 and a stretched floor. Six more seats tonight, and people to fill them.", cost:110,
        run(){ spend(110); S.boost = 1.35; holdSeats(S, -6, S.m, 1440, "tables outside"); sour(S, 0.97, 180); talk(300); return "The tables outside never emptied."; } },
      { label:"Close early and give the crew the evening", hint:"You lose the late trade. They will remember it.",
        run(){ S.boost = 0.4; cheer(hired(), 0.18); return "The crew had an evening in the sun."; } },
      { label:"Carry on as usual", hint:"A little quieter indoors.", run(){ S.boost = 0.92; return "It was a quiet, warm night."; } }
    ]
  },

  /* ---------- the crew ---------- */
  {
    id:"recipe-idea", minDay:3, cooldown:25, safe:1, best:0, area:"staff", cue:"cook_has_idea", place:"pass",
    when(S){
      const who = pickFrom(S, onShift(S).filter(p => p.role === "cook")), idea = pickFrom(S, SECRETS.filter(s => G.onMenu.has(s.dish) && !secretOwned(s.id)));
      return who && idea ? { who:who.name, id:who.id, secret:idea.id, idea:idea.name, name:dishOf(idea.dish).name } : null;
    },
    tell: f => ({ title:`${f.who} has an idea for the ${f.name}.`, body:`"${f.idea} on it. Let me try it this week. If it does not work, I will drop it."`,
      why:"Saying yes costs a trial and tells them their ideas count." }),
    choices: (S, f) => [
      { label:"Run the trial", hint:"$60 of ingredients. It may not come off.", cost:60,
        run(){ spend(60, "development"); cheer(everyone().filter(p => p.id === f.id), 0.12); later("trial-result", 6, f); return `${f.who} is working on ${f.idea.toLowerCase()} for the ${f.name}.`; } },
      { label:"Not just now", hint:"No cost.", run(){ return `Told ${f.who} to hold that thought.`; } },
      { label:"Keep to your own recipes", hint:"Everybody knows where they stand. One of them will not like it.",
        run(){ cheer(everyone().filter(p => p.id === f.id), -0.12); G.tweakUntil = Math.max(G.tweakUntil || 0, G.day + 10); return `${f.who} did not take that well. The kitchen stuck to the book.`; } }
    ]
  },
  {
    id:"trial-result", follow:true, must:true, quiet:true, area:"staff", place:"pass", cue:"taste_plate",
    ahead: (d, n) => n <= 1 ? `${d.who}'s new plate is ready to taste.` : null,
    when(S, f){ return secretOwned(f.secret) ? { over:`You already have the ${f.idea.toLowerCase()}.` }
                     : everyone().some(p => p.id === f.id) ? f : { over:`${f.who} left before the ${f.idea.toLowerCase()} was finished.` }; },
    tell: f => ({ title:`${f.who} has the ${f.idea.toLowerCase()} ready.`, body:`A plate of the new ${f.name || f.dish} is waiting on the pass for you to taste.`, why:"If it is good, it stays yours." }),
    choices: (S, f) => [ { label:"Taste it", hint:"Better cooks, better odds.", run(){
        if(S.eventLuck() < 0.45 + kitchenSkill() * 0.55){
          secretsOf().owned[f.secret] = G.day; nudge(0.004); cheer(everyone().filter(p => p.id === f.id), 0.15);
          return `It works. ${f.idea} can go on the ${f.name || f.dish} from now on (Menu tab).`;
        }
        return `It does not work yet. ${f.who} takes it better than expected.`;
      } } ]
  },
  {
    id:"raise", minDay:14, cooldown:21, safe:1, waits:true, stops:true, area:"staff", place:"pass", cue:"ask_for_a_word",
    when(S, d){
      const fair = p => p.wage < marketWage(p) * 1.08 && G.day - (p.askedPay ?? -999) > 150;      // nobody asks every month
      const p = d && d.id ? hired().find(p => p.id === d.id) : pickFrom(S, onShift(S).filter(fair));
      if(p) p.askedPay = G.day;
      return p ? { who:p.name, id:p.id, wage:p.wage, to:Math.round(p.wage * 1.05 * 100) / 100 } : null;
    },
    tell: f => ({ title:`${f.who} asks for a word after the rush.`, body:`"I have been carrying a lot lately. I would like to be on $${f.to.toFixed(2)}."`,
      why:"Pay, a promise, or a no. Each is remembered." }),
    lapse(f){ const p = everyone().filter(p => p.id === f.id); if(!p.length) return null; cheer(p, -0.15); return `${f.who} has stopped waiting for an answer about their pay.`; },
    choices(S, f){
      const one = () => everyone().filter(p => p.id === f.id);
      return [
        { label:"Agree", hint:`5% more, from tonight, and they stop looking around. About ${formatMoney((f.to - (f.wage || f.to / 1.05)) * hoursFor(one()[0] || {}) * 30)} a month.`,
          run(){ for(const p of one()){ p.wage = f.to; settled(p); cheer([p], 0.25); staffMoment(p, "asked for a raise, and got it"); } return `${f.who} is on $${f.to.toFixed(2)} and visibly pleased.`; } },
        { label:"Promise to look at it next month", hint: one().some(p => p.strung) ? "They have heard that before." : "Buys a month. They will be hoping for a little more by then.", run(){ if(one().some(p => p.strung)) cheer(one(), -0.15); later("raise-due", 30, Object.assign({}, f, { to:+(f.to * 1.03).toFixed(2) })); return `Told ${f.who} you would look at it in a month.`; } },
        { label:"Say no", hint:"Saves the money. The good ones start looking.", run(){ cheer(one(), -0.25); for(const p of one()) if(p.skill > 0.6 || S.eventLuck() < 0.4) p.restless = true; return `${f.who} went back to work without saying much.`; } }
      ];
    }
  },
  {
    id:"raise-due", follow:true, must:true, safe:1, waits:true, stops:true, area:"staff", place:"pass", cue:"ask_for_a_word", priority:2,
    ahead: (d, n) => n <= 1 ? `${d.who} is expecting an answer on their pay.` : null,
    when(S, f){ const p = everyone().find(p => p.id === f.id);
                return !p ? { over:`${f.who} left before the raise you promised.` } : p.wage >= f.to ? { over:`${f.who} already has the raise you promised.` } : f; },
    tell: f => ({ title:`${f.who} has not forgotten.`, body:"\"You said a month.\"", why:"This is your word." }),
    lapse(f){ const p = everyone().filter(p => p.id === f.id); if(!p.length) return null; cheer(p, -0.4); p[0].restless = true; return `${f.who} never got the answer you promised, and has started looking around.`; },
    choices(S, f){
      const one = () => everyone().filter(p => p.id === f.id);
      return [
        { label:"Keep your word", hint:`$${f.to.toFixed(2)} an hour.`, run(){ for(const p of one()){ p.wage = f.to; settled(p); cheer([p], 0.3); staffMoment(p, "was promised a raise, and got it"); } return `${f.who} got the raise you promised.`; } },
        { label:"Not yet", hint:"They will take it personally, and tell the others.", run(){ cheer(one(), -0.4); for(const p of one()){ p.restless = true; p.strung = true; staffMoment(p, "was promised a raise that never came"); } cheer(hired(), -0.05); return `${f.who} feels strung along, and has told the others.`; } }
      ];
    }
  },

  /* ---------- people who know you ---------- */
  {
    id:"regular-catering", minDay:20, cooldown:30, safe:1, waits:true, area:"guests", place:"table",
    when(S, d){ const p = d && d.pid ? theOne(d) : pickFrom(S, loyalOnes("catering"));
                return p ? { pid:p.id, who:p.name, job:p.job, fee:Math.round(300 + p.budget * 12) } : null; },
    tell: f => ({ title:`${f.who} asks if you would cater for them.`, body:`A dinner for twelve at home, five days from now. They are a ${f.job} and they trust you with it.`,
      why:"Good money, and a night when one of your cooks is somewhere else." }),
    lapse(f){ warm(f, -0.05, "never heard back about their dinner"); return `${f.who} found somebody else for their dinner.`; },
    choices: (S, f) => [
      { label:"Take the job", hint:`${formatMoney(f.fee)}, less the food. A cook is away that evening.`,
        run(){ later("catering-day", 5, f); warm(f, 0.1, "you agreed to cater their dinner"); return `Agreed to cater for ${f.who}.`; } },
      { label:"Offer your room instead", hint:"Less trouble. Not everybody wants it.",
        run(){ if(S.eventLuck() < 0.5){ takeBooking(S, 5, 8, 0, `${f.who}'s dinner`, { pid:f.pid, comes:true }); warm(f, 0.04, "is having their dinner in your room"); return `${f.who} will have it here, in five days.`; }
               warm(f, -0.05, "you would not come to them"); return `${f.who} went elsewhere for it.`; } },
      { label:"Say you cannot", hint:"They will understand, mostly.", run(){ warm(f, -0.04, "you turned down their dinner"); return `Told ${f.who} you cannot.`; } }
    ]
  },
  {
    id:"catering-day", follow:true, must:true, quiet:true, share:0.05, priority:3, cue:"boxes_leave",
    when: () => ({}), tell: () => ({ title:"", body:"", why:"" }),
    ahead: (d, n) => `${d.who}'s dinner goes out ${whenIs(n)}.`,
    undo(d){ warm(d, -0.2, "you let them down over their dinner"); return `${d.who}'s dinner had to be called off.`; },
    choices: (S, f) => [ { label:"Send it out", run(){
        const cooks = onShift(S).filter(p => G.cooks.includes(p)).sort((a, b) => b.skill - a.skill), lead = cooks[0] || (G.chefIsYou ? G.cooks[0] : null);
        if(!lead){ warm(f, -0.25, "nobody came to cook their dinner"); nudge(-0.006); return `There was nobody to cook ${f.who}'s dinner. They paid nothing, and they will not forget it.`; }
        if(cooksOn().length > 1) away(S, lead, 180); else sour(S, 0.93, 180);
        const r = bestSeller(), guests = f.guests || 12; if(r) spend(plateCost(r) * guests * 1.8, "food");
        const good = S.eventLuck() < 0.4 + lead.skill * 0.6;
        earn(good ? f.fee : Math.round(f.fee / 2));
        if(good){ talk(400); nudge(0.004); warm(f, 0.1, "you catered their dinner and it went beautifully"); if(f.again && S.eventLuck() < 0.5) later("catering-day", f.again, f);
                  return `${f.who}'s dinner went beautifully: ${formatMoney(f.fee)}.`; }
        warm(f, -0.12, "the dinner you catered went wrong"); return `${f.who}'s dinner went badly. They paid half.`;
      } } ]
  },
  {
    id:"regular-party", minDay:14, cooldown:24, safe:1, best:0, area:"guests", cue:"family_arrives",
    when(S){ const p = pickFrom(S, loyalOnes("party").filter(p => !inRoom(S).some(x => x.who === p.id)));
             return p && menuFor(daypartAt(Math.floor(S.m / 60))).length ? { pid:p.id, who:p.name, free:seatsLeft(S) } : null; },
    tell: f => ({ title:`${f.who} has brought the whole family.`, body:`Nine of them, no warning, and obviously proud to be showing you off. There are ${wordFor(f.free)} seats free.`,
      why:"They will remember how this went in front of their people." }),
    choices: (S, f) => [
      { label:"Make room and a fuss", hint:`$30 of extras.${f.free < 9 ? " Everybody else is squeezed." : ""}`, cost:30, cue:"seat_party",
        run(){ const t = seatExtra(S, 9, 0, { guest:theOne(f) }); spend(30, "goodwill"); if(f.free < 9) sour(S, 0.93, 60); talk(250); please(S, t.party, 0.1); warm(f, 0.12, "you made a fuss of their family");
               return `${f.who}'s family filled the room: ${formatMoney(t.bill)}.`; } },
      { label:"Seat who you can", hint:"Less trouble, less warmth.", cue:"seat_party",
        run(){ const n = Math.max(2, Math.min(5, f.free)), t = seatExtra(S, n, 0, { guest:theOne(f) }); guestMoment(theOne(f), "you fitted in part of their family"); return `Seated ${wordFor(n)} of them: ${formatMoney(t.bill)}.`; } },
      { label:"Say you are full", hint:"Honest, and awkward.", run(){ warm(f, -0.15, "you turned their family away"); return `${f.who} took the family somewhere else.`; } }
    ]
  },
  {
    id:"regular-friend", live:true, minDay:10, cooldown:20, safe:1, best:0, area:"guests", routine:true, cue:"introduce_friend",
    when(S){ const p = eating(S).find(p => { const g = guestOf(p); return g && p.size >= 2 && wonRegular(g) && personaOf(g).brings === "friend"; }), g = guestOf(p);
             return g ? { party:p, pid:g.id, who:g.name } : null; },
    tell: f => ({ title:`${f.who} has brought somebody to meet you.`, body:"\"I have been telling them about this place for weeks.\"", why:"A new face, if the welcome is right." }),
    choices: (S, f) => [
      { label:"Go out and welcome them", hint:"A round on the house ($14), and ten minutes off the pass.", cost:14, cue:"chef_visits_table",
        run(){ spend(14, "goodwill"); if(G.chefIsYou) away(S, G.cooks[0], 10); please(S, f.party, 0.08); warm(f, 0.08, "you welcomed their friend yourself");
               const n = newGuest(Object.assign({}, f.party.seen, { size:2 }), S.eventLuck); if(n){ n.next = G.day + 5 + Math.floor(S.eventLuck() * 6); guestMoment(n, `was brought in by ${f.who}`); }
               return n ? `${n.name}, ${f.who}'s friend, left already planning to come back.` : `${f.who} was pleased you came over.`; } },
      { label:"Let the floor look after them", hint:"Costs nothing.",
        run(){ noticed(S, "friend", { party:f.party.party, at:S.m, guest:f.who }); if(S.eventLuck() < 0.3){ const n = newGuest(Object.assign({}, f.party.seen, { size:2 }), S.eventLuck); if(n) guestMoment(n, `was brought in by ${f.who}`); }
               return `${f.who} and their friend had a pleasant evening.`; } }
    ]
  }
);

const CRAVINGS = ["their grandmother's chicken soup", "a plain omelet", "an onion tart from their honeymoon", "rice pudding", "a dish they can only half describe"];

/* A promise of seats on a night to come. Whether they turn up, and with how many, is settled now, so
   that saving and reloading cannot change it. */
function takeBooking(S, days, seats, deposit, who, more){
  if(deposit) bankIt("deposits", deposit);
  const comes = S.eventLuck() >= (deposit ? 0.04 : 0.25), extra = S.eventLuck() < 0.15 ? 2 : 0;
  return later("booked", days, Object.assign({ seats, deposit:deposit || 0, who, comes, extra }, more));
}
function monthlyFood(){ return G.recent.length ? G.recent.reduce((a, r) => a + r.food, 0) / G.recent.length * 30 : 0; }
/* Stock that was never usable: gone from the shelf, newest first. */
function takeStock(id, qty){
  const list = G.pantry[id] || [];
  for(let i = list.length - 1; i >= 0 && qty > 0; i--){ const n = Math.min(list[i].qty, qty); list[i].qty -= n; qty -= n; }
  G.pantry[id] = list.filter(b => b.qty > 1e-9);
}
/* One machine fewer pulling its weight for the rest of tonight. */
function slowStation(S, st){ const board = S.freeAt[st]; if(board) for(let i = 0; i < Math.ceil(board.length / 2); i++) board[i] = Math.max(board[i], S.m) + 60; }
const nightSpan = S => S.span || (S.span = (h => [h.from, h.to])(openHoursRange()));
