/* OPENINGS -- the first night. One thing happens within the first half hour, and it is not the same
   thing twice running: which one depends on who you are, what you are opening, where, and how loudly.
   Each leaves something to come. Load after scenes.js. No page code. */
"use strict";

/* What the last few new games opened with, newest first. A page may keep this between games. */
let RECENT_OPENINGS = [];
const openingSeen = () => (HOUSE_EVENTS.find(e => (e.opening || e.opens) && (G.eventsSeen || {})[e.id] != null && G.day <= 1) || {}).id || null;

const isDish = tag => [...G.onMenu].some(id => (dishOf(id).tags || []).includes(tag));
const setting = () => ({ chef:chosenChef, concept:G.concept || kindOf(G.sites[G.active]), street:G.site.id, launch:LAUNCH_SPEND || 0, seats:G.seats,
                         server:serversOn()[0] || G.servers[0] || null, quick:G.windows.some(w => w.from < 12) });

function planOpening(S){
  if(cameFrom()) return null;                 // it opened years ago; the story has its own first night
  const luck = S.eventLuck, c = setting();
  const pool = HOUSE_EVENTS.map(e => ({ e, w:(e.opens ? e.opens(c) : 0) * (RECENT_OPENINGS.includes(e.id) ? 0.05 : 1) })).filter(x => x.w > 0);
  if(!pool.length) return null;
  const order = pool.map(x => ({ e:x.e, k:Math.pow(luck(), 1 / x.w) })).sort((a, b) => b.k - a.k).map(x => x.e);
  const at = openMinuteAt(0) + 3 + Math.floor(luck() * 24);
  // One that needs a guest in the room waits for one. If nobody suits, somebody comes to the door instead.
  return { slot:true, at, until:order[0].live ? at + 30 : at, order:[order[0], ...order.slice(1).filter(e => !e.live)].map(e => e.id) };
}
const byChef = (c, w) => w[c.chef] == null ? 1 : w[c.chef];
/* Somebody worth hiring, and you know what you are getting. */
function knownHand(role, skill, how){
  const p = makeStaff(role, skill);
  p.wage = Math.round(p.wage * 0.92 * 100) / 100; p.known = how;
  G.applicants.unshift(p);
  if(G.applicants.length > 7) G.applicants.pop();
  return p;
}

HOUSE_EVENTS.push(
  {
    id:"opening-friends", opening:true, safe:2, area:"guests", cue:"friends_arrive",
    opens: c => byChef(c, { cook:1.6, master:1.1, restaurateur:0.3 }),
    when(){ const n = Math.min(6, Math.max(2, Math.floor(G.seats / 3))); return { n }; },
    tell: f => ({ title:"Your old kitchen friends are at the door.",
      body:`${capital(wordFor(f.n))} people you cooked beside for years, come to see your first night.`, why:"They eat out constantly, they know everybody, and they know what this cost you." }),
    choices: (S, f) => [
      { label:"Feed them on the house", hint:"No takings from their seats. They tell everybody, and some of them come back and pay.", cue:"seat_party",
        run(){ const t = seatExtra(S, f.n, 1); talk(170); takeBooking(S, 8, Math.min(4, f.n), 0, "your old friends", { comes:true });
               return `Your friends ate for nothing: ${formatMoney(t.bill)} you will not see. They have already booked again.`; } },
      { label:"Half price, and ask who is looking for work", hint:"Somebody good always is.", cue:"seat_party",
        run(){ const t = seatExtra(S, f.n, 0.5), p = knownHand("cook", 0.6 + S.eventLuck() * 0.15, "an old friend vouches for them"); talk(160);
               return `They paid half: ${formatMoney(t.paid)}. ${p.name} would like to cook for you, and one of them vouches for it (Team tab).`; } },
      { label:"Let them pay their way", hint:"Full takings, and a little talk. They insist, in fact.", cue:"seat_party",
        run(){ const t = seatExtra(S, f.n, 0), tip = 5 * f.n; earn(tip); talk(90); return `They paid the full ${formatMoney(t.bill)} and left ${formatMoney(tip)} on top. "You will need it."`; } }
    ]
  },
  {
    id:"next-door", opening:true, safe:2, area:"guests", cue:"visitor_at_door",
    opens: c => 1 + (c.street === "suburban-high-street" ? 0.6 : 0),
    when(S){ return { trade:pickFrom(S, ["florist", "barber", "bookshop", "hardware store"]) }; },
    tell: f => ({ title:`The owner of the ${f.trade} next door has come to say hello.`,
      body:"They have been here nineteen years and have seen four restaurants come and go in this building. They would like to know if you will be the fifth.",
      why:"Everybody on this street talks to them." }),
    choices: (S, f) => [
      { label:"Sit them down and feed them", hint:"Two seats and two dinners on you.", cue:"seat_party",
        run(){ const t = seatExtra(S, 2, 1), g = befriend(S, t.party, 0.25, `runs the ${f.trade} next door`); if(g) g.persona = "neighbor"; talk(120);
               return g ? `${g.name}, from the ${f.trade}, stayed two hours and told you which landlord to watch.` : "They were pleased to be asked."; } },
      { label:"Swap cards for the counter", hint:"They send people to you; you send people to them. Yours to keep up.",
        run(){ talk(260); return `Your card is by the till at the ${f.trade}, and theirs is by yours.`; } },
      { label:"Shake hands and get back to work", hint:"There is a kitchen to run.", run(){ return "You will stop by when it is quieter."; } }
    ]
  },
  {
    id:"lost-table", opening:true, safe:1, area:"guests", cue:"family_arrives",
    opens: c => c.seats >= 12 ? 1.1 : 0,
    when: S => seatsLeft(S) >= 6 ? { cake:24 } : null,
    tell: () => ({ title:"A family of six, and nowhere to take them.",
      body:"It is their grandmother's eightieth. The place they had booked has shut without telling anybody. She says she is not fussy, which her family's faces do not support.",
      why:"Six covers at once is a lot for your first half hour. It is also six people who will never forget who took them in." }),
    choices: (S, f) => [
      { label:"Take them, and find a cake", hint:`${formatMoney(f.cake)}, and somebody has to run and get it.`, cost:f.cake, cue:"seat_party",
        run(){ const t = seatExtra(S, 6, 0); spend(f.cake, "goodwill"); sour(S, 0.96, 30); if(t.party) t.party.occasion = t.party.seen.occasion = "birthday"; please(S, t.party, 0.14);
               const g = befriend(S, t.party, 0.2, "you found their grandmother a cake on your first night"); return `Six dinners, one cake: ${formatMoney(t.bill)}.${g ? ` ${g.name} hugged your server.` : ""}`; } },
      { label:"Take them", hint:"Six covers. The kitchen finds out what it can do.", cue:"seat_party", run(){ const t = seatExtra(S, 6, 0); return `Took the family in: ${formatMoney(t.bill)}.`; } },
      { label:"Tell them honestly you are not ready for six", hint:"The night starts gently.", run(){ return "They thanked you for being straight with them, and tried up the road."; } }
    ]
  },
  {
    id:"local-paper", opening:true, safe:2, area:"money", cue:"visitor_with_notebook",
    opens: c => byChef(c, { master:1.4, cook:0.7 }) * (c.launch > 0 ? 1.6 : 0.8),
    when: () => ({}),
    tell: () => ({ title:"The local paper has sent somebody.", body:"One reporter, one notebook, and half a page to fill by Thursday.",
      why:"They will write about whatever you show them." }),
    choices: S => [
      { label:"Sit them down to dinner", hint:"On you. They write about the meal they get, on your very first night.", cue:"seat_party",
        run(){ const t = seatExtra(S, 1, 1), p = t.party; if(!p || !p.plates.length) return "There was nothing ready to give them. They will come back.";
               const x = oneMain(p); later("post", 4, { dish:x.dish, name:dishOf(x.dish).name, reach:1.2, score:p.seen.score, paper:true }); return "They ate alone, wrote a good deal, and said thank you."; } },
      { label:"Ask them back in three weeks", hint:"A whole page, about the restaurant you mean to be by then.",
        run(){ later("paper-returns", 21, {}); return "They have put a date in the notebook."; } },
      { label:"Give them a photograph and a quote", hint:"A small, safe piece.", cue:"photo_with_guest", run(){ talk(220); return "Page nine, a good photograph, your name spelled right."; } }
    ]
  },
  {
    id:"paper-returns", follow:true, quiet:true, keeps:20, share:0.3, cue:"seat_party",
    ahead: (d, n) => `The reporter from the local paper is due ${whenIs(n)}.`,
    when: S => menuFor(daypartAt(Math.floor(S.m / 60))).length ? {} : null, tell: () => ({ title:"The reporter is back.", body:"", why:"" }),
    choices: S => [ { label:"Seat them", run(){ const p = seatExtra(S, 1, 0).party; if(!p || !p.plates.length) return "The reporter came back and found nothing to eat.";
        const x = oneMain(p); later("post", 3, { dish:x.dish, name:dishOf(x.dish).name, reach:3, score:p.seen.score, paper:true }); return "The reporter from the local paper came back, and ordered for themselves."; } } ]
  },
  {
    id:"refused-crate", opening:true, safe:2, area:"supplies", cue:"crate_delivered",
    opens: () => 0.9,
    when(S){
      const id = pickFrom(S, menuIngredients().filter(id => wantedByACookableDish(id) && unitPrice(id) > 0 && roomFor(id) >= 10));
      if(!id) return null;
      const qty = Math.min(12, Math.floor(roomFor(id))), usual = unitPrice(id) * qty;
      return { id2:id, what:id.replace(/-/g, " "), qty, cheap:Math.max(1, Math.round(usual * 0.4)), usual:Math.round(usual), keeps:keepsFor(id) };
    },
    tell: f => ({ title:`A driver has a crate of ${f.what} that the place up the road turned away.`,
      body:`Nothing wrong with it. ${formatMoney(f.cheap)} and it is yours; it would be ${formatMoney(f.usual)} on Monday.${f.keeps ? ` It keeps about ${Math.round(f.keeps)} days.` : " It keeps."}`,
      why:"You do not know yet what you will sell. Nobody does on a first night." }),
    choices(S, f){
      const take = pay => { const paid = orderStock(f.id2, f.qty); bankIt("food", paid - pay * Math.min(1, paid / Math.max(1, f.usual))); };
      return [
        { label:"Take the crate", hint:`${formatMoney(f.cheap)}. A bargain if you use it.`, cost:f.cheap, run(){ take(f.cheap); return `The ${f.what} is in the pantry, at less than half price.`; } },
        { label:"Pay the proper price, and ask their name", hint:`${formatMoney(f.usual)}. A driver who likes you is worth having.`, cost:f.usual,
          run(){ take(f.usual); G.deal = { until:G.day + 21, factor:0.88 }; return "They have you down for 12% off everything for three weeks."; } },
        { label:"Not tonight", hint:"Nothing spent, nothing to use up.", run(){ return "They shrugged and tried next door."; } }
      ];
    }
  },
  {
    id:"old-boss", opening:true, safe:1, area:"kitchen", cue:"visitor_at_door",
    opens: c => byChef(c, { cook:1.3, master:1.1, restaurateur:0.2 }),
    when: S => G.chefIsYou && seatsLeft(S) >= 1 ? {} : null,
    tell: () => ({ title:"The chef who trained you has just walked in.",
      body:"They have taken the seat with the view of the pass, ordered nothing, and folded their arms.",
      why:`You taught yourself half of what you know so that you would never have to hear them say "again".` }),
    choices: S => [
      { label:"Cook for them yourself", hint:`Fifteen minutes of your evening on one plate. ${Math.round((0.25 + kitchenSkill() * 0.7) * 100)}% to land it.`, cue:"cook_special",
        run(){ const t = seatExtra(S, 1, 1); away(S, G.cooks[0], 15);
               if(S.eventLuck() < 0.25 + kitchenSkill() * 0.7){ please(S, t.party, 0.25); nudge(0.012); talk(400); return "They finished it. Then they went home and told every chef in town to come and eat it."; }
               please(S, t.party, -0.15); nudge(-0.004); return "\"Again,\" they said, and left the rest."; } },
      { label:"Send out what everybody else gets", hint:"No fuss. An ordinary bill.", cue:"serve_dinner", run(){ const t = seatExtra(S, 1, 0); return `They ate it, paid ${formatMoney(t.bill)}, and nodded on the way out. That is a lot, from them.`; } },
      { label:"Ask what they would change", hint:"It will sting. It will also be right.", cue:"chef_visits_table",
        run(){ G.tweakUntil = Math.max(G.tweakUntil || 0, G.day + 25); cheer(hired(), -0.04); return "They moved your cold section four feet to the left and insulted your knives. The pass runs better for it."; } }
    ]
  },
  {
    id:"broken-glasses", opening:true, safe:1, area:"staff", place:"room", cue:"dropped_tray",
    opens: c => c.server ? 1.1 : 0,
    when(S){ const p = pickFrom(S, onShift(S).filter(p => p.role === "server")); return p ? { id:p.id, who:p.name } : null; },
    tell: f => ({ title:`${f.who} has just dropped a tray of glasses.`, body:"All of them. In front of the first table. They look as though they might walk straight out of the door.",
      why:"The room is watching you, not the glass." }),
    choices(S, f){
      const one = () => everyone().filter(p => p.id === f.id);
      return [
        { label:"\"Every kitchen starts with one of those.\"", hint:"$45 for new ones, delivered tonight.", cost:45, cue:"reassure",
          run(){ spend(45); cheer(one(), 0.2); for(const p of one()) p.potential = Math.min(1, (p.potential || p.skill) + 0.05); return `${f.who} laughed, swept up, and did not put a foot wrong all night.`; } },
        { label:"Wash as you go", hint:"Free. Service drags for an hour.", run(){ sour(S, 0.95, 60); return "One of you was at the sink all night, but nobody went thirsty."; } },
        { label:"Take it out of their pay", hint:"It costs you nothing. Tonight.", cue:"tell_off", run(){ cheer(one(), -0.3); cheer(hired().filter(p => p.id !== f.id), -0.05); return `${f.who} finished the shift without a word.`; } }
      ];
    }
  },
  {
    id:"office-order", opening:true, minDay:0, safe:2, area:"money", place:"phone", cue:"phone_rings",
    opens: c => c.street === "business-district" ? 1.8 : c.street === "city-center" ? 1.1 : 0.5,
    when(){ const r = bestSeller(); return r ? { who:"the accountants upstairs", guests:14, fee:Math.round(G.prices[r.id] * 14), less:Math.round(G.prices[r.id] * 14 * 0.75) } : null; },
    tell: f => ({ title:"The accountants upstairs want to be fed.", body:`Fourteen dinners sent up in four days' time, for ${formatMoney(f.fee)}. "Every month," they say, "if there was something in it for us."`,
      why:"It has to be cooked by somebody, on a night you are open." }),
    choices: (S, f) => [
      { label:"Say yes, at the full price", hint:`${formatMoney(f.fee)}, less the food. One evening.`, run(){ later("catering-day", 4, { who:f.who, guests:f.guests, fee:f.fee }); return "It is in the diary."; } },
      { label:"A quarter off, if they make it regular", hint:`${formatMoney(f.less)} each time. They keep it up as long as it is good.`, run(){ later("catering-day", 4, { who:f.who, guests:f.guests, fee:f.less, again:28 }); return "It is in the diary, and so are they."; } },
      { label:"Not until you have found your feet", hint:"Four days from now is very soon.", run(){ return "They were nice about it."; } }
    ]
  },
  {
    id:"cannot-eat", live:true, minDay:1, cooldown:20, safe:1, best:0, routine:true, area:"kitchen", cue:"call_server",
    opens: () => 0.8,
    when(S){
      const p = inRoom(S).find(p => p.served && p.foodAt > S.m && !p.who && !p.critic && p.size <= 4); if(!p) return null;
      const diet = Object.keys(DIETS).find(k => p.plates.some(x => DIETS[k].avoids(dishOf(x.dish)))); if(!diet) return null;
      const safe = menuFor(daypartAt(Math.floor(S.m / 60))).find(r => r.cat !== "drink" && !DIETS[diet].avoids(r));
      return { party:p, diet, label:DIETS[diet].label === "no seafood" ? "cannot eat seafood" : "is vegetarian", other:safe ? safe.name : null };
    },
    tell: f => ({ title:`Somebody at ${tableName(f.party)} ${f.label}, and has only just said so.`, body:"The order is already in. They are apologizing more than they need to.",
      why:"People who are looked after over this come back, and bring everybody else like them." }),
    choices: (S, f) => [
      { label:"Make them something of their own", hint:"$9, and ten minutes of a cook.", cost:9, cue:"cook_special",
        run(){ spend(9, "goodwill"); talk(40); const c = cooksOn()[0]; if(c) away(S, c, 10); please(S, f.party, 0.12); const g = befriend(S, f.party, 0.15, "you cooked around what they cannot eat"); if(g) g.diet = f.diet;
               return `They had something nobody else in the room could order.${g ? ` ${g.name} asked when you are open.` : ""}`; } },
      { label: f.other ? `Swap it for the ${f.other}` : "Send bread and a plate of vegetables", hint:"$4. Perfectly all right.", cost:4, run(){ spend(4, "goodwill"); please(S, f.party, 0.02); return "Swapped it, with no fuss."; } },
      { label:"Say the kitchen cannot change it", hint:"Honest. The whole table will feel it.", run(){ please(S, f.party, -0.14); talk(-60); return "They picked at it and asked for the bill."; } }
    ]
  },
  {
    id:"school-raffle", opening:true, minDay:6, cooldown:120, safe:2, area:"money", cue:"visitor_at_door",
    opens: c => c.street === "suburban-high-street" ? 1.4 : 0.5,
    when: () => ({}),
    tell: () => ({ title:"The school down the road is asking for raffle prizes.", body:"Two parents and a clipboard. They have a voucher from the car wash and a very old bottle of sherry.",
      why:"Three hundred families will read the list of who gave what." }),
    choices: S => [
      { label:"Dinner for two", hint:"One comped table, some evening soon. Your name on the big prize.", run(){ talk(190); later("raffle-winners", 9, {}); return "Dinner for two is the star prize."; } },
      { label:"$40 toward it", hint:"Your name on the list.", cost:40, run(){ spend(40); talk(170); return "They have written you down, and spelled it right."; } },
      { label:"Not this year", hint: G.day ? "Costs nothing." : "You have been open for half an hour.", run(){ return "They understood. They wrote something down anyway."; } }
    ]
  },
  {
    id:"raffle-winners", follow:true, must:true, quiet:true, share:0.35, cue:"escort_to_table", ahead: (d, n) => `The raffle winners are coming ${whenIs(n)}.`,
    when: S => menuFor(daypartAt(Math.floor(S.m / 60))).length ? {} : null, tell: () => ({ title:"The raffle winners are here.", body:"", why:"" }),
    choices: S => [ { label:"Give them their dinner", run(){ const t = seatExtra(S, 2, 1), g = t.party && t.party.seen.mood !== "upset" ? befriend(S, t.party, 0.08, "won dinner here in the school raffle") : null;
        return g ? `The raffle winners had their dinner. ${g.name} says they would have paid for it.` : "The raffle winners had their dinner."; } } ]
  },
  {
    id:"back-door", opening:true, safe:1, area:"staff", place:"kitchen", cue:"visitor_at_door",
    opens: c => byChef(c, { restaurateur:2, cook:1, master:0.8 }),
    when(S){ return { name:pickFrom(S, FIRST) + " " + pickFrom(S, LAST), skill:+(0.35 + S.eventLuck() * 0.4).toFixed(2) }; },
    tell: f => ({ title:`There is a young cook at the back door with their own knives.`, body:`${f.name}. No references. "Give me one night. If I am no good, you have lost nothing."`,
      why:"You will not find out what somebody can do by asking them." }),
    choices(S, f){
      const add = how => { const p = knownHand("cook", f.skill, how); p.name = f.name; p.potential = Math.min(1, f.skill + 0.3); return p; };
      return [
        { label:"Give them the night", hint:"$60. A third pair of hands, and you will know exactly what they are worth.", cost:60, cue:"cook_starts",
          run(){ spend(60, "wages"); const green = f.skill < 0.5; for(let i = 0; i < PLATES_PER_COOK; i++) S.cookFree.push(S.m); if(green) sour(S, 0.97, 60); const p = add("worked a trial night");
                 return green ? `${f.name} was all elbows for an hour, and then was not. ${(p.skill * 5).toFixed(1)}/5 now, and quick to learn (Team tab).` : `${f.name} can cook: ${(p.skill * 5).toFixed(1)}/5. They would like the job (Team tab).`; } },
        { label:"Take a number", hint:"They go on the list. You will be guessing.", run(){ const p = add(null); p.claim = clamp01(f.skill + S.eventLuck() * 0.3); return `${f.name} is on the Team tab, if you want them.`; } },
        { label:"Not tonight", hint:"A first night is no night for strangers.", run(){ return "They nodded, and tried the next door along."; } }
      ];
    }
  },
  {
    id:"good-luck-card", opening:true, safe:1, area:"money", cue:"parcel_arrives",
    opens: c => c.street === "suburban-high-street" ? 0.7 : 1.1,
    when: () => G.rival ? null : {},
    tell: () => ({ title:"Somebody has sent champagne.", body:"The card is from a restaurateur across town you have never met. \"Good luck. You will need it.\"",
      why:"Kind, or not. Whoever it is, they already know where you are." }),
    choices: S => [
      { label:"Open it with the first tables", hint:"Free drinks for whoever has come in so far.", cue:"serve_drinks",
        run(){ const here = inRoom(S); for(const p of here) please(S, p, 0.08); if(!here.length) S.boost = 1.05; G.firstWord = -5; talk(120); return "The first people through your door drank somebody else's champagne."; } },
      { label:"Write back and thank them", hint:"It costs a stamp. You may meet one day.", run(){ G.firstWord = 15; return "You wrote back. It is a small trade, and people remember manners."; } },
      { label:"Put the card up over the pass", hint:"The kitchen enjoys it enormously.", cue:"kitchen_laughs", run(){ G.firstWord = -12; cheer(everyone(), 0.12); G.tweakUntil = Math.max(G.tweakUntil || 0, G.day + 5); return "\"You will need it\" is the kitchen's motto now."; } }
    ]
  },
  {
    id:"four-became-seven", opening:true, minDay:3, cooldown:50, safe:1, area:"guests", cue:"party_at_door",
    opens: c => c.seats >= 14 ? 1.1 : 0,
    when: S => seatsLeft(S) >= 4 ? { free:seatsLeft(S) } : null,
    tell: f => ({ title:"The table for four has arrived. There are seven of them.",
      body:"\"We thought it would be all right.\" It is the only booking you had.", why:"Seven together is seven plates at once." }),
    choices: (S, f) => [
      { label:"Push tables together", hint:"Seven covers. Everybody else waits while you do it.", cue:"move_tables", run(){ const t = seatExtra(S, 7, 0); sour(S, 0.94, 45); return `All seven sat down: ${formatMoney(t.bill)}.`; } },
      { label:"Four now, three in half an hour", hint:"Kinder to the kitchen. Less kind to them.", cue:"seat_party",
        run(){ const t = seatExtra(S, 4, 0); please(S, t.party, -0.05); S.coming = (S.coming || []).concat({ at:S.m + 30, seat:3 }); return "Four sat down, and three are walking round the block."; } },
      { label:"A table for four is a table for four", hint:"You were ready for four.", run(){ if(S.eventLuck() < 0.5){ seatExtra(S, 4, 0); return "Three of them went for a burger. The other four stayed."; } return "All seven went somewhere else."; } }
    ]
  },
  {
    id:"busker", opening:true, minDay:10, cooldown:60, safe:2, area:"money", place:"street", cue:"musician_plays",
    opens: c => c.concept === "wine-bar" ? 1.8 : c.street === "nightlife-quarter" || c.street === "city-center" ? 1.2 : 0.4,
    when: S => seatsLeft(S) >= 1 ? {} : null,
    tell: () => ({ title:"There is a guitarist outside, and they are good.", body:"They will play by your door until close for a hot dinner.", why:"People slow down for music. Not everybody wants to eat to it." }),
    choices: S => [
      { label:"By the door", hint:"One dinner. More people stop to look.", cue:"musician_plays", run(){ seatExtra(S, 1, 1); S.boost = (S.boost || 1) * 1.15; talk(80); return "They played until close, and people stopped to listen."; } },
      { label:"Inside, between the tables", hint:"$20 and a dinner. The room is livelier. Couples may not thank you.", cost:20, cue:"musician_plays",
        run(){ spend(20); seatExtra(S, 1, 1); for(const p of inRoom(S)) please(S, p, p.kind === "RomanticCouple" || p.kind === "BusinessLuncher" ? -0.04 : 0.06); talk(200); return "The room had a sound to it tonight."; } },
      { label:"Let people hear themselves", hint:"A quiet night, as planned.", run(){ return "You could hear them two doors down."; } }
    ]
  }
);
// Things that happen on any night, and could be the first thing that ever does.
Object.assign(eventById("off-menu"), { opens: c => byChef(c, { master:1.3, cook:1, restaurateur:0.5 }) });
Object.assign(eventById("bigparty"), { opens: c => c.launch > 0 && c.seats >= 14 ? 0.9 : 0.2 });
Object.assign(eventById("booking"), { opens: c => c.seats >= 14 ? 0.6 : 0 });
