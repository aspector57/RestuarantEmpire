"use strict";

/* The restaurant's rules: no page code. web/pass.html draws them; a 3D room can too. */

/* What the rules need from whatever is showing them. The page replaces these. */
const page = { changed(){}, autosave(){}, goTo(tab){}, entered(){} };      // entered: a game was begun or picked up


/* =========================================================================
   A JavaScript port of the C# simulation core, kept deliberately faithful.
   Every constant below is lifted from the real model rather than re-tuned,
   so what this teaches about feel carries back. Where the port simplifies,
   it is noted. The C# core remains the source of truth.
   ========================================================================= */

/* FIVE THINGS A RESTAURANT IS JUDGED ON, and until now the floor was not one of them.
   Aaron: "the restaurant is maybe kinda ranked on a few things, like Vibes, Service, Food,
   Drinks". Four of those already drove the whole simulation -- Vibes is `room`, Food is `food`,
   and `value` was doing more work than he realised -- but SERVICE had nowhere to land. Being
   looked after was buried inside staff skill multipliers and one morale grumble, so "slow" meant
   only "the kitchen is slow" and never "nobody came near our table". Two different bills.
   The weight comes out of `speed`, 0.33 -> 0.22 + 0.11, rather than being added on top. Part of
   what guests were calling slow was always the floor, so this splits an existing number instead
   of inflating the total and silently rebalancing everything else against the room.
   Drinks deliberately stays OUT. Make it a grade and you invent a loophole -- sell no drinks, get
   marked down on nothing -- so it stays a business decision rather than a judgement. */
const W = { food:0.42, speed:0.22, service:0.11, value:0.17, room:0.08 };  // SatisfactionModel weights
const WALK_AWAY = 0.40;              // SatisfactionModel.WalkAwayValueThreshold

// A CHANCE rather than a wall. A hard threshold can only produce a cliff -- everybody
// tolerates the price until one more cent, then the whole street stops coming. This bleeds
// custom gradually instead, and the price-sensitive go first.
function walkAwayChance(value){
  if(value >= WALK_AWAY) return 0;
  return Math.min(1, (WALK_AWAY - value) / WALK_AWAY);
}
const COMFY_WAIT = 0.40;             // ComfortableWaitShare
const QUOTE_OPTIMISM = 0.95;         // SimulationRunner.QuotedWaitOptimism
const PLATES_PER_COOK = 2;           // KitchenPass.PlatesPerCook
const LICENCE_FEE = 6500;            // LiquorLicense.ApplicationFee — steep against an opening bankroll
const LICENCE_RENEWAL = 340;         // paid monthly whether you sell a drop

// Said the way a cook would say it, not by id.
const HOUR_PRESETS = [
  { name:"Dinner only", w:[{name:"Dinner",from:18,to:23}] },
  { name:"Lunch + dinner", w:[{name:"Lunch",from:12,to:15},{name:"Dinner",from:18,to:23}] },
  { name:"Breakfast + lunch", w:[{name:"Breakfast",from:7,to:11},{name:"Lunch",from:12,to:15}] },
  { name:"All day", w:[{name:"Breakfast",from:8,to:11},{name:"Lunch",from:11,to:16},{name:"Dinner",from:16,to:23}] },
  { name:"Round the clock", w:[{name:"Night",from:0,to:7},{name:"Breakfast",from:7,to:11},{name:"Lunch",from:11,to:16},{name:"Dinner",from:16,to:24}] }
];

/* HOW MUCH OF THIS STREET YOUR HOURS ACTUALLY REACH.
 *
 * Aaron opened on the Business District — a breakfast-and-lunch street — with the default
 * dinner hours, and traded for SIXTY DAYS at five to seventeen covers a night, losing money
 * every one of them, until he changed the hours on day 61 and covers went straight to seventy.
 * Cash bottomed at -$4,784 on the way.
 *
 * Measured: the window he chose was worth 16 people an hour against 132 in the ones he was
 * closed for. **He was capturing 12% of his own street and nothing ever said so.** The menu
 * advice checks the card against the hours; nothing checked the hours against the STREET.
 */
function trafficIn(windows){
  let total = 0;
  for(const w of windows){
    const span = w.to > w.from ? w.to - w.from : (24 - w.from) + w.to;
    for(let i = 0; i < span; i++) total += passing(w.from + i);
  }
  return total;
}

/* WORTH, NOT REACH. Ranking by raw traffic always answered "round the clock", because being
   open more hours always touches more people — while every one of those hours is paid for in
   wages whether anybody comes in or not. An hour below what it costs to staff is a loss you
   chose. Scored against a floor set by the street's own peak, so a dead hour contributes
   nothing and is charged for. */
function hoursAreWorth(windows){
  const peak = Math.max.apply(null, G.site.traffic.map((x, h) => passing(h)));
  const floor = peak * 0.30;          // below this an open hour cannot pay for itself
  let worth = 0;
  for(const w of windows){
    const span = w.to > w.from ? w.to - w.from : (24 - w.from) + w.to;
    for(let i = 0; i < span; i++){
      const at = passing(w.from + i);
      worth += at - floor;            // good hours earn, dead ones cost
    }
  }
  return worth;
}

function bestHoursForThisStreet(){
  return HOUR_PRESETS.map(p => ({ preset:p, worth: hoursAreWorth(p.w) }))
                     .sort((a,b) => b.worth - a.worth)[0];
}

/* How long the same problem stays old news before it is worth stopping a jump for again.
   Long enough that ignoring something deliberately is respected; short enough that a
   worsening situation still gets back in front of you. */
const INTERRUPT_QUIET_DAYS = 14;

const STORAGE_STATIONS_JS = { "cold-storage":1, "dry-storage":1 };
const STATION_NAMES = {
  "oven":"oven", "saute":"range", "garde-manger":"cold section",
  "grill":"grill", "coffee":"coffee machine", "pastry":"pastry section", "bar":"bar"
};

const REP = {
  neutral:0.5, good:0.0002, bad:0.0005,
  worstTraffic:0.60, bestTraffic:1.40,
  competence:0.42, fromIngredients:0.50, fromRoom:0.08,
  unknownShare:0.35, mealsToBecomeKnown:12000
};

// Staff, from data/… equivalents in the C# HiringPool.
const HIRE = { cookFloor:12, cookPremium:16, serverFloor:9, serverPremium:9, scoutingError:0.22 };
const FIRST = ["Marco","Dani","Priya","Tomas","Nell","Iris","Kwame","Sofia","Ren","Aoife",
               "Yusuf","Marta","Elias","Nadia","Bruno","Lena","Hugo","Clara","Otto","Mei"];
const LAST  = ["Alvarez","Bright","Costa","Duran","Engel","Faber","Greco","Halloran",
               "Ito","Jansen","Keller","Lund","Moreau","Novak","Okafor","Pike"];

const WAGE = { cook:16, server:12 };
const SEATS_PER_SERVER = 14;
const HOURS_PER_SHIFT = 8;

/* ---------- content, mirrored from data/ ---------- */

const INGREDIENTS = {
  flour:"00 Flour", tomato:"Tomatoes", mozzarella:"Mozzarella", basil:"Fresh Basil",
  "olive-oil":"Olive Oil", "arborio-rice":"Arborio Rice", parmesan:"Parmesan",
  truffle:"Black Truffle", "coffee-beans":"Coffee Beans", eggs:"Eggs", butter:"Butter",
  "sea-bass":"Sea Bass", lemon:"Lemon",
  "house-red":"House Red Wine", "house-white":"House White Wine", "fine-red":"Cellar Red",
  "draught-beer":"Draught Beer", gin:"Gin", vermouth:"Vermouth", citrus:"Citrus and Garnish",
  "cured-ham":"Cured Ham", muffin:"Muffins"
};

// Days before it turns; ZERO means it keeps. Mirrors data/ingredients.json.
const SHELF = { "house-red":0, "house-white":0, "fine-red":0, "draught-beer":0, gin:0, vermouth:0, citrus:12,
  flour:0, "olive-oil":0, "arborio-rice":0, "coffee-beans":0, parmesan:0,
                "sea-bass":4, muffin:5, basil:7, truffle:7, tomato:10, mozzarella:14,
                "cured-ham":18, eggs:21, lemon:21, butter:30 };

const SUPPLIERS = [
  { id:"budget-wholesale", name:"Budget Wholesale Foods", tier:1, prices:{
    flour:1.68,tomato:2.8,mozzarella:8.4,basil:1.4,"olive-oil":8.4,"arborio-rice":3.0,
    parmesan:12.0,truffle:1.5,"coffee-beans":9.0,eggs:3.36,butter:7.0,"sea-bass":22.0,lemon:2.24,"house-red":11.0,"house-white":10.0,"fine-red":26.0,"draught-beer":3.2,gin:18.0,vermouth:11.0,citrus:3.36,"cured-ham":19.6,muffin:6.3 } },
  { id:"valley-produce", name:"Valley Produce Co.", tier:3, prices:{
    flour:2.52,tomato:4.2,mozzarella:12.6,basil:2.24,"olive-oil":15.4,"arborio-rice":4.5,
    parmesan:18.0,truffle:2.3,"coffee-beans":15.0,eggs:5.04,butter:11.2,"sea-bass":32.0,lemon:3.36,"house-red":16.0,"house-white":15.0,"fine-red":42.0,"draught-beer":4.4,gin:26.0,vermouth:16.0,citrus:4.76,"cured-ham":29.4,muffin:8.4 } },
  { id:"premium-harvest", name:"Premium Harvest Partners", tier:5, prices:{
    flour:3.64,tomato:7.0,mozzarella:19.6,basil:3.92,"olive-oil":30.8,"arborio-rice":7.0,
    parmesan:28.0,truffle:3.4,"coffee-beans":26.0,eggs:7.56,butter:18.2,"sea-bass":46.0,lemon:5.32,"house-red":24.0,"house-white":23.0,"fine-red":78.0,"draught-beer":6.0,gin:38.0,vermouth:24.0,citrus:6.72,"cured-ham":43.4,muffin:11.9 } }
];

const DAYPART_ORDER = { breakfast:0, lunch:1, dinner:2 };
function menuOrder(a,b){
  // Breakfast things first, then lunch, then dinner, then all-day; cheaper plates before
  // dearer ones inside each. A flat white has no business sitting between two mains.
  const ra = a.dayparts.length ? Math.min(...a.dayparts.map(d=>DAYPART_ORDER[d]??3)) : 3;
  const rb = b.dayparts.length ? Math.min(...b.dayparts.map(d=>DAYPART_ORDER[d]??3)) : 3;
  return ra-rb || a.base-b.base;
}

const RECIPES = [
  { id:"house-wine", cat:"drink", name:"House Wine, by the Glass", station:"bar", prep:1,
    dayparts:["lunch","dinner","latenight"], tags:["wine","classic"], base:11.0, licence:true,
    ing:{"house-red":0.17} },
  { id:"cellar-wine", cat:"drink", name:"Something from the Cellar", station:"bar", prep:2,
    dayparts:["dinner","latenight"], tags:["wine","luxury","refined"], base:26.0, licence:true,
    ing:{"fine-red":0.17} },
  { id:"draught-pint", cat:"drink", name:"Pint of Draught", station:"bar", prep:1,
    dayparts:["lunch","dinner","latenight"], tags:["beer","classic","sharing"], base:8.0, licence:true,
    ing:{"draught-beer":0.57} },
  { id:"negroni", cat:"drink", name:"Negroni", station:"bar", prep:3,
    dayparts:["dinner","latenight"], tags:["cocktail","luxury","refined"], base:16.0, licence:true,
    ing:{gin:0.03, vermouth:0.03, citrus:0.01} },
  { id:"caprese-salad", cat:"small plate", name:"Caprese Salad", station:"garde-manger", prep:4,
    dayparts:["lunch","dinner"], tags:["salad","vegetarian","light","refined"], base:12,
    ing:{tomato:.25, mozzarella:.18, basil:.04, "olive-oil":.02} },
  { id:"eggs-benedict", cat:"main", name:"Eggs Benedict", station:"grill", prep:8,
    dayparts:["breakfast"], tags:["brunch","rich","classic"], base:16,
    ing:{eggs:.14, "cured-ham":.09, muffin:.11, butter:.05} },
  { id:"flat-white", cat:"drink", name:"Flat White", station:"coffee", prep:3,
    dayparts:["breakfast","lunch"], tags:["coffee","quick"], base:3.8,
    ing:{"coffee-beans":.018} },
  { id:"house-focaccia", cat:"small plate", name:"House Focaccia", station:"oven", prep:6,
    dayparts:[], tags:["bread","vegetarian","light","quick","sharing"], base:8,
    ing:{flour:.3, "olive-oil":.04, basil:.02} },
  { id:"margherita", cat:"main", name:"Pizza Margherita", station:"oven", prep:9,
    dayparts:["lunch","dinner"], tags:["pizza","vegetarian","classic","sharing"], base:15,
    ing:{flour:.25, tomato:.2, mozzarella:.15, basil:.02, "olive-oil":.015} },
  { id:"sea-bass", cat:"main", name:"Grilled Sea Bass", station:"grill", prep:11,
    dayparts:["lunch","dinner"], tags:["seafood","light","refined"], base:29,
    ing:{"sea-bass":.22, lemon:.05, "olive-oil":.02} },
  { id:"truffle-risotto", cat:"main", name:"Black Truffle Risotto", station:"saute", prep:16,
    dayparts:["dinner"], tags:["rice","vegetarian","luxury","rich"], base:34,
    ing:{"arborio-rice":.12, truffle:5.0, parmesan:.06, "olive-oil":.02} }
];

const EQUIPMENT = [
  {id:"bar-speedrail",station:"bar",name:"Speed Rail and Fridge",cost:1100,speed:0.8,craft:1.0,foot:26,holds:2},
  {id:"bar-back",station:"bar",name:"Back Bar with Taps",cost:3800,speed:1.0,craft:1.06,foot:40,holds:3},
  {id:"bar-cocktail",station:"bar",name:"Full Cocktail Bar",cost:9500,speed:1.5,craft:1.12,foot:52,holds:4},
  {id:"oven-secondhand",station:"oven",name:"Second-hand Deck Oven",cost:1600,speed:0.75,craft:1.0,foot:54,holds:3},
  {id:"oven-commercial",station:"oven",name:"Commercial Deck Oven",cost:3400,speed:1.0,craft:1.04,foot:43,holds:4},
  {id:"oven-hearth",station:"oven",name:"Stone Hearth Oven",cost:9000,speed:1.6,craft:1.1,foot:34,holds:6},
  {id:"saute-basic",station:"saute",name:"Four-burner Range",cost:1400,speed:0.8,craft:1.0,foot:43,holds:4},
  {id:"saute-commercial",station:"saute",name:"Six-burner Range",cost:3000,speed:1.0,craft:1.02,foot:38,holds:6},
  {id:"saute-induction",station:"saute",name:"Induction Suite",cost:8200,speed:1.55,craft:1.05,foot:30,holds:6},
  {id:"gm-basic",station:"garde-manger",name:"Prep Bench",cost:700,speed:0.85,craft:1.0,foot:32,holds:3},
  {id:"gm-refrigerated",station:"garde-manger",name:"Refrigerated Prep Counter",cost:2100,speed:1.0,craft:1.02,foot:28,holds:4},
  {id:"gm-pass",station:"garde-manger",name:"Cold Pass with Chiller",cost:5400,speed:1.45,craft:1.04,foot:24,holds:5},
  {id:"coffee-filter",station:"coffee",name:"Batch Filter Brewer",cost:900,speed:0.8,craft:1.0,foot:15,holds:2},
  {id:"coffee-espresso",station:"coffee",name:"Two-group Espresso Machine",cost:4200,speed:1.0,craft:1.1,foot:19,holds:2},
  {id:"coffee-marzocco",station:"coffee",name:"Three-group La Marzocco",cost:11000,speed:1.5,craft:1.18,foot:24,holds:3},
  {id:"grill-flat",station:"grill",name:"Flat-top Griddle",cost:1500,speed:0.85,craft:1.0,foot:37,holds:4},
  {id:"grill-chargrill",station:"grill",name:"Chargrill",cost:3600,speed:1.1,craft:1.08,foot:32,holds:5},
  {id:"cold-domestic",station:"cold-storage",name:"Domestic Fridge",cost:600,speed:1,foot:12,capacity:250},
  {id:"cold-underbar",station:"cold-storage",name:"Under-counter Fridge",cost:1400,speed:1,foot:16,capacity:600},
  {id:"cold-walkin",station:"cold-storage",name:"Walk-in Cold Room",cost:6800,speed:1,foot:90,capacity:3000},
  {id:"dry-shelving",station:"dry-storage",name:"Dry Shelving",cost:300,speed:1,foot:10,capacity:900},
  {id:"dry-stockroom",station:"dry-storage",name:"Stockroom Racking",cost:1200,speed:1,foot:34,capacity:4000}
];

// NOTHING is held for free. You open with an under-counter fridge and a shelf, both bought
// as part of the fit-out, because "you have 1,000 units of chilled space" without owning a
// fridge was capacity out of thin air.
const COLD_BASE = 0, DRY_BASE = 0;

// Better cold holds things longer as well as holding more — a walk-in at a steady temperature
// buys you days a domestic fridge does not. Aaron's idea, and it gives the upgrade path a
// second reason to exist beyond square footage.
const KEEPS_LONGER = { "cold-domestic":1.0, "cold-underbar":1.15, "cold-walkin":1.4 };
function shelfLifeBonus(){
  let best = 1;
  for(const u of (G.stations["cold-storage"]||[])) best = Math.max(best, KEEPS_LONGER[u.id]||1);
  return best;
}

// The room you eat in. Fixed at one quality before, which quietly capped the best
// possible dish at 4.8 stars — the ambiance weight was unreachable however well you
// cooked, so a perfect score was not available by any route.
const FURNITURE = [
  {id:"folding",  name:"Folding tables and stools",      perSeat:60,  comfort:0.25, foot:13},
  {id:"standard", name:"Standard tables and chairs",     perSeat:120, comfort:0.55, foot:15},
  {id:"walnut",   name:"Walnut tables and banquettes",   perSeat:260, comfort:0.85, foot:18},
  {id:"designed", name:"A properly designed dining room",perSeat:480, comfort:1.0,  foot:20}
];

// One source for every definition, so a tooltip and the legend can never drift apart.
const GLOSSARY = {
  star:"Sells well AND earns well. Protect it — do not touch the price.",
  plowhorse:"Sells well, earns badly. People love it and it is barely paying its way. Nudge the price up, or make it cheaper to produce.",
  puzzle:"Earns well, hardly sells. Worth pushing — feature it, or drop the price to find out whether anyone wants it.",
  dog:"Neither sells nor earns. Cut it, or relaunch it as something else.",
  foodcost:"What the ingredients cost as a share of what you charge. The trade runs 28–35%. Much lower and you are relying on people not noticing.",
  prime:"Food plus wages over takings — the number that actually decides whether a restaurant lives. Under 55% excellent, 55–65% healthy, 65–70% tight, over 70% and you are going backwards.",
  standing:"What the neighbourhood thinks of you, 0 to 100. It drifts toward whatever your meals actually score, and moves over months rather than days.",
  seats:"How many PEOPLE you can sit down at once — not how many tables. A party of four takes four of these. Twelve seats is about three tables, not twelve.",
  advisor:"What is worth your attention, most urgent first. It stays quiet when nothing needs doing — an advisor that always has an opinion stops being read. It tells you what is happening in your restaurant and what it would cost to change; it will not tell you what to decide.",
  forecast:"What tonight should look like, worked out before it happens from the same model that runs the service — the traffic outside, your prices, the room and the pass. It cannot know the dice, so it will never be exact; the gap between it and the night is the useful part, because it tells you which assumption you had wrong.",
  menufit:"How well your menu suits the people who are out around here, across the hours you open. Above 100% and the card is pulling people in who would otherwise have walked past; below and they are going somewhere that serves what they came out for. It changes WHO turns up as well as how many — a truffle and sea bass list fills the room with the crowd that wanted truffle and sea bass.",
  breadth:"What a wide menu costs the kitchen. Four dishes are free; each one after that adds 9% to how long a ticket takes and how often a plate goes wrong, because breadth is paid for in prep, in mise en place, and in what a cook has to hold in their head.",
  awareness:"How many people have heard of you. Separate from whether they like you — a new restaurant is quiet because it is undiscovered, a bad one stays quiet once it is found.",
  brigade:"How good your cooks are on average, out of five. Decides how many plates move at once and how often one goes wrong.",
  covers:"People served today. One cover is one person eating one dish.",
  menuprice:"What you charge against the price the dish was designed to sell at. Above about 1.3× people start noticing."
};

// How much of the passing trade reads the menu on the door and reconsiders. A city behaviour:
// nobody drives to a suburban high street for dinner and turns round over the price of a pizza.
const MENU_AT_DOOR = { "city-center":1.0, "nightlife-quarter":0.75, "business-district":0.5, "suburban-high-street":0.2 };

const SITES = [
  { id:"city-center", name:"City Center", key:12000, rent:7800, share:0.15, maxArea:1400, landPer:88,
    blurb:"The most footfall in the game, and the least room to ever grow into. Rent is brutal.",
    traffic:[2,1,0,0,0,1,4,10,16,10,7,12,24,26,16,8,7,12,20,26,24,18,11,5] },
  { id:"business-district", name:"Business District", key:8000, rent:6400, share:0.13, maxArea:1650, landPer:67,
    blurb:"Enormous breakfast and lunch. After six o'clock the street is empty.",
    traffic:[0,0,0,0,0,0,5,16,22,12,6,14,30,32,14,5,4,6,8,5,2,1,0,0] },
  { id:"suburban-high-street", name:"Suburban High Street", key:3000, rent:3600, maxArea:3000, landPer:32,
    blurb:"Quiet by day, a real dinner trade, dead by ten. Cheap, and the most room to build.",
    traffic:[0,0,0,0,0,0,1,3,5,4,5,8,13,12,7,5,6,10,19,23,20,12,3,1] },
  { id:"nightlife-quarter", name:"Nightlife Quarter", key:7000, rent:7200, share:0.13, maxArea:1550, landPer:61,
    blurb:"Nothing before noon. Busiest when every other street is asleep.",
    traffic:[22,20,14,6,2,1,0,0,0,1,2,4,9,11,8,6,7,11,17,22,26,28,27,25] }
];

/* `fame` is HOW MUCH THIS CROWD PICKS A RESTAURANT FOR ITS NAME, and it is the whole of
   Aaron's option 1.
   Reputation used to work on one thing only: how MANY people had heard of you. That is worth
   nothing once more people want a table than you own seats — and his 6,064-day run proved it
   the hard way. He switched to the cheapest stock in the game while still advertising his
   ingredients, drove his standing from 78 to 14, watched walk-ins fall from 183 a night to 86,
   and MADE $71 A DAY MORE, because he could only ever seat 44 and the entire punishment landed
   on people who were already being turned away at the door. Wrecking your reputation was
   profitable. So was lying.
   Who walks in was decided by `menuAppealTo(a) * marketingPull(a)` — your card and your
   advertising — and your name was not in it anywhere. Now it is. An influencer is there BECAUSE
   of the name; a local is there because it is nearby and would come if you were a canteen. So a
   ruined reputation does not thin the queue, it changes the queue: the people who pay $35 and
   wait fifty minutes stop choosing you, and you are left with the bargain hunters who balk at
   your prices and mind a twelve-minute pizza. Same 44 covers, worth far less each.
   That is the point of doing it this way round. It bites AT ANY SIZE, with no need to grow into
   it first and no new demand economy to balance. */
const ARCHETYPES = {
  BusinessLuncher:{ label:"business lunch", pl:14, ph:24, sens:0.7, fame:0.50,
    pull:{quick:3, light:2, refined:1, sharing:-1} },
  RomanticCouple:{ label:"couple", pl:34, ph:52, sens:0.95, fame:0.80,
    pull:{refined:3, luxury:2, rich:2, quick:-2} },
  Family:{ label:"family", pl:22, ph:36, sens:1.35, fame:0.25,
    pull:{sharing:3, classic:2, pizza:2, luxury:-3} },
  Influencer:{ label:"influencer", pl:16, ph:26, sens:0.85, fame:1.00,
    pull:{luxury:4, refined:3, seafood:2, classic:-1} },
  Local:{ label:"local", pl:24, ph:38, sens:1.05, fame:0.20, pull:{} }
};
/* `neutral` is the standing at which your name pulls nobody either way, so a middling restaurant
   behaves exactly as it did before this existed and the balance already measured still holds.
   `floor` stops a bad name from erasing a crowd outright — even a disgraced restaurant gets the
   occasional couple who did not check. */
/* EVERY KEY PREFIXED, because the drift guard matches on `name: value` and the short words were
   already taken: there is a `neutral:0.5` in the reputation drift table and a `floor:0.15` in
   MORALE. An unprefixed `floor` here would have been checked against MORALE's and silently
   "agreed" with the wrong number — the same collision that forced doorFloor/doorCeiling and
   DWELL_BREAKFAST to be renamed. */
const NAME_PULL = { nameNeutral:0.50, nameSwing:1.20, nameFloor:0.15,
                    namePriceSwing:0.30, namePriceFloor:0.60 };
/* How far this standing is from the middle: -1 at a ruined name, 0 at the middle, +1 at the best
   in town. Both halves of the mechanism read it, so they cannot disagree about what "good" means. */
function nameOffset(){ return (G.rep.standing - NAME_PULL.nameNeutral) / NAME_PULL.nameNeutral; }

function standingPull(arch){
  const cares = ARCHETYPES[arch].fame || 0;
  if(cares <= 0) return 1;
  return Math.max(NAME_PULL.nameFloor, 1 + cares*NAME_PULL.nameSwing*nameOffset());
}

/* A GOOD NAME IS WHAT LETS YOU CHARGE. This is the half of option 1 that the crowd mix alone
   could not deliver, and the first measurement said so plainly: shifting who walked in moved
   revenue per cover from $10.93 to $11.20 — two and a half percent, nothing. The whole 22% profit
   gap was simply MORE COVERS arriving, which is the old awareness channel and the exact thing
   that is worthless when you are already turning away ninety people a night.
   The reason it did not bite: standing reached the decision to COME (through valueOnOffer, inside
   wouldConsider) and never reached the decision of what to PAY. priceAppeal and the dish weighting
   had no idea whether they were in a famous restaurant or a disgraced one.
   So a party's price sensitivity is divided by this. One multiplier on the one number that already
   feeds every price judgement a guest makes — whether to come, which dish, and whether it was
   worth it — so the three can never drift apart. Famous restaurants face a more forgiving version
   of the same guest; disgraced ones face a harder one, and have to cut prices to keep the covers.
   Which is the consequence the whole exercise was missing: you cannot wreck your name and keep
   your prices. */
function nameTolerance(){
  return Math.max(NAME_PULL.namePriceFloor, 1 + NAME_PULL.namePriceSwing*nameOffset()) / streetPurse(streetKey(G.site));
}
const TASTES = ["seafood","vegetarian","pizza","luxury","light","rich","classic"];

function daypartAt(h){
  if(h>=5 && h<11) return "breakfast";
  if(h>=11 && h<16) return "lunch";
  if(h>=16 && h<23) return "dinner";
  return "latenight";
}
function likelyAt(dp, site){ return streetCrowd(G && G.site.id === site ? streetKey(G.site) : site, dp, usuallyAt(dp, site)); }
function usuallyAt(dp, site){
  const b = site==="business-district", n = site==="nightlife-quarter", c = site==="city-center";
  if(dp==="breakfast") return b ? ["BusinessLuncher","BusinessLuncher","Local"] : ["Local","Local","Family"];
  if(dp==="lunch"){
    if(b) return ["BusinessLuncher","BusinessLuncher","BusinessLuncher","Local"];
    if(c) return ["BusinessLuncher","BusinessLuncher","Local","Family"];
    return ["Local","Family","Local"];
  }
  if(dp==="dinner"){
    if(n) return ["Influencer","RomanticCouple","Local"];
    if(c) return ["RomanticCouple","Influencer","Local","Family"];
    return ["Family","RomanticCouple","Local","Local"];
  }
  return n ? ["Influencer","Influencer","Local"] : ["Local","Influencer"];
}

/* How much a card appeals to a sort of guest. 1.0 = a menu they have no feelings about.
   This is what makes committing to a crowd worth doing: menu fit used to change only what a
   SEATED guest ordered, never whether they came, so every concept drew the identical street. */
function menuAppealTo(archId){
  const on = RECIPES.filter(r=>G.onMenu.has(r.id));
  if(!on.length) return 1;
  const pull = ARCHETYPES[archId].pull || {};
  let total = 0;
  for(const r of on){
    let w = 2;                                   // the neutral footing appetite starts from
    for(const tag of r.tags) w += (pull[tag] || 0);
    total += Math.max(0.5, w);
  }
  const appeal = (total / on.length) / 2;
  return Math.min(2.2, Math.max(0.35, appeal));
}

/* Damped: the card shifts the street's traffic, it does not replace it. */
function menuDrawAt(dp){
  const pool = likelyAt(dp, G.site.id);
  if(!pool.length || !G.onMenu.size) return 1;
  let total = 0;
  for(const a of pool) total += menuAppealTo(a);
  return (0.55 + (total / pool.length) * 0.45) * habitDraw();
}

/* Draws from the crowd that is out, weighted by who likes the look of the menu.
   One number consumed, like the uniform pick it replaced. */
function pickWhoWalksIn(pool){
  if(pool.length === 1) return pool[0];
  // Your card, your advertising, and your NAME. The third one was missing, which is why a
  // reputation could be destroyed at a profit — see the note on ARCHETYPES.fame.
  const w = pool.map(a => menuAppealTo(a) * marketingPull(a) * standingPull(a));
  const total = w.reduce((a,b)=>a+b, 0);
  if(total <= 0) return pool[Math.floor(G.rand()*pool.length)];
  let roll = G.rand() * total, running = 0;
  for(let i=0;i<pool.length;i++){ running += w[i]; if(roll < running) return pool[i]; }
  return pool[pool.length-1];
}

/* A kitchen pays for breadth in prep, in mise en place, and in what a cook has to hold in
   their head. Four dishes free, then 9% more ticket work and mistakes per extra dish. */
/* How hard the card pushes the featured dish. Chosen so featuring is worth roughly a doubling of an
   unpopular dish's share -- enough to turn a Puzzle into a seller, not enough to make the card
   irrelevant. */
const FEATURE_PUSH = 2.2;

const FREE_MENU_SIZE = 4;
function complexityLoad(){
  const beyond = G.onMenu.size - FREE_MENU_SIZE;
  if(beyond <= 0) return 1;
  return Math.min(1.65, 1 + beyond*0.09);
}

/* ---------- deterministic rng ---------- */
/* THE STATE IS READABLE AND WRITABLE, because a save that cannot restore the generator is not a
   save. Reloading a run has to produce the same nights it would have produced had the tab stayed
   open -- otherwise the seed in the header is a lie and every transcript becomes unreproducible. */
function rng(seed){
  let s = seed >>> 0 || 1;
  const f = function(){
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  f.state = () => s;
  f.restore = v => { s = (v >>> 0) || 1; };
  return f;
}

const clamp01 = v => v<0?0:v>1?1:v;
const formatMoney = v => (v<0?"-$":"$") + Math.abs(v).toLocaleString("en-US",{maximumFractionDigits:0});

/* =========================================================================
   Game state
   ========================================================================= */

let G = null;

/*
 * ONE RESTAURANT'S WORTH OF STATE. Everything here belongs to a single site.
 *
 * Split out of the old flat `G` so a company can hold several. What stayed at company level
 * is deliberately short: the bank account, the clock, the RNG, and the rail. Everything a
 * restaurant does on its own night lives here.
 */
function newSite(site, id, name){
  return {
    id, name: name || site.name,
    site,
    supplier: "valley-produce",
    prices: Object.fromEntries(RECIPES.map(r=>[r.id, r.base])),
    onMenu: new Set(["margherita","caprese-salad","house-focaccia"]),
    stations: {},             // stationId -> [{equipId, speed}]
    floor: null,              // where tables and equipment stand (web/core/floor.js); null = not drawn
    floorArea: Math.min(900, site.maxArea),
    seats: 0, fittings: [], seatSpend: 0,
    cooks: [], servers: [],
    windows: [{name:"Dinner", from:18, to:23}],
    licence: false,          // permission to sell alcohol; bought, then renewed monthly
    campaign: null,          // { claim, channel } — what you say, and where you say it
    lastAdvice: null,        // so the rail records advice when it CHANGES, not every day
    metrics: [],             // one full row per day, so effects can be measured rather than guessed
    extras: {},              // per dish: which optional ingredients you have chosen
    rivals: 0,               // who else is on this street
    supplierOut: 0,          // days your supplier cannot deliver
    leaseSetOn: 0,           // when the rent was last agreed
    taxedTo: 0,              // the profit already counted for tax
    concept: null, spoiltBy: {}, shortOfRoom: {}, triedStocking: {}, pulledTonight: [], featured: null, upkeepTier: "standard", lookedFull: null, chefIsYou: true, guests: [], critic: null, treats: false, threads: [], diary: [], past: [], earned:[], warned: null, eventsSeen: {}, deal: null, lastNight: null, style: "even", managerId: null, leadId: null, actingId: null, ledOn: null, leadAsked: null, opensOn: 0, bonds: [], tweakUntil: 0, project: null, projectsTried: {}, projectNews: null, habits:{}, touches:{}, brand: null,
    // `floor` is HOW KNOWN THIS RESTAURANT WAS ON ITS FIRST NIGHT, and it has to be per-site
    // rather than a global constant. See openingBuzz(): your third restaurant opens on the back of
    // the two that came before it, and your first opens on nothing at all.
    rep: { standing: REP.neutral, meals: 0, word: 0, ceiling: 1, floor: REP.unknownShare },
    recent: [], applicants: [],
    today: { covers:0, revenue:0, food:0, labor:0, walkouts:0, balkedWait:0, balkedPrice:0, noTable:0, lostMenu:0 },
    ledger: { revenue:0, food:0, labor:0, rent:0, capex:0, running:0 },
    sold: {}, soldToday: {}, dishHistory: {},
    pantry: {}, usage: {}, usedToday: {}, spoiled: 0, standingOrder: true,
    interrupt: null,
    lastMonthBooked: 0,
    stockoutFlag: null,
    lostStreak: 0,
    suggest: null, forecast: null, lastAutopsy: null
  };
}

/*
 * Fields that belong to ONE RESTAURANT rather than to the company. Each is exposed on `G` as
 * a property forwarding to whichever site is currently being looked at.
 *
 * WHY A FORWARDING LAYER RATHER THAN RENAMING EVERY CALL SITE. There are close to four
 * hundred `G.something` references in this file. Rewriting them all to `R.something` is a
 * diff nobody can review, and a half-applied rename is the single most common way this
 * project has shipped a bug — the `wrap` ReferenceError hid the liquor license for two
 * sessions, and a partial fix to `bottleneck()` gave the player contradictory advice on one
 * screen. This way the data moves and the call sites do not, so a missed one is impossible
 * by construction rather than by care.
 */
const SITE_FIELDS = [
  "site","supplier","prices","onMenu","stations","floorArea","seats","fittings","seatSpend",
  "cooks","servers","windows","licence","rep","recent","applicants","today","ledger",
  "sold","soldToday","dishHistory","pantry","usage","usedToday","spoiled","standingOrder",
  "interrupt","lastMonthBooked","stockoutFlag","lostStreak","suggest","forecast","lastAutopsy",
  // Metrics belong to a RESTAURANT, not the company — each site has its own trajectory, and
  // averaging two of them together would hide exactly the differences worth seeing. Left off
  // this list it simply did not exist at runtime, because the company object only proxies what
  // is named here: a field declared in `newGame` and absent from SITE_FIELDS is silently gone.
  "floor","brand","metrics","rivals","supplierOut","leaseSetOn","extras","concept","spoiltBy","shortOfRoom","triedStocking","pulledTonight","featured","upkeepTier","lookedFull","chefIsYou","guests","critic","treats","threads","diary","past","warned","earned","eventsSeen","deal","lastNight","style","managerId","leadId","actingId","ledOn","leadAsked","opensOn","bonds","tweakUntil","project","projectsTried","projectNews","habits","touches","campaign",
  "pulls","owned","fixedShare","shareAdd","named","grower",        // streets.js, years.js
  "declined","tried"        // advisor.js
];

function bindActiveSite(G){
  for(const key of SITE_FIELDS){
    Object.defineProperty(G, key, {
      configurable: true,
      enumerable: true,
      get(){ return G.sites[G.active][key]; },
      set(v){ G.sites[G.active][key] = v; }
    });
  }
  return G;
}

function newGame(site, seed){
  const G = {
    seed, rand: rng(seed), difficulty: chosenDifficulty,
    career: { done:{}, rescued:{}, news:null }, franchise: null, tax: { base:0, paid:0 },       // web/core/career.js
    // A SECOND STREAM, AND THE FIRST ONE IN THIS BUILD. Everything here has always drawn from
    // `rand`, so a draw added anywhere shifts every arrival, party size and dish choice after it --
    // which would silently rewrite the output of every seeded probe in the project. The guest asks
    // in SECRETS draw from here instead, so adding them changed no existing measurement. The salt
    // is arbitrary; what matters is that it is not the seed.
    randAsks: rng((seed ^ 0x5bf03635) >>> 0),
    randRival: rng((seed ^ 0x6a09e667) >>> 0),
    rival: null,              // one person, for the whole game (rival.js)
    eventSeq: 0, prefs: {}, firstWord: 0,       // events.js, openings.js
    secrets: { owned:{}, pending:null, expired:{} },
    minute: 18*60,            // opens at six on day one
    day: 0,

    // ONE BANK ACCOUNT FOR THE WHOLE COMPANY. This is the point of expansion existing at
    // all: Aaron's nineteen-year run ended with $2.4M and nothing to spend it on, and a
    // second restaurant is the sink. Per-site books live on each site's own ledger.
    cash: chefById(chosenChef).cash - site.key,
    books: Object.assign(newBooks(chefById(chosenChef).cash), { by:{ keymoney:-site.key } }),

    sites: [newSite(site, "r0")],
    active: 0,

    // A GROUP HAS A NAME OF ITS OWN. Not a restaurant field — you can sell every site you
    // started with and the company is still the company, which is the whole difference
    // between an empire game and a restaurant game.
    name: "",

    // The rail and the decision log are the company's, not a restaurant's — one feed.
    log: [], decisions: [], history: [],

    // FIVE STARS, AND THE COMPANY OWNS THEM. Aaron's ladder: "you start with 0 and then there are a
    // list of progressively harder challenges to get more stars... then when you get to 5 stars
    // you've won the game but can keep playing if you choose."
    //
    // Deliberately NOT a site field. You can sell every restaurant you started with and the company
    // is still the company that won the state competition -- the same reason the group has a name of
    // its own. A field left off SITE_FIELDS is company-level by construction.
    //
    // `done` latches the day an objective was met so it cannot un-earn itself; `held` counts
    // consecutive days for the ones that have to be SUSTAINED rather than touched once, because
    // "hold a standing of 55 for two weeks" is a different achievement from brushing 55 one night.
    goals: { stars: 0, done: {}, held: {}, wonOn: null },

    // THE WAY YOU LOSE. There was no way to lose at all: a six-year test ran the account to
    // MINUS $242,866 and the game carried on billing rent into a restaurant that had quietly shut.
    // A win condition without a lose condition is a scoreboard.
    //
    // Aaron's shape, and it is the right one: "you get to below zero and you can take a loan and need
    // to be able to pay it back in a year... you can also sell restaurants if you have multiple, and
    // then if you can't pay the loan back after a year a pop up comes on the screen and says you're
    // closing." Going under is not instant death -- you get a year, and a year is enough to turn a
    // restaurant around or sell one. Both of which are things the player already knows how to do.
    loan: null,
    closed: null,

    // WHAT THE KITCHEN IS WORKING ON. Company-level, because a perfected recipe is knowledge --
    // open a second restaurant and you already know how to cook it.
    //
    // This is the piece that was missing, and Aaron named it: "the way to uplevel dishes is by
    // investing R&D into the dishes." Until now money bought SEATS and OVENS, which buy covers,
    // which buy money -- a flat loop where the restaurant only ever got bigger. Nothing made it
    // better. R&D is the first thing cash can go into that improves the food itself, which is what
    // the star ladder needs: earn, back a dish, win a competition, climb.
    rnd: { spend: 0, on: null, progress: {}, level: {} },

    // THE COMPETITION CIRCUIT. Company-level: a trophy belongs to the group, like a recipe does.
    // `entry` is the one dish currently entered somewhere; `won` latches the first win at each tier
    // for the star ladder; `lastResult` feeds the podium popup and the books.
    comps: { entry: null, won: {}, lastResult: null }
  };

  Object.assign(G.sites[0].ledger, { capex:site.key, by:{ keymoney:-site.key } });
  return inviteFamily(bindActiveSite(G));
}

/* Everything the company owns, rolled up across its restaurants. */
function companyLedger(){
  const total = { revenue:0, food:0, labor:0, rent:0, capex:0 };
  for(const s of G.sites)
    for(const k in total) total[k] += s.ledger[k] || 0;
  return total;
}

/* ---------- live costing (no cached values, per Architecture Rule 1) ---------- */
// ---- the pantry: dated batches, oldest used first ----
//
// Ported from the C# after it shipped there. Two rules matter and both are Aaron's: you pay
// when the food ARRIVES, not when it is cooked, and stock is consumed oldest-first so that
// topping up before you hit zero does not quietly refresh what is underneath it.
function unitPrice(id){
  const p = supplierOf().prices[id] || 0;
  const deal = G.deal && G.deal.until >= G.day ? G.deal.factor : 1;
  return deal * comesWith("food") * growerFactor() * (orderingTogether() && byTheRival(G.site) ? p * RIVAL.orderDiscount : p);
}

// Only what the card actually cooks. Stocking things you never serve is the purest form of
// over-ordering, and it bins itself week after week.
function menuIngredients(){
  // Additions are ordered like any other ingredient, or choosing one would quietly 86 the dish.
  const fromExtras = [];
  for(const id of G.onMenu) for(const x of extrasOn(id)) for(const k in x.ing) fromExtras.push(k);
  return Array.from(new Set(fromExtras.concat(menuIngredientsBase())));
}

function menuIngredientsBase(){
  const used = new Set();
  for(const r of RECIPES) if(G.onMenu.has(r.id)) for(const k in r.ing) used.add(k);
  return [...used];
}

// How fresh what the kitchen will reach for is. Full marks for the first half of its life,
// then a slide to 0.55 -- never zero, because the worst you get from food that is still food
// is "that didn't taste fresh".
function freshnessOf(id){
  const keeps = keepsFor(id);
  const batches = G.pantry[id] || [];
  if(keeps <= 0 || !batches.length) return 1;

  const oldest = Math.max(...batches.map(b => G.day - b.day));
  const through = oldest / keeps;
  if(through <= 0.5) return 1;
  return Math.max(0.55, 1 - (through - 0.5) * 0.9);
}

// The WEAKEST ingredient, because one tired component is what a guest notices.
function recipeFreshness(r){
  let worst = 1;
  for(const k in r.ing) worst = Math.min(worst, freshnessOf(k));
  return worst;
}

// How much of this is within `days` of turning -- so you can order the replacement before
// the hole appears rather than after.
function turningWithin(id, days){
  const keeps = keepsFor(id);
  if(keeps <= 0) return 0;
  return (G.pantry[id]||[]).reduce((a,b)=> a + ((keeps - (G.day - b.day)) <= days ? b.qty : 0), 0);
}

// How long this actually keeps here, given what you are keeping it in.
function keepsFor(id){
  const base = SHELF[id] || 0;
  return base <= 0 ? 0 : Math.round(base * shelfLifeBonus() * habitKeeps());
}

function storageCapacity(kind){
  const station = kind==="cold" ? "cold-storage" : "dry-storage";
  const base = kind==="cold" ? COLD_BASE : DRY_BASE;
  return base + (G.stations[station]||[]).reduce((a,u)=>a+(u.capacity||0),0);
}
function storageUsed(kind){
  let total = 0;
  for(const id in G.pantry){
    const perishable = (SHELF[id]||0) > 0;
    if((kind==="cold") === perishable) total += stockOf(id);
  }
  return total;
}
function roomFor(id){
  const kind = (SHELF[id]||0) > 0 ? "cold" : "dry";
  return Math.max(0, storageCapacity(kind) - storageUsed(kind));
}

// Throw something out on purpose, oldest first. Only a decision worth having because tired
// stock now tastes tired.
function tossOldest(id, qty){
  const batches = G.pantry[id] || [];
  let left = qty, tossed = 0;
  for(const b of batches){
    if(left <= 0) break;
    const taken = Math.min(b.qty, left);
    b.qty -= taken; left -= taken; tossed += taken;
  }
  G.pantry[id] = batches.filter(b=>b.qty > 0.0001);
  return tossed;
}

function stockOf(id){
  return (G.pantry[id] || []).reduce((a,b)=>a+b.qty, 0);
}

function orderStock(id, qty){
  // You cannot buy what you have nowhere to put. Storage is equipment, so more of it competes
  // for the same floor as the kitchen and the dining room.
  const room = roomFor(id);
  // NOTED WHEN IT HAPPENS, because it cannot be worked out afterwards. A truncated order is the
  // whole reason a dish can vanish from the card with the money sitting right there -- and asking
  // `roomFor()` later gets the wrong answer, since by then the rest of the store has been eaten or
  // binned and there is space again. The advice was confidently blaming the supplier for a fridge
  // that had been full two weeks earlier. Same shape as G.spoiltBy: the event is the evidence.
  // CLEARED THE MOMENT AN ORDER GOES IN WHOLE, which is what keeps the record meaning "an order was
  // cut short and has never been made good" rather than "was once short". suggestedOrder trusts it
  // to decide whether a dish has genuinely failed or merely never had the chance, so a stale entry
  // would restock a dish nobody wants for ever -- the exact $73,000 spoilage bug this must not undo.
  // Cleared only when a REAL order goes in WHOLE. The obvious `else delete` was wrong both ways: a
  // zero-quantity call -- which happens every single day for anything the standing order has decided
  // not to buy -- counted as a complete order and wiped the record on the spot, and a partial order
  // would have wiped it while still leaving the dish short.
  const cutShort = qty > room;
  if(cutShort) G.shortOfRoom[id] = G.day;
  qty = Math.min(qty, room);
  if(qty <= 0) return 0;
  if(!cutShort) delete G.shortOfRoom[id];
  const cost = qty * unitPrice(id);
  bankIt("food", -cost);
  (G.pantry[id] = G.pantry[id] || []).push({ qty, day: G.day });
  return cost;
}

/* The most any single plate on the card needs of this ingredient -- which is what turns "a few
   plates' worth" into a quantity. Extras count: an addition you have chosen is part of the plate. */
function perPlateNeed(id){
  let per = 0;
  for(const r of RECIPES){
    if(!G.onMenu.has(r.id)) continue;
    if(r.ing[id]) per = Math.max(per, r.ing[id]);
    for(const x of extrasOn(r.id)) if(x.ing[id]) per = Math.max(per, (r.ing[id] || 0) + x.ing[id]);
  }
  return per || 1;
}

/* Is anything on the card that the kitchen can ACTUALLY cook asking for this ingredient? Structural
   blockers only -- no station, no licence -- never "we happen to be out of it", which is the thing
   ordering exists to solve. Extras count: an addition you have chosen is part of the plate. */
function wantedByACookableDish(id){
  return RECIPES.some(r => {
    if(!G.onMenu.has(r.id)) return false;
    if(stationUnits(r.station) === 0) return false;
    if(r.cat === "drink" && r.licence && !G.licence) return false;
    if(r.ing[id] != null) return true;
    return extrasOn(r.id).some(x => x.ing[id] != null);
  });
}

// What a day of trading needs, from the recent run rate, with a little headroom.
function suggestedOrder(id){
  const keeps = keepsFor(id);
  const usage = G.usage[id] || 0;

  // A DISH NOBODY ORDERS USED TO RESTOCK ITSELF FOREVER.
  //
  // From Aaron's 691-day run: the sea bass never sold on the suburban high street, so its
  // usage sat at zero -- and this fallback bought twenty anyway, every time stock hit zero.
  // They rotted in five days, went in the bin for $640, and it bought twenty more. Across the
  // run that came to roughly $73,000 of the $75,815 he binned: a THIRD of the entire food
  // bill, spent on a dish not one guest ever ate.
  //
  // The seed order is for things that KEEP, so a new pantry has something in it. Nothing that
  // turns gets bought on a hunch -- if it is not being eaten, buying more of it is not an
  // opening stock level, it is a standing order to the compost heap.
  //
  // BUT A DISH THAT NEVER GOT THE CHANCE IS NOT A DISH NOBODY WANTS, and this guard could not tell
  // the difference. Found straight after: a full cold store truncated the opening order for the sea
  // bass to ZERO units, so it never sold, so its usage stayed at zero, so the guard refused to order
  // any -- and by the time the store had drained and there were 2,940 units of room going spare, the
  // dish had been permanently dead for two weeks with the money sitting right there. A deadlock
  // between two correct rules.
  //
  // `shortOfRoom` is the thing that tells them apart: it is set only when an order is cut short for
  // want of space and cleared the moment one goes in whole. So "never sold AND an order for it has
  // never been fulfilled" is a dish to try once, while "never sold and we have been buying it
  // happily" is the compost heap above. The spoilage case never sets the record, so it stays dead.
  if(usage <= 0){
    // NOTHING AT ALL FOR A DISH THE KITCHEN CANNOT COOK. Buying fish for a grill you do not own is
    // pure waste on its own terms, and it also quietly spends the one trial order below -- which is
    // how buying the grill a month later could never restart the line. The trial fired on day 30,
    // went in whole, cleared the record, rotted uncooked, and the dish was then permanently dead.
    if(!wantedByACookableDish(id)) return 0;

    // ONE TRIAL ORDER, EVER, for anything the kitchen can now cook and has never had in stock.
    //
    // The first version of this keyed on shortOfRoom, which only recognises "the store was full".
    // The advised run found the other way in: the sea bass was correctly NOT stocked at opening
    // because there was no grill, the advice then had the player buy a griddle on day one -- and the
    // standing order still refused, because usage was zero and no order had ever been truncated. So
    // [deaddish] sat at rank 1 for two hundred and forty days, blocking every piece of advice
    // underneath it, over a dish that was one delivery away from selling.
    //
    // `triedStocking` is what keeps this bounded, and it is the whole reason the $73,000 spoilage
    // bug cannot come back: a dish gets ONE delivery on spec. If it then fails to sell, usage stays
    // at zero, the mark is already set, and nothing orders it again.
    // A FEW PLATES' WORTH, NOT TWENTY UNITS. The flat 20 was the same mistake the opening order had
    // and I fixed one and left the other: sea bass is 0.22 units a plate, so twenty units is NINETY
    // plates -- of a dish selling one a night, with a five-day shelf life, at $46 a unit on premium
    // stock. Aaron's day seven: "$768 of stock that had gone off, mostly sea-bass", on a restaurant
    // holding $11,000. The trial is meant to find out whether a dish sells, and six plates answers
    // that as well as ninety.
    const trial = Math.max(1, Math.ceil(perPlateNeed(id) * 6));
    const dry = stockOf(id) <= 0;
    if(dry && !G.triedStocking[id] && roomFor(id) > 0){
      G.triedStocking[id] = G.day;
      return Math.min(roomFor(id), trial);
    }
    // And make good an order that was cut short for want of space once there is space.
    if(G.shortOfRoom[id] != null && dry && roomFor(id) > 0) return Math.min(roomFor(id), trial);
    return keeps > 0 ? 0 : Math.max(0, 20 - stockOf(id));
  }

  // Par is a policy for things that KEEP. For anything that turns, never order more than
  // gets used before it does -- otherwise you buy a shelf, use a fraction and bin the rest.
  // A few days' cover, not a shelf life's worth -- hold ten days of a ten-day tomato and
  // nothing you serve is ever fresh.
  // TWO DAYS, NOT FOUR. At four, the average plate came off stock halfway through its life and the
  // freshness curve read it as tired: 527 "it did not taste fresh" grumbles across 1,078 covers,
  // about every other plate, which made Food the worst axis on a perfectly well-run restaurant. The
  // scorecard found it; nothing before it could have. Measured across the whole range -- 2 days takes
  // Food from 2.4/5 to 3.0/5 and satisfaction from 0.685 to 0.742 for NO cost: spoilage stays at $36
  // a day and profit at $220, because par is driven by usage either way. The same stock, held fresher.
  // 1 day buys nothing further, so it is not worth the fragility of ordering hand to mouth.
  return Math.max(0, Math.ceil(stockTarget(id) * storeScale(keeps > 0 ? "cold" : "dry") - stockOf(id)));
}
const stockTarget = id => (G.usage[id] || 0) * (keepsFor(id) > 0 ? Math.min(keepsFor(id), 2) * 1.25 : 14);
/* What fits. A busy kitchen wanting more than its shelves hold cuts everything back alike; before this
   the flour filled the whole store, the oil had nowhere to go, and nothing could be cooked again. */
function storeScale(kind){
  let want = 0;
  for(const id of menuIngredients()) if((kind === "cold") === ((SHELF[id] || 0) > 0)) want += stockTarget(id);
  const cap = storageCapacity(kind) * 0.9;
  return want > cap ? cap / want : 1;
}
/* Something needed, none of it left, and no shelf to put it on: clear out what there is too much of. */
function makeRoom(){
  let lost = 0;
  for(const id of menuIngredients()){
    const need = Math.max(perPlateNeed(id) * 6, stockTarget(id) * 0.2);
    if(!wantedByACookableDish(id) || stockOf(id) >= Math.max(perPlateNeed(id) * 6, (G.usage[id] || 0) * 1.5) || roomFor(id) >= need) continue;
    const cold = (SHELF[id] || 0) > 0, scale = storeScale(cold ? "cold" : "dry");
    const over = x => stockOf(x) - stockTarget(x) * scale;
    const most = Object.keys(G.pantry).filter(x => x !== id && ((SHELF[x] || 0) > 0) === cold).sort((a, b) => over(b) - over(a))[0];
    if(!most) continue;
    const gone = tossOldest(most, Math.min(stockOf(most) * 0.5, need));
    lost += gone * unitPrice(most);
    if(gone) say("warn", `${siteLabel()}Cleared out some ${most.replace(/-/g, " ")} to make room for ${id.replace(/-/g, " ")}. The store is too small for what this place gets through.`);
  }
  return lost;
}

function consume(id, qty){
  const batches = G.pantry[id] || [];
  if(batches.reduce((a,b)=>a+b.qty,0) < qty) return false;

  let left = qty;
  for(const b of batches){
    if(left <= 0) break;
    const taken = Math.min(b.qty, left);
    b.qty -= taken; left -= taken;
  }
  G.pantry[id] = batches.filter(b => b.qty > 0.0001);
  G.usedToday[id] = (G.usedToday[id]||0) + qty;
  return true;
}

function canCook(recipe){
  for(const k in recipe.ing) if(stockOf(k) < recipe.ing[k]) return false;
  // An addition you have chosen is part of the dish now — you cannot serve half a plate.
  for(const x of extrasOn(recipe.id))
    for(const k in x.ing) if(stockOf(k) < x.ing[k]) return false;
  return true;
}

// Once a day: bin what has turned. Already paid for, so the loss is that it never earns.
function binWhatWentOff(){
  let lost = 0, worst = null, most = 0;
  for(const id in G.pantry){
    const keeps = keepsFor(id);
    if(keeps <= 0) continue;

    const kept = [];
    for(const b of G.pantry[id]){
      if(G.day - b.day >= keeps){
        const value = b.qty * unitPrice(id);
        lost += value;
        if(value > most){ most = value; worst = id; }
      } else kept.push(b);
    }
    G.pantry[id] = kept;
  }

  // Learn the run rate so tomorrow's order is sized to need.
  for(const id in G.pantry) {
    const used = G.usedToday[id] || 0;
    G.usage[id] = G.usage[id] ? G.usage[id]*0.7 + used*0.3 : used;
  }
  G.usedToday = {};

  return { lost, worst };
}

function supplierOf(){ return SUPPLIERS.find(s=>s.id===G.supplier); }
/* =========================================================================
   WHAT YOU PUT ON THE PLATE — Aaron's idea, and it is a better answer than the one it replaced.

   *"what if we can select additional ingredients to put into dishes, raising your cost, it
   should raise what you can charge but not infinitely? and you need to have accurate
   ingredients for the dish."*

   The problem it solves: food cost was a constant I was hand-calibrating, and calibrating it
   was going badly — the solver's honest answer to "why is eggs benedict 8%" was to price eggs
   at $13.89, when the real answer was that the recipe had NO PROTEIN IN IT. A number nobody
   chose is a number nobody can be wrong about.

   Composition makes it a decision instead. The base recipe is what the dish IS — take the
   mozzarella out of a caprese and it stops being one — and that is the accuracy constraint.
   Everything beyond it is yours: better cheese, a protein, a garnish. Each one costs money and
   makes the plate better.

   NOT INFINITELY, which is the part that makes it a decision rather than a slider. Each
   addition lifts less than the one before, and every dish has a ceiling set by what it is: you
   cannot turn focaccia into a forty-dollar plate by burying it in truffle. Past the ceiling you
   are buying ingredients nobody is paying you for.
   ========================================================================= */

const EXTRAS = {
  "margherita": [
    { id:"buffalo",  name:"Buffalo mozzarella",  ing:{ "mozzarella":0.08 }, lift:0.22 },
    { id:"parma",    name:"Prosciutto",          ing:{ "cured-ham":0.05 },  lift:0.26 },
    { id:"basil",    name:"Torn fresh basil",    ing:{ "basil":0.03 },      lift:0.10 }
  ],
  "caprese-salad": [
    { id:"buffalo",  name:"Buffalo mozzarella",  ing:{ "mozzarella":0.09 }, lift:0.26 },
    { id:"goodoil",  name:"Estate olive oil",    ing:{ "olive-oil":0.03 },  lift:0.14 }
  ],
  "house-focaccia": [
    { id:"goodoil",  name:"Estate olive oil",    ing:{ "olive-oil":0.04 },  lift:0.16 },
    { id:"rosemary", name:"Rosemary and salt",   ing:{ "basil":0.02 },      lift:0.09 }
  ],
  "sea-bass": [
    { id:"biggerfish", name:"A larger fillet",   ing:{ "sea-bass":0.08 },   lift:0.20 },
    { id:"butter",   name:"Beurre blanc",        ing:{ "butter":0.06 },     lift:0.18 },
    { id:"truffled", name:"Shaved truffle",      ing:{ "truffle":1.2 },     lift:0.24 }
  ],
  "truffle-risotto": [
    { id:"moretruffle", name:"A heavier hand with the truffle", ing:{ "truffle":2.0 }, lift:0.22 },
    { id:"parmesan", name:"Aged parmesan",       ing:{ "parmesan":0.05 },   lift:0.16 }
  ],
  "eggs-benedict": [
    { id:"salmon",   name:"Smoked salmon instead of ham", ing:{ "sea-bass":0.07 }, lift:0.22 },
    { id:"extraegg", name:"A third egg",         ing:{ "eggs":0.07 },       lift:0.09 }
  ]
};

/* ==========================================================================================
 * WHAT A GUEST LEAVES WITH THE KITCHEN — Aaron's surprise, and the one unlock in the game.
 *
 * Aaron: "a customer can say, hey I really want you to try to make something with this ingredient,
 * and maybe if you make something that is over 4 stars, you unlock that ingredient or dish? this
 * should be rare and only for some premium ingredients."
 *
 * Restaurant Empire 1 had customers selling you recipes, preparation knowledge and secret
 * ingredients. This is that, with a bar attached: the parcel is free, and what you do with it is
 * the test. It is the only thing in the build that is earned by COOKING rather than by paying.
 *
 * FOUR DECISIONS, each of which could have made it bad:
 *
 *   1. IT IS SCORED ON THE FOOD AXIS ALONE, never the blended five stars. `ratingFor` returns
 *      food/speed/service/value/room, and a dish's overall score is dragged down by a dear price or
 *      a shabby room — so a guest could hand you a truffle, you could cook it beautifully, and you
 *      would fail the challenge because the pizza is priced high. That is exactly the opaque outcome
 *      Binding Principle 2 forbids. The ask is about the cooking, so it is judged on the cooking.
 *
 *   2. IT HAS A WINDOW, NOT A SINGLE NIGHT. Thirty days. Losing a premium unlock forever because the
 *      offer landed during a cash crisis is the kind of punishment this project has deliberately
 *      avoided everywhere else, and an expired offer can come round again.
 *
 *   3. IT ONLY ASKS ABOUT A DISH THAT IS ACTUALLY ON THE CARD, and only when the dish has been
 *      selling. A challenge you cannot attempt is not rare content, it is dead content -- the
 *      national distributor's unreachable 3,000-unit minimum is the recorded precedent.
 *
 *   4. IT DRAWS FROM ITS OWN RNG STREAM. The browser build runs everything off a single `G.rand`,
 *      so a roll added here would shift every arrival, party size and dish choice after it and
 *      silently rewrite every seeded probe in the project. The engine learned this twice and has
 *      `_mishaps` and `_judgement` for it; this is the browser build's first separate stream.
 *
 * THE INGREDIENTS ARE ONES THE PANTRY ALREADY STOCKS, deliberately. A genuinely new ingredient needs
 * a name, a shelf life and a price at all three suppliers in BOTH builds, and the C# TuningDriftTests
 * guards exactly that content against drifting apart. Those tests cannot run on this machine (no
 * dotnet SDK), so inventing content here would be shipping an unverifiable change to the half of the
 * project this harness cannot see. What makes these special is the USE, not the shopping list: a
 * truffle on a margherita is not on any menu, which is the whole joke of the ask. New ingredients are
 * a follow-up to land in `data/ingredients.json` and the engine together.
 * ========================================================================================== */
const SECRET_WINDOW = 30;                  // days to answer the ask
const SECRET_FOOD_BAR = 4.0;               // stars on the FOOD axis, out of five
const SECRET_CHANCE = 0.004;               // per trading day, per eligible dish — rare on purpose

/* JUDGED OVER A WEEK, NOT A NIGHT, and the first version of this got it wrong in a way that made
 * the whole feature unwinnable. It asked for 8 covers of the dish on the single night just traded.
 * Measured, a strong suburban kitchen sells the margherita 7, 0, 2, 8, 8, 1 across consecutive days
 * -- one dish on a four-dish card in a modest dinner trade is enormously volatile, so whether you
 * won a challenge came down to which night the check happened to land on. A dish "genuinely
 * selling" is a week-shaped fact, not a night-shaped one. */
const SECRET_SALES_WINDOW = 7;             // days of sales the judgement looks at
const SECRET_MIN_COVERS = 14;              // over that window — about two a day

const SECRETS = [
  { id:"truffled-pizza", dish:"margherita", name:"Shaved truffle",
    ing:{ truffle:0.9 }, lift:0.30,
    asks:"A regular left a truffle wrapped in a tea towel at the pass and asked, mostly seriously, " +
         "what you would do with it on a pizza.",
    wins:"The truffled margherita is yours. Nobody else on the street is doing it." },
  { id:"parmesan-crust", dish:"house-focaccia", name:"Aged parmesan crust",
    ing:{ parmesan:0.06 }, lift:0.18,
    asks:"A guest who clearly knows cheese asked why the focaccia goes out plain, and left a wedge " +
         "of something aged thirty months to make the point.",
    wins:"The parmesan-crusted focaccia is yours — the cheapest thing on the card, lifted." },
  { id:"truffled-eggs", dish:"eggs-benedict", name:"Truffle over the eggs",
    ing:{ truffle:0.7 }, lift:0.26,
    asks:"Somebody at table four asked whether you had ever put truffle on the benedict, and did " +
         "not seem to be joking about breakfast.",
    wins:"Truffle on the benedict is yours. An absurd thing to serve at nine in the morning, and " +
         "people will come for it." }
];

function secretsOf(){
  return G.secrets || (G.secrets = { owned:{}, pending:null, expired:{} });
}
function secretById(id){ return SECRETS.filter(s => s.id === id)[0]; }
function secretOwned(id){ return secretsOf().owned[id] != null; }

/* A dish can only be lifted so far before the plate stops carrying it. Set by what the dish IS
   — bread has a lower ceiling than a fish course, however much you spend on it. */
const EXTRA_DIMINISH = 0.62;
const LIFT_CEILING = { "small plate":0.30, "main":0.55, "drink":0.15, "dessert":0.35, "side":0.25 };

/* THE ONE PLACE THAT ANSWERS "what can go on this dish". The catalogue plus whatever you have won,
   so the three readers cannot disagree about it -- one question answered in several places and
   drifting apart is this project's most repeated defect. */
function extrasFor(recipeId){
  const base = EXTRAS[recipeId] || [];
  const won = SECRETS.filter(s => s.dish === recipeId && secretOwned(s.id));
  return won.length ? base.concat(won) : base;
}

function extrasOn(recipeId){
  const chosen = (G.extras && G.extras[recipeId]) || [];
  return extrasFor(recipeId).filter(x => chosen.indexOf(x.id) >= 0);
}

/* DIMINISHING, then capped. The second good thing on a plate is worth less than the first, and
   past the ceiling you are buying ingredients nobody is paying you for. */
function extrasLift(recipeId){
  const r = RECIPES.filter(x => x.id === recipeId)[0];
  const ceiling = LIFT_CEILING[r ? (r.cat || "main") : "main"] || 0.4;
  let lift = 0, factor = 1;
  for(const x of extrasOn(recipeId)){
    lift += x.lift * factor;
    factor *= 0.62;                      // each one counts less than the last
  }
  return Math.min(ceiling, lift);
}

/* What the additions cost, per plate. Charged like any other ingredient. */
function extrasCost(recipeId){
  let c = 0;
  for(const x of extrasOn(recipeId))
    for(const k in x.ing) c += unitPrice(k) * x.ing[k];
  return c;
}

/* True when you are spending on a plate that cannot carry any more — the signal that you have
   gone past the point of it being worth anything. */
function extrasOverdone(recipeId){
  const r = RECIPES.filter(x => x.id === recipeId)[0];
  const ceiling = LIFT_CEILING[r ? (r.cat || "main") : "main"] || 0.4;
  let raw = 0, factor = 1;
  for(const x of extrasOn(recipeId)){ raw += x.lift * factor; factor *= 0.62; }
  return raw > ceiling + 0.001;
}

function plateCost(r){
  // The additions are ingredients like any other — they are paid for on delivery and they
  // show up in the food cost, which is the whole point of them being a decision.
  const extra = typeof r === "object" && r.id ? extrasCost(r.id) : 0;
  return extra + plateCostBase(r);
}

function plateCostBase(r){
  let c = 0;
  for(const k in r.ing) c += r.ing[k] * unitPrice(k);      // what you are charged, not the list price: a deal shows in the margin
  return c;
}
function ingredientQuality(){ return supplierOf().tier / 5; }
// Markup is what you charge against WHAT THE DISH WAS DESIGNED TO SELL AT — 1.0 is as
// intended, 3.0 means you are asking three times what it is worth. Not price over
// ingredient cost: a healthy restaurant runs a 30% food cost, so price/cost is about 3x
// for every well-run kitchen on earth, and reading that as gouging makes every guest walk
// out at every price. That is exactly what happened, and it was a porting error rather
// than anything wrong with the game.
/* WHAT THE DISH IS WORTH BEFORE YOU PRICE IT — and that changes with what you put on it.
 *
 * Aaron: *"it should raise what you can charge but not infinitely."* The first version had the
 * additions reaching price only through satisfaction -> standing -> tolerance, which is a chain
 * of months. Measured, dressing a margherita up lifted satisfaction 0.723 -> 0.754 and LOST
 * money at every step, because the cost landed immediately and the benefit never arrived.
 *
 * A pizza with buffalo mozzarella and prosciutto IS a more expensive pizza, and people know it
 * on sight. So the additions raise the price the dish is JUDGED against — the same $18 reads as
 * gouging on a plain margherita and as fair on a dressed one. Capped by `extrasLift`, so the
 * ceiling on what a plate can carry is also the ceiling on what you can ask for it.
 */
// Development lifts what the dish is WORTH as well as what it is, exactly as an extra does -- so a
// developed dish carries a higher price at the same markup. See the note on RND.
function designedPrice(r){ return r.base * (1 + extrasLift(r.id) + refinePriceLift(r.id)); }
function markup(r){ const d = designedPrice(r); return d<=0 ? 1 : G.prices[r.id]/d; }

// How dear this restaurant looks overall. This is what somebody knows about a place BEFORE
// deciding to come -- you know roughly what somewhere costs before you set off.
function pricePosition(){
  const on = RECIPES.filter(r=>G.onMenu.has(r.id));
  if(!on.length) return 1;
  return on.reduce((a,r)=>a+markup(r),0) / on.length;
}

// Would this sort of person consider eating here at all, at these prices?
//
// Price mostly decides WHO TURNS UP, not who storms out. An expensive restaurant does not get
// crowds walking out; it gets fewer of the wrong people walking in. The price-sensitive drop
// away first, so a dear menu quietly fills with couples and enthusiasts rather than families.
// Still one price on the menu -- this decides who reads it, not what they are charged.
//
// Reputation belongs here because it is the only quality signal available from home: you
// cannot see the ingredients before you go, but you have heard whether the place is any good.
/* WHAT THIS RESTAURANT IS ACTUALLY OFFERING, weighed the way a guest weighs it.
 *
 * Aaron: *"people should be willing to pay more for premium ingredients especially if made by
 * a great chef, but also happy with lower costs for worse food as long as it isn't horrible"*
 * and *"the price needs to match the overall value and many factors need to be considered."*
 *
 * Willingness to pay used to hang on REPUTATION alone, which made sourcing a two-year bet:
 * good ingredients raised standing, standing slowly raised what you could charge, and a great
 * chef never got credit for tonight's dinner. Now the plate itself counts.
 *
 * Ingredients and craft multiply rather than add, because they gate each other — a brilliant
 * chef cannot rescue poor ingredients and the best produce in the world dies in a careless
 * kitchen. That is already how PlateQuality works on the satisfaction side; this is the same
 * belief applied to what someone will PAY, so the two halves finally agree.
 */
function valueOnOffer(){
  const ingredients = ingredientQuality();
  const craft       = avgSkill(cooksOn());
  const plate       = Math.sqrt(Math.max(0.05, ingredients) * Math.max(0.05, craft));
  return clamp01(plate * 0.30 + comfortOf() * 0.15 + G.rep.standing * 0.55);
}

function wouldConsider(sens, pos){
  if(pos <= 1) return 1;

  // The floor matters as much as the ceiling. At 0.70 a plainly-sourced, competently-run
  // room still carries a normal price without complaint — "happy with lower costs for worse
  // food as long as it isn't horrible" — while everything above that is earned.
  const allowance = (0.70 + valueOnOffer() * 0.95) * hard("stretch");
  return Math.max(0.03, 1 - ((pos - 1) / allowance) * sens * 0.85);
}

// How sharply people react to a price above what the dish is worth. A plain reciprocal made
// over-charging the dominant strategy: profit rose sixfold as prices went up, with nobody put
// off until double. Squared, resistance builds from about a third over the designed price.
const PRICE_TOLERANCE_EXPONENT = 2.0;

function scoreValue(mk, sens, q, rep){
  if(sens<=0) sens = 1;
  if(mk<=0) return 1;
  let worth = Math.pow(1/mk, PRICE_TOLERANCE_EXPONENT);
  if(q>0) worth *= 0.6 + q*0.8;
  worth *= 0.75 + clamp01(rep)*0.5;
  return clamp01(worth/sens);
}
function scoreSpeed(wait, patience){
  const comfy = patience*COMFY_WAIT;
  if(wait<=comfy) return 1;
  const win = patience - comfy;
  return win<=0 ? 0 : clamp01(1 - (wait-comfy)/win);
}
/* WHAT THE RESTAURANT IS SCORING, on the five things guests actually judge.
 *
 * Aaron asked for this directly -- "the restaurant is maybe kinda ranked on a few things" -- and the
 * numbers already existed; they were simply thrown away every night, blended into one satisfaction
 * figure. So he could read six hundred days of "the food took too long" without ever being shown
 * that Speed was his worst axis by a distance, and that Food and Value were fine.
 *
 * Weighted by covers, not by day: a 2-cover Tuesday is not evidence against a 48-cover Friday, and
 * averaging the daily averages would quietly make it so.
 */
const AXES = [
  ["food",    "Food",    "The cooking and what it is made of."],
  ["service", "Service", "Being looked after: who is on the floor, and whether they are run off their feet."],
  ["speed",   "Speed",   "How long the plate takes to reach the table."],
  ["value",   "Value",   "Whether it felt worth the money."],
  ["room",    "Vibes",   "The room: comfort, and whether it feels alive or deserted."]
];
function scorecard(days){
  const rows = G.metrics.slice(-(days || 30)).filter(x => x.axes && x.covers > 0);
  if(!rows.length) return null;
  const out = {}; let covers = 0;
  for(const [key] of AXES) out[key] = 0;
  for(const r of rows){
    covers += r.covers;
    for(const [key] of AXES) out[key] += r.axes[key] * r.covers;
  }
  if(covers <= 0) return null;
  const scored = AXES.map(([key, label, blurb]) => ({
    key, label, blurb, score: out[key]/covers, stars: (out[key]/covers)*5,
    weight: W[key], drag: (1 - out[key]/covers) * W[key]
  }));
  // Worst FIRST BY DRAG, not by raw score. A 0.5 on the room costs a fraction of a 0.7 on the food,
  // and ranking by score alone would send the player to fix the cheapest thing on the card.
  const byDrag = scored.slice().sort((a,b) => b.drag - a.drag);
  return { axes:scored, worst:byDrag[0], covers:Math.round(covers), days:rows.length };
}

/* HOW WELL YOU WERE LOOKED AFTER — the floor's own score, separate from the kitchen's.
 *
 * Two things, and they are the two levers a player actually has. WHO is on the floor: skill, already
 * carrying morale through avgSkill, so an underpaid dining room serves worse and does not need a
 * second mechanism to say so. And HOW STRETCHED they are: one good server across a packed room is
 * worse service than the same server across a quiet one, which is the thing that makes a second hire
 * a service decision and not merely a capacity one.
 *
 * `load` is covers in the room against what the floor can properly hold. At or under capacity it
 * costs nothing; past it, attention thins out. servableSeats() already encodes how many covers a
 * brigade can work, so being over it means exactly "more tables than these hands can keep up with".
 */
/* SKILL IS NOT THE SCORE. It took one real playthrough to see why.
 *
 * The first version returned avgSkill(servers) outright, so an ordinary server -- skill about 0.5,
 * which is what you hire on day one -- scored 0.5 against a grumble threshold of 0.55. Every guest,
 * every night, complained that nobody came near their table. Aaron's 18-day opening: "nobody came
 * near our table for ages, 28" on 28 covers. A hundred per cent of the room, which is not a signal,
 * it is wallpaper -- and worse, it pushed a brand-new restaurant to hire immediately, which is
 * exactly what he said should not happen: "we shouldn't have to hire more cooks right from day 1,
 * this should be a slow progression."
 *
 * A competent server in a quiet room is GOOD service, not mediocre service. So the score starts from
 * "you were looked after" and skill moves it from there; what takes it down is the floor being
 * STRETCHED, which is the thing hiring actually fixes. One server on sixteen seats is now fine, and
 * one server on forty is not -- so the pressure to hire arrives when the room earns it.
 */
const SERVICE = { base:0.55, fromSkill:0.45, stretchFrom:1.0, stretchTo:1.8,
                  stretchCost:0.55, noFloor:0.10 };
function serviceScore(inRoom){
  if(!G.servers.length) return SERVICE.noFloor;   // nobody at all: not zero, you are still fed
  const hands = avgSkill(serversOn());             // morale is already inside this
  const can = Math.max(1, servableSeats());
  const load = inRoom / can;
  const over = clamp01((load - SERVICE.stretchFrom) / (SERVICE.stretchTo - SERVICE.stretchFrom));
  return clamp01((SERVICE.base + hands*SERVICE.fromSkill) * (1 - over*SERVICE.stretchCost));
}

/* THE WAIT AT WHICH A CROWD STARTS TO MIND — derived from the two constants scoreSpeed already
   uses rather than guessed at, so the advice and the judgement can never drift apart. They are
   relaxed up to COMFY_WAIT of their patience, then slide to zero at the point they walk out;
   this is where that slide crosses GRUMBLE and becomes a complaint. */
function mindsPast(A){
  const mid = (A.pl + A.ph)/2, comfy = mid*COMFY_WAIT;
  return comfy + (1 - GRUMBLE)*(mid - comfy);
}
/* How long a dish takes with NOTHING ahead of it. The same arithmetic placePlate does, minus the
   queue — which is the whole point: when this alone is over the line, no amount of hiring or
   buying a second unit helps, because the plate was never waiting for a free slot. */
function soloCookTime(r){
  return Math.max(1, Math.round(r.prep*complexityLoad()/stationSpeed(r.station)));
}
function priceAppeal(rel, sens){
  if(rel<=0) return 1;
  const a = 1 - (rel-1)*sens*0.55;
  return a<0.12 ? 0.12 : a>1.6 ? 1.6 : a;
}
function qualityAppeal(q, rel, sens){
  if(q<=0) return 1;
  let expected = rel*0.5;
  expected = expected<0.2 ? 0.2 : expected>1 ? 1 : expected;
  const a = 1 + (q-expected)*sens*0.8;
  return a<0.15 ? 0.15 : a>1.5 ? 1.5 : a;
}
function repCeiling(){
  return clamp01(REP.competence + ingredientQuality()*REP.fromIngredients + comfortOf()*REP.fromRoom);
}
// How many people have heard of you, separate from what they think. A new restaurant is
// quiet because it is undiscovered; a bad one stays quiet once it is found.
/* =========================================================================
   MARKETING — a claim, a channel, and the expectation the claim creates.

   Aaron: *"maybe you can market different things... if you market your ingredients but they
   aren't good, people are upset"* and *"a michelin star restaurant isn't giving away coupons
   but people know they have great ingredients and they market that."*

   THE EXPECTATION IS THE WHOLE MECHANIC. Marketing that only bought footfall would be
   "customers for money", which is not a decision. What a campaign really does is tell people
   what to expect — and satisfaction is judged against that rather than against nothing. Claim
   your ingredients on budget stock and guests arrive primed; the same dinner scores worse than
   if you had stayed quiet, and your name falls faster. **A claim is only safe if it is true.**

   It also retires a fudge. Willingness to pay carries a 0.30 weight on the plate, justified as
   "word of mouth leading the formal score" — a rationalisation, because you genuinely cannot
   see the ingredients from home. You CAN see them if the restaurant tells you, and now it has
   to say so and carry the risk of having said it.

   MARKETING BUYS AWARENESS, NEVER STANDING. That rule predates this and survives it: you can
   buy people knowing about you; you cannot buy them rating you highly. A campaign changes how
   fast you become known and WHO hears about you. What they think on the night is still earned.
   ========================================================================= */

const CLAIMS = {
  ingredients: { label:"What we cook with", judges:"food",
                 blurb:"The produce, the supplier, the provenance. Safe if you actually source well." },
  value:       { label:"What it costs",     judges:"value",
                 blurb:"Generous plates, fair prices. Safe if you are not charging over the odds." },
  speed:       { label:"How fast we are",   judges:"speed",
                 blurb:"In and out at lunch. Safe if the pass can genuinely keep up." },
  room:        { label:"The room itself",   judges:"room",
                 blurb:"The setting, the fit-out, the evening. Safe if you have spent on it." },
  service:     { label:"How we look after you", judges:"service",
                 blurb:"Attentive, unhurried, properly waited on. Safe if the floor is good and not run off its feet." }
};

/* Each channel costs differently, reaches differently, and brings a DIFFERENT CROWD. A
   discount pulls families and repels enthusiasts; a chef profile does the reverse. That is why
   the Michelin place does not run coupons — it is not the money, it is who turns up. */
const CHANNELS = {
  local:      { name:"Local advertising", cost:450,  reach:0.14, loud:0.10,
                pulls:{ Local:1.5, Family:1.25 },
                blurb:"Cheap, steady, and nobody is impressed or offended." },
  coupons:    { name:"Coupons and offers", cost:700, reach:0.26, loud:0.16,
                pulls:{ Family:1.9, BusinessLuncher:1.35, RomanticCouple:0.65, Influencer:0.45 },
                blurb:"Fills a room fast, and tells everyone what kind of place this is." },
  press:      { name:"The food press", cost:1900, reach:0.19, loud:0.26,
                pulls:{ RomanticCouple:1.65, Influencer:1.5, Local:0.9, Family:0.75 },
                blurb:"Slow, dear, and it brings people who came to judge you." },
  influencer: { name:"Influencers", cost:1300, reach:0.30, loud:0.30,
                pulls:{ Influencer:2.3, RomanticCouple:1.25, Family:0.7 },
                blurb:"The loudest reach there is, and the least forgiving room." }
};

function campaign(){ return (G.campaign && CHANNELS[G.campaign.channel] && CLAIMS[G.campaign.claim]) ? G.campaign : null; }

/* A CLAIM IS A BAR YOU EITHER CLEAR OR YOU DO NOT — not a tax on everybody.
 *
 * The first version divided the claimed score by a constant, which punished in proportion to
 * what you had: a premium kitchen claiming its ingredients LOST standing (69 -> 65) while a
 * budget one claiming the same thing barely moved. Exactly backwards, and the probe caught it
 * before any of it reached a screen.
 *
 * Now the claim sets a level. Clear it and nothing happens — you said you were good and you
 * were, which is what a claim is FOR. Fall short and the gap is what costs you, scaled by how
 * loudly you said it. An influencer telling ten thousand people your produce is exceptional
 * sets a bar a local newspaper advert never could, and falling short of it in front of that
 * many people is proportionally worse.
 */
function claimBar(component){
  const c = campaign();
  if(!c || CLAIMS[c.claim].judges !== component) return 0;
  return 0.5 + CHANNELS[c.channel].loud;   // "better than ordinary", by how much you shouted
}

/* A DEARER PLATE HAS TO BE A BETTER ONE. A price is a promise, the same as an advertisement: at the usual price nobody is
   expecting much, and at twice it they are expecting the best meal of the month. Without this a well-liked place charged
   2.3 times the usual price for middling ingredients, and stayed well liked. */
const PRICE_PROMISE = { from:1.2, bar:0.50, each:0.55, most:0.92 };
const expectedAt = mk => mk <= PRICE_PROMISE.from ? 0 : Math.min(PRICE_PROMISE.most, PRICE_PROMISE.bar + (mk - PRICE_PROMISE.from) * PRICE_PROMISE.each);
function worthThePrice(food, mk){ const bar = expectedAt(mk); return food >= bar ? food : food * Math.pow(food / bar, 2); }

function judgedAgainstClaim(component, actual){
  const bar = claimBar(component);
  if(bar <= 0 || actual >= bar) return actual;   // no claim, or you delivered on it
  // SQUARED, because the chain from a broken promise to lost trade is long — claim, meal,
  // satisfaction, standing, footfall — and each step dilutes it. Measured with a plain ratio,
  // a budget kitchen loudly claiming its ingredients did not actually lose money until about
  // THREE THE_YEARS in, which is far past anything a player would connect to the decision. Squared,
  // the lie stops paying inside a year, which is a horizon someone can feel.
  const short_ = actual / bar;
  return actual * short_ * short_;
}

/* Multiplies menu fit rather than replacing it, so a coupon drive still cannot fill a
   fine-dining room with families who hate the card. */
function marketingPull(arch){
  const c = campaign();
  return c ? (CHANNELS[c.channel].pulls[arch] || 1) : 1;
}

function marketingSpend(){ const c = campaign(); return c ? CHANNELS[c.channel].cost : 0; }

/* ==========================================================================================
 * HOW KNOWN YOU ARE ON THE FIRST NIGHT.
 *
 * REP.unknownShare was a flat 0.35, which meant every restaurant -- a first venture by a line cook
 * nobody has heard of, on an unfashionable high street -- opened with a THIRD of the street already
 * aware it existed. Measured from a cold open: 34 covers on night one, $262 kept, ten people turned
 * away. Instantly full, instantly profitable, and because the room was capacity-bound from the first
 * service, nothing the player did afterwards could matter.
 *
 * Aaron: "you shouldn't be a smash hit at your first restaurant right away, your second and third
 * maybe you can put marketing money behind them before they open to increase buzz, and your name
 * behind it increases buzz if you are a good chef."
 *
 * So it is no longer a constant, it is what you brought with you:
 *
 *   NOTHING, mostly. A first restaurant by an unknown cook opens to an empty street.
 *   YOUR OWN NAME. The archetype's fame -- which is what finally gives that choice a consequence
 *     beyond starting cash.
 *   THE GROUP'S NAME. Your existing restaurants, weighted by how well regarded AND how known they
 *     are, because a famous group opening again is news and an obscure one is not.
 *   WHAT YOU SPENT ON THE LAUNCH, if anything.
 *
 * Measured across the range: at 35% doing nothing is profitable by day 60 and holds $37,641 after a
 * year; at 6% it is day 169 and $18,224; at 3% night one LOSES money and doing nothing needs the
 * bank by day 255. Opening cold now lands near the bottom of that, which is the point -- and word of
 * mouth is weighted by satisfaction, so a GOOD quiet restaurant climbs out roughly four times faster
 * than a bad one. Quality is the way out of obscurity, which is what it should be.
 * ========================================================================================== */
const OPENING = { cold:0.04, fromGroup:0.40, fromLaunch:0.22 };
function openingBuzz(launchSpend){
  const me = chefById(chosenChef);
  let buzz = OPENING.cold + (me && me.fame ? me.fame : 0);

  // Every restaurant you ALREADY run, by how well regarded and how widely known it is. An obscure
  // group opening again is not news however good its food.
  //
  // EXCLUDING THE ONE BEING OPENED, which is not as obvious as it sounds: fitOutOpening() runs with
  // the new site already in G.sites and already pointed at by G.active, so the first version counted
  // the restaurant as its own prior reputation. A line cook opening his first place came out at 13%
  // instead of 6% -- and the number it was reading was the default neutral standing of a restaurant
  // that had not served anybody yet.
  const others = (G && G.sites ? G.sites : []).filter((_, i) => i !== G.active);
  for(const site of others){
    const known = site.rep.word >= REP.mealsToBecomeKnown ? 1
      : (site.rep.floor || 0) + (1 - (site.rep.floor || 0)) * (site.rep.word / REP.mealsToBecomeKnown);
    buzz += site.rep.standing * known * OPENING.fromGroup / Math.max(1, others.length);
  }

  // And whatever you paid to open loudly. Diminishing, so a launch cannot simply buy a full street.
  const spend = launchSpend || 0;
  if(spend > 0) buzz += OPENING.fromLaunch * (1 - Math.exp(-spend / 9000));

  if(others.length) buzz += habitAlike();
  if(others.length && perk("restaurateur")) buzz = Math.max(buzz, 0.5);
  return clamp01(Math.min(0.55, buzz));
}

/* `rep` is optional and defaults to the active restaurant's, so every existing caller is
   unchanged. It exists so the company-level gates below can ask about a site that is not the one
   on screen WITHOUT a second copy of this formula -- the recurring defect in this project is one
   question answered from two places and drifting apart. A campaign is company-level (it is not in
   SITE_FIELDS), so it is read from G either way. */
function awareness(rep){
  // A campaign is worth a share of the whole journey to being known, on top of the meals you
  // have actually served. It buys people HEARING of you and nothing else.
  const bought = campaign() ? CHANNELS[G.campaign.channel].reach : 0;
  const r = rep || G.rep;
  const word = r.word == null ? r.meals : r.word;
  if(word >= REP.mealsToBecomeKnown) return 1;
  const floor = r.floor == null ? REP.unknownShare : r.floor;
  const earned = floor + (1-floor)*(word/REP.mealsToBecomeKnown);
  return Math.min(1, earned + bought * (1 - earned));
}
function opinionMultiplier(){
  const s = G.rep.standing;
  return s<=REP.neutral
    ? REP.worstTraffic + (s/REP.neutral)*(1-REP.worstTraffic)
    : 1 + ((s-REP.neutral)/(1-REP.neutral))*(REP.bestTraffic-1);
}
/* The share of the people walking past who come to the door. The night and the forecast both read it here. */
function doorPull(dp){ return shareOfTheStreet() * rivalPressure() * trafficMultiplier() * menuDrawAt(dp) * doorAppeal(); }

function trafficMultiplier(){
  // JUDGING DAY COSTS THE NIGHT AT HOME. The kitchen is at the competition, half the regulars are in
  // the crowd watching, and the room runs quiet -- a twice-a-year event should be felt in the till,
  // not just in the fee. Said out loud at entry, so it is a price agreed to rather than discovered.
  const away = G.comps && G.comps.entry && G.comps.entry.on === G.day ? 0.3 : 1;
  return awareness() * opinionMultiplier() * pullNow() * away;
}
function recordMeal(sat){
  const ceiling = repCeiling();
  G.rep.ceiling = ceiling;
  const rate = sat < G.rep.standing ? REP.bad * hard("memory") * (perk("legend") ? 0.5 : 1) : REP.good;
  G.rep.standing = clamp01(G.rep.standing + (sat - G.rep.standing)*rate);
  if(G.rep.standing > ceiling) G.rep.standing -= (G.rep.standing - ceiling)*REP.bad;
  G.rep.meals++;

  // WORD OF MOUTH IS EARNED, NOT COUNTED. See Tuning.WordOfMouthFloor in the engine for the
  // measurement -- awareness used to be a pure meal counter, so a budget kitchen with one
  // cook became famous on the same schedule as a good one. A forgettable dinner still counts
  // for something; a delightful one counts for four times as much.
  G.rep.word = (G.rep.word || 0) + wordOfMouthFrom(sat) * hard("word");
}

const WOM_FLOOR = 0.25;
const WOM_FROM = 0.40;
const WOM_DELIGHT = 0.85;
function wordOfMouthFrom(sat){
  const span = WOM_DELIGHT - WOM_FROM;
  const delight = span <= 0 ? 1 : clamp01((clamp01(sat) - WOM_FROM) / span);
  return WOM_FLOOR + (1 - WOM_FLOOR) * delight;
}
/* ---------- MORALE ---------- */
/*
 * WHAT IT IS LIKE TO WORK HERE, and it is not a mood ring — it costs money in two directions.
 *
 * Restaurant Empire ties morale to wages and hours, and lets low morale both slow people down
 * and generate complaints of its own. That second half is what makes it a decision rather than
 * a tax: an underpaid dining room is not just cheaper, it is visibly worse to sit in, and the
 * player can SEE which it is because the complaint says so.
 *
 * Two drivers, both things the player actually sets:
 *   - what you pay against what the market pays for that person's skill
 *   - how long the service is
 *
 * It moves slowly, like reputation, because a pay rise does not buy a good week overnight.
 */
const MORALE = { floor:0.15, drift:0.18, longShift:6 };

/* How long the doors are open, across every service. A midnight wrap counts forward. */
function openHours(){
  let h = 0;
  for(const w of (G.windows || [])) h += (w.to > w.from ? w.to - w.from : (24 - w.from) + w.to);
  return h;
}

function marketWage(p){
  return wageLevel() * (p.role === "cook" ? HIRE.cookFloor + p.skill*HIRE.cookPremium
                                           : HIRE.serverFloor + p.skill*HIRE.serverPremium);
}

/* Where this person's morale is heading, given the pay and the hours right now. */
function moraleTarget(p){
  const market = marketWage(p);
  // The owner-chef is not "on a bad wage", they are the owner. Their morale is their own.
  if(G.chefIsYou && p === G.cooks[0]) return 1;

  const paidWell = market <= 0 ? 1 : p.wage / market;               // 1.0 = the going rate

  // Paying the going rate is FINE, not generous -- it lands at 1.0 and nothing above it buys
  // more. Deliberate: the lever is avoiding a bad wage, not bidding for a bonus, so paying
  // over the odds never becomes a mechanical optimum. Underpay 20% and it halves.
  const pay = clamp01((paidWell - 0.55) / 0.45);

  // Long hours cost morale whatever you pay, which is the other half of the opening-hours
  // decision -- until now trading round the clock cost only wages.
  const strain = clamp01((hoursFor(p) - MORALE.longShift) / 6) * 0.35;

  // WORKING SOMEWHERE THAT IS GOING BADLY, which Aaron asked for: morale should come from "pay,
  // performance of the restaurant, or something else". Pay and hours were already here; the place
  // itself was not. A kitchen sending out plates people complain about is a demoralising kitchen
  // whatever it pays, and a room nobody comes to is worse.
  //
  // Read off the guests rather than the books, because that is what the staff see. Neutral at the
  // satisfaction a competent restaurant runs at, so this is a penalty for a bad room rather than a
  // bonus for a good one -- the same shape as the pay term, where the going rate is fine and nothing
  // above it buys more.
  const card = scorecard(14);
  const house = card ? clamp01((0.70 - card.axes.reduce((a,x) => a + x.score*x.weight, 0)) / 0.30) * 0.30 : 0;

  return clamp01(Math.max(MORALE.floor, pay - strain - house + companyMorale(p)));
}

/* WHY it is where it is, named. A number sliding with no cause attached is the thing Binding
   Principle 2 exists to prevent, and "give them a raise" is the wrong move when the problem is that
   the restaurant is failing or the shifts are too long. */
function moraleWhy(p){
  if(G.chefIsYou && p === G.cooks[0]) return { cause:"owner", say:"it is your place" };
  const market = marketWage(p);
  const paidWell = market <= 0 ? 1 : p.wage / market;
  const payGap = clamp01(1 - clamp01((paidWell - 0.55) / 0.45));
  const strain = clamp01((hoursFor(p) - MORALE.longShift) / 6) * 0.35;
  const card = scorecard(14);
  const house = card ? clamp01((0.70 - card.axes.reduce((a,x) => a + x.score*x.weight, 0)) / 0.30) * 0.30 : 0;

  const worst = [
    { cause:"pay",   weight:payGap,
      say:`on $${p.wage.toFixed(2)} against $${market.toFixed(2)} going rate` },
    { cause:"hours", weight:strain,
      say:`${hoursFor(p)}-hour shifts` },
    { cause:"house", weight:house,
      say:`the restaurant is not going well and they can see it` }
  ].sort((a,b) => b.weight - a.weight)[0];

  return worst.weight < 0.08 ? { cause:"fine", say:"nothing much wrong" } : worst;
}

function tickMorale(){
  for(const p of G.cooks.concat(G.servers)){
    // Start where they are heading rather than at a fixed number, so a restaurant that pays
    // properly is not dragged for its first few months by an arbitrary starting value.
    if(p.morale == null) p.morale = moraleTarget(p);
    p.morale = clamp01(p.morale + (moraleTarget(p) - p.morale) * MORALE.drift);
  }
}

function avgMorale(list){
  if(!list || !list.length) return 1;
  let n = 0;
  for(const p of list) n += (p.morale == null ? moraleTarget(p) : p.morale);
  return n / list.length;
}

/* Unhappy people work worse. It only ever DRAGS -- full morale is 1.0, never a bonus above
   what someone can actually do, so this cannot become a way to buy skill with money. */
function moraleFactor(list){ return 0.85 + avgMorale(list) * 0.15; }

/* ---------- COMPLAINTS ---------- */
/*
 * WHAT THE GUEST WOULD ACTUALLY SAY, in their words, ranked by how much it mattered.
 *
 * Satisfaction is one number, and one number cannot be acted on: 0.61 does not tell you
 * whether to hire a cook, drop a price, or replace the chairs. Both Restaurant Empire games
 * put an itemised complaint list in front of the player for exactly this reason, and this
 * project's own notes predicted needing it -- the marketing lie was measured as taking two
 * years to bite, and the recorded fix was "a visible consequence (a complaint, a bad review)
 * rather than a bigger divisor."
 *
 * A complaint fires when a component falls below what that guest expected, and its severity
 * is how far short it fell. Nobody complains about a merely average dinner.
 */
const GRUMBLE = 0.55;          // below this, a component is worth mentioning

function severityOf(score){
  const short = GRUMBLE - score;
  return short >= 0.30 ? 3 : short >= 0.15 ? 2 : 1;
}

function complaintsFrom(ctx){
  const out = [];
  const add = (code, text, score) => out.push({ code, text, severity: severityOf(score) });

  if(ctx.speed < GRUMBLE) add("wait", "the food took too long", ctx.speed);
  // SAID SEPARATELY FROM THE KITCHEN, because they are two different bills. "The food took too long"
  // sent a player to buy an oven; "nobody came near our table" sends them to hire. Collapsing both
  // into speed is what let Aaron run six hundred days being told his kitchen was slow.
  if(ctx.service != null && ctx.service < GRUMBLE)
    add("floor", G.servers.length
          ? "nobody came near our table for ages"
          : "there was nobody working the floor at all", ctx.service);
  if(ctx.value < GRUMBLE) add("price", "dear for what it was", ctx.value);
  if(ctx.room  < GRUMBLE){
    // A tired room and an empty one are different complaints with different fixes -- one is
    // decor, the other is having bought more seats than the street can fill.
    if(ctx.occupancy != null && ctx.occupancy <= ROOM_FEEL.thin)
      add("empty", "the place was half empty — it felt like nobody wanted to be there", ctx.room);
    else
      add("room", "the room is tired", ctx.room);
  }

  // The food line splits, because "the food was poor" is not actionable and the three
  // things underneath it are. Freshness and the claim are separately visible.
  if(ctx.food < GRUMBLE){
    if(ctx.fresh != null && ctx.fresh < 0.75) add("stale", "it did not taste fresh", ctx.food);
    else if(G.campaign && G.campaign.claim === "ingredients") add("claim", "not what the advertising promised", ctx.food);
    else add("food", "the cooking was not up to much", ctx.food);
  }

  // Morale is its own complaint rather than a hidden multiplier, so an underpaid dining room
  // is something the player can SEE rather than infer from a worse score.
  if(ctx.floorMorale != null && ctx.floorMorale < 0.45)
    add("service", "the staff seemed like they would rather be elsewhere", ctx.floorMorale);

  return out;
}

function logComplaints(d, ctx){
  const list = complaintsFrom(ctx);
  if(!list.length) return;

  d.complaints = d.complaints || {};
  for(const c of list){
    const row = d.complaints[c.code] || (d.complaints[c.code] = { text:c.text, count:0, severity:0 });
    row.count++;
    row.severity = Math.max(row.severity, c.severity);
  }

  // A handful of actual tables, kept verbatim, so the player can look at ONE party and see
  // why they were unhappy rather than only reading an aggregate.
  d.tables = d.tables || [];
  if(d.tables.length < 12)
    d.tables.push({ dish: ctx.dish ? ctx.dish.name : "—",
                    wait: Math.round(ctx.wait || 0),
                    said: list.map(c => c.text) });
}

/* Last night's complaints, worst first. */
function complaintsLastNight(){
  const d = G.metrics && G.metrics.length ? G.metrics[G.metrics.length-1] : null;
  if(!d || !d.complaints) return [];
  return Object.keys(d.complaints)
    .map(k => Object.assign({ code:k }, d.complaints[k]))
    .sort((a,b) => (b.severity - a.severity) || (b.count - a.count));
}

function livingOnPastGlory(){ return G.rep.standing > G.rep.ceiling + 0.02; }
function atCeiling(){ return G.rep.standing >= G.rep.ceiling-0.01 && G.rep.standing <= G.rep.ceiling+0.02; }
// What is actually holding the standing down, named the way a dish rating names its
// weakest component. A number that will not move and will not say why is the thing
// Binding Principle 2 exists to prevent.
function repDrag(){
  let c = 0, w = 0;
  for(const d of G.recent){ c += d.covers; w += d.walkouts; }
  if(c + w < 40) return null;

  const rate = w/(c+w);
  if(rate > 0.12)
    return `${Math.round(rate*100)} in every 100 guests leave before they eat — no ingredient fixes that`;
  if(livingOnPastGlory())
    return `falling toward ${Math.round(G.rep.ceiling*100)}, which is what you now source`;
  if(atCeiling() && G.rep.ceiling < 0.80)
    return `capped at ${Math.round(G.rep.ceiling*100)} by what you source`;
  return null;
}
function repVerdict(){
  if(G.rep.meals < 200) return "still finding its feet — too new to have a reputation";
  if(livingOnPastGlory()) return "still trading on a name these ingredients no longer justify";
  if(atCeiling() && G.rep.ceiling < 0.80) return "as well liked as a place serving these ingredients can be";
  if(G.rep.standing >= 0.80) return "people go out of their way to eat here";
  if(G.rep.standing >= 0.65) return "well thought of locally";
  if(G.rep.standing >= 0.45) return "no strong opinion either way";
  if(G.rep.standing >= 0.30) return "word has got round that it is not worth it";
  return "people warn each other off this place";
}

/* ---------- kitchen ---------- */
// Seat-weighted, so re-fitting half the room moves it half way.
// The most any dish could score in this room, however well cooked and priced. Worth
// showing, because a fixed 0.55 room silently capped everything at 4.8 and there was no
// way to find that out from inside the game.
function bestPossibleStars(){
  return (W.food + W.speed + W.value + comfortOf()*W.room) * 5;
}
// A hire is priced off what the CV CLAIMS. What they turn out to be comes out on the pass.
// Everyone needs their own: offers, and the rival's cook going home, pick a person out by it.
function nextStaffId(){ return "st" + (G.staffSeq = (G.staffSeq || 0) + 1); }
function makeStaff(role, forceSkill){
  const better = role === "cook" && perk("chef") ? 0.12 : 0;
  const claim = forceSkill !== undefined ? forceSkill : Math.min(0.98, 0.15 + better + G.rand()*0.8);
  const drift = (G.rand()*2 - 1) * HIRE.scoutingError * hard("scouting");
  const actual = forceSkill !== undefined ? forceSkill : Math.max(0.05, Math.min(1, claim + drift));
  const floor = role==="cook" ? HIRE.cookFloor : HIRE.serverFloor;
  const prem  = role==="cook" ? HIRE.cookPremium : HIRE.serverPremium;
  return {
    id: nextStaffId(),
    name: FIRST[Math.floor(G.rand()*FIRST.length)] + " " + LAST[Math.floor(G.rand()*LAST.length)],
    role, claim, skill: actual, wage: Math.round((floor + claim*prem)*wageLevel()*100)/100
  };
}
function avgSkillRaw(list){ return list.length ? list.reduce((a,b)=>a+b.skill,0)/list.length : 0.5; }

/* WHAT THIS BRIGADE IS ACTUALLY WORTH TONIGHT -- their skill, dragged by how they feel about
   working here. Every caller wants this rather than the raw figure: a resentful kitchen cooks
   worse food and a resentful floor is slower, which is the whole point of tracking morale. */
function avgSkill(list){ return clamp01(avgSkillRaw(list) * moraleFactor(list)); }
/*
 * YOU ARE A CHEF, AND YOU WERE PAYING SOMEBODY ELSE TO COOK.
 *
 * Aaron's run went BUST at day 241 -- sixteen seats, one cook, one server, thirty covers a
 * night, bleeding about $67 a day from the first week. The arithmetic was never survivable:
 * ~$450 of takings against $168 of wages, $120 rent, $77 running costs and $104 of food.
 *
 * A sixteen-seat dinner-only restaurant genuinely cannot carry two full-time salaries. Real
 * ones of that size are owner-operated -- and this game's own design says the player IS a
 * chef, opening one restaurant on a tight budget. Restaurant Empire says it outright in its
 * tutorial: no need to hire a chef when you have got yourself to work the kitchen.
 *
 * So the first cook on the payroll is YOU, and you do not draw a wage. That makes a small
 * opening viable without inventing generous numbers, and it turns hiring your first real cook
 * into a genuine milestone -- the moment you stop being the kitchen and start running one.
 */
// A BAR NEEDS SOMEBODY BEHIND IT. Paid for every open hour once there is alcohol to pour, so a
// quiet restaurant has to weigh the drinks against the person pouring them.
function bartenderWage(){
  const pouring = G.licence && (G.stations.bar || []).length &&
                  RECIPES.some(r => r.licence && G.onMenu.has(r.id));
  return pouring ? marketWage({ role:"server", skill:0.5 }) : 0;
}
function wageBill(){                 // an hour of whoever is on; everyone, outside a service
  const paid = DUTY ? [...cooksOn(), ...serversOn()].filter(p => !(G.chefIsYou && p === G.cooks[0]))
                    : [...G.cooks.slice(G.chefIsYou ? 1 : 0), ...G.servers];
  // A cook you have lent is still yours to pay.
  const lent = G.rival && G.rival.lent && G.rival.lent.site === G.sites[G.active].id ? G.rival.lent.person.wage : 0;
  return paid.reduce((a,b)=>a+hourlyCost(b),0) + lent + bartenderWage();
}
function plateCapacity(){
  const on = cooksOn();
  return on.length ? Math.max(1, Math.floor(on.reduce((a,c)=>a + PLATES_PER_COOK*(0.7+c.skill*0.6)*freshness(c), 0))) : 0;
}
function reads(claim){
  if(claim>=0.85) return "a serious CV — worked somewhere good";
  if(claim>=0.65) return "solid, several years on a line";
  if(claim>=0.45) return "competent, nothing remarkable";
  if(claim>=0.25) return "green, but cheap";
  return "no real experience";
}

/*
 * HOW FULL THE ROOM LOOKS WHEN YOU WALK IN.
 *
 * Aaron's call, and it fixes a one-sided decision. Seats were a pure ratchet: too few cost you
 * covers, too many cost only the price of the chairs, so the only mistake buying tables could
 * make was a slow one. Measured, profit peaked at 30 seats on the nightlife pitch and fell to
 * $164k at 100 -- and nothing in the game ever said why, or that anything was wrong at all.
 *
 * *"Unless we can have customers say something like, this restaurant is so empty, and it
 * impacts their experience?"* -- which is exactly how it works. A dining room with four people
 * in a hundred seats is a bad night out however good the food is, and restaurants really are
 * designed to look busy. So a half-empty room reads as dead, and that lands on the ROOM score
 * where decor already lives.
 *
 * The shape is deliberate. Being quiet is forgiven up to a point -- a new place is quiet
 * because nobody has heard of it yet, and punishing that would be punishing the opening. Past
 * that it bites. A busy room gets a small lift, because a full house genuinely is part of what
 * people come out for, but nothing like the size of the penalty: this is a mistake to be
 * discovered, not a bonus to farm.
 *
 * DELIBERATELY NOT WARNED ABOUT IN ADVANCE (Aaron): "discovering you overbuilt should be part
 * of the game." So there is no Advisor rule telling you the ceiling. The complaint tells you
 * afterwards, in the guests' words, which is the same bargain every other mistake here gets.
 */
/* `deadFeel` is the score a cavernous room earns, and it was 0.55 — EXACTLY GRUMBLE.
   The complaint reads `ctx.room < GRUMBLE` against `comfortOf() * feel`, so with decent chairs
   (comfortOf 1.0) a completely empty room landed on 0.55 and never cleared the bar. "This place
   is dead" could only be said when the FURNITURE was also below par, which is a different
   complaint with a different fix, and it made the emptiness penalty depend on something
   unrelated to it. 0.45 puts a dead room under the bar on its own merits. */
const ROOM_FEEL = { dead:0.20, thin:0.45, buzzing:0.70, lift:0.06, deadFeel:0.45 };
/* How many plates in a hundred have to be called slow before the advice says the kitchen is slow
   rather than small. One night is noise — Aaron's run sat at 16% for six hundred days. */
const SLOW_PASS_SHARE = 0.10;

/*
 * AND AN EMPTY-LOOKING RESTAURANT IS ONE PEOPLE WALK PAST.
 *
 * The room score alone could only ever disappoint the people already inside, and the room is
 * the smallest of the four satisfaction weights on purpose -- so overbuilding cost about $5k a
 * month, which is narration rather than a consequence. The real mechanism is at the door:
 * given two restaurants you have not tried, you pick the busy one. That is how it works, and
 * it is what actually punishes a room bigger than its street.
 *
 * SELF-REINFORCING, SO IT IS CAPPED HARD. Quiet begets quiet begets quiet is a death spiral,
 * and this project has already shipped one of those and had to take it out again. The floor is
 * 0.85: looking dead costs you 15% of your footfall and can never cost more, so a bad patch
 * makes digging out slower and never impossible. The ceiling is small for the same reason a
 * full house only lightly lifts satisfaction -- this is a mistake to discover, not an engine.
 *
 * It reads YESTERDAY's room, because tonight's cannot be known when tonight's arrivals are
 * being decided, and because a passer-by is going on what the place looked like last time.
 */
const DOOR_FEEL = { doorFloor:0.85, doorCeiling:1.05 };

/* ---------- WHAT ELSE A RESTAURANT PAYS FOR ---------- */
/*
 * THE COST SIDE WAS MISSING MOST OF A REAL P&L, and that -- not any single mechanic -- is why
 * doing nothing paid. Measured on the testbed: food 27%, labour 30%, rent 19%, leaving 27% of
 * revenue as profit. A real restaurant keeps 3-6%. The gap is not somewhere clever; it is the
 * dozen ordinary bills nobody puts in a game because none of them is interesting on its own.
 *
 * These are NOT a difficulty dial. Every line here is a real thing a restaurant pays every
 * month, sized against the trade's own figures, and each scales with something the player
 * controls -- so growing badly costs more than growing well, which is the whole point:
 *
 *   card fees      2.6% of takings. Every card payment costs the merchant.
 *   utilities      gas, power, water. Scales with the KITCHEN -- more stations, more burn.
 *   supplies       cleaning, laundry, paper, breakage. Scales with covers served.
 *   admin          insurance, accountancy, licenses, waste collection. Broadly fixed.
 *   payroll tax    on top of every wage, which is why a big brigade costs more than it looks.
 *   upkeep         equipment does not maintain itself. Scales with what you own.
 *
 * Together these come to roughly 12-15% of revenue, which is what the trade actually reports
 * as "other operating costs" and exactly the hole in the books.
 */
const RUNNING = {
  cardFeeShare:   0.026,
  utilityPerUnit: 46,      // per kitchen unit, per month
  suppliesPerCover: 0.55,
  adminBase:      420,     // insurance, accountancy, licenses, waste
  adminPerHead:   38,
  payrollTaxShare: 0.11,
  upkeepShare:    0.008,   // of what the kitchen cost, per month

  // THE ROOM COSTS MONEY TO KEEP, and it did not. Aaron: "I bought as many seats as I could,
  // didn't hire, and we crushed it with one server." He was right, and the reason is that
  // seats and floor space were a ONE-OFF cost and free forever after -- a 2,620 sq ft dining
  // room ran on exactly the same bills as a 900 sq ft one. So the optimal move was to spend
  // every dollar on tables the moment you had it, because dead seats were harmless.
  //
  // They are not harmless. A big room is heated, lit, cleaned and maintained whether anybody
  // sits in it, and the empty half costs the same as the full half. Sized so that the 94
  // unusable seats in his run cost real money every month instead of nothing.
  floorPerSqFt:   0.42,    // heat, light, cleaning, per sq ft per month
  seatUpkeep:     3.10,    // linen, breakage, wear, per seat per month

  // A BUSY ROOM NEEDS MORE THAN COOKS AND SERVERS. 275 covers a night ran on 17% labor because
  // nobody washed up, stood at the door or peeled anything. Hired in by the hour, past a night
  // your own people can manage; not staff to look after, only a bill that follows the crowd.
  // A share of what each of those guests spends, so a cafe is not charged a dining room's bill for them.
  handsAfter:     60,      // covers a night before you need them
  handsShare:     0.14,    // was $2 a cover: a place serving 200 kept 45 cents of every dollar
  crowdAfter:     160,     // past this somebody has to run the door, the second line and the washing-up at once
  crowdShare:     0.26
};

/* Itemised on purpose. A single "overheads" line is a number the player cannot act on, and
   Binding Principle 2 says every outcome traces to a named cause. */
function handsBill(n, sales){ return n <= RUNNING.handsAfter ? 0 : sales / n * ((Math.min(n, RUNNING.crowdAfter) - RUNNING.handsAfter) * RUNNING.handsShare + Math.max(0, n - RUNNING.crowdAfter) * RUNNING.crowdShare); }
function runningCosts(){
  const m = G.metrics.slice(-30);
  const covers  = m.reduce((a,x) => a + (x.covers||0), 0);
  const revenue = m.reduce((a,x) => a + (x.revenue||0), 0);
  const labour  = m.reduce((a,x) => a + (x.labor||0), 0);

  let units = 0, kitchenWorth = 0;
  for(const st in G.stations){
    if(STORAGE_STATIONS_JS[st]) continue;
    for(const u of G.stations[st]){
      units++;
      const e = EQUIPMENT.filter(x => x.id === u.id)[0];
      kitchenWorth += e ? e.cost : 0;
    }
  }

  const lines = [
    ["card fees",   revenue * RUNNING.cardFeeShare],
    ["utilities",   units * RUNNING.utilityPerUnit + G.floorArea * RUNNING.floorPerSqFt],
    ["the room",    G.seats * RUNNING.seatUpkeep],
    ["supplies",    covers * RUNNING.suppliesPerCover],
    ["admin and insurance", RUNNING.adminBase + (G.cooks.length + G.servers.length) * RUNNING.adminPerHead],
    ["dishwashers, hosts and prep", m.reduce((a, x) => a + (x.hands == null ? handsBill(x.covers || 0, x.revenue || 0) : x.hands), 0)],
    ["payroll tax", labour * RUNNING.payrollTaxShare],
    ["upkeep",      kitchenWorth * upkeepTier().share]
  ];
  return { lines: lines, total: lines.reduce((a, l) => a + l[1], 0) };
}

/* WHAT GROWS WITH SUCCESS. An established restaurant kept 30-54% of its takings, so money stopped
   mattering after a year. Neither of these touches a restaurant that is struggling: rent is the
   lease or a share of sales, whichever is more, and tax is only ever owed on a profit. */
const RENT_SHARE = 0.10;               // of the last 30 days' sales, as percentage leases run
/* A busy street's landlord knows what the street is worth. */
const streetTerms = site => ((SITES.find(x => x.id === site.id) || site).share || RENT_SHARE) + streetShare(streetKey(site));
const rentShare = () => G.fixedShare && G.fixedShare.until > G.day ? G.fixedShare.share : Math.max(0.05, streetTerms(G.site) + (G.shareAdd || 0));
const TAX = { rate:0.25, every:90 };   // money spent on the building comes off it; losses carry forward

function monthSales(){ return G.metrics.slice(-30).reduce((a, x) => a + (x.revenue || 0), 0); }
function rentNow(){ return rentDue(monthSales()); }

/* What a site has made since the taxman last looked. A site with no mark yet is an older save's:
   it starts from today, so nobody is billed for years they already spent. */
function siteNet(s){ const l = s.ledger; return l.revenue - l.food - l.labor - l.rent - (l.running || 0) - (l.capex || 0); }
function untaxed(s){ return s.taxedTo == null ? 0 : siteNet(s) - s.taxedTo; }
function countForTax(s){ G.tax.base += untaxed(s); s.taxedTo = siteNet(s); }
/* What would be due if the quarter ended tonight. */
function taxOwed(){ return Math.round(Math.max(0, G.tax.base + G.sites.reduce((a, s) => a + untaxed(s), 0)) * TAX.rate); }
function taxDay(){ return (Math.floor(G.day / TAX.every) + 1) * TAX.every; }
function payTax(){
  for(const s of G.sites) countForTax(s);
  const due = taxOwed();
  if(due <= 0) return;                 // a loss stays in the base and comes off the next one
  G.tax.base = 0;
  bankIt("tax", -due); G.tax.paid += due;
  say("money", `Tax for the quarter — ${formatMoney(due)} out, ${Math.round(TAX.rate*100)}% of what you cleared. Cash now ${formatMoney(G.cash)}.`);
}

function howFullWeLooked(){
  if(G.lookedFull == null) return null;        // no trading yet: judged on nothing
  return G.lookedFull;
}

/* What last night's room does to tonight's footfall. Clamped at both ends. */
function doorAppeal(){
  const looked = howFullWeLooked();
  if(looked === null) return 1;
  const feel = roomFeel(looked);               // 0.55 dead .. 1.06 buzzing
  const scaled = 1 + (feel - 1) * 0.55;        // damped: the room is a nudge at the door
  return Math.max(DOOR_FEEL.doorFloor, Math.min(DOOR_FEEL.doorCeiling, scaled));
}

function roomFeel(occupancy){
  const o = occupancy < 0 ? 0 : occupancy > 1 ? 1 : occupancy;
  if(o >= ROOM_FEEL.buzzing) return 1 + ROOM_FEEL.lift;          // a full house is part of it
  if(o >= ROOM_FEEL.thin)    return 1;                            // normal, nobody notices
  if(o <= ROOM_FEEL.dead)    return ROOM_FEEL.deadFeel;           // cavernous, and it shows
  // Between dead and thin it slides, so there is no cliff to fall off.
  return ROOM_FEEL.deadFeel +
         (1 - ROOM_FEEL.deadFeel) * ((o - ROOM_FEEL.dead) / (ROOM_FEEL.thin - ROOM_FEEL.dead));
}

/* A ROOM GETS TIRED. Aaron: "if years progress styles change and things can become outdated".
 *
 * Deliberately AGEING rather than fashion. Rotating style eras, with the right look for the year and
 * your concept judged against it, is a whole system and it punishes the player for something they
 * cannot read off the screen. A room that simply wears out gives the same "this place is dated"
 * feeling, costs about thirty lines, and is legible: the Vibes score goes down and the advisor says
 * when it was last done.
 *
 * It also fixes something that was plainly wrong. Fittings could only ever be ADDED -- the sixteen
 * cheap chairs you opened with dragged the average down for the rest of the game, and at thirty-six
 * seats they were still pulling it to 0.80 with no way to rip them out. Refurbishing is the lever
 * that should always have existed; ageing is what makes you reach for it more than once.
 *
 * And it gives "keep playing after five stars" something to mean, since ★5 wants three rooms at 4.0
 * on every axis and a room at 4.0 does not stay there by itself.
 */
// Three years, not six: at six a whole two-year game ended before anybody noticed the chairs.
const FIT_AGE = { years:3, keeps:0.70 };
function fittingAge(f){
  // Missing date means it predates this and is treated as opening-day stock.
  return Math.max(0, G.day - (f.installedOn || 0));
}
function fittingComfort(f){
  const span = FIT_AGE.years * 360;
  const worn = span <= 0 ? 1 : Math.min(1, fittingAge(f)/span);
  return f.comfort * (1 - (1 - FIT_AGE.keeps)*worn);
}
function comfortOf(){
  if(!G.fittings.length) return 0.5;
  let seats = 0, w = 0;
  for(const f of G.fittings){ seats += f.seats; w += f.seats*fittingComfort(f); }
  return seats ? clamp01(w/seats + touchRoom()) : 0.5;
}
/* The oldest block, in years, for the advice and the Build tab. */
function roomAgeYears(){
  if(!G.fittings.length) return 0;
  return Math.max(...G.fittings.map(f => fittingAge(f))) / 360;
}
/* What refitting every seat to a given tier would cost, and what it would buy. */
function refurbishQuote(tier){
  const f = FURNITURE.filter(x => x.id === tier)[0];
  if(!f) return null;
  const seats = G.fittings.reduce((a,x) => a + x.seats, 0);
  const was = comfortOf();
  const willBe = f.comfort;          // everything brand new at that tier
  return { tier:f, seats, cost: f.perSeat*seats, was, willBe, gain: willBe - was };
}
function refurbish(tier){
  const q = refurbishQuote(tier);
  if(!q || G.cash < q.cost || !q.seats) return false;
  bankIt("furniture", -q.cost);
  // One block, all new, all today -- so the whole room ages together from here.
  G.fittings = [{ seats:q.seats, comfort:q.tier.comfort, installedOn:G.day }];
  didThat(`Refitted the whole room — ${q.tier.name.toLowerCase()}, ` +
          `${q.seats} seats, $${Math.round(q.cost).toLocaleString()}.`);
  return true;
}
function stationUnits(id){ return (G.stations[id]||[]).length; }
/* PLATE SLOTS ON A STATION, not boxes. A deck oven HOLDS three pizzas; counting it as one unit
   understates the station by its holds factor.
   Shared deliberately. This arithmetic existed THREE times -- freeAt (correct), passLimit (wrong)
   and kitchenThroughput (wrong) -- and the two wrong copies are why the advisor believed the pass
   allowed 10.8 covers an hour while the kitchen was sending 21.0. Fixing passLimit alone then made
   the forecast and the Build tab contradict each other on which half was the bottleneck, because
   they were reading different copies of the same idea. One function now. */
function plateSlotsOn(id){
  const units = G.stations[id] || [];
  return units.reduce((a,u) => a + (u.holds || 1), 0) || units.length;
}
function modelUnits(equipId){
  let n = 0;
  for(const s in G.stations) for(const u of G.stations[s]) if(u.id===equipId) n++;
  return n;
}
/* ==========================================================================================
 * EQUIPMENT WEARS OUT, AND YOU DECIDE HOW HARD.
 *
 * Aaron: "maybe the fridges and stuff hold less or break more often and you need to get them fixed?"
 * Hold-less already existed (250/600/3000 across the fridge range); breaking is what was missing, and
 * the reason to add it is that buying cheap was a PURE one-time saving -- a second-hand oven cost
 * $1,600 once and nothing ever again, so there was no reason beyond speed to spend $9,000.
 *
 * CAUSED, NOT RANDOM, which is this project's rule for every event: condition is derived from how
 * old the unit is and how well you maintain the kitchen, so a new hearth never breaks and a
 * five-year-old second-hand deck on a patch-it-when-it-dies budget breaks regularly. The chance is
 * zero above half condition -- a breakdown is always the consequence of a visible state, never
 * weather.
 *
 * The upkeep line in the running costs was already being charged (0.8% of the kitchen, monthly) --
 * invisible and uninfluenceable. It is now a BUDGET with three settings, which is the decision at
 * the other end of the one you make in the shop.
 *
 * Repair fixes the breakdown, not the age: condition keeps falling, and the way to reset it is to
 * REPLACE the unit, which is what sellEquip-and-buy is for. Running old kit on a patch budget is a
 * legitimate way to run a cheap restaurant; it just stops being free.
 * ========================================================================================== */
const UPKEEP_TIERS = {
  patch:    { share:0.004, wear:1.35, label:"Patch it when it breaks" },
  standard: { share:0.008, wear:1.00, label:"Regular servicing" },
  // Also fixes what breaks the same morning, so a group of restaurants is not a round of repair calls.
  planned:  { share:0.016, wear:0.65, sameDay:true, label:"Planned maintenance" }
};
// PER YEAR WAS 0.12, which meant nothing could break for four years and the maintenance budget was a
// setting with no consequence. Now ordinary servicing gives about twenty months before the first
// breakdowns, patching about fifteen, planned maintenance about thirty.
const WEAR = { perYear:0.30, warnBelow:0.58, breakBelow:0.5, breakRate:0.15, repairShare:0.20, repairMin:150 };

function upkeepTier(){ return UPKEEP_TIERS[G.upkeepTier] || UPKEEP_TIERS.standard; }
function unitCondition(u){
  const years = Math.max(0, G.day - (u.fitted || 0)) / 360;
  return Math.max(0.15, 1 - years * WEAR.perYear * upkeepTier().wear);
}
function downUnits(){
  const out = [];
  for(const st in G.stations){
    if(STORAGE_STATIONS_JS[st]) continue;
    for(const u of G.stations[st]) if(u.down) out.push({ st, u });
  }
  return out;
}
function repairCostOf(u){
  const model = EQUIPMENT.filter(e => e.id === u.id)[0];
  return Math.max(WEAR.repairMin, Math.round((model ? model.cost : 1000) * WEAR.repairShare));
}
function repairAll(){
  let paid = 0;
  for(const d of downUnits()){ paid += repairCostOf(d.u); d.u.down = false; }
  if(paid > 0){
    bankIt("repairs", -paid);
    didThat(`The engineer came out — $${paid.toLocaleString()}, everything working again.`);
  }
  return paid;
}

/* HOW GOOD THE MACHINE IS, as distinct from how fast it is.
 *
 * Aaron: "your equipment maybe should have a slight factor into quality, especially things like
 * coffee? maybe the time is a big enough punishment?" The measurement answered his own question. Food
 * is 42% of the verdict and speed 22%, and nothing about equipment could touch the heavier half --
 * so the most expensive thing a player buys could not affect the thing guests care most about.
 *
 * Coffee is the sharpest case and the reason to do it at all. A flat white is three minutes of prep
 * and a wine is one, so speed is nearly meaningless to a drink: an $11,000 La Marzocco and a $900
 * batch brewer were IDENTICAL in the model. For a nine-minute pizza time is almost punishment
 * enough; for a one-minute pour it is no punishment at all.
 *
 * Only where the machine changes the product. Storage carries no craft figure -- a fridge keeps food
 * FRESH, and freshness is already modelled separately, so giving it a quality term would be counting
 * the same thing twice.
 *
 * Reads the BEST unit on the station, because you would use the good machine for the dish that needs
 * it. Modest on purpose: the spread is about 10%, against a supplier tier step of rather more, so
 * equipment still competes with seats and staff rather than dominating them. */
function stationCraft(st){
  const units = G.stations[st] || [];
  let best = 1;
  for(const u of units){
    if(u.down) continue;                       // the good machine being broken is the point of it
    const model = EQUIPMENT.filter(e => e.id === u.id)[0];
    const c = model && model.craft ? model.craft : 1;
    if(c > best) best = c;
  }
  return best;
}

function stationSpeed(id){
  const u = G.stations[id]||[];
  if(!u.length) return 1;
  // A broken machine LIMPS rather than dies -- it still holds its slots but works at half pace, so
  // the night degrades loudly instead of a station silently vanishing and 86'ing half the card.
  return u.reduce((a,b)=>a + (b.down ? b.speed*0.5 : b.speed),0)/u.length;
}
function usedArea(){
  let a = G.seatSpend;
  for(const s in G.stations) for(const u of G.stations[s]) a += u.foot;
  return a;
}
function freeArea(){ return G.floorArea - usedArea(); }
/* SEATS ARE PEOPLE, NOT TABLES, and reading it the other way costs you the whole game.
   Aaron: *"we only have like 12 tables in there and can't keep up with it, but I guess each
   table has like 4 seats or something?"* He had TWELVE SEATS — about three tables — and had
   been playing as though he had twelve tables and roughly fifty covers. Every capacity readout
   was correct and every one of them was being read as four times its real size.
   The model counts covers because parties are counted in people; the LABEL has to say so. */
const SEATS_PER_TABLE = 4;
function tablesFrom(seats){ return Math.max(1, Math.round(seats / SEATS_PER_TABLE)); }
function seatsAndTables(seats){
  const tables = tablesFrom(seats);
  return `${seats} seat${seats===1?"":"s"} — about ${tables} table${tables===1?"":"s"} of ${SEATS_PER_TABLE}`;
}

function servableSeats(){ const on = serversOn(); return Math.min(G.seats, Math.floor(on.reduce((a, p) => a + freshness(p), 0) * SEATS_PER_SERVER * (0.7+avgSkill(on)*0.6))); }
/* A FRIDGE IS NOT A COOKING STATION. This counted every station including cold and dry
   storage, so Aaron's one oven and one prep bench read as "Kitchen units 4". Same bug as
   balanceNote's, fixed there and missed here — which is the third time a partial fix has
   shipped this session. When a wrong helper is found, grep for every caller. */
const STORAGE_STATIONS = { "cold-storage":1, "dry-storage":1 };
function kitchenCapacity(){
  let units = 0;
  for(const s in G.stations) if(!STORAGE_STATIONS[s]) units += G.stations[s].length;
  return { units, cookCapacity: plateCapacity() };
}

/* ---------- the day ---------- */

function isOpenAt(h){
  return G.windows.some(w => w.to > w.from ? (h>=w.from && h<w.to) : (h>=w.from || h<w.to));
}
// Food only. Drinks are chosen separately and IN ADDITION — a drinks list that competed for
// the same order would cannibalise the kitchen rather than lift the check.
function menuFor(dp){
  return RECIPES.filter(r =>
    G.onMenu.has(r.id) && r.cat !== "drink" &&
    // 86'd FOR TONIGHT ONLY. The one decision a chef actually makes mid-service: this is nearly
    // gone, or it is drowning the pass, so it comes off the board until tomorrow. Filtered here
    // because menuFor is the single gate every order passes through, and cleared by finishService
    // so it can never leak into another night.
    !(G.pulledTonight || []).includes(r.id) &&
    (r.dayparts.length===0 || r.dayparts.includes(dp)) &&
    stationUnits(r.station) > 0 &&
    canCook(r));
}

/* WHAT THE CARD IS, ignoring whether the pantry happens to be full right now. `menuFor` filters
   on `canCook`, which is right for service and wrong for a capacity question: being out of
   tomatoes this morning does not change what your kitchen is capable of, and it made the Build
   tab announce "no kitchen at all" mid-restock. Capacity is structural; stock is a separate
   problem with a separate readout. */
function cardFor(dp){
  return RECIPES.filter(r =>
    G.onMenu.has(r.id) && r.cat !== "drink" &&
    (r.dayparts.length===0 || r.dayparts.includes(dp)) &&
    stationUnits(r.station) > 0);
}

/* A DISH ON THE CARD THAT THE KITCHEN CANNOT COOK, which until now was dropped in silence.
 *
 * Aaron ran 6,064 days with a Grilled Sea Bass on his card at $35. It needs a grill; he had two
 * ovens and a garde-manger. `menuFor` filters on `stationUnits(r.station) > 0`, so it was never
 * once ordered — while still appearing in the header's menu line, still carrying a price, still
 * getting repriced along with everything else when he moved the whole card to 1.42x. His average
 * check was $11 on a menu with a $35 main and nothing said why.
 *
 * The eighth instance of the same shape: a thing present on the side that DISPLAYS it and absent
 * on the side that DECIDES. So this is the counterpart of what menuFor drops, and it exists to be
 * shown — on the dish row and in the advice — rather than inferred from a check average.
 */
function unsellable(dp){
  return RECIPES.filter(r =>
    G.onMenu.has(r.id) &&
    (r.dayparts.length===0 || r.dayparts.includes(dp || "dinner")) &&
    stationUnits(r.station) === 0 &&
    !(r.cat === "drink" && r.licence && !G.licence));   // no licence is its own separate complaint
}

/* A DISH THAT NEVER SELLS, WHATEVER IS STOPPING IT.
 *
 * `unsellable` above catches one cause — no station — and the cause-by-cause approach was already
 * proving too narrow before it shipped. Within the hour a THIRD instance turned up: the cold store
 * was full, so stocking the sea bass silently put in zero units, and the dish dropped off the menu
 * exactly as invisibly as it had with no grill. The missing-station version would have said nothing.
 *
 * So the detector is the SYMPTOM, not the cause. Any dish on the card that has not sold a single
 * plate in two weeks of real trading is wrong, and it does not matter whether that is a missing
 * station, a full fridge, a supplier who does not carry it, a licence you never bought, a price
 * nobody will pay, or the fourth cause nobody has thought of yet. One rule catches the class.
 *
 * `G.dishHistory` already keeps ninety days of daily sales per dish for the menu graphs, so this
 * costs nothing to ask.
 */
const DEAD_DISH_DAYS = 14;
const DEAD_DISH_MIN_COVERS = 4;      // a quiet two weeks is not evidence; a shut one certainly isn't
function deadOnTheCard(dp){
  const recent = G.metrics.slice(-DEAD_DISH_DAYS);
  if(recent.length < DEAD_DISH_DAYS) return [];
  // JUDGED ONLY ON A RESTAURANT THAT WAS OPEN. Aaron's run had stretches of 50+ shut days after a
  // server walked; without this the advice would wake up and accuse the entire card of not selling.
  const traded = recent.reduce((a,x) => a + x.covers, 0);
  if(traded < DEAD_DISH_DAYS * DEAD_DISH_MIN_COVERS) return [];

  return RECIPES.filter(r => {
    if(!G.onMenu.has(r.id)) return false;
    if(r.dayparts.length && !r.dayparts.includes(dp || "dinner")) return false;
    const line = G.dishHistory[r.id] || [];
    if(G.decisions.some(d => d.dish === r.id && /^put /.test(d.what) && G.day - d.day < DEAD_DISH_DAYS)) return false;      // it has not had its two weeks yet
    return line.slice(-DEAD_DISH_DAYS).reduce((a,b) => a + b, 0) === 0;
  });
}

/* WHY it never sells, named as a thing you can act on. Checked in the order that one cause masks
   another: with no station the stock question is irrelevant, and with no stock the price question is.
   The last branch is the honest "nothing is broken, nobody wants it" — which is a menu decision
   rather than a fault, and has to read differently or the advice cries wolf on a genuine Dog. */
function whyDead(r){
  if(r.cat === "drink" && r.licence && !G.licence)
    return { kind:"licence", say:`you have no liquor license, and it cannot be served without one` };

  if(stationUnits(r.station) === 0)
    return { kind:"station", say:`there is no ${r.station} in this kitchen to cook it on`, station:r.station };

  const short = Object.keys(r.ing).filter(k => stockOf(k) < r.ing[k]);
  if(short.length){
    // A full store is a different problem from an empty one: one is a fridge to buy, the other is an
    // order to place. READ FROM THE RECORD rather than from roomFor() now -- the order was cut short
    // two weeks ago when the store was full, and by the time anyone asks the store has drained and
    // reports plenty of space, which had this confidently blaming the supplier for a fridge problem.
    const nowhere = short.filter(k => (G.shortOfRoom[k] || -999) >= G.day - DEAD_DISH_DAYS);
    return nowhere.length
      ? { kind:"storage", say:`there is nowhere to keep the ${nowhere.join(" or ")} — the store filled up, ` +
                              `so the order for it quietly bought nothing`, missing:nowhere }
      : { kind:"stock", say:`you have run out of ${short.join(" and ")} and the standing order is not ` +
                            `replacing it`, missing:short };
  }

  return { kind:"unwanted", say:`nothing is stopping it — this crowd simply does not choose it at ` +
                                `$${G.prices[r.id].toFixed(2)}` };
}

function drinksFor(dp){
  return RECIPES.filter(r =>
    G.onMenu.has(r.id) && r.cat === "drink" &&
    (!r.licence || G.licence) &&
    (r.dayparts.length===0 || r.dayparts.includes(dp)) &&
    stationUnits(r.station) > 0 &&
    canCook(r));
}

/* Who drinks, and when. Not a flat rate — a bar crowd at one in the morning is a different
   business from a family at Sunday lunch, which is what makes hours and concept pull on
   each other. */
function drinkChance(arch, dp){
  const base = arch==="RomanticCouple" ? 0.70
             : arch==="Influencer"     ? 0.65
             : arch==="BusinessLuncher"? 0.30
             : arch==="Family"         ? 0.25 : 0.45;
  if(dp==="latenight") return Math.min(0.95, base + 0.25);
  if(dp==="dinner")    return base;
  if(dp==="breakfast") return base * 0.15;
  return base * 0.6;
}

/* WHICH ONE, AND WHETHER AT THAT PRICE. It used to be any drink at random, so the dearest bottle sold as
   often as the house wine and putting its price up cost nothing. */
function drinkWeights(bar, arch, dp){
  const a = ARCHETYPES[arch], purse = (dp === "dinner" || dp === "latenight" ? a.ph : a.pl) * 0.45;
  return bar.map(r => Math.exp(-G.prices[r.id] / purse));
}
const stillBuys = (r, arch) => Math.min(1, Math.pow(G.prices[r.id] / designedPrice(r), -2 * ARCHETYPES[arch].sens));
function pickDrink(bar, arch, dp){
  const weights = drinkWeights(bar, arch, dp);
  let roll = G.rand() * weights.reduce((x, y) => x + y, 0), i = 0;
  while(i < bar.length - 1 && (roll -= weights[i]) > 0) i++;
  return G.rand() < stillBuys(bar[i], arch) ? bar[i] : null;
}

/* =========================================================================
   Forecast, commit, autopsy

   Every number here used to be discovered by advancing time and reading what happened. The
   player never committed to a belief, so was never WRONG in a way that taught them anything —
   which is the difference between operating a restaurant and watching one.

   This is a PROJECTION, not a prediction: it takes the expected value of every roll and the
   hard capacity ceilings. The gap between it and the night is the information.
   ========================================================================= */

const PRACTICAL_CAPACITY = 0.90;   // clumping only; abandoned plates no longer burn the pass (see Tuning.cs)

/* KNOWN LIMIT, measured and left standing rather than tuned away. This forecast is a faithful
   port of the C# one, which lands within 12% of the C# service. Against the BROWSER service it
   is 18% out at the median and 66% at the worst, and it over-predicts whenever the kitchen is
   the binding constraint — a one-oven room forecast at 25 covers seats exactly 25 and serves
   10, because the pass loses people AFTER they have sat down.
   The ceiling is right; what is missing is walkouts. Modelling them as a function of hourly
   load was tried and made the seat-bound cases worse, which is a sign the two services differ
   in more than one place. That is a real divergence between the two implementations, now
   visible for the first time because the browser build can be run headlessly. It is worth
   fixing properly rather than absorbing into a fudge factor. */

const AVG_PARTY = 2.55;            // 1/2/3/4/5-7 at 15/45/20/15/5 percent
/*
 * HOW LONG A TABLE IS ACTUALLY HELD — and 45 minutes was a lunch, not a dinner.
 *
 * Aaron: "think about how many people you can actually serve with 16 seats over 5 hours...
 * an oven wouldn't really change that." He is right, and the arithmetic is damning. At 45
 * minutes a seat turns 6.7 times in a five-hour service, so sixteen seats could seat 107
 * people a night. His run served 73-95 -- between four and six sittings per seat, every
 * night, with no gaps. No restaurant does that at dinner.
 *
 * A real neighbourhood dinner holds a table 75-90 minutes. That halves the covers a small
 * room can produce, which is where the whole margin problem has been hiding: revenue was
 * roughly double what the room could physically make, against a cost base that did not move.
 * It is also why an oven appeared to matter in a sixteen-seat restaurant -- with an honest
 * dwell the ROOM binds first and the kitchen is nowhere near the limit, exactly as he says.
 *
 * By daypart, because it is genuinely different: people eat lunch quickly and linger over
 * dinner. That also gives the opening-hours decision a second dimension -- a lunch service
 * turns its room nearly twice as often as a dinner one.
 *
 * THE 45 EXISTED TWICE. This constant fed every readout, while the service loop had its own
 * hardcoded 45 in `seatsBusy.push(m + 45 + longest)`. Changing one would have moved the
 * advice and not the game.
 */
// Named uniquely on purpose: the drift guard matches `name: value` anywhere in the file, and
// a bare `breakfast:` also appears in DAYPART_ORDER, which it happily matched instead.
/* ---------- WHO YOU ARE ---------- */
/*
 * WHAT KIND OF CHEF YOU ARE, chosen before anything else (Aaron).
 *
 * The first cook on the payroll is you and draws no wage, so YOUR skill is the kitchen for the
 * whole opening -- which makes "what sort of chef am I" the first decision that actually
 * changes the game rather than a name on a save file. It also answers a question the design
 * had left dangling: when do you hire a chef? A cook who can already cook delays it for
 * months. Somebody who raised the money and can barely hold a pan needs one immediately, and
 * has the cash to pay for one.
 *
 * The trade is money against skill, and it is deliberately not balanced to be equal -- the
 * point is that they play differently, not that they score the same. Skill reaches the plate,
 * the mistake rate and the pass; money reaches seats and equipment.
 */
const CHEFS = [
  // `fame` is how many people have heard of YOU before you have cooked anybody a dinner -- which is
  // what makes the archetype choice matter beyond its starting cash. A master chef opens to a queue
  // of people who know the name; a line cook opens to an empty street.
  { id:"cook", name:"Line cook made good",
    blurb:"You came up through other people's kitchens. You can cook, and you saved what you could.",
    cash:30000, skill:0.55, fame:0.02 },
  { id:"master", name:"Master chef",
    blurb:"You are the best cook you know, and you have spent every penny getting there. The food will be right from the first night; the room will have to wait.",
    cash:23000, skill:0.88, fame:0.14 },
  { id:"restaurateur", name:"Restaurateur",
    blurb:"You raised the money and you know the business. You can barely hold a pan — hiring a real cook is not optional, it is the plan.",
    cash:39000, skill:0.28, fame:0.07 }
];
/* Other files may know more people to be (inherited.js). */
const chefStart = [];
function chefById(id){ for(const find of chefStart){ const c = find(id); if(c) return c; } return CHEFS.filter(c => c.id === id)[0] || CHEFS[0]; }

/* WHO YOU ARE IS NOT PART OF A RESTAURANT. It survives selling one and opening another, and
   `newGame` needs it before any game object exists, so it lives out here. */
let chosenChef = "cook";
// What you spend getting people to know you exist BEFORE the doors open. Aaron: "maybe you can put
// marketing money behind them before they open to increase buzz."
let LAUNCH_SPEND = 0;
const LAUNCHES = [
  { spend:0,     label:"Open quietly",            note:"Nobody knows yet. Word of mouth is all you get." },
  { spend:3000,  label:"Local press and leaflets", note:"The neighborhood will have heard of you." },
  { spend:9000,  label:"A proper launch",          note:"A full street, a guest list and some noise." }
];
let chosenName = "";
let chosenHouse = "";

const DWELL_BREAKFAST = 40;
const DWELL_LUNCH = 55;
const DWELL_DINNER = 90;
const DWELL_LATENIGHT = 70;
const DWELL_BY_DAYPART = { breakfast:DWELL_BREAKFAST, lunch:DWELL_LUNCH,
                           dinner:DWELL_DINNER, latenight:DWELL_LATENIGHT };
function dwellFor(dp){ return DWELL_BY_DAYPART[dp] || 75; }

/* The dwell of the service currently being kept — what the readouts should quote. */
function dwellNow(){
  return dwellFor(daypartAt(G.windows && G.windows[0] ? G.windows[0].from : 19));
}

/* Plates the kitchen can send in a stretch of minutes, governed by the TIGHTEST STATION.
   Counting cooks alone was the engine forecast's biggest error — three oven units cooking two
   of three dishes is a far harder limit than four cooks. */
/* WHAT IS ACTUALLY LIMITING THE PASS — a station, or the people working it?
 *
 * These are different problems with opposite fixes and the game used to answer only the first.
 * `busiestStation()` always names a station and always offers another one of them, so Aaron
 * bought SEVEN pieces of equipment across seventeen days while walkouts never fell below 23 a
 * night — because his brigade was the constraint the whole time and no amount of oven fixes a
 * shortage of cooks. The forecast already got this right; the interrupt did not, and the
 * interrupt is the one with a button on it.
 */
function passLimit(dp){
  const on = cardFor(dp || "dinner");
  if(!on.length) return null;

  const cl = complexityLoad();
  const byStation = {};
  on.forEach(r => (byStation[r.station] = byStation[r.station] || []).push(r));

  // PLATE SLOTS, NOT BOXES -- the same distinction freeAt was corrected for and this never was.
  //
  // A deck oven HOLDS three pizzas; counting it as one unit understated every station by its holds
  // factor. Measured: the advisor believed the pass allowed 10.8 covers an hour while the kitchen
  // was actually sending 21.0, understated 1.9x, and it reported `units: 1` for an oven working
  // three plates at a time.
  //
  // That one number is why the kitchen looked permanently short. [kitchen] fired at one, two, three
  // AND four cooks on a restaurant whose covers plateaued at three, and the advised run bought seven
  // ovens -- the advice was answering a shortage that did not exist. Aaron spotted the symptom from
  // the outside: "we need to make sure that we don't end up with like 10 chefs."
  let tightest = Infinity, worstStation = null, worstUnits = 0, worstDishes = 0;
  for(const st in byStation){
    const units = stationUnits(st);
    if(!units) continue;
    const slots = plateSlotsOn(st);
    const sp = stationSpeed(st), list = byStation[st];
    const avgMin = list.reduce((a,r)=>a + Math.max(1, Math.round(r.prep*cl/sp)), 0) / list.length;
    const share = list.length / on.length;
    const allows = (60/avgMin) * slots / share;
    if(allows < tightest){ tightest = allows; worstStation = st; worstUnits = units; worstDishes = list.length; }
  }

  const avgPrep = on.reduce((a,r)=>a + r.prep*cl, 0) / on.length;
  const byBrigade = avgPrep > 0 ? (60/avgPrep) * plateCapacity() : 0;

  // `allows` is what a reader should QUOTE — theoretical throughput with the queueing haircut
  // already applied, because guests arrive in clumps and a pass never runs flat out. The
  // interrupt was printing the raw figure while the Build tab printed the adjusted one, so the
  // same cook was described as doing 19 covers an hour in one place and 14 in another. If two
  // readers can disagree by forgetting a multiplier, the multiplier belongs behind the door.
  return byBrigade < tightest
    ? { kind:"brigade", allows: byBrigade * PRACTICAL_CAPACITY, raw: byBrigade,
        cooks: G.cooks.length, skill: avgSkill(G.cooks) }
    : { kind:"station", allows: tightest * PRACTICAL_CAPACITY, raw: tightest,
        station: worstStation, units: worstUnits, dishes: worstDishes };
}

function kitchenThroughput(minutes, dp, plan){
  const on = cardFor(dp);
  if(!on.length) return 0;
  const cl = complexityLoad();
  const byStation = {};
  for(const r of on){
    (byStation[r.station] = byStation[r.station] || []).push(r);
  }
  let tightest = Infinity;
  for(const st in byStation){
    const units = stationUnits(st);
    if(!units) continue;
    const sp = stationSpeed(st);
    const list = byStation[st];
    const avgMin = list.reduce((a,r)=>a + Math.max(1, Math.round(r.prep*cl/sp)), 0) / list.length;
    const share = list.length / on.length;
    const here = (minutes / avgMin) * plateSlotsOn(st);
    tightest = Math.min(tightest, here / share);
  }
  if(!isFinite(tightest)) return 0;

  // With a floor plan a cook also carries the plate, and is not free until it is down.
  const avgPrep = on.reduce((a,r)=>a + r.prep*cl + (plan ? carryMinutes(plan, r.station) : 0), 0) / on.length;
  const byBrigade = avgPrep > 0 ? (minutes / avgPrep) * plateCapacity() : 0;
  return Math.min(tightest, byBrigade);
}

/* Worked HOUR BY HOUR, and that is the whole accuracy of it: a restaurant cannot bank a quiet
   six o'clock and spend it at eight. The peak is where a kitchen jams and people leave. */
/* How long dinner takes to reach a table when nothing is queueing: the walk over, the cooking, the
   carrying and the walk back. In most rooms it is well inside anybody's patience and this changes nothing.
   In a long thin room, or with the fridge at the far end, it is most of the reason people leave. */
function quietWait(dp, plan, busy){
  const on = cardFor(dp);
  if(!on.length) return 0;
  const cl = complexityLoad(), carry = r => plan ? carryMinutes(plan, r.station) : 0;
  const cook = on.reduce((a,r) => a + Math.max(1, Math.round(r.prep*cl/stationSpeed(r.station))), 0) / on.length;
  const fetch = on.reduce((a,r) => a + carry(r), 0) / on.length;      // walked once a plate, whoever else is waiting
  // A table of two or three does not fit on one cook's stove at once, and a busy hour has somebody ahead of you.
  const rounds = AVG_PARTY / Math.max(1, plateCapacity());
  return (plan ? plan.walk : 0) + fetch + cook * (0.8 + 0.8 * rounds + 0.6 * Math.min(1, busy));
}
const carryWorst = plan => Math.max(0, ...cardFor(null).map(r => carryMinutes(plan, r.station)));
// The host quotes a little under, and somebody at the table is served before the last plate lands.
const patientEnough = (a, wait) => Math.max(0, Math.min(1, (ARCHETYPES[a].ph + hard("patience") - wait * 0.88) / (ARCHETYPES[a].ph - ARCHETYPES[a].pl)));

/* An ordinary night, or tonight as the week has it. Advice is about ordinary nights; the card on the wall is about this one. */
function forecastDay(tonight){
  const rush = tonight ? dayRush() : 1;
  let openMinutes = 0, demand = 0, covers = 0, seatCeil = 0, kitchenCeil = 0;
  let lostSeats = 0, lostKitchen = 0, wages = 0, revenue = 0, food = 0;
  const spend = {};                                // what a guest spends does not change inside a service

  const pos = pricePosition();
  const plan = G.floor ? floorOutlook() : null;
  let unseatable = 0, impatient = 0, slowest = 0;
  const grade = ingredientQuality();

  for(let h=0; h<24; h++){
    if(!isOpenAt(h)) continue;
    openMinutes += 60;
    const dp = daypartAt(h);

    const pull = doorPull(dp);                       // constant across the hour
    let parties = 0;
    const now = passing(h);
    for(let m=0; m<60; m++){
      const base = now + (passing(h+1) - now)*(m/60);
      parties += Math.min(1, base * pull * rush / 60);
    }

    // Share of the crowd that would come at these prices, weighted the way arrivals are.
    const pool = likelyAt(dp, G.site.id);
    let gate = 1;
    const crowd = [];
    if(pool.length){
      let wSum = 0, gSum = 0;
      for(const a of pool){
        const w = G.onMenu.size ? menuAppealTo(a) : 1;
        const sens = ARCHETYPES[a].sens / nameTolerance(), card = cardFor(dp);
        // Those who set off, less those who read the menu at the door and think better of it.
        const value = card.length ? card.reduce((t,r) => t + scoreValue(markup(r), sens, grade, G.rep.standing), 0) / card.length : 1;
        const comes = wouldConsider(sens, pos) * (1 - walkAwayChance(value) * (MENU_AT_DOOR[G.site.id] || 0.5)) * w;
        gSum += comes; wSum += w; crowd.push([a, comes, sens]);
      }
      gate = wSum > 0 ? gSum/wSum : 1;
    }

    const wanted = parties * gate * AVG_PARTY;
    demand += wanted;

    DUTY = serviceNameAt(h);
    // A table is held while they wait for the food as well as while they eat it.
    const held = dwellFor(dp) + quietWait(dp, plan, 1);
    const seatsHere = (plan ? Math.min(servableSeats(), plan.seats) : servableSeats()) * (60/held);

    const kitchenHere = kitchenThroughput(60, dp, plan) * PRACTICAL_CAPACITY;
    wages += wageBill();
    DUTY = null;
    seatCeil += seatsHere;
    kitchenCeil += kitchenHere;

    // ATTRIBUTED TO WHICHEVER CEILING IS ACTUALLY LOWEST, not by subtracting them in turn.
    // Applying seats first capped what the kitchen could be blamed for at (seats - kitchen)
    // while the seat loss grew without limit, so past a certain footfall the verdict always
    // read "seats" — Aaron's day 175 showed "seats-bound" with a pass ceiling of 40 against
    // a seat ceiling of 80, while the autopsy underneath it said the pass could not keep up.
    // The trade you lose is wanted minus what you can actually do, and it belongs to the
    // tightest ceiling, not to the one that happened to be checked first.
    // A party no free table can take is gone at the door, and holds no table afterwards: so how full the room is and how many
    // of them fit decide each other. Counting everybody who asked as seated made a busy street forecast an empty room.
    const offered = wanted / AVG_PARTY * held / 60;
    let fit = 1;
    if(plan){ let low = 0, high = offered; for(let i=0; i<20; i++){ const busy = (low + high) / 2; if(offered * plan.fitWith(busy) > busy) low = busy; else high = busy; } fit = offered > 0 ? Math.max(plan.fitWith(high), Math.min(1, high / offered)) : 1; }
    const room = wanted * fit;
    unseatable += wanted - room;
    const wait = withDuty(serviceNameAt(h), () => quietWait(dp, plan, kitchenHere > 0 ? room / kitchenHere : 1));
    let stay = 0, all = 0;
    for(const a of pool){ const w = G.onMenu.size ? menuAppealTo(a) : 1; stay += patientEnough(a, wait) * w; all += w; }
    const fits = room * (all > 0 ? stay / all : 1);
    impatient += room - fits; slowest = Math.max(slowest, wait);
    const served = Math.min(fits, seatsHere, kitchenHere);
    const missed = fits - served;
    if(missed > 0){
      if(kitchenHere <= seatsHere) lostKitchen += missed; else lostSeats += missed;
    }
    covers += served;
    const each = spend[dp] || (spend[dp] = expectedSpend(dp, crowd));
    revenue += served * each.take; food += served * each.cost;
  }

  if(!openMinutes) return { covers:0, revenue:0, food:0, labor:0, gross:0, constraint:"closed", demand:0, seatCeil:0, kitchenCeil:0, reads:"Closed." };

  const labor = wages;
  const gross = revenue - food - labor;

  let constraint = "demand";
  lostKitchen += impatient;
  if(lostSeats + unseatable > 0 || lostKitchen > demand * 0.02) constraint = lostKitchen > lostSeats + unseatable ? "kitchen" : lostSeats + unseatable > 0 ? "seats" : "demand";

  const because = constraint==="seats" && unseatable > lostSeats
      ? "the tables are the limit — no table or touching run of them takes the larger parties"
    : constraint==="seats"
      ? "the dining room is the limit — we could sell more than we can seat"
    : constraint==="kitchen" && impatient > lostKitchen / 2
      ? `the wait is the limit — a plate takes about ${Math.round(slowest)} minutes to reach a table${plan && slowest > 0 && plan.walk + carryWorst(plan) > slowest / 2 ? ", and most of that is walking" : ""}`
    : constraint==="kitchen"
      ? "the pass is the limit — we could seat more than we can cook"
      : "the street is the limit — we have room and hands to spare";

  return {
    covers, revenue, food, labor, gross, constraint, demand,
    seatCeil: Math.floor(seatCeil), kitchenCeil: Math.floor(kitchenCeil), wait: Math.round(slowest), lostToWait: Math.round(impatient),
    reads: `About ${Math.round(covers)} covers, ${gross>=0?"clearing":"losing"} ${formatMoney(Math.abs(gross))}. ${because[0].toUpperCase() + because.slice(1)}.`
  };
}

/* WHERE THE PRICES WANT TO BE, worked out from the same demand model the service runs on
   rather than from a rule of thumb.

   Aaron asked for this after a run where 15 parties a night were deciding against him on price
   before setting off, and nothing on screen connected those two facts. Food-cost percentage
   could not answer it either: his coffee ran a 4% food cost and his sea bass 20%, and the
   trade's healthy 28-35% band is a BLENDED figure across a whole card, so applying it per dish
   would have told him to sell focaccia at $3.

   It sweeps the one thing a restaurant actually sets — where the whole card sits against what
   the dishes are designed to sell for — and takes the peak of (what you charge x how many
   still come). Deliberately reported as a POSITION with its reasoning rather than a price to
   copy: per Binding Principle 5 the game suggests and the player decides, and a per-dish
   optimum handed over would be the game solving the menu for you. */
function suggestedPosition(){
  const dps = [...new Set(G.windows.map(w => daypartAt(w.from)))];
  if(!dps.length) return { position:1, gain:0 };

  // Scored on CONTRIBUTION, not takings. Ingredients are paid per cover, so the price that
  // maximises revenue and the price that maximises what you keep are different numbers — and
  // it is the second one that pays the rent. Scoring takings alone put the peak at exactly
  // 1.00x every time, which is a suggestion that tells you nothing.
  const on = RECIPES.filter(r => G.onMenu.has(r.id));
  if(!on.length) return { position:1, now:pricePosition(), gain:0 };
  const avgBase = on.reduce((a,r)=>a+r.base, 0) / on.length;
  const avgCost = on.reduce((a,r)=>a+plateCost(r), 0) / on.length;

  function scoreAt(pos){
    let total = 0;
    for(const dp of dps){
      const pool = likelyAt(dp, G.site.id);
      let w = 0, come = 0;
      for(const a of pool){
        const weight = G.onMenu.size ? menuAppealTo(a) : 1;
        come += wouldConsider(ARCHETYPES[a].sens, pos) * weight;
        w += weight;
      }
      const margin = (pos * avgBase) - avgCost;
      total += Math.max(0, margin) * (w > 0 ? come/w : 1);
    }
    return total;
  }

  let best = null;
  for(let pos = 0.60; pos <= 2.20; pos += 0.02){
    const score = scoreAt(pos);
    if(!best || score > best.score) best = { position:pos, score };
  }

  const now = pricePosition();
  const here = scoreAt(now);

  return {
    position: best.position,
    now,
    gain: here > 0 ? (best.score/here - 1) : 0
  };
}

/* What actually happened against what you thought would, and WHICH ASSUMPTION BROKE.
   Stays quiet when the night went to plan — one that always has an opinion stops being read. */
/* WHAT KIND OF NIGHT THAT WAS, and the first version got two things wrong about it.
 *
 * A FULL NIGHT IS NOT A QUIET ONE. Aaron's day 66: 27 covers served, SEVENTEEN turned away, against a
 * forecast of 38. Forty-four people wanted a table -- the forecast was right about demand -- and he
 * could not seat them. Reporting that as "11 covers quieter than expected" describes the busiest kind
 * of night as a slow one, and it was the thing he queried first.
 *
 * AND THE BAND WAS FAR TIGHTER THAN THE NOISE. 12% on a restaurant whose nights swing from 9 covers
 * to 31 against a forecast of 18-22, so it fired almost every evening and became wallpaper -- the
 * same failure as the service complaint that showed on 28 of 28 covers. Measured: the forecast is only
 * 9% high on average, so the bias was never the problem; the variance was. */
const NIGHT = { band:0.28, mostlyTurnedAway:0.55 };
function autopsy(f, d){
  const variance = d.covers - f.covers;
  const err = f.covers > 0 ? Math.abs(variance)/f.covers : (d.covers>0 ? 1 : 0);
  const asExpected = err < NIGHT.band;
  // Was the shortfall people not coming, or people you could not seat? Those are opposite nights.
  const shortfall = Math.max(0, -variance);
  const couldNotSeat = shortfall > 0 && d.noTable >= shortfall * NIGHT.mostlyTurnedAway;

  const causes = [];
  if(d.balkedPrice) causes.push([d.balkedPrice, `${d.balkedPrice} parties decided against us on price before setting off.`]);
  if(d.balkedWait)  causes.push([d.balkedWait,  `${d.balkedWait} parties saw the wait and went elsewhere — the pass could not keep up.`]);
  if(d.noTable)     causes.push([d.noTable,     `${d.noTable} parties were turned away with nowhere to sit.`]);
  if(d.lostMenu)    causes.push([d.lostMenu,    `${d.lostMenu} parties found nothing on the card they wanted at that hour.`]);
  if(d.walkouts)    causes.push([d.walkouts,    `${d.walkouts} walked out after sitting down, which is a cover paid for and lost.`]);
  causes.sort((a,b)=>b[0]-a[0]);

  const surprises = asExpected ? [] : causes.map(c=>c[1]);
  if(!asExpected && !surprises.length && variance > 0) surprises.push("Simply a better night than the street usually gives.");

  const headline = asExpected
    ? "The night went roughly to plan."
    : couldNotSeat
      ? `A full night — ${d.noTable} ${d.noTable===1?"party":"parties"} wanted a table and there was none.`
      : `${Math.round(Math.abs(variance))} covers ${variance<0?"quieter":"busier"} than expected.`;

  return { variance, err, asExpected, surprises, headline, forecast:f, actual:d };
}

/*
 * DEALS ONE PLATE ONTO A STATION BOARD AND A BRIGADE BOARD.
 *
 * Earliest free slot, earliest free pair of hands, and it cannot start until BOTH are
 * ready. Ported from KitchenPass.Place — and the point of it being one function is that
 * the quote and the fire go through the same code. They used to be two implementations
 * and they drifted in the direction that hurt: the quote got more optimistic the bigger
 * the brigade got, so hiring a cook made the restaurant WORSE.
 *
 * Any question worth answering twice should be answered once and shared. Pass a copy of
 * the arrays to ask without committing.
 *
 * `prevSlot`/`prevCook` come back so the booking can be taken off the board again — see
 * the walkout branch in runDay.
 */
function placePlate(recipe, atMinute, slots, cooks, carry){
  let si = 0; for(let i=1;i<slots.length;i++) if(slots[i]<slots[si]) si = i;
  let ci = 0; for(let i=1;i<cooks.length;i++) if(cooks[i]<cooks[ci]) ci = i;

  const prevSlot = slots[si], prevCook = cooks.length ? cooks[ci] : 0;
  const start = Math.max(atMinute, prevSlot, cooks.length ? prevCook : atMinute);
  const cookTime = Math.max(1, Math.round(recipe.prep*complexityLoad()/stationSpeed(recipe.station)));
  const done = start + cookTime + (carry || 0);

  slots[si] = start + cookTime;         // the oven is free before the cook is
  if(cooks.length) cooks[ci] = done;

  return { si, ci, start, done, cookTime, prevSlot, prevCook };
}

/*
 * Runs one night for ONE restaurant — whichever `G.active` points at.
 *
 * Every read inside still says `G.something` and still means "the site being run", because
 * the forwarding layer points those at G.sites[G.active]. So this function did not have to
 * change to become multi-restaurant; `advance` just moves the pointer and calls it again.
 */
/*
 * A STREET ONLY HOLDS SO MANY PEOPLE, AND YOUR OWN SECOND RESTAURANT DRINKS FROM IT.
 *
 * Measured in the engine before this was built: two restaurants under one company earned
 * 131,903 against 131,439 for the two of them run separately — 0.4% apart. A second site was
 * pure arithmetic, which is the flat-scaling anti-pattern. Nothing made two restaurants on
 * one street contend, so opening next door to yourself was free.
 *
 * Split BY APPEAL rather than down the middle, so a strong new site takes the share its card
 * and its name deserve. Cloning your best restaurant beside itself is therefore the worst use
 * of the money, and spreading out is what expansion is FOR — measured at 23,615 clustered
 * against 131,903 spread.
 *
 * Only restaurants sharing a neighborhood contend; two sites in different neighborhoods do
 * not see each other at all. And one restaurant alone keeps the whole street, so single-site
 * play is completely untouched by this.
 */
function pullOf(s){ return 0.25 + (s.pullStanding == null ? s.rep.standing : s.pullStanding); }

function shareOfTheStreet(){
  const here = G.sites[G.active];
  let total = 0;
  for(const s of G.sites) if(streetKey(s.site) === streetKey(here.site)) total += pullOf(s);

  const mine = pullOf(here);
  if(total <= 0 || total <= mine) return 1;
  return mine / total;
}

/*
 * WHICH OF THE THREE IS ACTUALLY THE LIMIT — the room, the hands, or the machines.
 *
 * `passLimit` compares the brigade against the stations and stops there. Every caller then
 * had to remember to check the ROOM separately, and the walkout interrupt did not — so at
 * 2 cooks moving 34 covers an hour against 22 seats turning 29, it said "the stations are
 * sitting idle waiting for hands" while quoting the two numbers that prove otherwise, and
 * offered hiring. The forecast one panel below said `seats-bound` at the same moment.
 *
 * That is the fifth time on this project two components have answered one question from
 * different data, and the player believes whichever one has a button. So there is one
 * function now, and the room is in it.
 */
/* A ROOM CAN BE SHORT FOR TWO DIFFERENT REASONS, and only one of them is fixed by tables.
   `servableSeats()` is the smaller of the chairs you own and the covers your floor staff can
   actually work — so a restaurant with 182 seats and 3 servers has a 42-cover room. Advice
   that says "the room is the tighter half" and offers tables is then buying furniture nobody
   can serve: a 240-day run bought 150 useless seats, spent $71,000, and covers never moved.
   Sixth instance of one question answered from the wrong half of the data. */
function bindingConstraint(dp){
  const lim = passLimit(dp);
  const servable = servableSeats();
  const room = servable * (60 / dwellNow());
  const cappedByStaff = servable < G.seats;

  if(!lim) return { kind:"room", allows:room, room:room, pass:0, cappedByStaff:cappedByStaff, servable:servable };
  if(room < lim.allows)
    return { kind:"room", allows:room, room:room, pass:lim.allows, lim:lim,
             cappedByStaff:cappedByStaff, servable:servable };

  return Object.assign({}, lim, { room:room, pass:lim.allows, cappedByStaff:cappedByStaff, servable:servable });
}

/* ========================================================================
 * A SERVICE YOU CAN STAND INSIDE.
 *
 * The engine always simulated the night MINUTE BY MINUTE -- 1,440 of them, parties arriving,
 * seats freeing, tickets going on and coming off the pass. What it could not do was stop. The
 * whole day ran in one call and every single thing it knew -- which seats were busy, which oven
 * slots were booked, which cook was free -- lived in local variables that evaporated on return.
 * So the night could be summarised and never watched.
 *
 * Aaron wants it paced like The Sims: roughly a game minute per real second, so a five-hour
 * dinner service is about five minutes of watching, pausable, with the clock speeding up through
 * the quiet stretches. The minutes were already there. The clock and the window were not.
 *
 * REFACTORED BY SLICING, NOT BY INVERTING. The obvious move is to turn the loop body into a
 * stepMinute() and the `continue`s into returns -- but some of those `continue`s belong to the
 * INNER guest loop and mean "next guest", not "next minute", and getting one of them wrong would
 * quietly change what the restaurant does. So the loop stays a loop and simply runs over a range.
 * The 280-line body is untouched, which is why runDay() still produces byte-identical nights.
 *
 * This is also the shape Unity needs. A game loop calls your code every frame; it can never call
 * "simulate the whole day and tell me what happened". So this is not prototype scaffolding -- it
 * is the structure the real build requires, done in the cheap place first.
 * ======================================================================== */
function beginService(){
  const d = G.today = { covers:0, revenue:0, food:0, labor:0, walkouts:0, balkedWait:0, balkedPrice:0, noTable:0, lostMenu:0 };
  const freeAt = {};   // station -> array of minute-free per unit
  // ONE SLOT PER PLATE THE STATION CAN WORK, not per box you own. A deck oven holds several
  // pizzas; counting boxes made it a single-pizza slot, which is why the only way to add
  // throughput was to buy more ovens.
  for(const s in G.stations)
    freeAt[s] = new Array(Math.max(1, G.stations[s].reduce((a,u)=>a + (u.holds||1), 0))).fill(0);
  let cookFree = new Array(Math.max(1, plateCapacity())).fill(0);
  let seatsBusy = [];
  let openMinutes = 0;
  let peakOccupancy = 0;
  const seatCap = servableSeats();
  // DOES ANYTHING BREAK TONIGHT? Rolled here so a watched night and a fast-forwarded one are the
  // same night. Zero above half condition; below it, the chance grows with the shortfall.
  for(const st in G.stations){
    if(STORAGE_STATIONS_JS[st]) continue;
    for(const u of G.stations[st]){
      if(u.down) continue;
      const cond = unitCondition(u);
      if(cond >= WEAR.breakBelow) continue;
      if(G.rand() < (WEAR.breakBelow - cond) * WEAR.breakRate){
        const model = EQUIPMENT.filter(e => e.id === u.id)[0];
        if(upkeepTier().sameDay){
          const bill = repairCostOf(u);
          bankIt("repairs", -bill);
          say("warn", siteLabel() + `The ${model ? model.name : st} broke down during prep and the maintenance ` +
              `contract had it working before service — ${formatMoney(bill)}.`);
          continue;
        }
        u.down = true;
        say("bad", siteLabel() + `The ${model ? model.name : st} broke down during prep — it is limping at ` +
            `half pace until an engineer sees it. It is ${((G.day-(u.fitted||0))/360).toFixed(1)} years old` +
            `${G.upkeepTier === "patch" ? ", and the kitchen is on a patch-it-when-it-breaks budget" : ""}.`);
      }
    }
  }

  const night = { d, freeAt, cookFree, seatsBusy, openMinutes, peakOccupancy, seatCap,
           m:0, done:false,
           site: G.active, floor: compileFloor(G.floor), tableFree: {}, partySeq: 0,
           events: null, visits: [], luck: rng(nightSeed(G.seed ^ 0x3c6ef372, G.active, G.day)) };
  night.expected = guestsExpected(night);
  night.eventLuck = rng(nightSeed(G.seed ^ 0x51ed270b, G.active, G.day));
  Object.assign(night, { ask:null, watched:false, boost:1, happened:[], parties:[], open:[], holds:[], strain:[], away:[], coming:[] });
  leadOpens(night);
  night.agenda = planTonight(night);
  return night;
}

/* One party, from the door to the table. `forced` is the size of a party the player chose to take
   mid-service: they are already in the door, so they skip the decision about whether to come in. */
function partyArrives(S, m, forced){
  const service = serviceNameAt(Math.floor(m/60)), d = S.d;
  const covers = d.covers, lost = () => d.walkouts + d.balkedWait + d.noTable, before = lost();
  withDuty(service, () => seatParty(S, m, forced));
  if(!service) return;
  const row = (d.shifts || (d.shifts = {}))[service] || (d.shifts[service] = { covers:0, lost:0 });
  row.covers += d.covers - covers;
  row.lost += lost() - before;
}
/* How much somebody of this sort fancies each dish. The service picks plates with it, and the forecast prices the card
   with it: the forecast used to assume every dish sold alike, and overstated a card with one dear dish on it by a fifth. */
function orderWeights(options, A, taste, sens){
  const avgPrice = options.reduce((a,r)=>a+G.prices[r.id],0)/options.length, q = ingredientQuality();
  return options.map(r=>{
    let t = 2;
    for(const tag of r.tags){
      t += (A.pull[tag]||0);
      if(taste===tag) t += 3;
    }
    if(t<1) t = 1;
    t *= habitPull(r.id);
    const rel = avgPrice>0 ? G.prices[r.id]/avgPrice : 1;
    // FEATURED: the dish the card pushes. A multiplier on the order weight, which normalises
    // against the rest -- so featuring one dish takes share FROM the others rather than minting
    // demand. That is what keeps it a decision (which dish earns the box?) instead of a cheat:
    // Aaron asked to "promote one type of food no matter what", and the no-matter-what part is
    // exactly what it must not be. It moves share, not the street.
    const push = G.featured === r.id ? FEATURE_PUSH : 1;
    return t * priceAppeal(rel, sens) * qualityAppeal(q, rel, sens) * push;
  });
}
/* What the average guest at this hour is expected to spend, and what their plates cost: the dishes they would pick, the
   glass they might have with it, and the plates that go wrong. `crowd` is who comes: [[archetype, weight, sensitivity]]. */
const spoilChance = r => { const short = 1 - avgSkill(cooksOn()); return Math.min(0.30, 0.01 + short*short*0.10*(r.prep/12)*complexityLoad()*mistakeFactor()); };
const COMPED = 0.35;
function expectedSpend(dp, crowd){
  const food = cardFor(dp), bar = drinksFor(dp), options = food.length ? food : bar;
  let take = 0, cost = 0, all = 0;
  if(!options.length) return { take, cost };
  for(const [arch, w, sens] of crowd){
    const A = ARCHETYPES[arch], share = options.map(() => 0);
    for(let n = -1; n < TASTES.length; n++){
      const ws = orderWeights(options, A, n < 0 ? null : TASTES[n], sens), sum = ws.reduce((a, b) => a + b, 0), p = n < 0 ? 0.55 : 0.45 / TASTES.length;
      ws.forEach((x, i) => { share[i] += p * x / sum; });
    }
    options.forEach((r, i) => {
      const bad = spoilChance(r);
      take += w * share[i] * G.prices[r.id] * (1 - bad * COMPED); cost += w * share[i] * plateCost(r) * (1 + bad);
    });
    if(food.length && bar.length){ const c = drinkChance(arch, dp), ds = drinkWeights(bar, arch, dp), sum = ds.reduce((a, b) => a + b, 0);
      bar.forEach((r, i) => { const x = w * c * ds[i] / sum * stillBuys(r, arch); take += x * G.prices[r.id]; cost += x * plateCost(r); }); }
    all += w;
  }
  return all > 0 ? { take:take / all, cost:cost / all } : { take:0, cost:0 };
}
const TURNED_AWAY = { price:"Too dear for me now.", no_table:"There was no table.",
                      menu:"There was nothing I wanted.", wait:"The wait was too long." };
function seatParty(S, m, forced){
  const d = S.d, freeAt = S.freeAt, cookFree = S.cookFree, seatCap = S.seatCap, seatsBusy = S.seatsBusy;
  const goodwill = strainAt(S, m);
  const h = Math.floor(m/60);
  const dp = daypartAt(h);
    // a party arrives
    let size = forced;
    if(!forced){
      const roll = G.rand();
      size = roll<0.15?1 : roll<0.60?2 : roll<0.80?3 : roll<0.95?4 : 5+Math.floor(G.rand()*3);
    }
    const pool = likelyAt(dp, G.site.id);
    const who = guestArriving(S, m, forced, dp);
    let arch = pickWhoWalksIn(pool);
    if(who.kind) arch = who.kind;
    if(who.size) size = who.size;
    const A = ARCHETYPES[arch];
    // A party that asked at the door has said they will wait.
    let patience = forced ? A.ph : A.pl + Math.floor(G.rand()*(A.ph-A.pl+1));
    if(who.patience) patience = who.patience;
    patience += hard("patience");
    // Divided by the name, so one number carries it into every price judgement that follows:
    // whether they come at all, which dish they pick, and whether it felt worth it afterwards.
    const sens = (who.sensitivity || A.sens) * (0.9 + G.rand()*0.2) / nameTolerance();

    // Decided before they set off, not at the door.
    const party = ++S.partySeq;
    const occasion = occasionFor(who, arch, dp), known = who.guest;
    const label = { name: known ? fullName(known) : strangerName(S, party), profile: profileOf(known, arch, size) };
    label.look = looksOf(known ? known.look || known.name : label.name);
    if(known) label.known = { id:known.id, name:fullName(known), visits:known.visits, loyalty:known.loyalty, regular:isRegular(known) };
    if(occasion) label.occasion = occasion;
    emit(S, m, "arrived", Object.assign({ party, size, guest:arch }, label));
    emit(S, m, "mood", { party, mood: ARRIVING_MOOD[occasion] || "hopeful", why:null });
    if(known) emit(S, m, "action", { party, action:"greet" });
    const seen = { party, id: known ? known.id : null, name:label.name, critic: !!who.critic, occasion, kind:arch, size, patience, dish:null };
    const leaves = reason => {
      emit(S, m, "turned_away", { party, reason });
      emit(S, m, "mood", { party, mood:"disappointed", why:reason });
      if(S.visits && (seen.id || seen.critic))
        S.visits.push(Object.assign(seen, { mood:"turned_away", why:TURNED_AWAY[reason] }));
    };
    // Somebody who has eaten here knows the prices: they only stay away if their usual is past them.
    const deterred = !forced && G.rand() >= wouldConsider(sens, pricePosition());
    if(known ? known.favorite && G.prices[known.favorite] > known.budget : deterred){ d.balkedPrice++; leaves("price"); return; }
    let taste = G.rand()<0.45 ? TASTES[Math.floor(G.rand()*TASTES.length)] : null;
    if(who.taste) taste = who.taste;
    seen.taste = taste;

    if(!forced && seatsBusy.length + size > seatCap - heldSeats(S, m)){ d.noTable++; leaves("no_table"); return; }   // no table
    // With a floor plan it has to be real tables, not just a count of free chairs.
    const tables = S.floor ? pickTables(S, size, m, forced) : null;
    if(S.floor && !tables){ d.noTable++; leaves("no_table"); return; }
    const seatWalk = serverMinutes(S, "entrance", tables);
    const serveWalk = serverMinutes(S, "pass", tables);
    const fireAt = m + seatWalk;            // the order is taken at the table

    // PEOPLE COME OUT JUST TO DRINK, and at one in the morning that is most of them. A bar
    // that cannot seat someone who only wants a drink is not a bar — without this a late
    // crowd still counted as "found nothing they wanted" and the whole point was missed.
    let options = menuFor(dp);
    if(!options.length) options = drinksFor(dp);
    if(!options.length){ d.lostMenu++; leaves("menu"); return; }

    // what the kitchen would quote
    const q = ingredientQuality();

    // How much they fancy each dish. Hoisted out of the per-cover loop below, because it
    // does not vary by cover — and because the QUOTE needs it too. See below.
    const weights = orderWeights(options, A, taste, sens);
    const totalWeight = weights.reduce((a,b)=>a+b,0);

    // THE QUOTE IS THE SCHEDULER, RUN WITHOUT COMMITTING — see KitchenPass.EstimatedWaitMinutes.
    //
    // This used to be `Math.min(...slots, ...cookFree)` plus a rounds guess, which was wrong
    // twice over. A plate needs a free station AND a free cook, so taking one min across
    // both pools quoted against whichever was MORE available; with twelve cook-slots against
    // two ovens a cook is always idle, so the quote stopped seeing the oven queue entirely.
    // The more hands you hired, the blinder the host got.
    //
    // And it is WEIGHTED BY WHAT THEY WILL ACTUALLY ORDER. A flat average across the card
    // hid a buried station behind a free one: a jammed oven and an idle garde-manger
    // averaged to a comfortable quote, so the party sat down, ordered the pizza they came
    // for, and walked out. `weights` already decided which dish they order and was never
    // consulted about the wait for it.
    let weightedWait = 0, totalValue = 0;
    for(let i=0;i<options.length;i++){
      const r = options[i];
      const slots = freeAt[r.station].slice();      // deal onto a copy of the board
      const cooks = cookFree.slice();
      let last = m;
      for(let p=0; p<size; p++){
        const done = placePlate(r, fireAt, slots, cooks, carryMinutes(S, r.station)).done + serveWalk;
        if(done > last) last = done;
      }
      weightedWait += weights[i] * (last - m);
      totalValue += scoreValue(markup(r), sens, q, G.rep.standing);
    }
    const quoted = Math.round((totalWeight>0 ? weightedWait/totalWeight : 0) * QUOTE_OPTIMISM);

    if(!forced && quoted > patience){ d.balkedWait++; G.lostStreak += size; leaves("wait"); return; }
    if(!forced && G.rand() < walkAwayChance(totalValue/options.length) * (MENU_AT_DOOR[G.site.id]||0.5)){ d.balkedPrice++; G.lostStreak += size; leaves("price"); return; }

    const server = serverFor(S);
    emit(S, fireAt, "seated", { party, size, tables: tables ? tables.map(t => t.id) : null, server });
    seen.server = server;
    const plates = [];                        // what each of them was brought, for whatever happens next
    const ordered = [], revenueBefore = d.revenue;
    const want = known ? guestOrder(known, options) : null;
    const lift = CELEBRATIONS.has(occasion) && G.treats ? GUESTS.treatLift : 0;
    if(lift){ d.treats = (d.treats||0) + 1; d.food += GUESTS.treatCost; bankIt("food", -GUESTS.treatCost); }
    let served = 0, waited = 0, scoredFood = 0, scoredSpeed = 0, scoredValue = 0;

    // choose dishes by appetite
    let sat = 0, longest = 0;
    for(let g=0; g<size; g++){
      let pick = options[options.length-1], roll2 = G.rand()*totalWeight, run = 0;
      for(let i=0;i<options.length;i++){ run += weights[i]; if(roll2<run){ pick = options[i]; break; } }
      if(g === 0 && want && want.dish) pick = want.dish;       // their usual
      else if(g === 0 && known && !canEat(known, pick)) pick = options.find(r => r.cat !== "drink" && canEat(known, r)) || pick;
      // A big table can order the last of something out from under itself.
      if(!canCook(pick)) pick = options.find(r => canCook(r) && (g || !known || canEat(known, r)));
      if(!pick){ d.lostMenu++; continue; }
      if(g === 0) seen.dish = pick.id;

      // fire it — the same dealing the quote just did, against the real board this time
      const slots = freeAt[pick.station];
      const booked = placePlate(pick, fireAt, slots, cookFree, carryMinutes(S, pick.station));
      const start = booked.start;
      const wait = booked.done + serveWalk - m;
      const plate = party + "." + (g+1);
      ordered.push(pick.id);
      if(wait > longest) longest = wait;

      // Ingredients come off the shelf, oldest first. No charge here — this food was paid
      // for when it was delivered, and charging again would take the money twice.
      for(const k in pick.ing) consume(k, pick.ing[k]);
      for(const x of extrasOn(pick.id)) for(const k in x.ing) consume(k, x.ing[k]);
      const cost = plateCost(pick);
      d.food += cost;

      // A spoiled plate costs the ingredients twice, the pass the time to remake it, and a
      // third of the time the cover itself. Chance is skill AND complexity: a weak brigade
      // is nearly fine on a caprese and badly out of its depth on a truffle risotto.
      let comped = false, remade = false;
      const mistake = spoilChance(pick);
      if(G.rand() < mistake){
        for(const k in pick.ing) consume(k, pick.ing[k]);
        for(const x of extrasOn(pick.id)) for(const k in x.ing) consume(k, x.ing[k]);
        d.food += cost; d.wasted = (d.wasted||0) + cost; d.remakes = (d.remakes||0) + 1;

        // WHICH DISH, not just how many. Aaron's day-64 log has roughly twenty comps in it and
        // almost every one is the Black Truffle Risotto -- two cooks at 3.5/5 against the most
        // complex thing on the card. The number was recorded and the CULPRIT was thrown away,
        // so the player saw a steady bleed with no name on it and nothing to act on.
        G.spoiltBy = G.spoiltBy || {};
        G.spoiltBy[pick.id] = (G.spoiltBy[pick.id] || 0) + 1;
        slots[booked.si] += booked.cookTime;
        comped = G.rand() < COMPED;
        remade = true;
        emit(S, booked.done, "plate_remade", { party, plate, dish:pick.id });
      }
      if(!(wait > patience && start > m + patience))
        emitCooking(S, party, plate, pick, booked, m + wait);

      if(wait > patience){
        d.walkouts++;
        waited++;
        G.lostStreak++;
        recordMeal(0);

        // THEY LEFT — SO TAKE THE PLATE BACK OFF THE BOARD, if it had not gone on yet.
        //
        // Cooking for people who have already walked burns the scarcest thing in the
        // building at exactly the moment it is scarcest, and that is a loop that feeds
        // itself: the busier the pass, the more plates it wastes, so the busier it gets.
        // It is the other half of why hiring used to make a restaurant worse.
        //
        // A plate already in the pan is NOT recovered. It is cooked and binned, the
        // ingredients are spent either way, and that is what keeps the loss real. Only
        // the queue is refundable. See KitchenPass.Abandon.
        if(start > m + patience){
          slots[booked.si] = booked.prevSlot;
          if(cookFree.length) cookFree[booked.ci] = booked.prevCook;
          d.recovered = (d.recovered||0) + 1;
        }
        emit(S, m + patience, "guest_walked_out", { party, plate, dish:pick.id, cooked: start <= m + patience });
        continue;
      }

      emit(S, m + wait, "plate_served", { party, plate, dish:pick.id, server });
      plates.push({ dish:pick.id, at:m + wait, price:G.prices[pick.id], remade, comped });
      // Only somebody who stayed can have a plate taken off their bill.
      if(comped){
        d.comped = (d.comped||0) + 1;
        say("bad", `Sent back — ${pick.name} went out wrong and was comped.`);
        emit(S, m + wait, "plate_comped", { party, plate, dish:pick.id });
      } else d.revenue += G.prices[pick.id];
      d.covers++;
      quietPlate(S, party, pick, g === 0 ? known : null, m + wait, m);
      G.sold[pick.id] = (G.sold[pick.id]||0) + 1;
      G.soldToday[pick.id] = (G.soldToday[pick.id]||0) + 1;
      G.lostStreak = 0;

      // AND SOMETHING TO DRINK WITH IT — additive, never instead. A glass of wine runs about
      // a 25% cost against the kitchen's 30-40%, which is how the trade makes an expensive
      // concept pay: the wine programme blends the food cost down.
      if(pick.cat !== "drink"){
        const bar = drinksFor(dp);
        const drink = bar.length && G.rand() < drinkChance(arch, dp) ? pickDrink(bar, arch, dp) : null;
        if(drink){

          // A DRINK HAS TO BE POURED BY SOMEBODY, AT A BAR.
          //
          // It used to be pure revenue: a drink was attached with no station time and no pass
          // time at all, so the `bar` station every drink NAMES was consulted by nothing. That
          // made a drinks-led room free money -- the wine bar earned $111,209 a month against
          // fine dining's $30,900 in the same market, and won three streets of four.
          //
          // Seventh instance of the recurring shape: a field populated (`station:"bar"`) and
          // read on one side of the decision it informs. A bar is a physical thing with a
          // queue in front of it exactly like an oven.
          const barSlots = freeAt[drink.station];
          const poured = barSlots && canCook(drink);

          if(poured){
            // Deals onto the real board, so a busy bar backs up and the next guest waits for
            // theirs -- and so buying a second speed rail is a decision with a reason.
            placePlate(drink, m, barSlots, cookFree);
            for(const k in drink.ing) consume(k, drink.ing[k]);
            d.food += plateCost(drink);
            d.revenue += G.prices[drink.id];
            d.drinks = (d.drinks||0) + 1;
            emit(S, fireAt, "drink_served", { party, dish:drink.id, server });
            G.sold[drink.id] = (G.sold[drink.id]||0) + 1;
            G.soldToday[drink.id] = (G.soldToday[drink.id]||0) + 1;
          } else if(!barSlots){
            // Drinks on the card and nowhere to pour them. Worth naming rather than silently
            // selling nothing -- the same class of failure as alcohol without a licence.
            d.noBar = (d.noBar||0) + 1;
          }
        }
      }

      // JUDGED AGAINST WHAT THEY WERE TOLD. A claim divides the thing it claimed: promise
      // exceptional produce and merely decent produce reads as a let-down, while genuinely good
      // produce still scores well. Saying nothing is always safe and never impressive.
      // What you chose to put on the plate lifts the food score — capped, so past a point you
      // are buying ingredients nobody is paying you for.
      // Each component is kept separately rather than summed inline, because a complaint has
      // to name WHICH one let the guest down. A bare score cannot tell you whether to fix the
      // kitchen, the pass, the price or the room, and those are four different bills.
      const cFood  = worthThePrice(judgedAgainstClaim("food",  clamp01(q*(0.6+avgSkill(cooksOn())*0.8)*recipeFreshness(pick)*stationCraft(pick.station) + extrasLift(pick.id) + refineLift(pick.id))), markup(pick));
      const cSpeed = judgedAgainstClaim("speed", scoreSpeed(wait, patience));
      const cValue = judgedAgainstClaim("value", scoreValue(markup(pick), sens, q, G.rep.standing));
      // HOW FULL THIS ROOM ACTUALLY GETS, not how full it was the second this party sat down.
      //
      // The arrival instant was wrong and Aaron's run proved it. He was turning away between 42
      // and 140 covers a night on sixteen seats, `lookedFull` was 1.0, and "the place was half
      // empty" was still the worst thing said on roughly a third of six hundred days. Of course
      // it was: occupancy at the arrival instant is near zero at the start of every service and
      // again after every turnover, so a permanently full restaurant fails the test several
      // times a night, for ever, with no move that fixes it.
      //
      // The old reasoning — "walking into an empty room is a first impression" — also mismeasured
      // the meal. A party sits for a full dwell, ninety minutes at dinner, so what they actually
      // see is the room at its busiest, not the room at the minute they were seated.
      //
      // This is meant to be the cost of OVERBUILDING, which is Aaron's own ask: "there is no
      // direct downside to being over built in terms of seats... unless we can have customers say
      // this restaurant is so empty". Overbuilding is a property of the room against the trade —
      // sixty seats that never fill past twenty — and that is exactly what the smoothed peak
      // measures. Same number the door already judges you on, so the two halves now agree.
      // OPENING NIGHT GETS NO OPINION. Aaron, on the first version of this: "if the restaurant
      // opens right and the first person comes in and is upset that it's empty that doesn't
      // really make sense." Quite right, and the fallback was doing exactly that — with no
      // history to look back on it reached for the arrival instant, which on a first service is
      // zero, so the people who took a chance on an unknown restaurant were the ones who got
      // punished for nobody else having heard of it yet. Tuning already says so in as many words:
      // a new place is quiet because nobody has heard of it, and punishing that punishes the
      // opening. So until there is a night to judge, there is no verdict on the room.
      const looked = howFullWeLooked();
      const occupancy = looked === null ? 1 : looked;
      const feel = roomFeel(occupancy);
      const cRoom  = judgedAgainstClaim("room",  clamp01(comfortOf() * feel));

      // The floor, judged on how stretched it was WHILE THIS PARTY SAT THERE. Unlike the room, this
      // one genuinely is a now question: a server spread across a full house at nine o'clock is not
      // the same server who had four tables at six, and the guest feels the difference at the table.
      const cService = judgedAgainstClaim("service", serviceScore(seatsBusy.length));

      const s = clamp01((cFood*W.food + cSpeed*W.speed + cService*W.service + cValue*W.value + cRoom*W.room)
                        * goodwill + lift);
      served++; scoredFood += cFood; scoredSpeed += cSpeed; scoredValue += cValue;
      logComplaints(d, { food:cFood, speed:cSpeed, service:cService, value:cValue, room:cRoom,
                         dish:pick, wait:wait, fresh:recipeFreshness(pick),
                         occupancy: occupancy,
                         floorMorale: avgMorale(serversOn()) });
      // THE FIVE AXES, KEPT. Only the blended total survived the night, which is why Aaron could read
      // six hundred days of "the food took too long" without ever seeing that his Speed sat at 0.55.
      // A number you cannot see is a number you cannot act on.
      const ax = d.axes || (d.axes = { food:0, speed:0, service:0, value:0, room:0 });
      ax.food += cFood; ax.speed += cSpeed; ax.service += cService;
      ax.value += cValue; ax.room += cRoom;

      sat += s;
      // Kept at DAY level too. Satisfaction is the leading indicator — it moves the night a
      // decision lands, while standing takes weeks to follow it — and it was computed every
      // service and thrown away, so the one number that shows an effect early was the one
      // number the metrics could not report.
      d.satTotal = (d.satTotal || 0) + s;
      recordMeal(s);
    }
    // A PARTY OF FOUR OCCUPIES FOUR SEATS, and it was occupying one.
    //
    // The check above reads `seatsBusy.length + size > seatCap` -- entries counted as PEOPLE.
    // This pushed a single entry per party, so entries were PARTIES. A fourteen-seat room was
    // holding fourteen tables, about thirty-six covers at the average party size, and the
    // service quietly exceeded its own stated room ceiling all night.
    //
    // Aaron found it from the outside, with no code: "think about how many people you can
    // actually serve with 16 seats over 5 hours." You cannot serve ninety. One entry per seat
    // taken, so the two halves finally agree.
    for(let s = 0; s < size; s++) seatsBusy.push(m + dwellFor(dp) + longest);
    if(tables) for(const t of tables) S.tableFree[t.id] = m + dwellFor(dp) + longest;

    // HOW THEY WILL REMEMBER IT.
    const score = served + waited ? (sat / Math.max(1, served)) * served / (served + waited) : 0;
    const mood = waited && waited >= served ? "upset" : moodOf(score);
    const why = waited ? "We waited and waited, and left."
              : mood === "delighted" || mood === "content" ? null
              : scoredSpeed <= Math.min(scoredFood, scoredValue) ? "The food took too long."
              : scoredFood <= scoredValue ? "The food was not up to much." : "Dear for what it was.";
    if(S.parties) S.parties.push({ party, size, kind:arch, who:known ? known.id : null, critic:!!who.critic, occasion,
      server:seen.server, tables: tables ? tables.map(t => t.id) : null, at:m, foodAt:m + longest, plates, served, seen,
      until: served ? m + dwellFor(dp) + longest : m + patience, bill:+(d.revenue - revenueBefore).toFixed(2) });
    if(S.visits) S.visits.push(Object.assign(seen, { mood, why, score:+score.toFixed(3), gripe: want ? want.gripe : null }));

    if(longest > patience * 0.6) emit(S, m + patience * 0.6, "mood", { party, mood:"impatient", why:"wait" });
    if(longest > patience * 0.6) emit(S, m + patience * 0.6, "action", { party, action:"check_watch" });
    const verdictAt = waited && waited >= served ? m + patience : m + longest + 1;
    emit(S, verdictAt, "mood", { party, mood: waited && !served ? "angry" : mood, why });
    if(served && CELEBRATIONS.has(occasion)) emit(S, verdictAt, "action", { party, action:"celebrate" });
    if(known && isRegular(known)) emit(S, m + 1, "action", { party, action:"greet_staff", guest:known.id, staff:seen.server });
    if(served && arch === "Influencer" && plates.length) emit(S, verdictAt, "action", { party, action:"photograph_food", dish:plates[0].dish });
    if(who.critic && served) emit(S, verdictAt, "action", { party, action:"take_notes" });

    if(S.events){
      emit(S, fireAt, "ordered", Object.assign({ party, dishes:ordered, server },
                                               known && isRegular(known) ? { regular:fullName(known) } : {}));
      const leave = served ? m + dwellFor(dp) + longest : m + patience;
      if(served) emit(S, leave, "paid", { party, amount: +(d.revenue - revenueBefore).toFixed(2) });
      if(served && (mood === "delighted" || mood === "upset"))
        emit(S, leave, "action", { party, action: mood === "upset" ? "complain" : "wave" });
      emit(S, leave, "party_left", { party });
      emit(S, m + dwellFor(dp) + longest, "table_free", { party, tables: tables ? tables.map(t => t.id) : null });
    }
}

/* Run the night from `from` up to `to`, exclusive. The whole day is runMinutes(S, 0, 1440); one
   tick of the live clock is runMinutes(S, m, m+1). Aliased into locals so the body below reads
   exactly as it always did -- the three that get REASSIGNED rather than mutated in place are
   written back at the end, and missing one of those is the only way this refactor can bite. */
function runMinutes(S, from, to){ return onNight(S, () => playMinutes(S, from, to)); }
function playMinutes(S, from, to){
  let seatsBusy = S.seatsBusy, openMinutes = S.openMinutes, peakOccupancy = S.peakOccupancy;

  for(let m=from; m<to; m++){
    const h = Math.floor(m/60);
    if(!isOpenAt(h)) continue;
    seatsBusy = S.seatsBusy = seatsBusy.filter(t => t > m);
    // Something may need an answer. A watched night stops here, before this minute is played.
    if(S.agenda && runAgenda(S, m)){ to = m; break; }
    openMinutes++;

    // How full the room looked at its busiest tonight — what a passer-by would have seen.
    if(G.seats > 0){
      const now = seatsBusy.length / G.seats;
      if(now > peakOccupancy) peakOccupancy = now;
    }

    const service = serviceNameAt(h);
    (S.worked || (S.worked = {}))[service] = (S.worked[service] || 0) + 1;
    if(S.shift !== service){
      S.shift = service;
      const tonight = S.d.shifts || (S.d.shifts = {});
      if(!tonight[service]) tonight[service] = { covers:0, lost:0 };
      if(hasRota()) withDuty(service, () => {
        // The crew changes over; whoever is still busy stays busy.
        const busy = S.cookFree.slice().sort((a,b) => b-a);
        S.cookFree = Array.from({ length: Math.max(1, plateCapacity()) }, (_, i) => Math.max(m, busy[i] || 0));
        S.seatCap = servableSeats();
      });
    }

    const dp = daypartAt(h);
    const now = passing(h), base = now + (passing(h+1) - now)*((m%60)/60);
    const footfall = base * doorPull(dp) * (S.boost || 1) * dayRush();
    if(G.rand() >= footfall/60) continue;

    partyArrives(S, m);
  }

  S.seatsBusy = seatsBusy; S.openMinutes = openMinutes; S.peakOccupancy = peakOccupancy;
  S.m = to;
  return S;
}

/* Cash up, bill the day, write the metrics row. Everything that used to follow the loop. */
/* Something that cost money tonight and that nobody was asked about: the biggest one, or nothing. */
function unaskedCost(d){
  const down = downUnits()[0], found = [];
  if(down) found.push([Infinity, `The ${EQUIPMENT.find(e => e.id === down.u.id).name} is broken. It works at half speed until it is repaired.`]);
  if((d.spoiled || 0) >= 40) found.push([d.spoiled, `${formatMoney(d.spoiled)} of food went off and was thrown out.`]);
  if((d.wasted || 0) >= 40) found.push([d.wasted, `${d.remakes} plates had to be cooked again: ${formatMoney(d.wasted)} of food.`]);
  return found.length ? found.sort((a, b) => b[0] - a[0])[0][1] : null;
}
function finishService(S){
  onNight(S, () => settleTheNight(S));
  const d = S.d, seatsBusy = S.seatsBusy, openMinutes = S.openMinutes, peakOccupancy = S.peakOccupancy;
  S.done = true;
  // Smoothed, so one dead Tuesday does not empty the street on Wednesday. This is the number
  // tomorrow's passers-by judge the place on.
  G.lookedFull = G.lookedFull == null ? peakOccupancy : G.lookedFull*0.7 + peakOccupancy*0.3;
  d.lookedFull = +peakOccupancy.toFixed(3);

  d.labor = Object.entries(S.worked || {}).reduce((a, [service, minutes]) =>
    a + minutes/60 * withDuty(service, wageBill), 0);

  // Food is not deducted here: it left the account when it was delivered.
  bankIt("sales", d.revenue); bankIt("wages", -d.labor);

  // The standing order goes in before service. Ordering is a policy you set, not a chore you
  // perform every day -- otherwise this becomes a stocking game.
  // A supplier that cannot deliver is the one risk a deep pantry insures against — which is
  // what makes ordering depth a decision rather than a chore.
  if(G.supplierOut > 0){
    G.supplierOut--;
    if(G.supplierOut === 0) say("", `${siteLabel()}${supplierOf().name} is delivering again.`);
  }
  if(!G.supplierOut && G.standingOrder){       // including the morning they are back
    let spent = 0;
    d.cleared = makeRoom();
    for(const id of menuIngredients()) spent += orderStock(id, suggestedOrder(id));
    if(spent > 0) d.ordered = spent;
  }

  const off = binWhatWentOff();
  off.lost += d.cleared || 0;
  if(off.lost > 0.5){
    G.spoiled += off.lost;
    d.spoiled = off.lost;
    const blame = off.worst ? " — mostly " + off.worst : "";
    say("warn", "Threw out " + formatMoney(off.lost) + " of stock that had gone off" + blame + ".");
  }
  // THE CLOCK IS THE COMPANY'S, NOT THIS RESTAURANT'S. `G.day++` used to live here, which
  // was fine while there was exactly one site and would have advanced the calendar once per
  // restaurant the moment there were two. Both the day and the monthly billing moved up into
  // `advance`, which runs once whatever the size of the group.

  guestsAfterService(S);
  peopleAfterService(S);
  const led = leadCloses(S);
  G.lastNight = { led, cost:unaskedCost(d), day:G.day, events:S.happened || [], guests:S.visits || [], covers:d.covers,
                  lost:{ walked:d.walkouts, wait:d.balkedWait, price:d.balkedPrice, full:d.noTable },
                  takings:Math.round(d.revenue) };

  G.recent.push({ covers:d.covers, walkouts:d.walkouts, revenue:d.revenue, food:d.food, labor:d.labor });
  if(G.recent.length > 30) G.recent.shift();

  if((G.day + 1) % 15 === 0 || G.applicants.length === 0){
    G.applicants = [];
    for(let i=0;i<5;i++) G.applicants.push(makeStaff(i%2===0 ? "cook" : "server"));
  }

  if(G.active === 0) G.history.push({ day:G.day, cash:G.cash, standing:G.rep.standing, covers:d.covers });

  /* EVERY METRIC, EVERY DAY. Aaron: *"the audit log should be keeping track of every single
     metric every day so you can see how every action impacts every other thing over time."*
     Right — and it is the only way to answer "does marketing actually do anything", which the
     summary line cannot: it shows what happened, not what MOVED. A decision's effect lives in
     the difference between the two weeks either side of it, and you cannot subtract what was
     never written down. */
  const bindNow = bindingConstraint(daypartAt(G.windows[0] ? G.windows[0].from : 19));
  G.metrics.push({
    day: G.day, site: G.active,
    covers: d.covers, hands: Math.round(handsBill(d.covers, d.revenue)), revenue: Math.round(d.revenue), food: Math.round(d.food), other: otherMoney(),
    labor: Math.round(d.labor), profit: Math.round(d.revenue - d.food - d.labor),
    cash: Math.round(G.cash),
    sat: +(d.covers ? (d.satTotal||0)/d.covers : 0).toFixed(3), standing: +G.rep.standing.toFixed(3), known: +awareness().toFixed(3),
    walkouts: d.walkouts, balkWait: d.balkedWait, balkPrice: d.balkedPrice,
    noTable: d.noTable, lostMenu: d.lostMenu, remakes: d.remakes||0, spoiled: Math.round(d.spoiled||0),
    seats: G.seats, servable: servableSeats(), cooks: G.cooks.length, servers: G.servers.length,
    pricePos: +pricePosition().toFixed(3),
    menuFit: +menuDrawAt(daypartAt(G.windows[0] ? G.windows[0].from : 19)).toFixed(3),
    roomHr: Math.round(bindNow.room), passHr: Math.round(bindNow.pass),
    marketing: campaign() ? G.campaign.channel + ":" + G.campaign.claim : "-",
    supplier: G.supplier,
    // The metrics row is built FRESH from the day accumulator rather than being the same
    // object, so anything not named here is silently dropped. Complaints were written to `d`
    // and never survived the night -- which read as "nobody had a bad word" no matter how
    // badly the restaurant was run.
    complaints: d.complaints || null, tables: d.tables || null, shifts: d.shifts || null,
    // Averaged per cover here rather than at read time, because the row is all that survives and a
    // sum without its divisor is not a score. Named explicitly, like everything else on this row --
    // anything left out is silently dropped, which is how complaints, tables and lookedFull each
    // went missing in turn.
    axes: d.axes && d.covers
      ? { food:   +(d.axes.food/d.covers).toFixed(3),
          speed:  +(d.axes.speed/d.covers).toFixed(3),
          service:+(d.axes.service/d.covers).toFixed(3),
          value:  +(d.axes.value/d.covers).toFixed(3),
          room:   +(d.axes.room/d.covers).toFixed(3) }
      : null,
    moraleKitchen: +avgMorale(G.cooks).toFixed(3), moraleFloor: +avgMorale(G.servers).toFixed(3),
    lookedFull: d.lookedFull || 0
  });
  if(G.metrics.length > 4000) G.metrics.shift();
  const before = G.metrics[G.metrics.length - 8];                       // what was said at each table is read for last night only, and was most of a save
  if(before) before.tables = null;

  // A DISH'S SALES OVER TIME, which the menu matrix cannot show. Star/Plowhorse/Puzzle/Dog is
  // a SNAPSHOT — what a dish is right now. It cannot answer "what did my last decision do to
  // it", which is the question a player actually has after changing a price. Legible cause and
  // effect is Binding Principle 2, and a classification with no history has no causes in it.
  for(const r of RECIPES){
    const line = G.dishHistory[r.id] || (G.dishHistory[r.id] = []);
    line.push(G.soldToday[r.id] || 0);
    if(line.length > 90) line.shift();
  }
  G.soldToday = {};
  G.pulledTonight = [];      // tomorrow the full card is back on
  projectAfterService();
  firstsAfterService();
  return d;
}

/*
 * WHICH RESTAURANT, AND WHOSE LUCK. A night reads and writes its own site even if the player is
 * looking at another. With more than one restaurant each night also draws from its own stream, so
 * watching one first does not change what happens at the others.
 */
function openService(){
  if(G.sites.length < 2) return beginService();
  const luck = rng(nightSeed(G.seed, G.active, G.day));
  const shared = G.rand;
  G.rand = luck;
  try { const S = beginService(); S.rand = luck; return S; }
  finally { G.rand = shared; }
}
function nightSeed(seed, site, day){
  return (Math.imul(seed ^ 0x9e3779b9, 31) ^ Math.imul(site + 1, 0x85ebca6b) ^ Math.imul(day + 1, 0xc2b2ae35)) >>> 0;
}
function onNight(S, fn){
  return withSite(S.site, () => {
    if(!S.rand) return fn();
    const shared = G.rand;
    G.rand = S.rand;
    try { return fn(); }
    finally { G.rand = shared; }
  });
}

/* The whole night at once, which is what fast-forward, the harnesses and every probe want. */
function runDay(){
  const S = openService();
  runMinutes(S, 0, 1440);
  return finishService(S);
}

function say(kind, text){
  G.log.unshift({ kind, text, day:G.day });
  if(G.log.length > 6000) G.log.pop();   // a real audit log, not the last few nights
}

/* THE RAIL IS AN AUDIT LOG, so it has to contain what the PLAYER did and not only what the
   night did. Aaron: *"we should have literally everything in here, price changes, food added,
   etc, this way you have a complete audit log."* Right, and the gap was structural — decisions
   were recorded into `G.decisions` for the sales-trend attribution and never surfaced anywhere
   the player reads. A log of consequences without their causes cannot be audited. */
function didThat(text){
  say("you", text);
}

/* ---------- interrupts: named problem, named action, named price ---------- */

/* =========================================================================
   THE ADVISOR — ported from the engine, which had it and this did not.

   Aaron: *"we need more insights to be able to make changes."* Right, and the gap was
   structural: the browser build had INTERRUPTS (something has gone wrong, here is the fix) but
   no ADVISOR (here is what to work on, in order). An interrupt only speaks when something
   breaks. An advisor speaks when you ask.

   Three rules carried across from the engine, and they are what make it advice rather than a
   readout:

   1. IT NEVER NAMES THE MECHANISM. It may say "the risotto earns most of anything we sell and
      nobody orders it" and never "this is a Puzzle". Same information, entirely different
      relationship, and only the first leaves the player running the restaurant.
   2. IT SAYS WHAT MATTERS FIRST. Every suggestion being individually correct is worthless if
      the sequence is ruinous — a run that skips seats for want of cash and then spends it on
      an oven two suggestions later. Sorted by urgency.
   3. IT IS ALLOWED TO SAY NOTHING. An advisor that always has an opinion stops being read.
   ========================================================================= */

/* What to actually DO about a station that is short, shared so two pieces of advice about the
   same bottleneck cannot recommend different things. */
/* THE BEST ONE YOU CAN ACTUALLY AFFORD AND FIT — not the cheapest that exists.
 *
 * Aaron, at $1,326,021 in the bank: *"I agree when you are doing well it should not recommend
 * the cheap stuff."* Right, and there is a mechanical reason as well as a tonal one. Premium
 * models are faster AND SMALLER per unit — that is the whole point of the equipment ladder, and
 * it is what makes upgrading an alternative to expanding once the building is full. So once you
 * can afford the good one it is strictly better, and pointing a millionaire at a second-hand
 * deck oven is not modest, it is wrong.
 *
 * Ranked by throughput per unit — speed times how many plates it holds — because that is what
 * the pass actually cares about, not the price.
 */
function bestFor(station){
  const fits = EQUIPMENT.filter(e => e.station === station &&
                 G.cash >= e.cost && freeArea() >= e.foot);
  if(!fits.length) return null;
  return fits.sort((a,b) => (b.speed*(b.holds||1)) - (a.speed*(a.holds||1)))[0];
}

/* Still wanted where the question is "is there ANY move here", and as the modest alternative
   offered alongside the good one. */
function cheapestFor(station){
  const fits = EQUIPMENT.filter(e => e.station === station &&
                 G.cash >= e.cost && freeArea() >= e.foot);
  return fits.sort((a,b)=>a.cost-b.cost)[0] || null;
}
function fitsNow(lim){
  return lim && lim.kind === "station" && cheapestFor(lim.station) !== null;
}
function upgradeFor(station){
  // The SLOWEST unit is the one to replace. `from` is the catalogue entry, because an owned
  // unit carries no price or station, and both the button label and the sale need them.
  const slowest = (G.stations[station] || []).slice().sort((a,b)=>a.speed-b.speed)[0];
  const owned = slowest && EQUIPMENT.filter(e => e.id === slowest.id)[0];
  if(!owned) return null;
  const better = EQUIPMENT.filter(e => e.station === station &&
                   e.speed > owned.speed && e.foot < owned.foot && canSwap(owned, e))
                 .sort((a,b)=>b.speed-a.speed)[0];
  return better ? { from: owned, to: better, station } : null;
}

/* The most worn cooking machine, and the best thing that could replace it: a better model if there is
   one the money and the floor allow, otherwise the same again, new. Null while nothing is near half. */
function wornOut(){
  let worst = null;
  for(const st in G.stations){
    if(STORAGE_STATIONS_JS[st]) continue;
    for(const u of G.stations[st]){
      const cond = unitCondition(u);
      if((u.down || cond < WEAR.warnBelow) && (!worst || cond < worst.cond)) worst = { u, cond };
    }
  }
  if(!worst) return null;
  const from = EQUIPMENT.find(e => e.id === worst.u.id);
  if(!from) return null;
  const pull = e => e.speed * (e.holds || 1);
  const to = EQUIPMENT.filter(e => e.station === from.station && pull(e) >= pull(from) && canSwap(from, e) &&
                              G.cash + Math.round(from.cost * RESALE_RATE) - e.cost >= cashReserve(1))
                      .sort((a, b) => pull(b) - pull(a))[0] || null;
  return { from, to, cond:worst.cond, down:!!worst.u.down };
}

/* Affordable and fits ONCE the old unit is out. */
function canSwap(from, to){
  return G.cash + Math.round(from.cost * RESALE_RATE) >= to.cost && freeArea() + from.foot >= to.foot;
}

/* One step, not a sale then a purchase. As two calls, the "do not sell your last oven" guard
   refused the sale on a one-unit station, so the button did nothing or quietly bought a
   second unit. A swap never leaves the station empty. */
function swapEquip(from, to){
  const units = G.stations[from.station] || [];
  // The most worn one of that model goes, not whichever happens to be first.
  let i = -1;
  units.forEach((u, n) => { if(u.id === from.id && (i < 0 || (u.fitted || 0) < (units[i].fitted || 0))) i = n; });
  if(i < 0 || !canSwap(from, to)) return false;
  units.splice(i, 1);
  const back = Math.round(from.cost * RESALE_RATE);
  bankIt("equipment", back);
  didThat(`Sold a ${from.name} — $${back.toLocaleString()} back, to make way for a ${to.id === from.id ? "new" : "better"} one.`);
  buyEquip(to);
  return true;
}

/* WHAT THE RESTAURANT HAS ACTUALLY TRADED LATELY. Summed off the metrics rows, so `food` is the cost
   of food SERVED rather than money spent on deliveries -- see the note in the prime-cost rule for why
   that distinction made the advisor lie to a new player on day five. */
function recentTrade(days){
  const rows = G.metrics.slice(-(days || 30)).filter(x => x.covers > 0);
  const out = { revenue:0, food:0, labor:0, covers:0, days:rows.length };
  for(const r of rows){ out.revenue += r.revenue; out.food += r.food; out.labor += r.labor; out.covers += r.covers; }
  return out;
}

/* HOW MANY PLATES THE KITCHEN CAN PHYSICALLY HAVE IN THE AIR.
 *
 * A cook needs a station slot to work on -- placePlate needs BOTH a free slot and a free cook -- so
 * once plateCapacity() reaches the number of slots on the stations, another cook literally cannot
 * plate anything. They stand there drawing a wage.
 *
 * Aaron: "we need to make sure that we don't end up with like 10 chefs, I think that is just too
 * ridiculous." Measured on 48 seats with ten slots across the stations: covers plateau at THREE
 * cooks (102.7 a day) and never improve, while the money collapses -- $729 a day at three, $305 at
 * six, and MINUS $127 at ten, with prime cost at 109%. And the advice said [kitchen] at one, two,
 * three AND four, because nothing in it knew where the ceiling was.
 */
function stationSlots(){
  let slots = 0;
  for(const st in G.stations){
    if(STORAGE_STATIONS_JS[st]) continue;
    slots += plateSlotsOn(st);
  }
  return slots;
}
/* IS THE KITCHEN ACTUALLY THE THING STOPPING YOU?
 *
 * A ceiling is not a constraint until you are under it. At three cooks the advisor reckoned the pass
 * allowed 30 covers an hour and the room 32, so the pass was "tightest" and it asked for a fourth --
 * but the restaurant was only sending 21 an hour, comfortably below BOTH. The street was the limit,
 * and a fourth cook took the money from $729 a day to $546 while covers did not move.
 *
 * So capacity advice has to check that capacity is being USED before asking for more of it. */
function kitchenIsTheLimit(dp){
  const lim = passLimit(dp || daypartAt(G.windows[0] ? G.windows[0].from : 19));
  if(!lim || lim.allows <= 0) return false;
  const recent = G.metrics.slice(-14).filter(x => x.covers > 0);
  if(recent.length < 7) return true;                 // too new to tell; do not block the advice
  const perHour = recent.reduce((a,x) => a + x.covers, 0) / recent.length / Math.max(1, openHours());
  if(perHour >= lim.allows * 0.75) return true;
  // AN AVERAGE HIDES THE RUSH. A city kitchen open all day looked 60% used while 235 people a night
  // left at the peak, so nothing was said for two years with $900k in the bank. People leaving is
  // the evidence -- unless the room is plainly the tighter half, when no cook would seat them.
  const left = recent.reduce((a,x) => a + (x.noTable||0) + (x.balkWait||0), 0) / recent.length;
  const bind = bindingConstraint(dp || daypartAt(G.windows[0] ? G.windows[0].from : 19));
  return left >= perHour * openHours() * 0.25 && bind.pass <= bind.room * 1.15;
}

/* Would one more cook put a single extra plate up? */
function anotherCookWouldWork(){
  const slots = stationSlots();
  if(slots <= 0) return false;
  const skill = G.cooks.length ? avgSkill(G.cooks) : 0.5;
  const withOne = Math.floor(G.cooks.reduce((a,c)=>a + PLATES_PER_COOK*(0.7+c.skill*0.6), 0)
                             + PLATES_PER_COOK*(0.7+skill*0.6));
  return Math.min(plateCapacity(), slots) < Math.min(withOne, slots);
}

/* DOES ANOTHER PAIR OF HANDS ACTUALLY PAY?
 *
 * Aaron's day-47 run is the reason this exists. The advice said "hire a server" and he did, twice,
 * at $17.28 an hour. servableSeats() is min(seats, servers x 14 x skill), so on a SIXTEEN-seat room a
 * second server unlocked exactly TWO seats -- about seven covers across a five-hour dinner, roughly
 * $80 of margin, against $86 of wage. The game told him to make a losing move and then showed him
 * the loss. Twenty-seven nights later he was $862 poorer than when he hired.
 *
 * That is also precisely the thing he asked for: "we shouldn't have to hire more cooks right from
 * day 1, this should be a slow progression." Staffing up is supposed to be something a room EARNS.
 * So the advice now does the arithmetic first, and when it does not pay it says which half is really
 * short -- which on a sixteen-seat room is the tables, not the floor.
 */
function anotherServerPays(){
  const have = servableSeats();
  const skill = G.servers.length ? avgSkill(G.servers) : 0.5;
  const withOne = Math.min(G.seats, Math.floor((G.servers.length + 1) * SEATS_PER_SERVER * (0.7 + skill*0.6)));
  const unlocked = Math.max(0, withOne - have);

  const hours = openHours();
  const sittings = dwellNow() > 0 ? (hours*60)/dwellNow() : 1;
  const covers = unlocked * sittings;

  // Priced off what this restaurant actually takes per cover, not off the menu -- the card and the
  // card's takings are different numbers once people balk.
  const tr = recentTrade(30);
  const perCover = tr.covers > 0 ? (tr.revenue - tr.food)/tr.covers : 0;
  const margin = covers * perCover;
  const wage = marketWage({ role:"server", skill:0.5 }) * hours;
  return { unlocked, covers, margin, wage, pays: margin > wage * 1.15, perCover };
}


/* ==========================================================================================
 * KEEPING SOMEBODY.
 *
 * An offer is a decision with a real price on both sides: match it and the wage is higher for ever,
 * or let them walk and lose the skill. Matching is NOT always right -- a 5.0/5 server on a sixteen-
 * seat room is already more than the floor needs, and paying over the odds to keep them is how a
 * prime cost gets away from you.
 * ========================================================================================== */
function staffWithOffers(){
  return [...G.cooks, ...G.servers].filter(p => p.offer);
}
/* WHETHER THEY TAKE IT, which is not a certainty and should not be. Aaron: "they might not always
   accept but you should have pretty good odds if they are happy and you match and very very good
   odds if you beat the offer."
   Two things decide it: how they feel about working here, and how the money compares to what they
   have been offered. Capped below 1, because somebody who has already decided to go sometimes goes. */
const KEEP = { base:0.25, fromMood:0.45, fromMoney:0.40, ceiling:0.97, beatBy:0.12 };
function keepChance(person, wage){
  if(!person || !person.offer) return 0;
  const mood = person.morale == null ? moraleTarget(person) : person.morale;
  const ratio = wage / person.offer.wage;
  const money = clamp01((ratio - 0.90) / 0.30);        // 0.33 at a match, 1.0 at 20% over
  return Math.min(KEEP.ceiling, clamp01(KEEP.base + mood*KEEP.fromMood + money*KEEP.fromMoney));
}

/* Put a number to them. Returns true if they stayed. */
function answerOffer(person, wage){
  if(!person || !person.offer) return false;
  const was = person.wage;
  const chance = keepChance(person, wage);
  const offered = person.offer.wage;
  if(G.rand() < chance){
    person.wage = +wage.toFixed(2);
    person.offer = null;
    // Being kept is worth something in itself, beyond the money.
    person.morale = clamp01((person.morale == null ? moraleTarget(person) : person.morale) + 0.12);
    didThat(`${person.name} is staying — $${was.toFixed(2)} to $${person.wage.toFixed(2)}/hr` +
            (wage > offered ? `, which beats what they were offered.` : `, matching what they were offered.`));
    return true;
  }
  const list = person.role === "cook" ? G.cooks : G.servers;
  const i = list.indexOf(person);
  if(i >= 0){ list.splice(i, 1); lostToRival(person); }
  didThat(`${person.name} turned it down and went anyway — ` +
          `${person.role} at ${(person.skill*5).toFixed(1)}/5. ` +
          (person.offer && person.offer.mood < 0.5
            ? `They had not been happy for a while; it was never only the money.`
            : `Sometimes somebody has already decided.`));
  return false;
}

function matchOffer(person){
  return person && person.offer ? answerOffer(person, person.offer.wage) : false;
}
function beatOffer(person){
  return person && person.offer ? answerOffer(person, person.offer.wage * (1 + KEEP.beatBy)) : false;
}
function letThemGo(person){
  const list = person.role === "cook" ? G.cooks : G.servers;
  const i = list.indexOf(person);
  if(i < 0) return false;
  list.splice(i, 1);
  lostToRival(person);
  didThat(`${person.name} has gone — ${person.role} at ${(person.skill*5).toFixed(1)}/5. ` +
          `${list.length} ${person.role}${list.length===1?"":"s"} left.`);
  return true;
}
/* Once a day: anybody whose deadline has passed without an answer has taken the other job. */
function resolveOffers(){
  for(const person of staffWithOffers()){
    if(G.day < person.offer.by) continue;
    const list = person.role === "cook" ? G.cooks : G.servers;
    const i = list.indexOf(person);
    if(i >= 0){
      list.splice(i, 1);
      lostToRival(person);
      say("bad", siteLabel() + person.name + " took the other job — nobody answered it. " +
          person.role + " at " + (person.skill*5).toFixed(1) + "/5 gone, " +
          list.length + " " + person.role + (list.length===1?"":"s") + " left.");
    }
  }
}

/* ==========================================================================================
 * DEVELOPMENT.
 *
 * A dish you have worked on is permanently better and permanently worth more. It behaves exactly
 * like an EXTRA that costs nothing to serve -- which is what a perfected recipe is -- so it plugs
 * into the two places extras already plug into: the food score, and the DESIGNED price.
 *
 * That second one is the quiet half and it is the reason this is worth having. `markup` is price
 * over designed price, so lifting the designed price means the same dollar figure reads as better
 * value. A developed dish can carry a higher charge without the value penalty biting -- which is
 * precisely what a signature dish is in a real restaurant.
 *
 * THE DECISION IS WHICH DISH, NOT WHETHER. One at a time, deliberately. A budget that improved the
 * whole card would be a vending machine: insert money, receive quality. Backing the margherita has
 * to mean not backing the sea bass, and the money has to be money the oven wanted.
 * ========================================================================================== */
const RND = {
  // Cumulative spend for each level.
  tiers: [3000, 10000, 24000],

  // TWO LIFTS, AND THE PRICE ONE IS THE PAYOFF. The first version gave both at 0.08 a level and the
  // result was a terrible trade: a year of proper development cost $21,650 and moved Food from 3.1
  // to 3.2. The reason is dilution -- the margherita is 28% of what sells, so +0.08 on it is +0.02
  // on the average plate and +0.009 of satisfaction. Quality spread that thin can never repay
  // anything.
  //
  // What DOES pay on a restaurant that is turning people away is price: a fixed number of covers,
  // each worth more. designedPrice is what markup is measured against, so lifting it lets a
  // developed dish carry a much higher charge at the same perceived value. That is also what a
  // signature dish actually is -- not subtly nicer, but worth paying for.
  lift: 0.08,             // on the plate: modest, on the same scale as a good extra
  priceLift: 0.15,        // on what it is worth: the real return
  tiers_label: ["worked on", "well developed", "as good as it gets"]
};
const RND_SPEND = [
  { id:"off",     label:"Nothing right now",            perMonth:0 },
  { id:"evenings",label:"A few evenings a week",        perMonth:600 },
  { id:"proper",  label:"Proper development time",      perMonth:1800 },
  { id:"project", label:"The kitchen's main project",   perMonth:4500 }
];

function rndState(){ return G.rnd || (G.rnd = { spend:0, on:null, progress:{}, level:{} }); }
function refineLevel(id){ return rndState().level[id] || 0; }
function refineLift(id){ return refineLevel(id) * RND.lift; }
function refinePriceLift(id){ return refineLevel(id) * RND.priceLift; }
function refineLabel(id){
  const l = refineLevel(id);
  return l ? RND.tiers_label[l-1] : "";
}
/* How far the current project is through its next level, for the panel. */
function rndProgress(){
  const r = rndState();
  if(!r.on) return null;
  const lvl = refineLevel(r.on);
  if(lvl >= RND.tiers.length) return { done:true, level:lvl };
  const had = lvl > 0 ? RND.tiers[lvl-1] : 0;
  const need = RND.tiers[lvl];
  const at = r.progress[r.on] || 0;
  return { done:false, level:lvl, at, need, had,
           share: (at - had) / Math.max(1, need - had) };
}

/* Once a month, with the rest of the bills. Charged whether or not it lands anything, because that
   is what a development budget is. */
function spendOnDevelopment(){
  const r = rndState();
  const tier = RND_SPEND.filter(x => x.perMonth === r.spend)[0];
  if(!r.on || !r.spend || !tier) return;
  if(refineLevel(r.on) >= RND.tiers.length) return;      // nothing left to find

  bankIt("development", -r.spend);
  developDish(r.on, r.spend * comesWith("develop"));
}
/* So many dollars' worth of work on a dish, and whatever it reaches. */
function developDish(id, worth){
  const r = rndState(), dish = RECIPES.filter(x => x.id === id)[0];
  r.progress[id] = (r.progress[id] || 0) + worth;
  let lvl = refineLevel(id);
  while(lvl < RND.tiers.length && r.progress[id] >= RND.tiers[lvl]){
    lvl++;
    r.level[id] = lvl;
    say("good", `The ${dish ? dish.name : id} is ${RND.tiers_label[lvl-1]} — ` +
                `better on the plate, and worth more for it.`);
  }
}

function setDevelopment(dishId, perMonth){
  const r = rndState();
  r.on = dishId || null;
  r.spend = perMonth || 0;
  const dish = RECIPES.filter(x => x.id === r.on)[0];
  const tier = RND_SPEND.filter(x => x.perMonth === r.spend)[0];
  didThat(r.on && r.spend
    ? `Development: ${dish ? dish.name : r.on}, ${tier ? tier.label.toLowerCase() : ""} ` +
      `($${r.spend.toLocaleString()} a month).`
    : `Development stopped.`);
  return true;
}

/* ==========================================================================================
 * SAVING.
 *
 * There was none at all: closing the tab lost the restaurant. For a game paced in real time over
 * several sittings that is not a missing feature, it is a reason not to play.
 *
 * THREE THINGS DO NOT SURVIVE JSON and each one would corrupt a run silently:
 *
 *   `onMenu` is a Set, which JSON.stringify turns into {} -- an empty card, every dish gone.
 *   `rand` is a closure over the generator's state. Re-seeding it on load would replay the same
 *     numbers from day zero; dropping it would make the seed in the header a lie.
 *   The site fields are PROXIED off G.sites[G.active], so they enumerate on G and would be written
 *     twice -- once on the company and once on the restaurant -- and the copy on the company would
 *     win on load and quietly become shared between every site.
 *
 * So this walks the shape deliberately rather than stringifying the object.
 * ========================================================================================== */
const SAVE_KEY = "thepass.save.v1";
const SAVE_VERSION = 2;                 // adding a field needs no new number; changing one does, and a step in MIGRATIONS

/* A save from when things wore out slower keeps the condition it had, rather than waking up to a kitchen
   full of wrecks. */
function slowerWear(s, day){
  for(const st in s.stations || {}) for(const u of s.stations[st]) u.fitted = Math.round(day - (day - (u.fitted || 0)) * 0.4);
  for(const f of s.fittings || []) f.installedOn = Math.round(day - (day - (f.installedOn || 0)) * 0.5);
}
function serialiseSite(s){
  const out = {};
  for(const k in s) if(Object.prototype.hasOwnProperty.call(s, k)) out[k] = s[k];
  out.onMenu = [...s.onMenu];                 // a Set becomes {} in JSON
  out.interrupt = null;                       // its buttons are functions; words alone are kept as `news`
  return out;
}
function deserialiseSite(raw){
  // Filled from a new restaurant, then overwritten, so a field added after this save was made has a value.
  const fresh = newSite(raw.site, raw.id, raw.name), s = Object.assign({}, fresh, raw);
  for(const k of ["prices", "ledger", "today", "rep"]) s[k] = Object.assign({}, fresh[k], raw[k]);
  if(raw.rep && raw.rep.word == null) s.rep.word = s.rep.meals;      // before word of mouth, the count of meals was it
  // Two where a save without one means something else than a new restaurant does: never taxed yet, and a cook who is paid.
  if(raw.taxedTo === undefined) s.taxedTo = null;
  if(raw.chefIsYou === undefined) s.chefIsYou = false;
  s.onMenu = new Set(raw.onMenu || fresh.onMenu);
  adoptOldRegulars(s);
  s.guests = s.guests || [];
  s.threads = s.threads || [];
  s.diary = s.diary || [];
  if(s.warned === undefined) s.warned = null;
  s.earned = s.earned || []; s.past = s.past || [];
  s.bonds = s.bonds || [];
  s.style = s.style || "even";
  s.project = s.project || null;
  s.projectsTried = s.projectsTried || {};
  s.habits = s.habits || {};
  s.touches = s.touches || {};
  s.eventsSeen = s.eventsSeen || {};
  return s;
}

/* ==========================================================================================
 * THE COMPETITION CIRCUIT.
 *
 * Aaron's design, from the first star conversation: "win a cooking competition, maybe 1 star is like
 * win a local cooking competition then regional for another star then state, then national then
 * global" -- and the condition that makes it a system rather than a button: "to win a competition you
 * need to have a dish to put into the competition and the way to uplevel dishes is by investing R&D."
 *
 * So you enter A DISH, days ahead, for a fee you can lose. The judging runs through every system in
 * the game -- what you source, who cooks, what machine it comes off, what is on the plate, and how
 * far you have developed it -- so every upgrade the player has ever bought reports to one podium.
 * The field is NAMED chefs with real scores, you see who beat you and on what, and the verdict names
 * YOUR weakest component, because a loss you cannot act on is the thing this game does not do.
 *
 * Entering is repeatable (the prize money and the noise are real), but the star ladder latches on
 * the FIRST win at each tier. Tiers unlock with stars, so the circuit climbs with you: the fair is
 * anyone's; the World's Table wants a name.
 * ========================================================================================== */
// A CALENDAR, NOT A TREADMILL. The first cut ran the fair every forty days and Aaron caught what
// that does: "the stakes should be pretty high... not every 40 days." An event you can re-enter next
// month is a chore; one that comes twice a year is something you PREPARE for, and losing it means
// losing a season. The fair runs twice a year; everything above it is annual, staggered through the
// calendar so some podium is always a few months out. Fees and prizes scale to match the rarity.
const ENTRY_WINDOW = 60;                 // entries open this many days before the judging
const COMPETITIONS = [
  { id:"local",    name:"The Harvest Street Fair", every:180, offset:90,  fee:500,   prize:2500,
    field:[0.45,0.62], blurb:"Trestle tables and the whole street. Twice a year, anyone can enter." },
  { id:"regional", name:"The County Plate",        every:360, offset:180, fee:2000,  prize:8000,
    field:[0.58,0.74], blurb:"Every serious kitchen within an hour's drive. Once a year." },
  { id:"state",    name:"The State Table",         every:360, offset:240, fee:5000,  prize:20000,
    field:[0.74,0.94], blurb:"The rooms that get written about." },
  { id:"national", name:"The National Palate",     every:360, offset:300, fee:12000, prize:45000,
    field:[0.86,1.08], blurb:"Television cameras and chefs with books." },
  // THE TOP FIELD CONTAINS GENUINE PEERS. At [0.94,1.20] the measured endgame build -- premium
  // stock, a 4.6/5 chef, the hearth, a fully developed dish -- won 60 entries out of 60, because the
  // best rival could not reach its 1.27 plate. The chefs at the World's Table have all of that too.
  // What breaks the near-tie open is extras, paid for on every plate: owning the top table costs
  // garnish courage.
  { id:"global",   name:"The World's Table",       every:360, offset:350, fee:30000, prize:100000,
    field:[0.98,1.28], blurb:"The best plates on earth, and yours. Once a year." }
];

/* THE THEME AND THE BASKET -- Aaron's surprise element, built under the house rule that nothing is
 * a dice roll wearing a story. The theme is ANNOUNCED, so you can enter the dish that suits it or
 * develop one that will. The basket arrives on the eve of judging and stops the clock: three market
 * ingredients, each described by what it IS, and the right pick is INFERABLE -- match the theme or
 * your own dish's character and it lifts the plate; clash with both and it drags it; leave the
 * basket untouched and the judges note the timidity. A player who knows their dish reads it right,
 * which is the difference between a skill test and a coin flip. */
const COMP_THEMES = [
  { tag:"seafood", label:"From the sea" },
  { tag:"luxury",  label:"No expense spared" },
  { tag:"classic", label:"The old ways" },
  { tag:"light",   label:"Clean and bright" },
  { tag:"rich",    label:"Depth and comfort" }
];
const COMP_BASKET = [
  { name:"wild roe",            tags:["seafood","luxury"] },
  { name:"black truffle",       tags:["luxury","rich"] },
  { name:"preserved lemon",     tags:["light","seafood"] },
  { name:"aged parmesan",       tags:["classic","rich"] },
  { name:"heritage tomatoes",   tags:["classic","light"] },
  { name:"brown butter",        tags:["rich","classic"] },
  { name:"yuzu",                tags:["light"] },
  { name:"bone marrow",         tags:["rich"] },
  { name:"saffron",             tags:["luxury","seafood"] }
];
// READING IT RIGHT MOSTLY AVOIDS THE TRAP. The first values (+0.08 for a fit) handed the player a
// free development level on the day, and the measured fair went from a 3% contest to a 72% stroll
// for a day-one kitchen -- because the RIVALS, whose scores are already those of competent entrants,
// were not getting the same gift. Everyone at the table can read a basket; what separates the field
// is who fumbles it. So: a small flourish for the right pick, a real cost for the wrong one, and the
// judges' contempt for walking past.
const BASKET = { fit:0.02, miss:-0.09, ignored:-0.05 };

function compThemeFor(c, on){
  // Deterministic per occurrence, so the theme is a fact of the calendar rather than a reroll.
  return COMP_THEMES[(Math.floor(on / c.every) + compTierIndex(c.id)) % COMP_THEMES.length];
}
/* Does this pick suit the night? Fit = shares a tag with the theme or with the dish itself. */
function basketFit(option, dishId, theme){
  const r = RECIPES.filter(x => x.id === dishId)[0];
  const likes = new Set((r ? r.tags : []).concat([theme.tag]));
  return option.tags.some(t => likes.has(t));
}
function chooseBasket(idx){
  const e = G.comps.entry;
  if(!e || !e.basket || e.pick != null) return false;
  e.pick = idx;
  const opt = e.basket[idx];
  const fit = basketFit(opt, e.dishId, e.theme);
  didThat(`Took the ${opt.name} from the basket${fit ? " — it suits the plate." : "."}`);
  return true;
}
const COMP_RIVAL_NAMES = ["Lena Moreau","Dmitri Volkov","Priya Nair","Marco Esposito","Yuki Tanaka",
  "Claude Berger","Rosa Delgado","Ewan MacLeod","Amara Diallo","Henrik Sorensen"];

function compTierIndex(id){ return COMPETITIONS.findIndex(c => c.id === id); }
// Winning a table opens the next one. It used to want stars, and the stars want a second restaurant and a
// city address, so one exceptional kitchen could never cook for the title it was good enough to win.
function compUnlocked(c){
  const i = compTierIndex(c.id);
  return i <= 0 || starsEarned() >= i || !!(G.comps.won || {})[COMPETITIONS[i - 1].id];
}
function compNextOn(c){
  const off = c.offset || 0;
  return Math.ceil((G.day + 1 - off) / c.every) * c.every + off;
}
function compEntriesOpen(c){ return compNextOn(c) - G.day <= ENTRY_WINDOW; }

/* What the entered plate scores, from everything the restaurant is.
 *
 * clamp01 on the BASE only: a competition plate is the best version of the dish, so development and
 * garnish push past what a service plate can score -- which is the design doing what Aaron asked,
 * since the top fields sit above 1.0 and are unreachable without developed dishes. Weights halved on
 * extras because bought garnish is not craft. */
function compScore(dishId){
  const r = RECIPES.filter(x => x.id === dishId)[0];
  if(!r) return null;
  const parts = {
    ingredients: ingredientQuality(),
    kitchen: 0.6 + avgSkill(G.cooks) * 0.8,
    machine: stationCraft(r.station),
    extras: extrasLift(r.id) * 0.4,
    development: refineLift(r.id)
  };
  // SOFT COMPRESSION ABOVE 1, NOT A HARD CLAMP. The first version clamped the product at 1 and the
  // probe caught it saturating: with premium stock aboard, a better brigade and a better machine
  // added NOTHING (0.85 -> 0.85 -> 0.85), which breaks the whole thesis that the judges taste
  // everything. Above 1, further excellence counts at under half weight -- the last few points are
  // the hardest, which is also just true of cooking.
  const raw = parts.ingredients * parts.kitchen * parts.machine;
  const base = raw <= 1 ? raw : 1 + (raw - 1) * 0.45;
  return { r, parts, total: base * 0.85 + parts.extras + parts.development };
}

function enterCompetition(tierId, dishId){
  const c = COMPETITIONS.filter(x => x.id === tierId)[0];
  if(!c || !compUnlocked(c)) return false;
  if(G.comps.entry) return false;                       // one entry at a time: the kitchen has a focus
  if(G.cash < c.fee) return false;
  const r = RECIPES.filter(x => x.id === dishId)[0];
  if(!r || !G.onMenu.has(dishId) || r.cat === "drink") return false;

  if(!compEntriesOpen(c)) return false;                 // the window is part of the calendar's weight

  bankIt("entry", -c.fee);
  const on = compNextOn(c);
  rivalArrives("competition");
  G.comps.entry = { tier: tierId, dishId, on, fee: c.fee, theme: compThemeFor(c, on),
                    basket: null, pick: null };
  didThat(`Entered the ${r.name} in ${c.name} — $${c.fee.toLocaleString()}, judged on day ${on}. ` +
          `This year's theme: ${G.comps.entry.theme.label.toLowerCase()}. The kitchen will be at the ` +
          `competition that night.`);
  return true;
}

/* The basket, revealed on the eve. Three options, at least one of which genuinely suits -- the test
   is reading, not luck, so a basket with no right answer is not allowed to be dealt. */
function revealBasket(){
  const e = G.comps.entry;
  if(!e || e.basket || G.day < e.on - 1) return null;
  for(let tries = 0; tries < 20; tries++){
    const deck = COMP_BASKET.slice();
    const opts = [];
    for(let i = 0; i < 3; i++) opts.push(deck.splice(Math.floor(G.rand() * deck.length), 1)[0]);
    if(opts.some(o => basketFit(o, e.dishId, e.theme))){ e.basket = opts; return opts; }
  }
  e.basket = COMP_BASKET.slice(0, 3);
  return e.basket;
}

/* The podium, the day it falls due. Returns the result so the day loop can stop the clock on it. */
function resolveCompetition(){
  const e = G.comps.entry;
  if(!e || G.day < e.on) return null;
  const c = COMPETITIONS.filter(x => x.id === e.tier)[0];
  const mine = compScore(e.dishId);
  G.comps.entry = null;
  if(!mine){ return null; }

  // The field: four named rivals drawn from the tier's range, each with the same day-of jitter you
  // get -- judges have moods, but the moods are small and they cut both ways.
  const jitter = () => 0.94 + G.rand() * 0.12;
  const field = [];
  for(let i = 0; i < 4; i++){
    const q = c.field[0] + G.rand() * (c.field[1] - c.field[0]);
    field.push({ name: COMP_RIVAL_NAMES[Math.floor(G.rand() * COMP_RIVAL_NAMES.length)],
                 score: q * jitter() });
  }
  // Your rival takes one of the four places when the tier is their level. Drawn after the others,
  // so the main stream is the same whether they are there or not.
  const plate = rivalPlate(c);
  if(rivalOpen()){
    const spare = COMP_RIVAL_NAMES.find(n => n !== G.rival.name && !field.some(x => x.name === n));
    for(const x of field) if(x.name === G.rival.name) x.name = spare;
  }
  if(plate != null) field[0] = { name: G.rival.name, score: plate * (0.94 + G.randRival() * 0.12), rival: true };
  // The theme was announced at entry; a dish that suits it carries the room.
  const themed = mine.r.tags && mine.r.tags.includes(e.theme.tag);
  // The basket: read right it lifts, read wrong it drags, left untouched the judges call it timid.
  let basketNote = "", basketLift = 0;
  if(e.pick != null && e.basket){
    const opt = e.basket[e.pick];
    const fit = basketFit(opt, e.dishId, e.theme);
    basketLift = fit ? BASKET.fit : BASKET.miss;
    basketNote = fit ? `The ${opt.name} suited the plate.` : `The ${opt.name} fought the plate.`;
  } else if(e.basket){
    basketLift = BASKET.ignored;
    basketNote = `You left the basket untouched, and the judges noted the timidity.`;
  }
  const yours = (mine.total + (themed ? 0.04 : 0) + basketLift) * jitter();
  const podium = field.concat([{ name: "you", score: yours, you: true }])
                      .sort((a,b) => b.score - a.score);
  const place = podium.findIndex(x => x.you) + 1;
  const won = place === 1;

  // What was weakest, named -- a loss you cannot act on is not allowed here.
  const weigh = [["ingredients", mine.parts.ingredients, "what you source"],
                 ["kitchen", mine.parts.kitchen / 1.4, "who is cooking"],
                 ["machine", (mine.parts.machine - 1) / 0.18 + 0.5, "the kit it comes off"],
                 ["development", mine.parts.development / (RND.lift * RND.tiers.length), "how far the dish is developed"]]
                .sort((a,b) => a[1] - b[1]);
  const weakest = weigh[0];

  if(won){
    bankIt("prize", c.prize);
    if(!G.comps.won[e.tier]) G.comps.won[e.tier] = G.day;
    else if(compTierIndex(e.tier) === COMPETITIONS.length - 1) G.comps.defended = (G.comps.defended || 0) + 1;
    // THE KITCHEN WAS THERE. Pride is morale, and a brigade that just won something walks taller for
    // months -- which also makes them harder to poach, through the machinery that already exists.
    for(const pp of [...G.cooks, ...G.servers])
      pp.morale = clamp01((pp.morale == null ? moraleTarget(pp) : pp.morale) + 0.15);
    // A win is NEWS: it moves how many people have heard of you far more than it moves what they
    // think -- standing stays earned a plate at a time, with only a nudge for the headline.
    G.rep.word = (G.rep.word == null ? G.rep.meals : G.rep.word) + 900 * (compTierIndex(e.tier) + 1);
    G.rep.standing = clamp01(G.rep.standing + 0.015);
    say("good", `FIRST at ${c.name} — the ${mine.r.name} won it. $${c.prize.toLocaleString()} in prize ` +
                `money, and everybody is talking about it.`);
  } else {
    // A RIVALRY IS A NAME THAT KEEPS BEATING YOU. The circuit remembers who took it, so the second
    // loss to the same chef reads as a grudge rather than a reroll -- the cheapest possible seed of
    // rivals who are somebody, which this game has wanted for a long time.
    const winner = podium[0].name;
    G.comps.beatenBy = G.comps.beatenBy || {};
    G.comps.beatenBy[winner] = (G.comps.beatenBy[winner] || 0) + 1;
    const grudge = G.comps.beatenBy[winner] >= 2
      ? ` That is ${G.comps.beatenBy[winner]} times ${winner.split(" ")[0]} has finished above you.` : ``;
    say("bad", `${place}${place===2?"nd":place===3?"rd":"th"} at ${c.name} — ${winner}'s plate ` +
               `took it. The judges' note: yours was weakest on ${weakest[2]}.` + grudge +
               (basketNote ? ` ${basketNote}` : ``));
  }

  const them = field.find(x => x.rival);
  if(them) judgedAgainstRival(yours, them.score);

  const result = { tier: e.tier, name: c.name, dish: mine.r.name, place, won,
                   podium: podium.map(x => ({ name: x.you ? "You" : x.name, score: x.score })),
                   weakest: weakest[2], prize: won ? c.prize : 0, yours,
                   basketNote, themed, theme: e.theme.label };
  G.comps.lastResult = Object.assign({ day: G.day }, result);
  return result;
}

/* ==========================================================================================
 * THE BANK.
 *
 * Automatic rather than offered, deliberately. "Take a loan or close right now" is a choice with one
 * sensible answer, and asking it every night a restaurant is underwater is the nagging failure this
 * project has already fixed twice. So the bank simply covers you, says so plainly, and starts a clock
 * -- and the real decision becomes what you do with the year.
 * ========================================================================================== */
// FOUR MONTHS OF FLOAT, NOT ONE. At one the loan bought a single month and the restaurant was
// underwater again before anything could be turned around -- measured: covered on day 150, back under
// by day 271, and -$38,569 by the time the year was up. A grace period you cannot survive is not a
// grace period, so the loan has to be a genuine runway.
const LOAN = { months:12, monthlyRate:0.015, floatMonths:4, least:30000, against:0.5 };

function loanOwed(){ return G.loan ? G.loan.owed : 0; }
function loanDaysLeft(){ return G.loan ? Math.max(0, G.loan.dueOn - G.day) : 0; }

function takeLoan(){
  if(G.loan) return;
  // Clear the hole and leave a month of working capital, or the loan buys one night and ends.
  // Against what you own, not in proportion to what you are losing: a bank does not back a hole because it is deep.
  const backs = Math.max(LOAN.least, G.sites.reduce((a, s, i) => a + restaurantValue(i).total, 0) * LOAN.against);
  const need = Math.max(0, -G.cash) + Math.min(monthlyBurn()*LOAN.floatMonths, backs);
  const amount = Math.max(10000, Math.ceil(need/1000)*1000);
  G.loan = { amount, owed: amount, takenOn: G.day, dueOn: G.day + LOAN.months*30 };
  bankIt("loan", amount);
  say("bad", `The account went under. The bank has covered it with ${formatMoney(amount)}, repayable in ` +
             `${LOAN.months} months — day ${G.loan.dueOn}. Clear it or the restaurant closes.`);
}

function repayLoan(){
  if(!G.loan || G.cash < G.loan.owed) return false;
  const paid = G.loan.owed;
  bankIt("repaid", -paid);
  G.loan = null;
  didThat(`Loan cleared — ${formatMoney(paid)} repaid. Nothing owed.`);
  return true;
}

/* Called once a month at company level, because the debt is the company's and not a restaurant's. */
function loanRate(){ return hard("loan") * Math.min(comesWith("loan"), perk("entrepreneur") ? 0.5 : 1); }
function chargeLoanInterest(){
  if(!G.loan) return;
  const interest = G.loan.owed * loanRate();
  G.loan.owed += interest; G.tax.base -= interest;
  say("money", `Interest on the loan — ${formatMoney(Math.round(interest))}. ${formatMoney(Math.round(G.loan.owed))} still owed, ` +
               `${Math.ceil(loanDaysLeft()/30)} month${Math.ceil(loanDaysLeft()/30)===1?"":"s"} left.`);
}

/* The day it falls due, and the only place the game ends. */
/* ONE LOAN, ONE YEAR. Going under a second time while the first is still outstanding ends it there
   and then -- the bank covered you once and you spent it without turning anything around. Without
   this the account simply sank for a year and the deadline was theatre. */
function failIfUnderTwice(){
  if(!G.loan || G.cash >= 0 || isClosed()) return;
  G.closed = { day: G.day, owed: Math.round(loanOwed()), short: Math.round(loanOwed() - G.cash),
               twice: true };
  say("bad", `Under again with ${formatMoney(Math.round(loanOwed()))} still owed on the loan. ` +
             `The bank will not cover it twice — ${G.name || "the group"} is closing.`);
}

function settleLoanIfDue(){
  if(!G.loan || G.day < G.loan.dueOn) return;
  if(G.cash >= G.loan.owed){
    const paid = G.loan.owed;
    bankIt("repaid", -paid);
    G.loan = null;
    say("good", `The loan came due and you paid it — ${formatMoney(Math.round(paid))}. The books are clean.`);
    return;
  }
  G.closed = { day: G.day, owed: Math.round(G.loan.owed), short: Math.round(G.loan.owed - G.cash) };
  say("bad", `The loan fell due and could not be paid. ${G.name || "The group"} is closing.`);
}

function isClosed(){ return !!G.closed; }

/* ==========================================================================================
 * THE LADDER.
 *
 * Aaron's design: "maybe what we can do is like try to get to 5 stars? you start with 0 and then
 * there are a list of progressively harder challenges to get more stars... then when you get to 5
 * stars you've won the game but can keep playing if you choose."
 *
 * This exists because of a measured hole rather than a wish. His thirty-day run moved standing from
 * 50 to 51: a month of competent trading and nothing accrued, nothing was asked of him, and there
 * was no reason to spend the $21,000 sitting in the bank. A restaurant that cannot get better is a
 * spreadsheet with a clock on it.
 *
 * THREE OR FOUR PER STAR, NOT TEN. Fifty objectives is a chore list, and a chore list is something
 * you stop reading -- the same failure as an interrupt that fires every night. Few enough to hold in
 * your head is the point.
 *
 * AND THEY ARE NOT ALL NUMBERS. "Reach $X" is the weakest kind of objective because it is just
 * waiting; the interesting ones are structural (a second room, a licence) or have to be HELD, which
 * asks you to keep a restaurant good rather than spike it for one night.
 *
 * Content as data, so the competition ladder Aaron wants -- local, regional, state, national, global
 * -- drops in as one more entry per star when that mechanic exists, rather than as a rewrite.
 * ========================================================================================== */

/* Reads that span the whole company rather than the restaurant you happen to be looking at. */
function eachSite(fn){ return G.sites.map((s, i) => withSite(i, fn)); }
function bestStanding(){ return Math.max(...G.sites.map(s => s.rep.standing)); }
function bestNight(key){
  let best = 0;
  for(const s of G.sites) for(const m of s.metrics) if(m[key] > best) best = m[key];
  return best;
}
/* A site is trading well if it is taking more than the food and wages it takes to run. */
function sitesTradingWell(){
  return eachSite(() => {
    const t = recentTrade(30);
    return t.days >= 30 && t.revenue > (t.food + t.labor) * 1.35;
  });
}
function axisStars(days){
  const c = scorecard(days || 30);
  if(!c) return null;
  const out = {};
  for(const a of c.axes) out[a.key] = a.stars;
  return out;
}

const OBJECTIVES = {
  // ---------------------------------------------------------------------------------- one
  "covers-30":   { label:"Serve 30 covers in a single night",
                   note:"One good Saturday. The room has to be worth sitting in before anything else.",
                   done: () => bestNight("covers") >= 30,
                   at: () => bestNight("covers") + "/30 covers" },
  "standing-55": { label:"Hold a standing of 55 for two weeks",
                   note:"Not touch it — hold it. A name is made of consecutive good nights.",
                   hold: 14, holds: () => bestStanding() >= 0.55 },
  "comp-local":  { label:"Win the Harvest Street Fair",
                   note:"Anyone can enter. Winning takes a dish you have actually worked on.",
                   done: () => !!G.comps.won["local"],
                   at: () => G.comps.entry && G.comps.entry.tier === "local"
                     ? "entered — judged day " + G.comps.entry.on : "not entered" },
  "comp-regional": { label:"Win the County Plate",
                   note:"Every serious kitchen within an hour's drive shows up.",
                   done: () => !!G.comps.won["regional"],
                   at: () => G.comps.entry && G.comps.entry.tier === "regional"
                     ? "entered — judged day " + G.comps.entry.on : "not entered" },
  "comp-state":  { label:"Win the State Table",
                   note:"The rooms that get written about.",
                   done: () => !!G.comps.won["state"],
                   at: () => G.comps.entry && G.comps.entry.tier === "state"
                     ? "entered — judged day " + G.comps.entry.on : "not entered" },
  "comp-national": { label:"Win the National Palate",
                   note:"Television cameras and chefs with books.",
                   done: () => !!G.comps.won["national"],
                   at: () => G.comps.entry && G.comps.entry.tier === "national"
                     ? "entered — judged day " + G.comps.entry.on : "not entered" },
  "comp-global": { label:"Win the World's Table",
                   note:"The best plates on earth, and yours.",
                   done: () => !!G.comps.won["global"],
                   at: () => G.comps.entry && G.comps.entry.tier === "global"
                     ? "entered — judged day " + G.comps.entry.on : "not entered" },

  "prime-65":    { label:"Keep prime cost under 65% across a month",
                   note:"Food and wages together. Over 65% and a restaurant cannot breathe, however busy it looks.",
                   done: () => { const t = recentTrade(30);
                                 return t.days >= 30 && t.revenue > 0 && (t.food+t.labor)/t.revenue < 0.65; },
                   at: () => { const t = recentTrade(30);
                               return t.days < 30 ? t.days + "/30 trading days"
                                 : Math.round((t.food+t.labor)/t.revenue*100) + "% (need under 65%)"; } },

  // ---------------------------------------------------------------------------------- two
  "food-4":      { label:"Hold Food at 4.0 for a month",
                   note:"What you buy, worked by who you have. The heaviest thing guests judge you on.",
                   hold: 30, holds: () => { const a = axisStars(14); return !!a && a.food >= 4.0; } },
  "cash-50k":    { label:"Bank $50,000",
                   note:"Not revenue — money you still have after everyone else has been paid.",
                   done: () => G.cash >= 50000,
                   at: () => formatMoney(Math.round(G.cash)) + "/$50,000" },
  "licence":     { label:"Hold a liquor license",
                   note:"The highest-margin thing a restaurant sells, and it needs permission.",
                   done: () => G.sites.some(s => s.licence) },

  // -------------------------------------------------------------------------------- three
  "second-site": { label:"Open a second restaurant",
                   note:"The first one taught you how. This asks whether you learned it or just got used to it.",
                   done: () => G.sites.length >= 2,
                   at: () => G.sites.length + "/2 restaurants" },
  "both-paying": { label:"Have every restaurant trading well for a month",
                   note:"Two rooms, both earning. Opening one that bleeds is not expansion.",
                   done: () => G.sites.length >= 2 && sitesTradingWell().every(Boolean),
                   at: () => sitesTradingWell().filter(Boolean).length + "/" + G.sites.length + " paying their way" },
  "standing-70": { label:"Hold a standing of 70 for a month",
                   note:"Well regarded, not merely known.",
                   hold: 30, holds: () => bestStanding() >= 0.70 },

  // --------------------------------------------------------------------------------- four
  "standing-85": { label:"Hold a standing of 85 for a month",
                   note:"The sort of name people travel for.",
                   hold: 30, holds: () => bestStanding() >= 0.85 },
  "city-site":   { label:"Open a restaurant in the City Center",
                   note:"The dearest pitch on the board, and the only one with the trade to repay it.",
                   done: () => G.sites.some(s => s.site.id === "city-center") },
  "cash-250k":   { label:"Bank $250,000",
                   note:"Enough to open again without selling anything.",
                   done: () => G.cash >= 250000,
                   at: () => formatMoney(Math.round(G.cash)) + "/$250,000" },

  // --------------------------------------------------------------------------------- five
  "standing-95": { label:"Hold a standing of 95 for a month",
                   note:"Best on the street is one thing. This is best anybody can remember.",
                   hold: 30, holds: () => bestStanding() >= 0.95 },
  "three-sites": { label:"Run three restaurants at once",
                   note:"A group, not a restaurant with a spare.",
                   done: () => G.sites.length >= 3,
                   at: () => G.sites.length + "/3 restaurants" },
  "all-axes-4":  { label:"Every restaurant scoring 4.0 on all five things",
                   note:"Food, Service, Speed, Value and Vibes. No weak half anywhere in the company.",
                   done: () => G.sites.length >= 3 && eachSite(() => {
                     const a = axisStars(30);
                     return !!a && Object.keys(a).every(k => a[k] >= 4.0);
                   }).every(Boolean),
                   at: () => eachSite(() => {
                     const a = axisStars(30);
                     return !!a && Object.keys(a).every(k => a[k] >= 4.0);
                   }).filter(Boolean).length + "/" + G.sites.length + " restaurants there" }
};

/* The spine. `means` REPLACED a field called `unlocks`, and the rename is the honest half of the
   gating change (Aaron, 2026-11-27).

   `unlocks` promised four things and delivered two. ★1 "the better suppliers start returning your
   calls" and ★2 "bigger pitches come onto the market" were wired to real locks; ★3 "chefs with
   names of their own will take your call" and ★4 "the best kitchen equipment made" were wired to
   NOTHING AT ALL and had never been implemented. The comment this one replaces said "a progression
   that only measures is a trophy cabinet; a progression that lies is worse" -- and it was lying
   about half its own rungs while saying so.

   Now that suppliers and pitches are gated on standing and awareness instead, a star opens nothing,
   so advertising an unlock would be a lie on all five rungs rather than two. `means` says what
   clearing the rung tells you about the business instead. It still pulls the player forward -- it
   names the thing that is usually true by the time you get there -- without claiming to be the
   cause of it. Anything that genuinely opens up does so because of a number on a readout the player
   can already see, which is Binding Principle 2. */
const STARS = [
  { n:1, name:"Find your feet",
    blurb:"One room, working. Full enough to be worth sitting in, cheap enough to survive.",
    needs:["covers-30","standing-55","prime-65","comp-local"],
    means:"The room works. Around here the better suppliers usually start taking the call." },
  { n:2, name:"Run it properly",
    blurb:"Still one restaurant. Learn to run this one before you own another.",
    needs:["food-4","cash-50k","licence","comp-regional"],
    means:"One restaurant, genuinely well run — and enough of a name to be offered a dearer pitch." },
  { n:3, name:"More than one room",
    blurb:"Two restaurants, both earning. The first real test of whether you can do it twice.",
    needs:["second-site","both-paying","standing-70","comp-state"],
    means:"You can do it twice. That is the part most operators never manage." },
  { n:4, name:"A name",
    blurb:"Known beyond your own street, and solvent enough to act on it.",
    needs:["standing-85","city-site","cash-250k","comp-national"],
    means:"Known beyond your own street, with the money to act on it." },
  { n:5, name:"The best there is",
    blurb:"Three rooms, nothing weak in any of them.",
    needs:["standing-95","three-sites","all-axes-4","comp-global"],
    means:"Nothing weak in any room. Keep going as long as you like." }
];

function goalsOf(){ return G.goals || (G.goals = { stars:0, done:{}, held:{}, wonOn:null }); }
function objectiveDone(id){ return goalsOf().done[id] != null; }

/* ------------------------------------------------------------------------------------------
 * THE GUEST'S ASK, once a day, after every restaurant has traded.
 *
 * Company-level, because a thing you learn to cook belongs to the chef and not to a room: win the
 * truffled margherita in the suburbs and it is on the card in the city too.
 *
 * ONE OPEN ASK AT A TIME. Two at once would turn a surprise into a checklist, and the whole point
 * is that it is rare enough to be a moment.
 * ------------------------------------------------------------------------------------------ */

/* How many of this dish went out yesterday, and what the kitchen scored on the FOOD axis for it.
   Measured at the restaurant that actually sold the most of them, because that is the kitchen being
   asked the question.

   READ FROM `dishHistory`, NOT `soldToday`. The first version used `soldToday` and could never have
   fired: runDay() folds it into dishHistory and then CLEARS IT before returning, so by the time this
   runs -- after every site has traded -- it is always empty. The feature would have shipped looking
   complete and done nothing, which is the shape of half the fixture bugs in this project's notes.
   dishHistory's last entry is the night just traded, which is exactly the night being judged. */
function dishFoodStars(recipeId){
  let bestCovers = -1, stars = null;
  for(let i = 0; i < G.sites.length; i++){
    withSite(i, () => {
      const line = (G.dishHistory && G.dishHistory[recipeId]) || [];
      const sold = line.slice(-SECRET_SALES_WINDOW).reduce((a,n) => a + n, 0);
      if(sold <= bestCovers) return;
      const r = RECIPES.filter(x => x.id === recipeId)[0];
      if(!r) return;
      bestCovers = sold;
      stars = ratingFor(r).food * 5;
    });
  }
  return { covers: Math.max(0, bestCovers), stars };
}

/* Eligible means: not already won, and the dish is on a card somewhere and genuinely selling. A
   challenge about a dish you do not serve is dead content. */
function askableSecrets(){
  return SECRETS.filter(s => {
    if(secretOwned(s.id)) return false;
    return dishFoodStars(s.dish).covers >= SECRET_MIN_COVERS;
  });
}

function offerSecret(){
  const sec = secretsOf();
  if(sec.pending) return;
  const pool = askableSecrets();
  if(!pool.length) return;
  // Per eligible dish, so a broad card is asked more often than a narrow one -- more guests looking
  // at more of your cooking. Drawn from randAsks, never G.rand.
  if(G.randAsks() >= SECRET_CHANCE * pool.length) return;
  const pick = pool[Math.floor(G.randAsks() * pool.length)];
  sec.pending = { id: pick.id, dish: pick.dish, askedOn: G.day, until: G.day + SECRET_WINDOW };
  const r = RECIPES.filter(x => x.id === pick.dish)[0];
  say("good", `A guest's ask: ${pick.asks} Serve the ${r ? r.name : pick.dish} at ` +
              `${SECRET_FOOD_BAR} stars on the food within ${SECRET_WINDOW} days and the ` +
              `${pick.name.toLowerCase()} is yours.`);
}

function resolveSecret(){
  const sec = secretsOf();
  if(!sec.pending) return;
  const p = sec.pending, s = secretById(p.id);
  if(!s){ sec.pending = null; return; }
  const r = RECIPES.filter(x => x.id === p.dish)[0];
  const got = dishFoodStars(p.dish);

  if(got.covers >= SECRET_MIN_COVERS && got.stars != null && got.stars >= SECRET_FOOD_BAR){
    sec.owned[p.id] = G.day;
    sec.pending = null;
    say("good", `★ ${got.stars.toFixed(1)} stars on the food. ${s.wins} ` +
                `It is on the "what goes on it" list for the ${r ? r.name : p.dish} now.`);
    return;
  }

  if(G.day >= p.until){
    sec.pending = null;
    sec.expired[p.id] = G.day;
    // NOT LOST FOREVER. It can come round again -- the ask is a chance, not a one-shot, and an
    // unlock destroyed by a bad fortnight is the punishment this project avoids everywhere else.
    say("warn", `The ask went unanswered — the best the ${r ? r.name : p.dish} managed was ` +
                `${got.stars == null ? "no covers at all" : got.stars.toFixed(1) + " stars on the food"}, ` +
                `against ${SECRET_FOOD_BAR}. Somebody may ask again.`);
  }
}

function secretsTick(){ resolveSecret(); offerSecret(); }

/* Where an objective stands right now, for the panel: done, or how far along. */
function objectiveState(id){
  const o = OBJECTIVES[id], g = goalsOf();
  if(!o) return { label:id, done:false, at:"" };
  if(objectiveDone(id)) return { label:o.label, note:o.note, done:true, at:"done on day " + g.done[id] };
  if(o.hold) return { label:o.label, note:o.note, done:false,
                      at:(g.held[id]||0) + "/" + o.hold + " days running" };
  return { label:o.label, note:o.note, done:false, at: o.at ? o.at() : "" };
}

/* ONCE A DAY, AFTER EVERY RESTAURANT HAS TRADED. Latching matters: an objective met on a good
   Saturday stays met, because a ladder you can slide back down is not a ladder, it is a gauge --
   and the thing being measured here is whether you ever got there. The HELD ones are the opposite
   by design, and reset the moment the restaurant stops deserving them. */
function trackGoals(){
  const g = goalsOf();
  for(const id in OBJECTIVES){
    if(g.done[id] != null) continue;
    const o = OBJECTIVES[id];
    if(o.hold){
      g.held[id] = o.holds() ? (g.held[id]||0) + 1 : 0;
      if(g.held[id] >= o.hold) g.done[id] = G.day;
    } else if(o.done()){
      g.done[id] = G.day;
    }
  }

  // Stars are earned IN ORDER, so the ladder reads as a ladder even if a later objective happens to
  // be met early -- banking $250,000 before you have a licence does not make you a four-star group.
  while(g.stars < STARS.length){
    const next = STARS[g.stars];
    if(!next.needs.every(objectiveDone)) break;
    g.stars++;
    say("good", `★${g.stars} — ${next.name}. ${next.means}`);
    if(g.stars === STARS.length){
      g.wonOn = G.day;
      say("good", `Five stars. ${G.name || "The group"} is as good as anybody can remember — ` +
                  `and nothing stops you carrying on.`);
    }
  }
}

/* What a star has opened up. Read live rather than stored, so it can never disagree with the ladder. */
function starsEarned(){ return goalsOf().stars; }
/* WHAT A STAR ACTUALLY OPENS. These two were defined when the ladder was built and NOTHING CALLED
 * THEM -- the audit Aaron asked for found ★1 announcing "the better suppliers start returning your
 * calls" while every supplier had been available from day one. A progression that only measures is a
 * trophy cabinet; a progression that lies is worse.
 *
 * Enforced in switchSupplier() and canOpenSite() -- the MODEL -- not in the buttons, because a lock
 * that only lives in the UI is a lock the advisor's own action buttons would walk straight through.
 * Locked things are SHOWN locked rather than hidden: an unlock only pulls you forward if you can see
 * what you are climbing toward.
 *
 * THEY NO LONGER KEY ON STARS (Aaron, 2026-11-27), AND THAT WAS A PRINCIPLE VIOLATION RATHER THAN A
 * TUNING CHOICE. Binding Principle 4 reads "expansion is capital-gated, not milestone-gated. No
 * quest flags or artificial unlocks -- when the player can genuinely afford it, they can do it."
 * `siteUnlocked` keyed on ★2 was milestone-gated expansion in the plainest possible terms, and
 * `probe-unlocks.js` was asserting it with a row reading "$500,000 in the bank and no deal".
 *
 * The ladder stays exactly as it was -- it is the campaign spine and the win condition. What changed
 * is that it opens nothing. Both gates are now EARNED IN-WORLD: continuous, visible on a readout the
 * player already reads, and reachable by any concept. That is the difference between a landlord who
 * wants a track record and a quest flag.
 *
 * WHICH FIGURE EACH ONE USES IS THE WHOLE DESIGN, and picking the wrong one would break Aaron's own
 * balance bar -- "you should be able to win with any concept anywhere if you run the restaurant
 * properly."
 *
 *   SUPPLIERS key on STANDING, because a premium supplier is protecting who it sells to and that is
 *   a judgement about quality. There is no deadlock: mid-tier stock is ungated and settles around
 *   0.73, comfortably past the 0.70 asked for here, so the account is earned on stock you can
 *   already buy.
 *
 *   SITES key on AWARENESS, deliberately NOT standing. Awareness is how many people have heard of
 *   you, earned by serving anybody at all; standing is what they think. A cheap-and-cheerful
 *   operator trades at a settled standing near 0.45 forever -- gating pitches on standing would lock
 *   a LEGITIMATE concept out of expansion permanently, which is exactly the bar above. It is also
 *   what the existing tooltip already claimed ("the landlords here want a name they have heard of"),
 *   so the readout was honest and the code behind it was not.
 *
 * Both read the GROUP's best, not the restaurant on screen: the ladder is company-owned, and the
 * name a landlord has heard of is your best-known room, not whichever tab is open. */
/* 0.55 AND 0.60 ARE MEASURED, AND THE FIRST GUESS AT THE SUPPLIER ONE WAS A DEADLOCK.
 *
 * It was set to 0.70 on the strength of a line in CLAUDE.md recording that mid-tier stock "settles
 * at 0.730 (at ceiling)". `probe-gates.js` was then written to check reachability -- because this
 * project has shipped an unreachable gate before -- and measured a competently run mid-tier
 * restaurant settling at 60 over 900 days. It never reaches 70. So the gate asked you to have
 * premium standing before you could buy the ingredients that produce premium standing.
 *
 * THE STALE NUMBER WAS THE EXACT RISK FLAGGED AT THE START OF THIS SESSION AND I WALKED INTO IT.
 * CLAUDE.md's 0.730 predates the pressure systems in the last thirty commits. Deriving a threshold
 * from a recorded measurement instead of a fresh one is how this happened; the probe is the fix, and
 * it now fails loudly if either gate drifts out of reach.
 *
 * MEASURED ON SEED 20240802 by `probe-gates.js`, which is deterministic; treat the days as one
 * sample rather than a constant.
 *
 *   0.55 standing: mid-tier reaches it on d79 and budget stock NEVER does (it ends near 44). So the
 *   account is earned on stock you can already buy, and sourcing cheap genuinely costs you it. It
 *   also lands almost exactly where the old ★1 gate did -- ★1's own objectives include
 *   `standing-55` -- so the difficulty is unchanged and only the mechanism moved, from a flag to a
 *   figure on a readout.
 *
 *   0.60 awareness: d226 on mid-tier, d441 on budget, and d110 with a coupon campaign running. Slow,
 *   but a second restaurant should be -- and advertising genuinely halves it, which is what the
 *   locked pitch's own tooltip tells the player to do. */
const GATES = { supplierStanding: 0.55, siteKnown: 0.60 };
function bestStanding(){ return Math.max.apply(null, G.sites.map(s => s.rep.standing)); }
function bestKnown(){ return Math.max.apply(null, G.sites.map(s => awareness(s.rep))); }
function supplierUnlocked(sup){ return sup.tier <= 3 || bestStanding() >= GATES.supplierStanding; }
function siteUnlocked(site){ return (site.market ? (SITES.find(x=>x.id===site.id)||site) : site).key <= 3000 || bestKnown() >= GATES.siteKnown; }

function switchSupplier(id){
  const sup = SUPPLIERS.filter(x => x.id === id)[0];
  if(!sup) return false;
  if(!supplierUnlocked(sup)){
    // Say the number and say where it is, or this is an opaque refusal. Standing is on the header.
    say("warn", `${sup.name} does not take new accounts from an unproven kitchen. They want a ` +
                `standing of ${Math.round(GATES.supplierStanding*100)} — your best room is on ` +
                `${Math.round(bestStanding()*100)}.`);
    return false;
  }
  const was = SUPPLIERS.filter(x => x.id === G.supplier)[0];
  G.supplier = sup.id;
  didThat(`Sourcing switched from ${was ? was.name : "nobody"} to ${sup.name} (tier ${sup.tier}).`);
  return true;
}

/* The dish this street would most like at that hour, that the kitchen could cook today. */
/* A dish somebody has just changed is left alone until it has shown what the change did. "__card" is every price at once. */
const changedLately = (dish, days) => G.decisions.some(d => d.dish === dish && G.day - d.day < (days || 30) && !/featured/.test(d.what));
/* Taking it off would leave one thing to eat, or nothing, at a time we are open. */
const leavesThin = id => G.windows.some(w => { const c = cardFor(daypartAt(w.from)).filter(r => r.cat !== "drink"); return c.length < 3 && c.some(r => r.id === id); });
function dishToAdd(dp){
  const crowd = likelyAt(dp, G.site.id), wants = r => crowd.reduce((a, k) => a + r.tags.reduce((x, t) => x + (ARCHETYPES[k].pull[t] || 0), 0), 0);
  return RECIPES.filter(r => r.cat !== "drink" && !G.onMenu.has(r.id) && !r.licence && stationUnits(r.station) > 0 &&
                             (!r.dayparts.length || r.dayparts.includes(dp))).sort((a, b) => wants(b) - wants(a))[0] || null;
}
function putOnCard(id, why){
  G.onMenu.add(id); noteDecision(id, why || "put on the menu");
  for(const k in dishOf(id).ing) if(stockOf(k) < dishOf(id).ing[k] * 6) orderStock(k, Math.ceil(perPlateNeed(k) * 12));
}
function restockNow(){
  makeRoom();
  let spent = 0;
  for(const id of menuIngredients()) spent += orderStock(id, Math.max(suggestedOrder(id), stockOf(id) < perPlateNeed(id) * 12 ? Math.ceil(perPlateNeed(id) * 12) : 0));
  if(spent) didThat(`${siteLabel()}Restocked for ${formatMoney(spent)}.`);
  return spent;
}

function advise(){
  const out = [];
  const d = G.recent.length ? G.recent[G.recent.length-1] : null;
  const runway = monthlyBurn() > 0 ? G.cash / monthlyBurn() : 99;

  // --- 0. Nothing to sell at an hour you are open. Free to fix, and it bleeds twice. ---
  const bare = G.windows.filter(w => menuFor(daypartAt(w.from)).length === 0 && drinksFor(daypartAt(w.from)).length === 0);
  // OUT OF STOCK IS NOT THE SAME AS NOTHING SUITABLE. This said "nothing on the card suits dinner" to a
  // pizzeria that had run out of oil, which sent people to rewrite a perfectly good menu.
  const empty = bare.length && bare.every(w => cardFor(daypartAt(w.from)).some(r => r.cat !== "drink"));
  if(empty){
    const gone = [...new Set(bare.flatMap(w => cardFor(daypartAt(w.from)).filter(r => r.cat !== "drink").flatMap(r => Object.keys(r.ing).filter(k => stockOf(k) < r.ing[k]))))];
    out.push({ rank:0, id:"empty", head:"The kitchen has run out, and cannot cook anything on the card.",
      body:`There is no ${gone.slice(0, 3).map(k => k.replace(/-/g, " ")).join(", or ")} left. ` + (G.supplierOut > 0 ? "Your supplier cannot deliver yet. Another supplier could, or a dish that needs none of it." : "Until some is in, everybody who comes is turned away."),
      restock:G.supplierOut > 0 ? undefined : true });
  } else if(bare.length)
    out.push({ rank:0, id:"menu", head:"People are coming in and finding nothing they want.",
      // NAMED BY ITS DAYPART IF THE WINDOW HAS NO LABEL. A window carries a name when it came from
      // an hours preset and does not have to, and this threw a TypeError on `w.name.toLowerCase()`
      // — taking the WHOLE advisor down at exactly the moment it had something urgent to say, since
      // this rule only fires when there is nothing on the card you can cook at all.
      body:`Nothing on the card suits ${bare.map(w => (w.name || daypartAt(w.from)).toLowerCase()).join(" or ")}. Put something on for that service, or stop opening for it — the stock you bought for it is spoiling either way.` });

  // One dish for a whole service is a card most people walk away from.
  else {
    const thin = G.windows.find(w => cardFor(daypartAt(w.from)).filter(r => r.cat !== "drink").length === 1 && !drinksFor(daypartAt(w.from)).length);
    const dish = thin && dishToAdd(daypartAt(thin.from));
    if(dish) out.push({ rank:2, id:"thincard", head:`There is one thing to eat at ${(thin.name || daypartAt(thin.from)).toLowerCase()}.`,
      body:`Everybody who comes then wants the ${cardFor(daypartAt(thin.from)).find(r => r.cat !== "drink").name} or nothing. The kitchen can already make the ${dish.name}, and it suits who is about.`, addDish:dish.id });
  }

  // --- 1. Paying for hands you did not need. Stops the bleeding, costs nothing. ---
  const seatsHeld = servableSeats();
  if(G.servers.length > 1 && seatsHeld > G.seats * 1.6)
    out.push({ rank:1, id:"floor", head:"We are paying for more floor staff than the room needs.",
      body:`${G.servers.length} servers can hold ${seatsHeld} covers and there are ${G.seats} seats. One fewer would not be noticed.` });

  // A DISH YOUR KITCHEN CANNOT COOK IS A DECISION, AND IT HAD NO VOICE.
  //
  // Mistake chance is skill AND complexity, so a cheap brigade on a demanding dish
  // wastes food relentlessly -- that mechanic works and is measured. What was missing is
  // that nothing ever NAMED the dish. The player sees "3 plates remade" every night for
  // two months and cannot tell it is one item doing it, so the two real moves -- take it
  // off the card, or hire a kitchen that can cook it -- never occur to them.
  // WHAT A MISTAKE COSTS, NOT HOW OFTEN IT HAPPENS. Two wrong versions before this one, and
  // the second was wrong for an interesting reason.
  //
  // First it compared raw counts and accused whichever dish SOLD most -- Aaron's run had it
  // blaming the Pizza Margherita, his best seller. Then it compared RATES, and never fired,
  // because measuring it showed the mistake rate barely varies by dish at all: a Black Truffle
  // Risotto at sixteen minutes goes back 11.1% of the time against a nine-minute margherita's
  // 10.9%. Skill dominates the mistake roll; complexity is a small term.
  //
  // But the original measurement behind this mechanic (a cheap brigade wasting sixteen times
  // more on a complex menu) was about MONEY, not frequency. A ruined risotto costs ten times a
  // ruined pizza, because the truffle is in the bin either way. That is the thing worth telling
  // the player, and it is the thing they can act on: it is not that the kitchen fails at this
  // dish more often, it is that it cannot afford to fail at it.
  const spoilt = G.spoiltBy || {};
  let worstDish = null, worstWasted = 0, worstCount = 0, totalWasted = 0, runnerUp = 0;
  for(const r0 of RECIPES){
    const count = (spoilt[r0.id] || 0);
    if(!count) continue;
    const wasted = count * plateCost(r0) * 2;     // ingredients twice: the ruined one and the remake
    totalWasted += wasted;
    if(!G.onMenu.has(r0.id)) continue;
    if(wasted > worstWasted){
      runnerUp = worstWasted;
      worstWasted = wasted; worstDish = r0.id; worstCount = count;
    } else if(wasted > runnerUp) runnerUp = wasted;
  }

  // TWICE THE NEXT WORST, not merely the largest. On a four-dish card an even split is 25%
  // each, so "leads the table" is nearly meaningless -- Aaron's run had three dishes wasting
  // roughly the same and the margherita edging it at 45%, which fired and told him his best
  // seller was the problem. A dish worth naming is one carrying most of the damage on its own.
  // FIVE, NOT EIGHT. Aaron's risotto went back SIX times between d0042 and d0068 -- on a cook at
  // 2.8/5 against the most complex dish on the card -- and this said nothing, because it wanted eight.
  // The signal was there from day 42 and the threshold held it back for the rest of the run. The
  // "twice the next worst" test is what stops it accusing an ordinary dish, so the count can afford
  // to be lower; it was doing two jobs and only needed to do one.
  if(worstDish && worstCount >= 5 && worstWasted > 250 && worstWasted > runnerUp * 2){
  const r = RECIPES.filter(x => x.id === worstDish)[0];
  if(r) out.push({ rank:2, id:"cannotcook",
  head: `The kitchen keeps getting the ${r.name} wrong.`,
  body: `${worstCount} have gone back, and at ${formatMoney(plateCost(r))} of ingredients each that is ` +
  `${formatMoney(worstWasted)} in the bin — ${Math.round(worstWasted/totalWasted*100)}% of everything ` +
  `this kitchen has wasted, off one dish. It is not that it goes wrong more often than the rest ` +
  `of the card; it is that it cannot afford to. It takes ${r.prep} minutes, and ` +
  `${G.cooks.length} cook${G.cooks.length===1?"":"s"} at ` +
  `${(avgSkill(G.cooks)*5).toFixed(1)}/5 ${G.cooks.length===1?"is":"are"} not yet good enough to send it out ` +
  `reliably. Every one costs the ingredients twice and the cover as well. Either ` +
  `take it off the card until the kitchen has grown into it, or hire someone who ` +
  `can already cook it — a better brigade is the only thing that fixes this.` +
  (anotherCookWouldWork()
    ? ``
    : ` And it has to be a BETTER cook rather than another one: the kitchen's skill is an average, ` +
      `so a sixth ordinary pair of hands on ${stationSlots()} station slots lowers it. ` +
      `${(avgSkill(G.cooks)*5).toFixed(1)}/5 is what you have; this dish wants somebody above it.`),
  // ONLY ASK FOR HANDS IF HANDS WOULD HELP. The advised run hired FIVE cooks on five consecutive
  // days off this one rule -- d204 to d208 -- taking the brigade to six on twenty-six seats and
  // prime cost to 57%. The advice is right that the fix is "a better brigade"; the ASK was for a
  // cook, any cook, and since skill is an AVERAGE each ordinary hire made the dish slightly more
  // likely to go wrong, not less. Quantity cannot fix quality.
  // AND ONLY IF THE KITCHEN IS ACTUALLY PRESSED. Gating on "would the hands have a slot" was not
  // enough: the stations had spare slots, so anotherCookWouldWork() said yes five days running while
  // the restaurant was sending twelve covers an hour against ceilings far above that. The street was
  // the limit the whole time. Same guard the brigade advice already carries.
  needsWage: anotherCookWouldWork() && kitchenIsTheLimit(), role: "cook" });
  }

  // --- 1b. A DISH NOBODY CAN ORDER. Rank 1: this is revenue going nowhere, silently. ---
  //
  // Aaron's 6,064-day run had a $35 Grilled Sea Bass on the card the whole time and no grill to
  // cook it on. `menuFor` drops it, so it was never ordered once; the header still listed it, the
  // price slider still moved it, and a card-wide reprice still repriced it. His check average was
  // $11 on a menu with a $35 main. Nothing in the game said a word.
  //
  // Ranked above the waste advice deliberately: a dish that goes WRONG is still selling, and a
  // dish with no station is a hole in the card that no amount of good cooking reaches.
  // TRIGGERED ON THE SYMPTOM, NOT THE CAUSE. The first version of this asked only "has it got a
  // station", and within the hour a third cause turned up that it would have said nothing about:
  // a full cold store, which makes the restock order buy zero units and drops the dish off the menu
  // just as silently. So the test is simply that no plate of it sold in two weeks of trading, and
  // whyDead() names whichever thing is actually in the way.
  const dead = deadOnTheCard(daypartAt(G.windows[0] ? G.windows[0].from : 19));
  if(dead.length){
    const d0 = dead[0], why = whyDead(d0);
    const kit = why.kind === "station" ? cheapestFor(why.station) : null;
    const anyKit = why.kind === "station"
      ? EQUIPMENT.filter(e => e.station === why.station).sort((a,b)=>a.cost-b.cost)[0] : null;
    // THE RIGHT STORE, not merely the biggest one. roomFor() sorts an ingredient into cold or dry by
    // whether it has a shelf life, so the advice has to offer a fridge for a fish and a shelf for
    // flour — otherwise it answers a full cold room by selling you a dry pantry.
    const needsCold = why.kind === "storage" && why.missing.some(k => (SHELF[k]||0) > 0);
    const wantStation = needsCold ? "cold-storage" : "dry-storage";
    const fridge = why.kind === "storage"
      ? EQUIPMENT.filter(e => e.station === wantStation && G.cash >= e.cost && freeArea() >= e.foot)
                 .sort((a,b)=>b.capacity-a.capacity)[0] : null;
    const others = dead.slice(1);

    // A dish nobody chooses is a MENU DECISION, not a fault, and has to read like one or the advice
    // cries wolf on a perfectly ordinary Dog.
    const faulty = why.kind !== "unwanted";

    out.push({ rank: faulty ? 1 : 3, id:"deaddish",
      head: faulty
        ? `The ${d0.name} is on the card and cannot be sold.`
        : `Nobody has ordered the ${d0.name} in two weeks.`,
      body: `Not one has gone out in ${DEAD_DISH_DAYS} days of trading, and ${why.say}. ` +
        (faulty
          ? `It is priced, it appears on the card, and the guest is never offered it at all — so it ` +
            `costs you nothing and earns you nothing, and it looks from the outside like part of the ` +
            `business. ${d0.name === "Grilled Sea Bass" ? "" : ""}`
          : `There is nothing to fix in the kitchen here; it is the card that is wrong. A dish that ` +
            `sells nothing still costs you breadth — every extra dish past ${FREE_MENU_SIZE} adds to ` +
            `how long every OTHER ticket takes. `) +
        (why.kind === "station"
          ? (kit ? `A ${kit.name} is $${kit.cost.toLocaleString()} and fits; you have ${formatMoney(G.cash)}. ` +
                   `Buy it or take the dish off.`
                 : anyKit
                   ? `The cheapest ${why.station} is a ${anyKit.name} at $${anyKit.cost.toLocaleString()}, which ` +
                     (G.cash < anyKit.cost ? `is more than the ${formatMoney(G.cash)} you have — so take the dish off for now.`
                                           : `will not fit in the space left — so take the dish off, or make room.`)
                   : `There is no ${why.station} equipment in the catalogue at all, so the only move is to take it off.`)
          : why.kind === "storage"
            ? (fridge ? `More cold storage would fix it: a ${fridge.name} is $${fridge.cost.toLocaleString()} ` +
                        `and holds ${fridge.capacity}. Otherwise take the dish off and give the space to the rest of the card.`
                      : `There is no room or no money for more storage, so the honest move is to take the dish off ` +
                        `and let the rest of the card have the fridge.`)
            : why.kind === "stock"
              ? `Check the supplier carries it, and that the standing order has not been left at nothing.`
              : why.kind === "licence"
                ? `Apply for the license or take it off the card.`
                : `Either reprice it, change what it is, or drop it and shorten the kitchen's work.`) +
        (others.length ? ` The same is true of ${others.map(x=>x.name).join(", ")}.` : ``),
      buy: kit || fridge || null,
      // TAKING IT OFF IS ALWAYS AVAILABLE AND ALWAYS FREE, and this advice has been saying "buy it or
      // take it off" while only offering the buy. At rank 1 with no affordable purchase it then sat on
      // top of everything else offering nothing -- which is what left Aaron's day-72 screen with five
      // diagnoses and no buttons on $7,514.
      drop: d0.id });
  }

  // --- 1c. A SLOW KITCHEN IS NOT THE SAME PROBLEM AS A SMALL ONE, and only one of them had advice.
  //
  // Measured on Aaron's day-6064 restaurant: binding on the ROOM at 11 covers an hour against a
  // pass rated 17, median wait 13 minutes, of which 12 was the margherita cooking and 0.7 was
  // queueing. 15% of all plates grumbled on speed. "The food took too long" was the worst thing
  // said on nearly every one of six hundred days — and the advisor said "nothing here is broken",
  // because nothing in its CAPACITY model was. The `kitchen` rule below only fires when a station
  // is the binding constraint, which is a question about how MANY units you own. This is the other
  // question: how FAST they are. His oven was a second-hand deck at 0.75x, so a nine-minute pizza
  // took twelve, and no amount of hiring or buying a second slow oven would ever have moved it.
  const dpNow = daypartAt(G.windows[0] ? G.windows[0].from : 19);
  const bindNowAdv = bindingConstraint(dpNow);
  if(G.recent.length >= 5 && bindNowAdv && bindNowAdv.kind !== "station"){
    // TRIGGERED ON WHAT GUESTS ACTUALLY SAID, not on a theoretical overshoot.
    //
    // The first version of this asked "is the dish alone slower than the average crowd's bar"
    // and never fired once: his margherita cooks in 12 minutes and the midpoint family does not
    // mind until 19. The complaint was real on 16% of plates all the same — patience is rolled
    // per party, so the impatient tail minds at 12, and the queue carries everyone else past it.
    // Reasoning from the average crowd threw away both effects. So the measured grumble rate is
    // the trigger and the patience arithmetic is kept only to explain it.
    const recentDays = G.metrics.slice(-14);
    let waitSaid = 0, coversSeen = 0;
    for(const row of recentDays){
      coversSeen += row.covers;
      if(row.complaints && row.complaints.wait) waitSaid += row.complaints.wait.count;
    }
    const waitRate = coversSeen > 0 ? waitSaid/coversSeen : 0;

    // The dish worth naming is the one whose cooking costs the most TIME ACROSS THE NIGHT — a slow
    // dish nobody orders is costing nothing, which is the lesson the waste advice had to learn
    // before it stopped accusing his best seller.
    let worst = null;
    if(waitRate >= SLOW_PASS_SHARE){
      for(const r of cardFor(dpNow)){
        const solo = soloCookTime(r);
        const share = totalSold() > 0 ? (G.sold[r.id]||0)/totalSold() : 1/Math.max(1,cardFor(dpNow).length);
        const cost = solo * share;
        if(!worst || cost > worst.cost) worst = { r, solo, share, cost,
          minds: Object.keys(ARCHETYPES).filter(a => mindsPast(ARCHETYPES[a]) < solo) };
      }
    }
    if(worst){
      const st = worst.r.station, nowSpeed = stationSpeed(st);

      // ADDING A FAST UNIT TO SLOW ONES BARELY HELPS, because stationSpeed is the AVERAGE of what
      // is on the station. The advised run proved it the expensive way: with two second-hand ovens
      // at 0.75, buying a Stone Hearth took the average to 1.03 -- still short of the 1.6 the rule
      // was comparing against -- so it recommended another, and another. It bought SEVEN of them,
      // $63,000, and took the restaurant from $53,699 to $544.
      //
      // So: offer the better model only while you do not already own one. Once you do, the move is
      // to REPLACE the slow units rather than keep adding to them, which is the same conclusion the
      // kitchen rule reaches when it runs out of floor.
      const owned = G.stations[st] || [];
      const best = EQUIPMENT.filter(e => e.station === st)
                            .sort((a,b)=>b.speed-a.speed)[0];
      const haveBest = best && owned.some(u => u.id === best.id);
      const slowest = owned.slice().sort((a,b)=>a.speed-b.speed)[0];
      const faster = haveBest ? null
        : EQUIPMENT.filter(e => e.station === st && e.speed > nowSpeed)
                   .sort((a,b)=>b.speed-a.speed)[0];
      // An owned unit carries no price, so the swap needs its catalogue entry or it is refused.
      const sold = slowest && EQUIPMENT.filter(e => e.id === slowest.id)[0];
      // Faster kit is an improvement, not a rescue: offered only if wages and rent stay covered.
      const spare = G.cash - cashReserve(1);
      const swap = (haveBest && sold && best && slowest.speed < best.speed && canSwap(sold, best)
                    && spare + Math.round(sold.cost*RESALE_RATE) >= best.cost)
        ? { from: sold, to: best, station: st } : null;
      const fits = faster && spare >= faster.cost && freeArea() >= faster.foot;
      const wouldBe = faster ? Math.max(1, Math.round(worst.r.prep*complexityLoad()/faster.speed)) : null;
      const beyond = G.onMenu.size - FREE_MENU_SIZE;

      // Which dish to lose, if you are going to lose one: the one costing the most pass time for the
      // least trade. Never the dish being named as the problem if it is also your biggest seller --
      // that is the waste advice's old mistake, accusing the best thing on the card.
      // EVERYTHING EXCEPT THE BIGGEST SELLER, rather than a share threshold. A 0.22 cut-off sounded
      // reasonable and offered NOTHING on a four-dish card where every share is around a quarter --
      // so the free move stayed hidden on exactly the screen that needed it. Protecting the top
      // seller is the actual intent, and that is one dish, not a percentage.
      const ranked = cardFor(dpNow)
        .map(r => ({ r, share: totalSold() > 0 ? (G.sold[r.id]||0)/totalSold() : 0, cook: soloCookTime(r) }))
        .sort((a,b) => b.share - a.share);
      const worstDrop = ranked.slice(1).filter(x => !leavesThin(x.r.id) && !changedLately(x.r.id))
        .sort((a,b) => (b.cook * (1 - b.share)) - (a.cook * (1 - a.share)))
        .map(x => x.r)[0];

      // RANK 4, BELOW GROWTH, and the advised run is why. At rank 2 this outranked [room], so on day
      // six -- with $22,059, a room turning 8 covers an hour against a pass that could do 17, and ten
      // seats available for $600 -- it bought a $9,000 oven instead. A slow oven is a QUALITY problem
      // and an undersized room is a MONEY problem; the money comes first, and the kitchen is worth
      // improving once there is a room to improve it for.
      out.push({ rank:4, id:"slowpass",
        head: bindNowAdv.kind === "brigade" ? `The food is being called slow, and it cooks slowly.`
                                            : `The food is being called slow, and the kitchen is not busy.`,
        body: `${Math.round(waitRate*100)} plates in every hundred came with a complaint about the wait ` +
          `over the last ${recentDays.length} trading day${recentDays.length===1?"":"s"}. ` +
          (bindNowAdv.kind === "brigade"
            ? `Your cooks are stretched, and every minute a plate takes is a minute one of them is tied up with it. The`
            : `The pass has room to spare and the room is what is capping covers, so nothing is queueing. It is the cooking itself. The`) +
          ` ${worst.r.name} takes ${worst.solo} minutes with an empty kitchen ` +
          `in front of it, and it is ${Math.round(worst.share*100)}% of what you sell` +
          (worst.minds.length
            ? ` — ${worst.minds.map(a => ARCHETYPES[a].label).join(" and ")} start minding before the plate even ` +
              `leaves the kitchen, and the impatient end of every other crowd does too.`
            : `, which the patient half of the room forgives and the impatient half does not.`) +
          (bindNowAdv.kind === "brigade"
            ? ` Faster kit helps twice over here: the plate is out sooner and the cook is free sooner. `
            : ` Hiring another cook will not touch this and nor will a second unit of the same kit, ` +
              `because nothing was waiting for a free slot. `) +
          (faster
            ? `Your ${st} runs at ${nowSpeed.toFixed(2)}×; a ${faster.name} runs at ${faster.speed}× and would ` +
              `bring it to about ${wouldBe} minutes. ` +
              (fits ? `It is $${faster.cost.toLocaleString()} and fits; you have ${formatMoney(G.cash)}.`
                    : G.cash < faster.cost ? `It is $${faster.cost.toLocaleString()} against the ${formatMoney(G.cash)} you have.`
                                           : `It is $${faster.cost.toLocaleString()} but there is not ${faster.foot} sq ft free to put it in.`)
            : (haveBest && slowest && slowest.speed < best.speed)
              ? `You already own a ${best.name}, and buying a second changes almost nothing — the ` +
                `station runs at the AVERAGE of what is on it, so the ${slowest.speed}× unit beside it is ` +
                `what is holding the ${st} at ${nowSpeed.toFixed(2)}×. Replace that one rather than adding ` +
                `to it.`
              : `There is nothing faster than your ${st} in the catalogue, so the only lever left is the card itself.`) +
          (beyond > 0
            ? ` The card is also costing you here: ${G.onMenu.size} dishes is ${beyond} past the ${FREE_MENU_SIZE} that are free, ` +
              `which adds ${Math.round((complexityLoad()-1)*100)}% to every ticket in the kitchen. Dropping a dish speeds up all the rest.`
            : ``),
        buy: fits ? faster : null,
        upgrade: swap,
        // THE MOVE THAT COSTS NOTHING. Aaron's day-72 screen carried FIVE pieces of advice and not one
        // button: on $7,514 every purchase was above the big-buy guard, so the whole advisor went
        // read-only. And the one free move it already names in its own text -- "dropping a dish speeds
        // up all the rest" -- had nothing attached. Six dishes was costing him 18% on every ticket
        // while Speed was his worst axis.
        drop: (G.onMenu.size > FREE_MENU_SIZE && worstDrop) ? worstDrop.id : null });
    }
  }

  // --- 1d. THE ROOM ITSELF, which nothing has ever mentioned. ---
  //
  // Vibes came out at 2.9/5 in every single run Aaron played, across three different builds, and not
  // one line of advice ever named it. Measured: better furniture takes the same restaurant from 2.9
  // to 5.0 and its satisfaction from 0.956 to 0.985 -- the cheapest remaining point on the card, and
  // it was invisible. An axis the player can see scoring badly, with a fix in the shop and nothing
  // connecting the two, is the same silent-gap failure as the sea bass with no grill.
  //
  // Now that rooms AGE as well, this has to say which of the two it is: chairs that were never good
  // enough, or chairs that have simply worn out. They are the same purchase and a different story.
  const vibes = (() => {
    const card = scorecard(30);
    if(!card) return null;
    const room = card.axes.filter(a => a.key === "room")[0];
    return room && room.stars < 3.6 ? room : null;
  })();
  // NOT BEFORE A MONTH OF TRADE. The opening chairs score under 3.6 new, and an empty room drags
  // Vibes down on its own, so without this every restaurant was told to refit on day two.
  if(vibes && G.fittings.length && G.metrics.length >= 30){
    const years = roomAgeYears();
    const best = FURNITURE.slice().sort((a,b) => b.comfort - a.comfort)[0];
    const now = comfortOf();
    // What it would be if the same furniture were new -- that is the share that is wear, not quality.
    const asNew = G.fittings.reduce((a,f) => a + f.seats*f.comfort, 0) /
                  Math.max(1, G.fittings.reduce((a,f) => a + f.seats, 0));
    const worn = asNew - now;
    // A tired room can be refitted like for like; one that was never good enough needs better chairs.
    const affordable = FURNITURE.filter(f => f.comfort > (worn > 0.06 ? asNew - 0.01 : asNew + 0.05))
                        .map(f => refurbishQuote(f.id))
                        .filter(q => q && G.cash - q.cost >= cashReserve(3))
                        .sort((a,b) => b.gain - a.gain)[0];

    // `fittings`, NOT `room` -- which is what I first called it, colliding head-on with the existing
    // [room] rule about seats against kitchen capacity. Two rules sharing an id breaks the interrupt
    // staleness check (which keys on it), makes the rail ambiguous, and in the advised run it stalled
    // the whole thing: the harness saw "[room]" at the top, had no handler for a refurbish action,
    // and sat at 22 seats for eight months.
    if(affordable || worn > 0.06) out.push({ rank:4, id:"fittings",
      head: worn > 0.06
        ? `The dining room is looking tired.`
        : `The room is the cheapest thing you are losing points on.`,
      body: (worn > 0.06
              ? `It was last fitted out ${years.toFixed(1)} year${years<1.05?"":"s"} ago and it shows — ` +
                `the same chairs would score ${(asNew*5).toFixed(1)} new and are scoring ` +
                `${(now*5).toFixed(1)} now. `
              : `Vibes is ${vibes.stars.toFixed(1)} out of 5 and it is the only thing on your card that ` +
                `a single purchase fixes outright. `) +
            `It is the lightest thing guests weigh — ${Math.round(W.room*100)}% of the verdict — which ` +
            `is exactly why it is cheap to buy back. ` +
            (affordable
              ? `Refitting all ${affordable.seats} seats as ${affordable.tier.name.toLowerCase()} is ` +
                `$${Math.round(affordable.cost).toLocaleString()}: the furniture itself goes from ` +
                `${(affordable.was*5).toFixed(1)} to ${(affordable.willBe*5).toFixed(1)} out of 5, and ` +
                `Vibes follows it up from ${vibes.stars.toFixed(1)}.`
              : `Better furniture can wait: it would leave less than three months of wages and rent in the account.`),
      refurbish: affordable ? affordable.tier.id : null });
  }

  const theirMove = rivalMove();
  if(theirMove)
    out.push({ rank:4, id:"rival" + theirMove.kind, head: theirMove.title,
               body: theirMove.body + " " + theirMove.why, acts: theirMove.acts });

  // Advice is about the restaurant you are looking at, so one losing money elsewhere needs naming here.
  G.sites.forEach((s, i) => {
    if(i === G.active || s.metrics.length < 30) return;
    const month = s.metrics.slice(-30).reduce((a, row) => a + row.profit, 0) - withSite(G.sites.indexOf(s), rentNow);
    if(month >= 0) return;
    out.push({ rank:4, id:"branch" + s.id, head:`${s.name} is losing money.`,
               body:`About ${formatMoney(Math.round(-month))} over the last 30 days, after rent. It seats ${s.seats} ` +
                    `with ${s.cooks.length} cook${s.cooks.length===1?"":"s"}; a small room often cannot cover its wages.`,
               acts:[{ label:`Go to ${s.name}`, fn:() => { G.active = i; G.suggest = null; return true; } }] });
  });

  // A place that has lost money for three months needs to be told why, and that it can be sold.
  const months = (G.sites[G.active].earned || []).slice(-3);
  if(months.length === 3 && months.every(x => x < 0)){
    const n = incomeStatement(), parts = [["wages", n.wages, 0.33], ["rent", n.rent, 0.12], ["food", n.food, 0.32]].map(([k, v, usual]) => ({ k, share:v / Math.max(1, n.sales), usual }))
      .sort((a, b) => (b.share - b.usual) - (a.share - a.usual));
    const worst = parts[0], mine = G.sites.filter(s => streetKey(s.site) === streetKey(G.site)).length, i = G.active;
    out.push({ rank:1, id:"losing", head:"This restaurant has lost money three months running.",
      body:`About ${formatMoney(Math.round(-months.reduce((a, b) => a + b, 0) / 3))} a month. ` +
           (worst.share > worst.usual ? `${worst.k[0].toUpperCase() + worst.k.slice(1)} take${worst.k === "wages" ? "" : "s"} ${Math.round(worst.share * 100)}% of sales, where about ${Math.round(worst.usual * 100)}% is usual. ` : "No one cost stands out: there is not enough trade for the size of it. ") +
           (mine > 1 ? `You have ${mine} restaurants on this street, and they share the same people.` : ""),
      acts:canSellSite(i) ? [{ label:`Sell it for ${formatMoney(restaurantValue(i).total)}`, sure:"Press again to sell. There is no undo.", fn:() => sellSite(i) }] : undefined });
  }

  const quiet = quietService();
  if(quiet) out.push({ rank:6, id:"rota", head:`${quiet.service} is quiet for the crew you have on.`,
    body:`About ${Math.round(quiet.covers)} covers a ${quiet.service.toLowerCase()}. Standing ${quiet.person.name} down for it ` +
         `saves about ${formatMoney(Math.round(quiet.saves))} a month.`,
    acts:[{ label:`Give ${quiet.person.name} ${quiet.service.toLowerCase()} off`,
            fn:() => setShift(quiet.person, quiet.service, false).ok }] });

  const unhappy = guestAtRisk();
  if(unhappy)
    out.push({ rank:4, id:"regular", head:`${unhappy.name}, a regular, is not happy.`,
               body:`${unhappy.gripe} They are due again in ${unhappy.days} day${unhappy.days===1?"":"s"}; ` +
                    `keep letting them down and they stop coming. Letting them go is a fair choice.`,
               acts: unhappy.acts });

  const soon = (G.guests || []).find(p => isRegular(p) && daysToOccasion(p).days <= 7);
  if(soon && !G.treats) out.push({ rank:6, id:"treats", head:`${soon.name} has ${daysToOccasion(soon).kind === "anniversary" ? "an anniversary" : "a birthday"} coming up.`,
    body:`Bringing something out for birthdays and anniversaries costs about ${formatMoney(GUESTS.treatCost)} a party, ` +
         `and people remember it.`,
    acts:[{ label:"Do that from now on", fn:() => { G.treats = true; didThat("Celebrations get something on the house."); return true; } }] });

  // --- 1d2. SOMEBODY IS BEING TAKEN. Days, not months, so it outranks almost everything. ---
  for(const person of staffWithOffers()){
    const days = Math.max(0, person.offer.by - G.day);
    const extra = (person.offer.wage - person.wage) * hoursFor(person) * 30;
    const mood = person.offer.mood;
    out.push({ rank:0, id:"offer-" + person.id,
      head: `${person.name} has been offered $${person.offer.wage.toFixed(2)}/hr ` +
            (person.offer.from ? `by ${person.offer.from}.` : `elsewhere.`),
      body: `${person.role === "cook" ? "A cook" : "A server"} at ${(person.skill*5).toFixed(1)}/5, ` +
            `on $${person.wage.toFixed(2)} with you. Matching costs about ` +
            `${formatMoney(Math.round(extra))} a month more than you pay now, for ever. ` +
            (mood > 0.7 ? `They are happy here, which is why they told you rather than simply leaving. `
             : mood > 0.45 ? `They are not unhappy, but they are listening. `
             : `They have not been happy for a while, and money may not be the whole of it. `) +
            `${days === 0 ? `Today is the last day.` : `${days} day${days===1?"":"s"} to answer.`} ` +
            `Matching is not automatically right — ${person.role === "server"
              ? `one server can only work ${Math.floor(SEATS_PER_SERVER*(0.7+person.skill*0.6))} seats however good they are`
              : `a brigade is paid for out of the same covers everyone else is`}. ` +
            `Nor is it certain: ${Math.round(keepChance(person, person.offer.wage)*100)}% that a match ` +
            `keeps them, ${Math.round(keepChance(person, person.offer.wage*(1+KEEP.beatBy))*100)}% if you ` +
            `go over it. ${mood < 0.5 ? `Money may not be the lever here — ${moraleWhy(person).say}.`
                                      : `They would rather stay, which is most of it.`}`,
      keep: person,
      odds: { match: keepChance(person, person.offer.wage),
              beat:  keepChance(person, person.offer.wage * (1 + KEEP.beatBy)),
              beatWage: +(person.offer.wage * (1 + KEEP.beatBy)).toFixed(2) } });
  }

  // --- 1e. A LOAN WITH A CLOCK ON IT. Rank 0: nothing outranks still being open. ---
  if(G.loan){
    const days = loanDaysLeft(), months = Math.ceil(days/30);
    const sellable = G.sites.map((_, i) => i).filter(i => canSellSite(i))
      .map(i => ({ i, v: restaurantValue(i), name: G.sites[i].name }))
      .sort((a,b) => b.v.total - a.v.total);
    const couldCover = sellable.find(x => G.cash + x.v.total >= loanOwed());
    // Paying early is only good advice if it does not put the account straight back under.
    const keepBack = cashReserve(2);
    const safeToRepay = G.cash - loanOwed() >= keepBack;
    out.push({ rank:0, id:"loan",
      head: days <= 60
        ? `${formatMoney(Math.round(loanOwed()))} due in ${days} day${days===1?"":"s"}, or the restaurant closes.`
        : `You owe the bank ${formatMoney(Math.round(loanOwed()))}.`,
      body: `Day ${G.loan.dueOn} is the deadline and there is ${formatMoney(Math.round(G.cash))} in the account, ` +
            `so you are ${G.cash >= loanOwed() ? `able to clear it today` :
              `${formatMoney(Math.round(loanOwed() - G.cash))} short`}. ` +
            `Interest adds ${(loanRate()*100).toFixed(1)}% a month to whatever is left. ` +
            (safeToRepay
              ? `Pay it now and stop the interest.`
              : G.cash >= loanOwed()
              ? `You could clear it today, but wait: keep at least ${formatMoney(Math.round(keepBack))} back for wages and rent.`
              : couldCover
                ? `Selling ${couldCover.name} would raise ${formatMoney(couldCover.v.total)} and cover it outright.`
                : sellable.length
                  ? `Selling ${sellable[0].name} would raise ${formatMoney(sellable[0].v.total)} — not enough on its own, ` +
                    `so the rest has to come out of trading.`
                  : `There is nothing to sell, so every dollar of this has to come out of trading. ` +
                    `${months} month${months===1?"":"s"} to find it.`),
      repay: safeToRepay });
  }

  // --- 1f. A DEVELOPED DISH STILL PRICED LIKE AN ORDINARY ONE. ---
  //
  // Measured: a year of proper development lifts the margherita's designed price from $15.00 to
  // $17.40 and its food score a little, and if the player never touches the price it is worth about
  // $14 a day -- against $19,000 spent. The same two years WITH repricing ends on $63,955 against
  // $5,926. The spending is only half the move, which is the same lesson the supplier advice already
  // teaches: sourcing well is a real strategy, it just has to be priced like one.
  const underpriced = RECIPES.filter(r => G.onMenu.has(r.id) && refineLevel(r.id) > 0 &&
                                          markup(r) < 0.95)
                             .sort((a,b) => refineLevel(b.id) - refineLevel(a.id))[0];
  if(underpriced){
    const worth = designedPrice(underpriced);
    out.push({ rank:3, id:"underpriced",
      head: `The ${underpriced.name} is ${refineLabel(underpriced.id)} and still priced as though it were not.`,
      body: `You have spent ${formatMoney(rndState().progress[underpriced.id] || 0)} developing it. A dish like ` +
            `it now sells for about $${worth.toFixed(2)}, and yours is $${G.prices[underpriced.id].toFixed(2)} — ` +
            `so every plate gives away ${formatMoney(Math.round(worth - G.prices[underpriced.id]))} of what you paid ` +
            `for. Guests judge price against what a dish is WORTH, not against what it used to cost you, ` +
            `which is why putting it up here does not cost you covers the way an ordinary rise would.`,
      reprice: { id: underpriced.id, to: +worth.toFixed(2) } });
  }

  // --- 1f2. SOMETHING IS BROKEN IN THE KITCHEN. Rank 1: it is costing covers every night it limps. ---
  {
    const down = downUnits(), old = wornOut();
    if(down.length){
      const bill = down.reduce((a,d) => a + repairCostOf(d.u), 0);
      const names = down.map(d => {
        const m = EQUIPMENT.filter(e => e.id === d.u.id)[0];
        return m ? m.name : d.st;
      }).join(", ");
      out.push({ rank:1, id:"broken",
        head: down.length === 1 ? `The ${names} is broken.` : `${down.length} machines are broken.`,
        body: `${names} ${down.length===1?"is":"are"} limping at half pace, which every ticket on ` +
              `${down.length===1?"that station":"those stations"} pays for. The engineer is ` +
              `${formatMoney(bill)} all in. ` +
              `Repair fixes the breakdown, not the age — ` +
              (G.upkeepTier === "patch"
                ? `and the kitchen is on the cheapest maintenance there is, so this will keep happening. ` +
                  `Either budget for servicing or start replacing the old units.`
                : `a unit this old breaks again; replacing it is the move that resets the clock.`),
        repairAll: bill, upgrade: old && old.down && old.to ? { from:old.from, to:old.to } : null });
    } else if(old){
      // SAID BEFORE IT HAPPENS, or a breakdown is bad luck instead of a decision.
      out.push({ rank:5, id:"wornkit",
        head: `The ${old.from.name} is wearing out.`,
        body: `It is at ${Math.round(old.cond*100)}% condition and below ${Math.round(WEAR.breakBelow*100)}% it starts ` +
              `breaking down during prep. ` +
              (old.to ? `A new ${old.to.name} settles it. Or keep it going and budget for the engineer.`
                      : `There is not the money to replace it yet. Better maintenance, on the Build tab, slows it down.`),
        upgrade: old.to ? { from:old.from, to:old.to } : null });
    }
  }

  // --- 1g. WHAT YOU HAVE PROMISED AWAY, against what the trading clears. Rank 1: this is the
  //         sentence that would have changed Aaron's run, and nothing said it. ---
  // ONLY WHEN THE GAP IS MADE OF CHOICES. A new restaurant is short of its fixed costs for months --
  // that is the opening, and [runway] and the bank already own it. A rank-1 diagnosis with nothing to
  // cut would sit on top of the advice pile offering nothing, which is the blocking failure this
  // advisor has now been caught in twice today.
  const commit = monthlyCommitments();
  if(commit.days >= 14 && commit.over > 0 && commit.clears > 0 && commit.chosenTotal > 0){
    const worst = commit.chosen.slice().sort((a,b) => b[1] - a[1])[0];
    out.push({ rank:1, id:"committed",
      head: `You have promised away ${formatMoney(Math.round(commit.total))} a month and the trading clears ${formatMoney(Math.round(commit.clears))}.`,
      body: `${formatMoney(Math.round(commit.fixedTotal))} of that cannot be walked away from this month — ` +
            commit.fixed.map(x => `${x[0]} ${formatMoney(Math.round(x[1]))}`).join(", ") + `. ` +
            (commit.chosen.length
              ? `But ${formatMoney(Math.round(commit.chosenTotal))} is choices you made and can unmake today: ` +
                commit.chosen.map(x => `${x[0]} ${formatMoney(Math.round(x[1]))}`).join(" and ") + `. ` +
                `${worst[0].charAt(0).toUpperCase()}${worst[0].slice(1)} alone is ` +
                `${Math.round(worst[1]/commit.clears*100)}% of everything the restaurant clears.`
              : `There is nothing optional left to cut, so this has to come out of trading — ` +
                `more covers, or more per cover.`) +
            ` The gap is ${formatMoney(Math.round(commit.over))} a month, and it comes out of the bank until it closes.`,
      why: `A restaurant does not usually fail on rent. It fails on what somebody signed up for while ` +
           `the takings were still a forecast.`,
      // The cut is offered, because naming a move without offering it is half an advisor.
      cut: commit.chosen.length ? worst[0] : null });
  }

  // --- 1h. PRICED AHEAD OF THE NAME. ---
  //
  // Aaron repriced his whole card to 1.34x on DAY TWO, at 6% awareness and a standing of 50 -- the
  // moment guests are at their most price-sensitive, because nameTolerance() divides sensitivity by
  // standing and an unknown restaurant gets no benefit of the doubt. "Put off by price" jumped from
  // 1.3 to 3.8 a night immediately and ran at 3-8 for seventy days. Nothing said "not yet": the
  // price interrupt waits for a single bad night, and no advice connected the balks to the fact that
  // the card was priced like somewhere people already rate.
  {
    const pos = pricePosition();
    const recent14 = G.metrics.slice(-14);
    const balks = recent14.length ? recent14.reduce((a,x) => a + x.balkPrice, 0) / recent14.length : 0;
    const covers14 = recent14.length ? recent14.reduce((a,x) => a + x.covers, 0) / recent14.length : 0;
    // A SHARE, NOT A COUNT. An absolute "2 a night" missed the exact restaurant this exists for: a
    // quiet opening doing 7 covers with 0.86 balking is losing over a TENTH of its trade to the
    // price, and the smaller the restaurant the more each lost party matters -- the opposite of what
    // a flat threshold assumes.
    const balkShare = (covers14 + balks) > 0 ? balks / (covers14 + balks) : 0;
    // Only when the price suggestion agrees the card is too dear: one question, one answer.
    const sug = pos > 1.18 && G.rep.standing < 0.60 && recent14.length >= 7 && balkShare >= 0.07
      ? suggestedPosition() : null;
    if(sug && sug.position < pos - 0.08){
      out.push({ rank:3, id:"aheadofname",
        head: `The card is priced ahead of the name.`,
        body: `The whole card sits at ${pos.toFixed(2)}× what its dishes are designed to sell for, and ` +
              `your standing is ${Math.round(G.rep.standing*100)}/100 — people have no reason yet to pay ` +
              `a premium to eat here, so ${Math.round(balkShare*100)}% of the trade that sets out reads the menu and keeps ` +
              `walking. A better-regarded restaurant carries these exact prices without losing anybody; ` +
              `yours will too, later. Charging them now is paying for the reputation before you have it.`,
        why: `Earn the standing first, then put the card up — the same prices stop costing covers as the ` +
             `name grows into them.`,
        priceAll: +sug.position.toFixed(2) });
    }
  }

  // --- 1i. A PUZZLE WITH NOTHING POINTING AT IT. ---
  //
  // The menu matrix names a dish a Puzzle -- rich, unordered -- and featuring is the exact lever for
  // it, and the audit found NOTHING connecting them: eight mentions of `featured` in the file, zero
  // in the advice. Same class of gap as the unlocks that gated nothing: a mechanic the player can
  // only discover by poking is a mechanic most players never have.
  if(!G.featured && totalSold() > 30){
    const onCard2 = RECIPES.filter(r => G.onMenu.has(r.id) && r.cat !== "drink" &&
                                        stationUnits(r.station) > 0);
    const puzzles = onCard2.map(r => {
      const share = (G.sold[r.id]||0) / totalSold();
      const cm = G.prices[r.id] - plateCost(r);
      return { r, share, cm };
    }).filter(x => x.share < 0.7/countOnMenu() && x.cm >= avgMarginIn(x.r.cat))
      .sort((a,b) => b.cm - a.cm);
    if(puzzles.length){
      const pz = puzzles[0];
      out.push({ rank:5, id:"puzzle",
        head: `The ${pz.r.name} earns well and nobody orders it.`,
        body: `${formatMoney(Math.round(pz.cm))} of margin a plate — the best on its course — and only ` +
              `${Math.round(pz.share*100)}% of what you sell. A dish like this does not need changing, ` +
              `it needs pointing at: feature it and the card pushes it, at the expense of the dishes ` +
              `that earn you less. That trade is the point — the share it gains comes from somewhere.`,
        feature: pz.r.id });
    }
  }

  // --- 1j. THE FAIR IS COMING AND YOU ARE NOT IN IT. ---
  //
  // The next title you have not won is a LADDER OBJECTIVE -- not entering is not neutral, it is
  // standing still. Only nudges for the tier the ladder actually wants, only when the fee is
  // affordable, and never while something is already entered: one focus at a time.
  if(!G.comps.entry){
    const want = COMPETITIONS.find(c => compUnlocked(c) && !G.comps.won[c.id]);
    if(want && G.cash >= want.fee * 1.5 &&
       compEntriesOpen(want)){
      const dishes2 = RECIPES.filter(r => G.onMenu.has(r.id) && r.cat !== "drink");
      const best2 = dishes2.map(r => ({ r, t: (compScore(r.id)||{total:0}).total }))
                           .sort((a,b) => b.t - a.t)[0];
      if(best2){
        const beats = best2.t >= want.field[1] ? `clears the whole field on a normal day`
                    : best2.t >= want.field[0] ? `is in the running, not a favourite`
                    : `would come last — it needs development before the fee is worth paying`;
        // LAST CALL ESCALATES. At a flat rank 5 the nudge never reached the top of the pile, and the
        // advised run went 240 days without entering anything -- a player triaging by the top line
        // would do the same and lose the season. An event that will not come round for six months
        // earns urgency in its final fortnight.
        const lastCall = compNextOn(want) - G.day <= 14;
        out.push({ rank: lastCall ? 2 : 5, id:"compsoon",
          head: (compNextOn(want) - G.day <= 14 ? `Last call: ` : ``) +
                (rivalPlate(want) != null ? `${G.rival.name} is entering. ` : ``) +
                `${want.name} is on day ${compNextOn(want)}, and you are not in it.`,
          body: `Winning it is on your ladder, and it will not come round again for ` +
                `${want.every === 180 ? "six months" : "a year"}. This year's theme: ` +
                `${compThemeFor(want, compNextOn(want)).label.toLowerCase()}. ` +
                `Entry is $${want.fee.toLocaleString()}, the field runs ` +
                `${want.field[0].toFixed(2)}–${want.field[1].toFixed(2)}, and your best plate — the ` +
                `${best2.r.name} at ${best2.t.toFixed(2)} — ${beats}. The judges taste the sourcing, the ` +
                `brigade, the machine and the development; the fee buys the comparison.`,
          enter: best2.t >= want.field[0] ? { tier: want.id, dishId: best2.r.id, fee: want.fee } : null });
      }
    }
  }

  // --- 2. Runway. Know before you spend. ---
  // NOT BEFORE IT HAS OPENED. With no trading history the burn falls back to gross outgoings,
  // so every new game began with a death warning before serving a single cover — and the brake
  // that rides on it stripped the buy buttons off the advice a new restaurant most needs.
  // You cannot be running out of money at a rate nobody has measured yet.
  const traded = G.recent.length >= 5;
  if(traded && runway < 2 && monthlyBurn() > 0)
  out.push({ rank:2, id:"runway", head:"There is less than two months of money left.",
      body:`${formatMoney(G.cash)} against about ${formatMoney(monthlyBurn())} a month going out. Anything that adds a wage is a bad idea until this turns.` });

  // --- 3. The bottleneck, named. This is the one that pays. ---
  // Does not wait for trading. On day one the forecast can already see the pass is short, and
  // that is exactly when the player can still do something cheap about it.
  const lim = passLimit(daypartAt(G.windows[0] ? G.windows[0].from : 19));

  // Hoisted, because rule 3c below compares the same two numbers. They were scoped inside
  // the `if(lim)` and reading them from outside threw a ReferenceError that rendered the
  // whole Advisor blank — the same shape as the `wrap` bug that hid the liquor license for
  // two sessions. A brace-balanced file is not a file that runs.
  const perHour     = lim ? lim.allows : 0;
  const roomPerHour = servableSeats() * (60/dwellNow());

  if(G.cooks.length === 0){
    // Same emergency, other half of the building. Aaron finished a 691-day run with ZERO
    // cooks and a pass of 0 covers an hour, and this rule -- which already existed for
    // servers -- said nothing, because it only ever looked at the floor.
    out.push({ rank:0, id:"shut",
      head:"There is nobody in the kitchen — nothing can be cooked.",
      body:`Every cook has gone. The stations are all still there and not one of them can ` +
           `be worked, so the doors open onto a dining room that cannot be served. Rent, ` +
           `the floor staff and whatever is in the walk-in are all still being paid for. ` +
           `Hire a cook before anything else.`,
      needsWage: true, role: "cook" });
  } else if(G.servers.length === 0){
    out.push({ rank:0, id:"shut",
      head:"There is nobody to seat anyone — the restaurant is serving no one.",
      body:`There are ${G.seats} seats and no floor staff at all, so not one of them can be ` +
           `used. Every night open like this costs the rent, the wages of whoever is left in ` +
           `the kitchen, and whatever is going off in the walk-in, and takes nothing at the ` +
           `door. Hire a server before anything else.`,
      needsWage: true, role: "server" });
  }
  else if(lim){
    if(perHour < roomPerHour * 0.8 && lim.kind === "brigade" && kitchenIsTheLimit()){
      // Costs a wage, so the runway brake will silence the ASK — but never the diagnosis.
      out.push({ rank:3, id:"brigade", head:"The kitchen has more equipment than hands.",
        body:`${lim.cooks} cook${lim.cooks===1?"":"s"} at ${(lim.skill*5).toFixed(1)}/5 can move about ${Math.round(perHour)} covers an hour, against ${Math.round(roomPerHour)} the room could turn. Stations are standing idle. **More equipment will not touch this** — it is people, or better people.`,
        needsWage: true, role: "cook" });
    } else if(perHour < roomPerHour * 0.8){
      const name = STATION_NAMES[lim.station] || lim.station;
      // The best that fits, for the same reason as everywhere else — premium is faster AND
      // smaller, so once it is affordable the cheap box is the worse buy, not the humbler one.
      const model = bestFor(lim.station)
                 || EQUIPMENT.filter(e => e.station === lim.station).sort((x,y)=>x.cost-y.cost)[0];
      // A BUTTON THAT SILENTLY DOES NOTHING IS WORSE THAN NO BUTTON. The interrupt checked
      // floor space before offering the purchase and this did not, so at 14 sq ft free the
      // Advisor still said "Buy a Second-hand Deck Oven" and clicking it did nothing at all.
      const canFit = model && freeArea() >= model.foot && G.cash >= model.cost;

      // No floor left is not a dead end — it is what the premium tier exists for. A Stone
      // Hearth is 34 sq ft against the second-hand oven's 54 and more than twice the speed,
      // so swapping one for the other buys throughput AND gives floor back. That is the
      // "upgrade instead of expand" move the equipment ladder was designed around, and the
      // player has no way to discover it while the game keeps pointing at a bigger box.
      const swap = upgradeFor(lim.station);
      const owned = swap && swap.from, better = swap && swap.to;

      const tail = canFit
        ? ` Another ${model.name} is $${model.cost.toLocaleString()}; you have ${formatMoney(G.cash)}.`
        : better
          ? ` There is no floor left for another — but a ${better.name} runs at ${better.speed}× against the ${owned.speed}× you have now and takes ${owned.foot - better.foot} sq ft LESS. Sell one of the old ones and put that in its place.`
          : canExtend()
            ? ` There is no floor left for another and nothing faster fits either — but this site has room to grow into: ${Math.round(G.site.maxArea - G.floorArea)} sq ft of it at $${G.site.landPer} a foot.`
            : ` There is no floor left for another, nothing faster fits, and the site cannot be extended any further.`;

      out.push({ rank:3, id:"kitchen", head:`The ${name} is what is holding us back.`,
        body:`${lim.units} unit${lim.units>1?"s":""} cooking ${lim.dishes} of the card allows about ${Math.round(perHour)} covers an hour, against ${Math.round(roomPerHour)} the room could turn.` + tail,
        buy: canFit ? model : null,
        alt: canFit ? cheapestFor(lim.station) : null,
        upgrade: !canFit ? swap : null,
        extend: (!canFit && !better && model && blockedByFloorOnly(model.foot)) ? true : null });
    } else if(roomPerHour < perHour * 0.8){
      // A SEAT YOU CANNOT FEED IS WORSE THAN NO SEAT AT ALL, and this advice used to ignore it.
      //
      // Measured, 30 days each with the same kitchen: 12 seats gave 68.8 covers a day and 6.1
      // walkouts; 20 seats gave 56.8 covers and 26.2 walkouts. **Adding tables made it worse.**
      // Turning someone away at the door costs the sale. Seating them and losing them costs the
      // plate you cooked, the food, the seat they sat in while waiting, and your reputation —
      // and it burns kitchen capacity on plates nobody pays for.
      //
      // The trap is granularity: headroom here was ~4 covers an hour and the smallest block of
      // tables adds 13. So only suggest seats the kitchen can actually feed.
      const headroom = perHour - roomPerHour;
      const blockAdds = 10 * (60/dwellNow());      // what +10 seats does to the turn rate
      const turned = d && d.noTable ? ` Last night ${d.noTable} parties were turned away with nowhere to sit.` : "";

      // CHAIRS NOBODY CAN WAIT ON ARE NOT SEATS. servableSeats() caps the room at what the
      // floor staff can hold, and this advice did not know it — so at 12 seats and one
      // server it offered a $600 block of ten that bought exactly two usable covers.
      // Measured: 22 seats and 32 seats gave byte-identical results, both capped at 14.
      const heldByFloor = Math.floor(G.servers.length * SEATS_PER_SERVER * (0.7+avgSkill(G.servers)*0.6));
      // AND THE FLOOR IS ONLY THE CAP IF IT IS ACTUALLY BINDING, which `<= G.seats + 2` is not.
      //
      // Found by the advised run stalling for 240 days. At 12 seats with one server, heldByFloor is
      // 14 -- the floor can work MORE covers than there are chairs -- and 14 <= 12 + 2 came out
      // true, so the game spent eight months telling a player to hire a server they did not need
      // while never once offering the tables that were the actual constraint. The run ended on the
      // seats it opened with, with $57,491 in the bank and nowhere for the advice to point.
      //
      // servableSeats() already answers this exactly: it is min(seats, what the floor can hold). If
      // that equals the seats you own, the floor is keeping up and the room is what is short.
      const floorIsTheCap = servableSeats() < G.seats;

      // NO SERVERS AT ALL IS NOT A NOTE ABOUT FURNITURE — THE RESTAURANT IS SHUT.
      //
      // Found while measuring the awareness ramp: staff leave every month, nothing replaced
      // them, and a restaurant sat at ZERO covers a day with $31,891 in the bank. This rule
      // did fire, so it was never silent — but at rank 3, headed "More chairs would not
      // help", which is wording written for a room that is merely under-served. A business
      // that has stopped trading outranks everything, including the runway brake: hiring is
      // not discretionary spending when the alternative is taking no money at all.
      if(floorIsTheCap){
        const pay = anotherServerPays();
        out.push(pay.pays
          ? { rank:3, id:"floorstaff",
              head:"More chairs would not help — there is nobody to wait on them.",
              body:`${G.servers.length} server${G.servers.length===1?"":"s"} can hold about ${heldByFloor} covers, ` +
                   `and there are already ${G.seats} seats in the room.${turned} Buying tables before there is ` +
                   `someone to work them buys furniture, not covers — the extra chairs simply sit empty. ` +
                   `Another pair of hands opens ${pay.unlocked} seat${pay.unlocked===1?"":"s"} — about ` +
                   `${Math.round(pay.covers)} covers a night, ${formatMoney(Math.round(pay.margin))} after food, ` +
                   `against roughly ${formatMoney(Math.round(pay.wage))} of wage.`,
              needsWage: true, role: "server" }
          // THE HIRE THAT DOES NOT PAY. Named rather than offered, because the bottleneck is real and
          // the fix is not the one it looks like: a room this small cannot keep a second server busy.
          // RANK 6, BECAUSE IT HAS NOTHING TO DO AND IT IS NOT NEWS.
          //
          // A hire that would not pay is worth KNOWING and is not an instruction, and at rank 3 it
          // outranked [grow] -- which stalled the advised run for a hundred and forty days with the
          // top line correctly refusing to recommend anything.
          //
          // Offering seats instead does not work either, and the reason is worth writing down: this
          // branch fires exactly when servableSeats() < G.seats, and buySeats() REFUSES exactly then
          // ("not while 1 server can only work 14 of the 16 seats you already own"). So the harness
          // dutifully "added 10 seats" every day for a week while the seat count never moved.
          //
          // On sixteen seats with one server there is genuinely no good single move -- a better
          // server works eighteen, another server unlocks two -- and the honest answer is [grow]'s:
          // this wants lifting on both sides at once. So this gets out of its way.
          : { rank:6, id:"floorstaff",
              head:`Another server would only open ${pay.unlocked} seat${pay.unlocked===1?"":"s"}, and would not pay for ${pay.unlocked===1?"it":"them"}.`,
              body:`${G.servers.length} server${G.servers.length===1?"":"s"} can work about ${heldByFloor} of your ` +
                   `${G.seats} seats, so the floor is indeed the tighter half — but only just.${turned} Hiring now buys ` +
                   `about ${Math.round(pay.covers)} extra covers a night, ${formatMoney(Math.round(pay.margin))} after food, ` +
                   `against roughly ${formatMoney(Math.round(pay.wage))} of wage. That is a worse night, every night. ` +
                   `The room is what is small here: put tables in first and the hands will have something to do.`,
              // NAMING THE MOVE WITHOUT OFFERING IT IS HALF AN ADVISOR, which this project has now
              // learned three times. Advice that says DON'T, with nothing attached, outranks advice
              // that says DO -- and the advised run stalled on exactly that for a hundred and forty
              // days: [floorstaff] correctly refusing to recommend a hire, sitting above the growth
              // advice, offering nothing. It already names the right move in its own last sentence,
              });
      } else if(headroom >= blockAdds || roomPerHour < perHour * 0.9){
        // THE GRANULARITY GUARD WAS BUILT ON BEHAVIOUR THAT NO LONGER EXISTS.
        //
        // It refused to offer seats unless the pass could absorb a whole block, because
        // "adding tables made it worse" — 12 seats gave 68.8 covers and 20 gave 56.8. That
        // was a SYMPTOM of the abandoned-plate bug: seats let more people sit down, who then
        // walked out and burned the kitchen capacity that was already short. With plates
        // coming back off the board, the same sweep now reads 12 -> 69.0 and 18 -> 76.1.
        //
        // Overshooting the pass is now merely neutral rather than harmful, so refusing to
        // grow costs real money. Measured on Aaron's day-128 save: the seats this rule told
        // him NOT to buy were worth $6,659 over 90 days against $3,414 for the oven it
        // offered instead. It steered him to the option worth half as much, for 128 days.
        //
        // When a fix reverses the measurement a rule was built on, go and find the rule.
        const fit = FURNITURE.filter(f => freeArea() >= f.foot*10 && G.cash >= f.perSeat*10)
                             .sort((a,b)=>a.perSeat-b.perSeat)[0];
        out.push({ rank:3, id:"room", head:"The kitchen is built for more people than the room can hold.",
          body:`About ${Math.round(roomPerHour)} covers an hour of seating against a kitchen that could send ${Math.round(perHour)}.${turned} There is room to seat more without outrunning the pass.`,
          seats: fit || null });
      } else {
        // NAMING THE MOVE WITHOUT OFFERING IT IS HALF AN ADVISOR — the same lesson the
        // walkouts rule learned. This said "lift the kitchen first, then the room" for 235
        // straight days while the restaurant sat on $109,309 and never lifted anything,
        // because the sentence had no button on it. It carries the kitchen move now.
        const tightBrigade = lim && lim.kind === "brigade";

        out.push({ rank:3, id:"roomtight", head:"The room is a little smaller than the kitchen — leave it that way for now.",
          needsWage: tightBrigade, role: "cook",
          buy:     (!tightBrigade && lim && fitsNow(lim))  ? bestFor(lim.station) : null,
          alt: lim ? cheapestFor(lim.station) : null,
          upgrade: (!tightBrigade && lim && !fitsNow(lim)) ? upgradeFor(lim.station)  : null,
          body:`${Math.round(roomPerHour)} covers an hour of seating against ${Math.round(perHour)} of kitchen, so there is only about ${Math.round(headroom)} an hour spare.${turned} That sounds like a reason to buy tables and it is not: the smallest block adds about ${Math.round(blockAdds)} covers an hour, which would seat people the pass cannot feed. A guest turned away at the door costs you the sale; one who sits down and gives up costs you the plate, the food, the table they held and your name. **Lift the kitchen first, then the room.**` });
      }
    }
  }

  // --- 3b. PEOPLE ARE LEAVING, whatever the ratios say. ---
  //
  // The autoplay harness found this: 240 days, the Advisor said "nothing needs you" for two
  // hundred of them, and the restaurant finished on 12 seats, one cook, 14.6 walkouts a night
  // and a standing that had FALLEN to 38. Every capacity rule was inside its threshold, so
  // nobody spoke — while a seventh of the guests left without eating.
  //
  // Thresholds describe the shape of a restaurant. Walkouts describe what is happening in it.
  // When those disagree, believe the walkouts: a cover paid for and lost is not a ratio.
  if(G.recent.length >= 10){
    const recent = G.recent.slice(-10);
    const covers = recent.reduce((a,x)=>a+x.covers, 0);
    const lost   = recent.reduce((a,x)=>a+x.walkouts, 0);
    const share  = covers + lost > 0 ? lost / (covers + lost) : 0;

    if(share > 0.12){
      const brigade = lim && lim.kind === "brigade";
      out.push({ rank:3, id:"walkouts",
        head: `About ${Math.round(share*100)} in every 100 who sit down are leaving before they eat.`,
        body: `${Math.round(lost/10)} a night, on average, over the last ten. They waited, gave up, and you had already cooked for them — that is the food, the table they held and a mark against your name, for nothing. ` +
              (brigade
                ? `The pass is short of hands rather than equipment: ${lim.cooks} cook${lim.cooks===1?"":"s"} moving about ${Math.round(lim.allows)} covers an hour.`
                : `The ${STATION_NAMES[lim && lim.station] || "kitchen"} is what they are waiting on.`) +
              ` Fewer seats would also fix it — a guest turned away at the door costs only the sale.`,
        needsWage: brigade, role: "cook",
        // NAMING THE PROBLEM WITHOUT THE FIX IS HALF AN ADVISOR. The harness caught this
        // immediately: the advice fired every day for 220 days and offered nothing to do, so
        // an obedient player following it changed nothing at all. Carry whatever the actual
        // move is — the same one the kitchen advice would offer.
        buy: (!brigade && lim && fitsNow(lim)) ? bestFor(lim.station) : null,
          alt: lim ? cheapestFor(lim.station) : null,
        upgrade: (!brigade && lim && !fitsNow(lim)) ? upgradeFor(lim.station) : null });
    }
  }

  // --- 3c. BALANCED, AND FAR TOO SMALL. ---
  //
  // The harness found this the day the walkout fix landed: 240 days, $72,009 in the bank,
  // still 12 seats and one cook, and the Advisor said "nothing needs you" for two hundred
  // of them — while the forecast said `seats-bound` on every single one of those days.
  //
  // The cause is that every capacity rule above detects IMBALANCE. The kitchen fires when
  // the pass is under 80% of the room, the room fires when the room is under 80% of the
  // pass, and a restaurant sitting between the two is declared healthy. A place that is
  // perfectly balanced at twelve seats is perfectly balanced and far too small, and nothing
  // was looking at that. The walkouts rule used to drag such a restaurant forward by
  // accident; once abandoned plates stopped burning the pass, walkouts fell below its
  // threshold and the last voice telling anyone to grow went quiet.
  //
  // THE FORECAST ALREADY KNEW. It reports `constraint` — demand, seats or kitchen — from
  // the same state, and it had been saying "seats" all along. Two components answering the
  // same question from different data will eventually disagree, and the player believes
  // whichever one has a button. So this one defers: if the forecast says a ceiling binds
  // and none of the rules above found anything to say, the forecast wins.
  //
  // And it names BOTH levers, because that is what the situation actually needs. CLAUDE.md
  // has had this open for a while — "the Advisor can only ever recommend one lever, and
  // some problems need two" — and a balanced restaurant is precisely the case: lifting
  // either half alone just moves the bottleneck across.
  if(d && !out.some(o => ["kitchen","room","roomtight","brigade","walkouts"].includes(o.id))){
    const f = forecastDay();

    if(f.constraint === "seats" || f.constraint === "kitchen"){
      const missed = Math.max(0, Math.round(f.demand - f.covers));

      if(missed >= 8){
        // GROW BOTH, BUT IN THE RIGHT ORDER — and only ever offer ONE button.
        //
        // The first version of this offered tables and a cooker together and let the player
        // choose. The harness took the tables every time and finished on 42 seats and one
        // cook, tripping its own invariant four times over: "recommends seats the pass
        // cannot feed". Two buttons where only one gets pressed is not a choice, it is a
        // coin flip with a wrong side.
        //
        // So the ORDER is the advice. Lift the kitchen first — a guest turned away at the
        // door costs you the sale, while one who sits down and gives up costs the plate,
        // the food, the table they held and your name. Once the pass is genuinely ahead of
        // the room, the ordinary `room` rule above picks it up and buys the tables.
        const brigade = lim && lim.kind === "brigade";
        // The pass must be ahead by a WHOLE BLOCK of tables, not by a whisker. At pass 17/hr
        // against room 16/hr the harness was offered seats that add ~13/hr — seating people
        // the kitchen cannot feed, which is the granularity trap the `roomtight` rule below
        // already knows about and this one had to learn.
        // DIRECTION FROM THE SHARED ANSWER, not from a private test. This used to require the
        // pass to be a whole block of tables ahead before it would say "room", which meant a
        // restaurant with the room genuinely tightest was told to lift the kitchen — and the
        // forecast said seats-bound on the same screen. The granularity worry behind that
        // guard was measured away when abandoned plates stopped burning the pass: overshooting
        // the pass with seats is now neutral rather than harmful.
        const bind      = bindingConstraint(daypartAt(G.windows[0] ? G.windows[0].from : 19));
        const blockAdds = 10 * (60/dwellNow());

        // The room is the answer when it is genuinely the tighter half AND a block of tables
        // would not grossly outrun the pass. That second clause is the SAME test the
        // playthrough harness asserts — deliberately, so the advice and the invariant agree
        // by construction rather than by coincidence. At dead parity (pass 16, room 16) a
        // block adds thirteen covers an hour, which is most of the kitchen again.
        // TWO DIFFERENT QUESTIONS, AND THEY WERE ONE VARIABLE.
        //
        // "Is the room the short side?" and "would a block of tables outrun the pass?" are not
        // the same question, and collapsing them cost Aaron a whole run. At 50 seats, ONE
        // server and 14 servable, the room bound at 19/hr against a pass of 21 -- but a block
        // of ten tables adds 13 covers an hour, so `room + blockAdds` exceeded `pass * 1.5`
        // and the old single flag read FALSE. The advice then fell through to the kitchen
        // branch and told him to hire a COOK, while its own header said the room was the
        // limit and 154 covers a night were being turned away.
        //
        // The granularity guard is about TABLES. When the floor staff are the cap you are not
        // buying tables, you are hiring one server, and a server adds far less than a block of
        // ten seats. Buying a cook can never help you seat somebody.
        const roomIsShort = bind.kind === "room";
        const tablesWouldFit = roomIsShort && (bind.room + blockAdds) <= bind.pass * 1.5;
        const staffIsTheCap = roomIsShort && bind.cappedByStaff;

        // Whenever the answer is neither tables nor a server, it is the kitchen -- whether the
        // kitchen is the short side or the room is by a whisker and a block of tables would
        // outrun it. The second case used to get the words and no button: room 8/hr against
        // pass 8.1/hr said "starting with the kitchen" for 240 days and offered nothing.
        const kitchenFirst = !staffIsTheCap && !tablesWouldFit;
        // A ceiling is not a constraint until trade is pressed against it: with the hands the tighter
        // half but the kitchen nowhere near full, there is nothing here to grow yet.
        const nothingToDo = kitchenFirst && brigade && !kitchenIsTheLimit();

        // Tables are only the answer when the chairs are what is short. If the floor staff
        // cannot work the seats already bought, more seats are furniture.
        const fit = (tablesWouldFit && !bind.cappedByStaff)
          ? FURNITURE.filter(x => freeArea() >= x.foot*10 && G.cash >= x.perSeat*10)
                     .sort((a,b)=>a.perSeat-b.perSeat)[0]
          : null;

        if(!nothingToDo) out.push({ rank:3, id:"grow",
          head:"Nothing here is broken — the whole place is just small for the street.",
          body:`The room and the kitchen are in step with each other, which is why nothing above is ` +
               `complaining. But about ${missed} covers a night want a table and do not get one: ` +
               `${Math.round(f.demand)} would come, ${Math.round(f.covers)} can be served. ` +
               `Lifting one half alone just moves the bottleneck across, so this wants growing on ` +
               `both sides — ` +
               (staffIsTheCap
                 ? `and it is the room — but not the tables. You own ${G.seats} seats and ${G.servers.length} server${G.servers.length===1?"":"s"} can work ${bind.servable} of them, so the other ${G.seats - bind.servable} are furniture. Another server opens them up; more tables would not, and nor would another cook.`
                 : tablesWouldFit
                 ? `and the pass is far enough ahead now that the room is the half to lift.`
                 : brigade
                   ? `starting with the kitchen, and it is hands rather than equipment: ` +
                     `${lim.cooks} cook${lim.cooks===1?"":"s"} moving about ${Math.round(lim.allows)} covers an hour. ` +
                     `Seats bought before there is someone to cook for them are seats that lose you money.`
                   : `starting with the kitchen. A seat you cannot feed is worse than no seat at all, ` +
                     `so the pass goes first and the tables follow it.`) +
               ` You have ${formatMoney(G.cash)}.`,
          // FOUR CASES, NOT TWO, and collapsing them left a hole that cost the harness 180
          // covers a day. Separating "is the room short" from "would tables fit" correctly
          // routed the staff-capped case to a server -- and silently dropped the case where
          // the room is short, staff are NOT the cap, and a block of tables WOULD outrun the
          // pass. There the answer is still a cook (lift the kitchen, then the tables follow),
          // and offering nothing at all left the harness stuck on twelve seats.
          //
          //   staff are the cap              -> a server
          //   room short, tables fit         -> tables
          //   room short, tables outrun pass -> kitchen first: a cook, or equipment
          //   kitchen-bound                  -> a cook, or equipment
          // AND ONLY IF THE HANDS WOULD HAVE ANYTHING TO DO. A cook needs a free station slot,
          // and a ceiling nobody is pressed against is not a constraint.
          needsWage: staffIsTheCap ||
                     (kitchenFirst && brigade && anotherCookWouldWork() && kitchenIsTheLimit()),
          role: staffIsTheCap ? "server" : "cook",
          seats: fit || null,
          // The floor itself is the move when nothing fits on it. Six square feet short of a
          // table block is not a reason to say nothing.
          // Not when STAFF are the cap. Offering to buy floor space to a restaurant whose
          // problem is one server contradicts the sentence directly above it, which says so.
          extend: (!fit && tablesWouldFit && !bind.cappedByStaff && blockedByFloorOnly(FURNITURE[0].foot*10)) ? true : null,
          buy:      (kitchenFirst && !brigade && lim && fitsNow(lim)) ? bestFor(lim.station) : null,
          alt:      (kitchenFirst && !brigade && lim) ? cheapestFor(lim.station) : null,
          upgrade:  (kitchenFirst && !brigade && lim && !fitsNow(lim)) ? upgradeFor(lim.station) : null });
      }
    }
  }

  // --- 3c. THIS SITE IS FINISHED. The only growth left is another one. ---
  //
  // Twelve advice codes and not one mentioned opening a second restaurant. Aaron's day-558 run
  // sat on $458,391, one site, 32 seats and 2 servers, being told the same two things for four
  // hundred days — because the Advisor could see the room and the pass and nothing beyond
  // them. **A game about building an empire never once suggested a second restaurant.**
  //
  // It fires only when this site genuinely cannot absorb more: the street is turning people
  // away, the fit-out has been done, and there is money spare after keeping a real cushion
  // here. Otherwise it would just be "you have money, spend it", which is not advice.
  if(G.sites.length < SITES.length){
    const spare = G.cash - (monthlyBurn() * 3);          // three months here, untouched
    const options = SITES.filter(s => !G.sites.some(x => streetKey(x.site) === s.id))
                         .filter(s => siteUnlocked(s) && spare >= siteKey(s) + fitOutCost())
                         .sort((a,b) => a.key - b.key);
    const fc = forecastDay();

    // HAS THIS PITCH GOT ANYTHING LEFT? — not merely "is demand high", which is true of every
    // under-built restaurant and had the advice telling a twelve-seat opening to go and buy a
    // second one. A site is finished when there is nowhere to put another table, nowhere to
    // put another unit, and no more building to buy. Until then the cheap growth is here.
    const noRoomForTables = !FURNITURE.some(x => freeArea() >= x.foot*10);
    const noRoomForKit    = !EQUIPMENT.filter(e => !STORAGE_STATIONS_JS[e.station])
                                      .some(e => freeArea() >= e.foot);
    const builtOut = noRoomForTables && noRoomForKit && !canExtend();

    // And it has to be genuinely busy, or "finished" just means "small".
    const packed = d && (d.noTable > 4 || fc.demand > fc.covers * 1.15);

    // OR THE MONEY IS SITTING STILL. Waiting for the last square foot meant a restaurant with a million
    // dollars banked and nothing left worth buying was never told there was anywhere else to go. Three
    // times what the next one costs, four months in, profitable, and nothing here asking for money.
    // Said for ten days every two months: one good restaurant is a choice, and it should not be nagged.
    const idle = options.length && G.day >= 120 && G.day % 60 < 10 && spare >= 3 * (siteKey(options[0]) + fitOutCost()) &&
                 trailingMonthlyProfit() > 0 &&
                 !out.some(a => a.rank <= 3 && (a.buy || a.seats || a.needsWage || a.extend || a.upgrade || a.repairAll));

    if(!options.length && packed && builtOut && bestKnown() < GATES.siteKnown &&
       SITES.some(s => !siteUnlocked(s) && !G.sites.some(x => streetKey(x.site) === s.id) && spare >= siteKey(s) + fitOutCost()))
      out.push({ rank:4, id:"expand",
        head:`This one is full, and nobody else has heard of you yet.`,
        body:`There is nowhere left to put a table, a unit or another wall. The other streets lease to a name people ` +
             `know: ${Math.round(GATES.siteKnown*100)}% known, and you are at ${Math.round(bestKnown()*100)}%. ` +
             `Good nights get you there, and advertising gets you there about twice as fast.` });

    if(options.length && ((packed && builtOut) || idle)){
      // The one whose crowd already likes what this restaurant is. Menu fit is the honest
      // predictor and it is already computed — a card that suits a street outperforms a
      // cheaper pitch that does not.
      const best = options.map(s => {
        const was = G.site; G.site = s;
        const fit = ["dinner","lunch"].map(dp => menuDrawAt(dp)).reduce((a,b)=>a+b,0)/2;
        G.site = was;
        return { site:s, fit };
      }).sort((a,b) => b.fit - a.fit)[0];

      const cost = `$${siteKey(best.site).toLocaleString()} in key money plus about ` +
                   `$${Math.round(fitOutCost()).toLocaleString()} to fit it out`;
      if(!(packed && builtOut)) out.push({ rank:5, id:"expand",
        head:`The money is sitting still.`,
        body:`${formatMoney(spare)} is spare after keeping three months of costs here, and nothing in this restaurant ` +
             `needs it. ${best.site.name} would take you: your card reads ${Math.round(best.fit*100)}% for the crowd on ` +
             `that street, for ${cost}. Staying one good restaurant is a fair answer too. A new one usually loses ` +
             `money until it is built up.`,
        openSite: best.site });
      else out.push({ rank:3, id:"expand",
        head:`This one is about as big as the street will let it get.`,
        body:`${Math.round(Math.max(0, fc.demand - fc.covers))} covers a night want a table here and cannot have one, ` +
             `and there is nowhere left to put a table, a unit or another wall — ${G.floorArea.toFixed(0)} sq ft ` +
             `of a ${G.site.maxArea} sq ft site, all of it spoken for. ` +
             `**The next restaurant is the growth now, not this one.** ` +
             `${best.site.name} looks the most promising — your card reads ${Math.round(best.fit*100)}% for the ` +
             `crowd on that street. ${cost}, and you have ${formatMoney(G.cash)} ` +
             `with ${formatMoney(spare)} spare after keeping three months here.`,
        openSite: best.site });
    }
  }

  // --- 3d. OPEN WHEN THE STREET IS EMPTY. ---
  const best = bestHoursForThisStreet();
  const nowWorth = hoursAreWorth(G.windows);
  if(best && best.worth > 0 && best.worth > Math.max(nowWorth, 1) * 1.6){
    out.push({ rank:1, id:"hours",
      head:"You are open when this street is empty.",
      body:`Counting every open hour against what it costs to staff, the hours you keep score ` +
           `${Math.round(nowWorth)} on this street. **${best.preset.name}** scores ${Math.round(best.worth)}. ` +
           `It is not the food, the prices or the kitchen — there is simply nobody outside at the ` +
           `times you have chosen to open, and you are paying wages through all of it.`,
      hours: best.preset });
  }

  // --- 4. Priced away from the money. ---
  const sp = G.suggest || (G.suggest = suggestedPosition());
  if(sp.gain > 0.08)
    out.push({ rank:4, id:"price", head:"The prices are leaving money on the table.",
      body:`The card sits at ${sp.now.toFixed(2)}× what these dishes are designed to sell for. Around ${sp.position.toFixed(2)}× suits this crowd better — roughly ${Math.round(sp.gain*100)}% more from the same covers.`,
      cardAt: +sp.position.toFixed(2) });

  // --- 5. Binning too much of what we buy. ---
  // Guarded on both ends. A probe once reported "669% of the food bill has gone in the bin"
  // because its pantry was loaded directly rather than bought, so the denominator was nearly
  // zero — nonsense, and the sort of nonsense that destroys trust in every other line here.
  // A share cannot exceed one, and a share of almost nothing is not worth saying.
  if(d && G.spoiled > 0 && G.ledger.food > 500){
    const binned = Math.min(1, G.spoiled / G.ledger.food);
    if(binned > 0.30){
      // NAME THE THING THAT IS ROTTING. "Either the order is too deep or the card is wrong"
      // is two guesses and no answer -- Aaron read it for 691 days while one dish nobody had
      // ever ordered ate a third of his food bill.
      let worstIng = null, worstSold = 0;
      for(const r of RECIPES){
        if(!G.onMenu.has(r.id)) continue;
        const sold = G.sold[r.id] || 0;
        const perishes = Object.keys(r.ing).some(k => keepsFor(k) > 0);
        if(perishes && (worstIng === null || sold < worstSold)){ worstIng = r; worstSold = sold; }
      }
      const deadDish = (worstIng && worstSold < 5)
        ? ` Nothing on the card is selling worse than the ${worstIng.name} — ${worstSold} sold, ever — and it is made of things that turn. A dish nobody orders still gets bought for, every week, and then thrown away.`
        : ` Either the standing order is set too deep, or the card is carrying things that do not sell fast enough to stay fresh.`;

      out.push({ rank:5, id:"waste", head:"We are throwing away too much of what we buy.",
        body:`${Math.round(binned * 100)}% of the food bill has gone in the bin.` + deadDish });
    }
  }

  // --- 6. Prime cost. The number that decides whether a restaurant lives. ---
  //
  // READ OFF FOOD SERVED, OVER A WINDOW -- not off the ledger, and not since opening.
  //
  // Aaron's first cold-open playthrough caught this on day five. His cash went UP every single day,
  // 19,122 to 20,228, and the advisor told him his ingredients were eating 128% of revenue and his
  // prime cost was 146%. Both numbers were nonsense and both were alarming enough to make a new
  // player gut their supplier for no reason.
  //
  // The cause: G.ledger.food is CASH OUT THE DOOR ON DELIVERIES. Food leaves the account when it is
  // delivered, which is right for a bank balance and wrong for a ratio -- on day five it is almost
  // entirely the opening pantry, two weeks of stock measured against five days of takings. Food
  // cost percentage means the cost of what you actually SERVED, which is what d.food has recorded
  // per plate all along.
  //
  // Windowed as well as served, because "since you opened" is the wrong question anyway: a player
  // asking about their food cost means now, not an average dragged down by last spring.
  const trade = recentTrade(30);
  if(trade.days >= 14 && trade.revenue > 1000){
    const prime = (trade.food + trade.labor) / trade.revenue;

    // FOOD ON ITS OWN, because cheap labour hides expensive food and prime cost cannot see it.
    //
    // Aaron's day-64 run: food $96,781 on revenue $206,271 -- 47%, well outside the trade's
    // 28-35% band -- but labour was only 8%, so prime came to 55% and the rule below stayed
    // quiet all the way through. The trade tracks the two separately for exactly this reason.
    // Premium stock at 1.37x is a real strategy; running it at a 47% food cost while turning
    // 154 covers a night away is a decision nobody put in front of him.
    const foodShare = trade.food / trade.revenue;
    if(foodShare > 0.40){
      const band = Math.round(foodShare * 100);
      out.push({ rank:5, id:"foodcost",
        head: `The ingredients are eating ${band}% of everything we take.`,
        body: `A kitchen usually runs 28-35% and this one is at ${band}% over the last ${trade.days} ` +
              `trading days, on ${supplierOf().name}. ` +
              `Labour is only ${Math.round(trade.labor/trade.revenue*100)}% here, so the ` +
              `books look survivable and the food bill is the thing quietly taking the money. ` +
              `Three ways out, and they are genuinely different: charge more for what you are ` +
              `already buying, drop a tier on the things guests cannot tell apart, or take the ` +
              `dearest dish off the card. Sourcing well is a real strategy — it just has to be ` +
              `priced like one.` });
    }

    if(prime > 0.70)
      out.push({ rank:6, id:"prime", head:"Food and wages are eating almost everything we take.",
        body:`${Math.round(prime*100)}% of revenue goes on food and staff before rent. Under 65% is where a restaurant can breathe.` });
  }

  // --- 7. A bar, if the hours would carry one. ---
  // A dinner service that closes at eleven is not "open late". The old test caught `to > 22`,
  // so a perfectly ordinary 18:00-23:00 was told it was trading into the small hours.
  const lateHours = G.windows.some(w => daypartAt(w.from) === "latenight" || w.to < w.from || w.to === 0);
  if(!G.licence && lateHours && G.cash > LICENCE_FEE * 1.8)
    out.push({ rank:7, id:"licence", head:"We are open late with nothing late people actually want.",
      body:`Nobody orders a main at one in the morning — they order a drink. A license is $${LICENCE_FEE.toLocaleString()} and $${LICENCE_RENEWAL} a month, plus somebody behind the bar for every open hour. Drinks carry a better margin than the kitchen, if enough people are in to buy them.` });

  // THE RUNWAY BRAKE, and it distinguishes ONGOING cost from CAPITAL. A restaurant with three
  // weeks of money should not be told to buy an oven. But suppressing ALL spending is a death
  // trap — poor because small, then advised to stay small — so this only silences the things
  // that spend, and only when the money genuinely is not there. Everything free to do (the
  // menu, the prices, the standing order, letting someone go) still gets said.
  // THE BRAKE MUST NOT SILENCE THE DIAGNOSIS. The first version dropped these suggestions
  // entirely, which meant that the moment a restaurant got into trouble the Advisor stopped
  // explaining WHY — exactly when the player most needs to know. Aaron's day 149 showed one
  // line ("less than two months of money") while the pass was strangling him unmentioned, and
  // he spent his remaining cash on equipment the interrupt kept recommending.
  //
  // Now the cause is always stated. What the brake removes is the ASK: no buy button, and the
  // advice is reframed as something to fix without spending.
  const broke = G.recent.length >= 5 && runway < 2;
  if(broke){
    for(const a of out){
      // A SHUT RESTAURANT IS EXEMPT. The brake removes the ASK and keeps the cause, which is
      // right everywhere else — but "there is not the money to hire, so shorten the card"
      // is nonsense advice to a place that cannot seat anybody at all. Shortening the card
      // changes nothing when the takings are zero; the only move is a server.
      if(a.id === "shut") continue;
      if(a.seats) a.seats = null;
      if(a.openSite) a.openSite = null;
      if(a.alt) a.alt = null;
      if(a.extend) a.extend = null;
      if(a.upgrade) a.upgrade = null;
      if(a.buy){ a.buy = null; a.body += ` There is not enough money to buy your way out of this — the cheaper move is to take the slowest dishes off the card until the pass can keep up.`; }
      else if(a.needsWage){ a.body += ` There is not the money to hire right now, so the move is to shorten the card or the hours until it can be worked with who you have.`; }
    }
  }

  // NEVER OFFER A PURCHASE THAT WOULD TAKE MOST OF WHAT IS IN THE BANK.
  //
  // The runway brake above only fires under two months of burn, and the advised run slipped
  // underneath it: on day 23, with $10,724 and 21 covers a night, [slowpass] offered a $9,000 oven
  // and the harness bought it, leaving $2,397. That is not advice, it is a gamble -- and a
  // suggestion the game puts a button on carries more weight than one it only describes.
  //
  // The DIAGNOSIS always stays. Only the button goes, with the reason said plainly, which is the
  // rule this advisor has settled on everywhere else: name the move, and do not pretend it is
  // affordable when it is not.
  const BIG_BUY_SHARE = 0.55;
  for(const a of out){
    if(a.buy && a.buy.cost > G.cash * BIG_BUY_SHARE){
      a.body += ` At $${a.buy.cost.toLocaleString()} against the ${formatMoney(G.cash)} you hold, that is ` +
                `most of the bank on one purchase — worth waiting until it is a smaller share of it.`;
      a.buy = null;
      if(a.alt && a.alt.cost <= G.cash * BIG_BUY_SHARE) a.buy = a.alt;
      a.alt = null;
    }
  }

  // NOBODY HAS HEARD OF US, and advertising is the one thing that changes that. The claim offered
  // is whatever the restaurant has lately been best at, so it is one that can be kept.
  const known = awareness(), lately = G.metrics.slice(-14).filter(x => x.axes);
  {
    if(!campaign() && known < 0.6 && lately.length >= 4 && forecastDay().constraint === "demand"
       && G.cash - 3*CHANNELS.local.cost >= cashReserve(1)){
      const best = Object.keys(CLAIMS)
        .map(k => ({ k, at: lately.reduce((a,x) => a + x.axes[CLAIMS[k].judges], 0) / lately.length }))
        .sort((a,b) => b.at - a.at)[0];
      if(best.at >= 0.5 + CHANNELS.local.loud)
        out.push({ rank:4, id:"unheard", head:`Most of the street has never heard of us.`,
          body:`About ${Math.round(known*100)} in 100 people around here know we exist, and there are empty seats. ` +
               `Word of mouth gets there slowly. ${CHANNELS.local.name} is $${CHANNELS.local.cost} a month, and ` +
               `"${CLAIMS[best.k].label.toLowerCase()}" is the thing we can promise and keep.`,
          campaign:{ channel:"local", claim:best.k } });
    }
    // What the ad still adds shrinks as word of mouth takes over. Only the plain local ad: the other
    // channels are bought for the crowd they bring.
    const reach = CHANNELS.local.reach, lift = reach * (1 - known) / (1 - reach);
    if(campaign() && G.campaign.channel === "local" && lift < 0.02)
      out.push({ rank:4, id:"knownenough", head:`The advertising has done its job.`,
        body:`${CHANNELS.local.name} costs $${CHANNELS.local.cost} a month and is now making us known to fewer than ` +
             `two more people in every hundred. Word of mouth carries it from here.`, stopCampaign:true });
  }
  // With a floor plan, a chair only counts once it is on the floor and a party only sits if a table takes it.
  const laid = G.floor ? floorOutlook() : null;
  if(laid){
    const waiting = G.seats - laid.seats;
    if(waiting >= 2){
      out.forEach(a => { a.seats = null; });          // more chairs would only join the pile
      out.push({ rank:1, id:"unplaced", head:`${waiting} seats we own are not on the floor.`,
        body:`Nobody can sit at a table that has not been put out. Place them in the dining room before buying more.` });
    }
    if(laid.fit < 0.9)
      out.push({ rank:1, id:"smalltables", head:`Larger parties have nowhere to sit.`,
        body:`About ${Math.round((1-laid.fit)*100)} in 100 guests come in a party too big for any table we have. ` +
             `Tables that touch are used together, so push some side by side.` });
  }
  out.sort((x,y)=>x.rank-y.rank);
  return out;
}

/* WHAT IS ACTUALLY GOING OUT, NET OF WHAT COMES IN. The first version counted gross outgoings
   and ignored takings entirely, so a restaurant turning over $13,500 a month against $11,640 of
   costs — roughly break-even — was told it had "less than two months of money left", and the
   runway brake then stripped the buy buttons off advice it needed. Runway is how long the cash
   lasts at the CURRENT rate of loss; a restaurant that is not losing money has no runway
   problem however large its wage bill. */
/* ==========================================================================================
 * WHAT YOU HAVE PROMISED AWAY, EVERY MONTH, AGAINST WHAT YOU CLEAR.
 *
 * This is the biggest thing Aaron's seventy-two-day run exposed, and it was not on the list of bugs.
 * His books: revenue $35,373, CAPITAL $24,123 -- he spent 68% of his takings on capital. Four
 * stations on day two, then a $4,500-a-month development budget, then $1,900 a month on the food
 * press. That recurring pair alone is $6,400 against a restaurant clearing about $6,000, so his
 * optional spending WAS his entire margin. He took a loan on day 60.
 *
 * And nothing in the game ever added it up. Rent, food and labour are each tracked and advised on;
 * the two things the player CHOOSES to commit to monthly -- development and marketing -- had no
 * guard rail at all. [foodcost] told him his ingredients were 42%, which was true and was not the
 * thing killing him.
 *
 * Separated into what you cannot walk away from this month and what you can, because that is the
 * decision: rent and wages need notice, a development budget needs one click.
 * ========================================================================================== */
function monthlyCommitments(){
  const hours = openHours();
  const wages = dailyWages() * 30;
  const marketing = campaign() ? CHANNELS[G.campaign.channel].cost : 0;
  const development = (rndState().on && rndState().spend) ? rndState().spend : 0;
  const licence = G.licence ? LICENCE_RENEWAL : 0;
  const interest = G.loan ? G.loan.owed * loanRate() : 0;

  // Running costs are not a choice but they are not fixed either -- read from what they have
  // actually been rather than re-derived, so this cannot disagree with the books.
  const months = Math.max(1, G.day / 30);
  const by = G.ledger.by;        // the licence and marketing are listed on their own below
  const running = (by ? -(by.running || 0) - (by.repairs || 0) : G.ledger.running || 0) / months;

  const fixed = [
    ["rent", rentNow()],
    ["wages", wages],
    ["running costs", running],
    ["licence", licence],
    ["loan interest", interest]
  ].filter(x => x[1] > 0);

  const chosen = [
    ["marketing", marketing],
    ["development", development]
  ].filter(x => x[1] > 0);

  const sum = list => list.reduce((a, x) => a + x[1], 0);

  // What the trading itself clears before any of the above: takings less food and the wages already
  // counted. Read off the metrics so it is the same number the books show.
  const tr = recentTrade(30);
  const clears = tr.days > 0 ? (tr.revenue - tr.food) / tr.days * 30 : 0;

  return { fixed, chosen, fixedTotal: sum(fixed), chosenTotal: sum(chosen),
           total: sum(fixed) + sum(chosen), clears, days: tr.days,
           over: sum(fixed) + sum(chosen) - clears };
}

/* What has to stay in the account after a purchase nobody is forced to make: so many months of
   wages and rent, the two bills that arrive whether or not anybody comes in. */
function cashReserve(months){
  return months * (dailyWages() * 30 + rentNow()) + taxOwed();
}

/* What buying a trading restaurant leaves in the bank, in the only unit that matters. */
function leavesYou(price){
  const left = G.cash - price;
  const bills = G.sites.reduce((a, s, i) => a + withSite(i, () => dailyWages() * 30 + rentNow()), 0);
  const weeks = Math.floor(left / (bills / 30 * 7));
  return `Leaves you ${formatMoney(left)}, about ${weeks} week${weeks === 1 ? "" : "s"} of the wages and rent you already pay.`;
}

/* The whole card at one position: one decision, one line in the log. */
function priceCardAt(position){
  for(const r of RECIPES) if(G.onMenu.has(r.id)) G.prices[r.id] = Math.round(r.base * position * 100) / 100;
  noteDecision("__card", `whole card repriced to ${position.toFixed(2)}×`);
  G.suggest = null;
}

function monthlyBurn(){
  // WAGES ARE PAID FOR THE HOURS YOU ACTUALLY OPEN, not a notional eight-hour shift. Charging
  // eight for a five-hour dinner service overstated the wage bill by 60%, which made the
  // runway look far shorter than it is — and the runway brake then stripped buy buttons off
  // advice a perfectly healthy restaurant needed. `runDay` had this right all along; only the
  // estimate was wrong, which is the same shape as every other divergence this session: one
  // question, two answers.
  const openHours = G.windows.reduce((a,w)=>a + (w.to > w.from ? w.to-w.from : (24-w.from)+w.to), 0);
  const outgoing = dailyWages() * 30 + rentNow() + (G.licence ? LICENCE_RENEWAL : 0);

  // Measured from what it has actually been taking lately, not from hope.
  const days = Math.min(14, G.recent.length);
  if(days === 0) return outgoing;

  const recent = G.recent.slice(-days);
  const takings = recent.reduce((a,x)=>a + (x.revenue || 0), 0) / days * 30;
  const food = recent.reduce((a,x)=>a + (x.food || 0), 0) / days * 30;

  return Math.max(0, outgoing + food - takings);
}

function checkInterrupts(d){
  if(G.cash < 0){
    return { kind:"cash", title:"You have run out of money.",
      body:`Cash is ${formatMoney(G.cash)}. Rent is $${rentNow().toLocaleString()} a month and payroll is about $${Math.round(d.labor*30).toLocaleString()}.`,
      why:"Nothing stops you carrying on, but the hole gets deeper every day you trade at a loss.",
      acts:[] };
  }

  if(d.balkedWait > d.covers*0.35 && d.balkedWait > 6){
    const dp0 = daypartAt(G.windows[0] ? G.windows[0].from : 19);
    const bind = bindingConstraint(dp0);
    const lim = passLimit(dp0);

    // THE ROOM IS THE LIMIT, and this branch did not used to exist. The interrupt only ever
    // compared the brigade against the stations, so when the dining room was tighter than
    // both it still said "it is the people" — while quoting the numbers that disproved it.
    if(bind.kind === "room"){
      const fit = FURNITURE.filter(f => freeArea() >= f.foot*10 && G.cash >= f.perSeat*10)
                           .sort((a,b)=>a.perSeat-b.perSeat)[0];
      return { kind:"room", title:`${d.balkedWait} parties looked at the wait and left.`,
        body:`It is not the kitchen — it is the room. ${seatsAndTables(G.seats)} turn about ` +
             `${Math.round(bind.room)} covers an hour, and the pass could send ${Math.round(bind.pass)}. ` +
             `People are queueing for a table while the kitchen waits for tickets. Another cook ` +
             `would change nothing.`,
        why:"A guest who cannot sit down never reaches the kitchen at all.",
        // `run:` — every other interrupt in the file uses `fn:`, which is what the renderer
        // calls, so this button threw and did nothing. Eight interrupts, one typo, and the
        // one action a room-bound restaurant most needs was dead.
        //
        // And when nothing fits, say where to go rather than offering nothing at all. Aaron:
        // *"maybe it should say go to build instead."* An interrupt that names a problem and
        // offers no move is the thing this whole tier exists to avoid.
        acts: fit
          ? [{ label:`Add 10 seats — ${fit.name}, ${formatMoney(fit.perSeat*10)}`, fn:()=>{ buySeats(fit); } }]
          : [{ label:"Go to Build", fn:()=>{ page.goTo("build"); } }] };
    }

    // NOT ENOUGH HANDS. No amount of equipment fixes this, and telling the player to buy
    // another oven here is how a restaurant spends its last $7,000 on kit it cannot staff.
    if(lim && lim.kind === "brigade"){
      return { kind:"kitchen", title:`${d.balkedWait} parties looked at the wait and left.`,
        body:`It is not the equipment — it is the people. ${G.cooks.length} cook${G.cooks.length===1?"":"s"} at ${(lim.skill*5).toFixed(1)}/5 move about ${Math.round(lim.allows)} covers an hour between them, and ${G.seats} seats turn about ${Math.round(servableSeats()*(60/dwellNow()))} an hour. The stations are sitting idle waiting for hands.`,
        why:`Another oven would change nothing. A cook, or a better one, is the only thing that lifts this.`,
        acts:[{ label:"Go to hiring", fn:()=>{ page.goTo("team"); } }] };
    }

    const busiest = lim ? lim.station : busiestStation();
    const cheapest = bestFor(busiest) || EQUIPMENT.filter(e=>e.station===busiest).sort((a,b)=>a.cost-b.cost)[0];
    const name = STATION_NAMES[busiest] || busiest;
    return { kind:"kitchen", title:`${d.balkedWait} parties looked at the wait and left.`,
      body:`The ${name} is the bottleneck — ${stationUnits(busiest)} of them cooking ${lim ? lim.dishes : "several"} of the card, which allows about ${lim ? Math.round(lim.allows) : "?"} covers an hour against ${Math.round(servableSeats()*(60/dwellNow()))} the room turns.`,
      why:(function(){
        if(!cheapest) return "";
        if(freeArea() >= cheapest.foot)
          return `Another ${cheapest.name} costs $${cheapest.cost.toLocaleString()}. You have ${formatMoney(G.cash)}, and ${freeArea().toFixed(1)} sq ft of floor free.`;
        const owned = (G.stations[busiest] || [])[0];
        const better = EQUIPMENT.filter(e => e.station === busiest && owned && e.speed > owned.speed && e.foot < owned.foot)
                       .sort((a,b)=>b.speed-a.speed)[0];
        return better
          ? `There is no floor for another — only ${freeArea().toFixed(0)} sq ft free and it needs ${cheapest.foot}. But a ${better.name} is faster AND smaller: swap one out for it.`
          : `There is no floor for another — only ${freeArea().toFixed(0)} sq ft free and it needs ${cheapest.foot}.`;
      })(),
      acts: cheapest && G.cash>=cheapest.cost && freeArea()>=cheapest.foot
        ? [{ label:`Buy a ${cheapest.name} — $${cheapest.cost.toLocaleString()}`, fn:()=>buyEquip(cheapest) },
           { label:"Go to hiring", fn:()=>{ page.goTo("team"); } }]
        : [{ label:"Go to hiring", fn:()=>{ page.goTo("team"); } }] };
  }

  // "MARKED UP 1.1x WHAT IT COSTS TO MAKE" WAS A FALSEHOOD, and Aaron was shown it on day 30.
  //
  // markup() is price over DESIGNED PRICE -- what the dish is meant to sell for -- not price over
  // cost. 1.1x cost would mean a 91% food cost and a restaurant in freefall; 1.1x designed price is
  // an ordinary card, slightly firm. So the game told him his focaccia was priced near its ingredient
  // cost and then offered to cut it 15%, which would have taken a perfectly sound dish under water.
  // The same name-not-definition mistake as the original Markup port, in the text this time.
  //
  // It also fired at 1.1x, which is not a dear restaurant by any reading. Balks at an ordinary price
  // position are a STANDING problem -- nobody has heard of you yet -- and cutting prices is the wrong
  // answer to that. So the dish is only named when it is genuinely out of step with its own card.
  // And a busy restaurant always loses some to price: that is what the right price does. It is only
  // worth a word when it is a fair part of the evening.
  if(d.balkedPrice > 4 && d.balkedPrice > d.covers * 0.3){
    const onCard = RECIPES.filter(r=>G.onMenu.has(r.id));
    const worst = onCard.slice().sort((a,b)=>markup(b)-markup(a))[0];
    const dear = worst && markup(worst) > 1.25;
    const foodPct = worst ? Math.round(plateCost(worst)/Math.max(0.01,G.prices[worst.id])*100) : 0;
    return { kind:"price", title:`${d.balkedPrice} parties read the menu and walked.`,
      body:`They are not objecting to the food — they never ate any. ` +
           (dear
             ? `${worst.name} is at ${markup(worst).toFixed(2)}× what a dish like it is designed to sell ` +
               `for, which is the firmest thing on your card. At $${G.prices[worst.id].toFixed(2)} the ` +
               `ingredients are ${foodPct}% of it, so there is room to come down.`
             : `Your card is not actually dear — the firmest thing on it, ${worst.name}, is only ` +
               `${markup(worst).toFixed(2)}× what a dish like it is designed to sell for. This is your ` +
               `NAME, not your prices: at ${Math.round(G.rep.standing*100)}/100 people have no reason to ` +
               `take a chance on you yet. Cutting prices now buys covers at a loss and makes the ` +
               `reputation harder to build, not easier.`),
      why:`A better-regarded restaurant charges more for exactly the same plate. Standing is what moves ` +
          `that, and standing comes from the food, the room and the service — not from the price tag.`,
      acts: dear
        ? [{ label:`Drop ${worst.name} by 15%`, fn:()=>{ G.prices[worst.id] = round2(G.prices[worst.id]*0.85); say("good",`${worst.name} now $${G.prices[worst.id].toFixed(2)}.`); } }]
        : [] };
  }

  if(livingOnPastGlory() && G.rep.meals > 400){
    return { kind:"rep", title:"Your name is running ahead of your kitchen.",
      body:`Standing is ${Math.round(G.rep.standing*100)}/100 but what you are sourcing only justifies ${Math.round(G.rep.ceiling*100)}. It will slide to meet the food over the next few months.`,
      why:"This is the window where it is still reversible. Going back up takes about twice as long as coming down.",
      acts:[{ label:"Switch to Valley Produce", fn:()=>{ G.supplier="valley-produce"; say("good","Now sourcing from Valley Produce Co."); } },
            { label:"Switch to Premium Harvest", fn:()=>{ switchSupplier("premium-harvest"); } }] };
  }

  return null;
}

function busiestStation(){
  let best = null, most = -1;
  for(const r of [...RECIPES].sort(menuOrder)){
    if(!G.onMenu.has(r.id)) continue;
    const load = (G.sold[r.id]||1) * r.prep / Math.max(1, stationUnits(r.station));
    if(load > most){ most = load; best = r.station; }
  }
  return best || "oven";
}
const round2 = v => Math.round(v*100)/100;

/* What used equipment fetches. Low enough that over-buying genuinely hurts, high enough that
   it is a way out rather than a formality. */
const RESALE_RATE = 0.45;

/* TOLERANT OF BEING HANDED A UNIT RATHER THAN A CATALOGUE ENTRY, because for a long time it was.
 *
 * Units on a station carry {id, speed, foot, capacity, holds} and NO `station` and NO `cost`. Both
 * callers of this -- the kitchen rule's "swap one for a better one" and the slow-pass rule -- passed
 * a unit, so `G.stations[e.station]` looked up `G.stations[undefined]`, found nothing, and returned
 * in silence. The swap button has therefore NEVER removed anything: it bought the new unit, kept the
 * old one, and because stationSpeed is the AVERAGE of what is on the station, the average barely
 * moved and the advice asked again.
 *
 * The advised run found it by spending $63,000: seven Stone Hearth Ovens bought over three weeks,
 * $53,699 down to $544, with both original second-hand ovens still sitting on the station.
 *
 * Resolving the id against the catalogue here fixes every caller at once, rather than fixing two
 * call sites and waiting for the third. */
function sellEquip(e){
  const model = EQUIPMENT.filter(x => x.id === e.id)[0] || e;
  const station = e.station || model.station;
  const units = G.stations[station] || [];
  const i = units.findIndex(u => u.id === model.id);
  if(i < 0) return;
  e = model;

  // Refuse to sell the last unit of a station the menu still needs — that is not a recovery,
  // it is 86'ing half the card by accident.
  const stillCooked = RECIPES.some(r => G.onMenu.has(r.id) && r.station === e.station);
  if(units.length === 1 && stillCooked){
    say("warn", `That is the only ${STATION_NAMES[e.station] || e.station} and the menu still needs it. Take those dishes off first.`);
    return;
  }

  units.splice(i, 1);
  const back = Math.round(e.cost * RESALE_RATE);
  bankIt("equipment", back);
  didThat(`Sold a ${e.name} — $${back.toLocaleString()} back of the $${e.cost.toLocaleString()} you paid, ${e.foot} sq ft freed.`);
}

/* Ten more covers. Shared, so the Advisor's button and the Build tab's cannot drift on price,
   floor area or comfort — the same class of split that had one cook doing 19 covers an hour in
   one readout and 14 in another. */
/* THE FLOOR IS SOMETHING YOU CAN BUY, and nothing ever said so.
   A 240-day run finished on $197,461, 32 seats, and 124 sq ft free — six short of the 130 the
   cheapest tables need. Every growth suggestion silently withheld its button because nothing
   fits, and no advice anywhere mentioned that the site had 2,100 sq ft of headroom at $32.
   The player is left with a full building, a full bank, and no visible move. */
const EXTEND_BY = 215;
function extendCost(){ return EXTEND_BY * G.site.landPer; }
function canExtend(){ return G.cash >= extendCost() && G.floorArea + EXTEND_BY <= G.site.maxArea; }
function extendBuilding(){
  if(!canExtend()) return;
  bankIt("building", -extendCost()); G.floorArea += EXTEND_BY;
  didThat(`Extended the building by ${EXTEND_BY} sq ft for $${extendCost().toLocaleString()} — ${G.floorArea.toFixed(0)} sq ft now, ${freeArea().toFixed(0)} free.`);
}

/* Is this suggestion blocked ONLY by floor space? If so the floor is the real advice. */
function blockedByFloorOnly(needsArea){
  return freeArea() < needsArea && canExtend();
}

function buySeats(f){
  const cost = f.perSeat*10, area = f.foot*10;
  if(G.cash < cost || freeArea() < area) return;

  // CHAIRS NOBODY CAN WAIT ON ARE NOT SEATS, and the till never checked.
  //
  // Aaron bought ten blocks of tables and nine building extensions in a single sitting --
  // about $109,000, cash from $111,352 down to $1,838 -- and finished with 126 seats of which
  // 2 servers could work 32. Ninety-four of them were furniture. The Advisor has known about
  // this for weeks and says so plainly; the BUTTON did not, so nothing stood between him and
  // spending his entire balance on chairs nobody could be seated in.
  //
  // Refused with the reason named, the same way selling the last unit of a station the menu
  // needs is refused. Not a hard rule about size -- buy all the seats you like once there is
  // somebody to work them.
  if(servableSeats() < G.seats){
    say("warn", `${siteLabel()}Not while ${G.servers.length} server${G.servers.length===1?"":"s"} ` +
        `can only work ${servableSeats()} of the ${G.seats} seats you already own. ` +
        `Another ${G.seats - servableSeats()} chairs would be furniture. Hire first.`);
    return;
  }
  bankIt("furniture", -cost); G.seats += 10; G.seatSpend += area;
  G.fittings.push({ seats:10, comfort:f.comfort, installedOn:G.day });
  didThat(`Ten more seats — ${f.name.toLowerCase()}, $${(f.perSeat*10).toLocaleString()}. ${G.seats} seats now (about ${tablesFrom(G.seats)} tables).`);
}

function buyEquip(e){
  if(G.cash < e.cost || freeArea() < e.foot) return;
  bankIt("equipment", -e.cost);
  (G.stations[e.station] = G.stations[e.station]||[]).push({ id:e.id, speed:e.speed, foot:e.foot, capacity:e.capacity||0, holds:e.holds||1, fitted:G.day });
  didThat(`Bought a ${e.name} for $${e.cost.toLocaleString()} — ${stationUnits(e.station)} on that station now, ${formatMoney(G.cash)} left.`);
}

/* ---------- advancing ---------- */

/* Bills a restaurant its fixed monthly costs. Once per site per month, from `advance`. */
/* =========================================================================
   PRESSURE — the four things that can take away what you built.

   Measured before any of this existed: an established restaurant sabotaged for a full YEAR —
   one cook, one server, budget stock, a gutted kitchen and a marketing lie, all at once — still
   made $793 a day against a control of $1,532. **You could not lose.** The worst possible play
   halved your profit, and that was the entire downside in the game.

   Aaron's hypothesis was that real-time play and more decisions would make it harder. It would
   not: adding decisions to a game with no downside adds ways to win slightly slower. Difficulty
   has to come from things that TAKE AWAY — and all four of these were in the design doc and
   none of them were built.

   Every one reports itself in the rail WITH ITS CAUSE, per Binding Principle 2: an outcome the
   player cannot trace to a named reason is unfair however realistic it is.
   ========================================================================= */

/* --- 1. COMPETITORS. The only pressure that scales with how well you are doing, which makes
   success itself the thing that creates the next problem. --- */
function rivalPressure(){
  const n = G.rivals || 0;
  const named = namedRivalShare();
  if(!n) return named;
  // Your name is the defence: a well-regarded restaurant keeps its crowd, an unknown one does
  // not. Each rival bites less than the last — the street is finite, but so is the damage.
  const defence = 0.55 + G.rep.standing * 0.45;
  let share = 1;
  for(let i = 0; i < n; i++) share *= (1 - 0.16 * (1 - defence * 0.75));
  return Math.max(0.35, share * named);
}

function maybeARivalOpens(){
  const theyAreHere = rivalOpen() && byTheRival(G.site);
  if((G.rivals || 0) >= (theyAreHere ? 3 : 4)) return;
  // They come when the street looks worth taking, and turning people away is what that looks
  // like from outside.
  const recent = G.metrics.slice(-30);
  if(recent.length < 30) return;
  if(recent.reduce((a,x)=>a+x.noTable, 0) / 30 < 6) return;

  if(G.rand() < Math.min(0.5, 0.18 * hard("rivals"))){
    if(!G.rival){ rivalArrives("street"); return; }   // the first one down the road is a person
    G.rivals = (G.rivals || 0) + 1;
    say("bad", siteLabel() + "Somebody has opened up down the road. " +
        (G.rivals === 1 ? "You are no longer the only option on this street" : "That is " + G.rivals + " of them now") +
        " — they are here because you have been turning people away, and that is visible from the pavement.");
  }
}

/* --- 2. EVENTS. Each is CAUSED by something you did or failed to do, so none of them is a
   dice roll wearing a story. --- */
function maybeSomethingHappens(){
  const recent = G.metrics.slice(-30);
  if(recent.length < 30) return;

  const avgSat = recent.reduce((a,x)=>a+x.sat, 0) / 30;
  const binned = recent.reduce((a,x)=>a+x.spoiled, 0);
  const spend  = recent.reduce((a,x)=>a+x.food, 0);

  // A BAD REVIEW — earned by feeding mediocre food to people who were told it would be good,
  // and it lands harder the louder you claimed otherwise.
  if(avgSat < 0.62 && G.rand() < 0.22){
    const loud = campaign() ? CHANNELS[G.campaign.channel].loud : 0;
    const hit  = 0.05 + loud * 0.5;
    G.rep.standing = Math.max(0.05, G.rep.standing - hit);
    say("bad", siteLabel() + "Somebody wrote about the food, and not kindly. Standing down " +
        Math.round(hit*100) + " points to " + Math.round(G.rep.standing*100) + "." +
        (campaign() ? " Being loud about it made the fall further than it would have been." : ""));
  }

  // AN INSPECTION — earned by binning a lot of what you buy, which is what a stock problem
  // looks like from the outside.
  // The first visit is a warning with a date on it. The fine is for not listening, and it is sized
  // to the restaurant: a flat one took half a small place's month over its opening order.
  const wasted = spend > 0 ? binned / spend : 0, warned = G.warned != null && G.day - G.warned <= 100;
  if(warned && wasted <= 0.22){
    G.warned = null;
    say("good", siteLabel() + "The health inspector came back, looked in the walk-in, and closed the file.");
  } else if(warned){
    const fine = Math.round(300 + recent.reduce((a,x)=>a+x.revenue, 0) * (0.05 + G.rand()*0.07));
    bankIt("fines", -fine);
    G.rep.standing = Math.max(0.05, G.rep.standing - 0.04);
    say("bad", siteLabel() + "The inspector came back and nothing had changed: " + Math.round(wasted*100) +
        "% of last month's food went in the bin. $" + fine.toLocaleString() + " fine, four points off your name.");
  } else if(wasted > 0.22 && G.rand() < 0.4){
    G.warned = G.day;
    say("warn", siteLabel() + "A health inspector was not happy: " + Math.round(wasted*100) +
        "% of last month's food went in the bin. They will be back in a month. Order less at a time, or cook what keeps.");
  }

  // A SUPPLIER LETS YOU DOWN — nothing you did, and exactly what a deeper pantry insures against.
  if(G.rand() < 0.06){
    G.supplierOut = 3 + Math.floor(G.rand()*3);
    say("warn", siteLabel() + supplierOf().name + " cannot deliver for " + G.supplierOut +
        " days. What is in the walk-in is what you have.");
  }
}

/* --- 3. STAFF LEAVE — the good ones especially, and the underpaid ones soonest. Training
   somebody for a year and losing them is the price of not noticing what they became. --- */
function maybeSomebodyLeaves(){
  const all = [...G.cooks, ...G.servers];
  if(all.length <= 1) return;

  for(const person of all){
    // YOU DO NOT QUIT YOUR OWN RESTAURANT. The owner-chef draws no wage, and the poaching
    // roll reads a wage of zero as maximally underpaid -- so the very first person to walk
    // out was always the player, and the restaurant served nobody from that day on. It cost
    // the "line cook made good" archetype its entire run before this was caught.
    if(G.chefIsYou && person === G.cooks[0]) continue;

    const market = marketWage(person);
    const underpaid = Math.max(0, (market - person.wage) / market);

    // Skill makes you poachable; underpayment makes you willing; AND BEING HAPPY MAKES YOU STAY,
    // which was missing entirely. Aaron, after a long run: "when I simmed, chefs were getting
    // poached left and right." His 5.0/5 server on $17.28 against a $18.00 market had a 5.6% chance
    // a month -- about even odds across a year -- and morale, which the game already tracks and
    // already feeds into how well they work, had no say in it at all. A well-paid, well-treated
    // cook was exactly as takeable as a miserable one.
    const mood = person.morale == null ? moraleTarget(person) : person.morale;
    // INVERTED ON THE FIRST ATTEMPT, which is worth recording because it read as plausible: I wrote
    // `0.45 + mood*0.55`, which makes a HAPPY cook fully poachable and a miserable one safer. It is
    // the other way round -- being content is the thing that keeps somebody. At mood 0.9 this halves
    // the chance; at 0.3 it barely helps.
    const sticky = 1 - mood * 0.6;            // content people are hard to prise away
    if(person.offer) continue;                // already deciding; one offer at a time
    if(G.rand() < (0.012 + person.skill * 0.03 + underpaid * 0.35) * sticky * leaveFactor(person)){
      const list = person.role === "cook" ? G.cooks : G.servers;
      const i = list.indexOf(person);
      if(i >= 0){
        // AN OFFER, NOT A RESIGNATION. Aaron: "you should hear that a chef is getting poached and
        // if the chef is somewhat happy or very happy you should have the ability to match the
        // rival's offer." Losing somebody with no warning and no move is not a mechanic, it is
        // weather -- and the fix is the one he named: tell the player while it is still a decision.
        // Their name is on it unless they like you. A drawn roll either way, so nothing shifts.
        const roll = G.rand();
        const theirs = rivalOpen() && byTheRival(G.site) && G.rival.regard <= 10;
        makeOffer(person, market, mood, theirs ? G.rival.name : null, roll);
      }
      return;   // one at a time; a whole brigade walking out is a different game
    }
  }
}

function makeOffer(person, market, mood, from, roll){
  person.offer = {
    wage: +(Math.max(market, person.wage) * (1.08 + roll*0.14)).toFixed(2),
    by: G.day + 10,
    mood, from
  };
  say("warn", siteLabel() + person.name + " has an offer from " + (from || "somewhere else") + " — " +
      person.role + " at " + (person.skill*5).toFixed(1) + "/5, currently on $" + person.wage.toFixed(2) +
      "/hr, offered $" + person.offer.wage.toFixed(2) + ". " +
      (mood > 0.7 ? "They are happy here and would rather stay."
       : mood > 0.45 ? "They are not unhappy, but they are listening."
       : "They have not been happy for a while.") +
      " You have until day " + person.offer.by + ".");
}

/* --- 4. THE LEASE — a landlord who can see you making money asks for more of it. This is the
   one that punishes success specifically, which is exactly why it belongs. --- */
function maybeTheRentGoesUp(){
  if(G.day - (G.leaseSetOn || 0) < 360) return;
  G.leaseSetOn = G.day;

  const recent = G.metrics.slice(-90);
  if(recent.length < 60) return;
  const monthlyProfit = recent.reduce((a,x)=>a+x.profit, 0) / recent.length * 30;
  if(monthlyProfit <= 0) return;

  // What the pitch is worth now somebody has proved it works. Capped, so it is a squeeze and
  // never an eviction.
  const asking = Math.min(G.site.rent * 1.6, Math.max(G.site.rent, monthlyProfit * 0.28));
  if(asking <= G.site.rent * 1.04) return;

  const was = G.site.rent;
  G.site = Object.assign({}, G.site, { rent: Math.round(asking) });
  say("bad", siteLabel() + "The lease came up. Rent goes from $" + was.toLocaleString() +
      " to $" + Math.round(asking).toLocaleString() + " a month — you have proved the pitch works and the landlord noticed.");
}

function billTheMonth(){
  // Morale moves monthly, like reputation, because a pay rise does not buy a good week
  // overnight and a bad month does not undo one either.
  tickMorale();

  const rent = rentNow();
  bankIt("rent", -rent);

  // The bills that are not rent, food or wages — the ones that were simply missing.
  const run = runningCosts();
  if(run.total > 0){
    bankIt("running", -run.total);
    const worst = run.lines.slice().sort((a,b) => b[1]-a[1])[0];
    say("money", `${siteLabel()}Running costs — ${formatMoney(run.total)} out, mostly ${worst[0]}.`);
  }

  say("money", `${siteLabel()}Rent day — $${rent.toLocaleString()} out${rent - (G.site.extra || 0) > G.site.rent ? `, ${Math.round(rentShare()*100)}% of your sales` : ""}. Cash now ${formatMoney(G.cash)}.`);

  maybeTheRentGoesUp();
  maybeARivalOpens();
  maybeSomethingHappens();
  maybeSomebodyLeaves();

  // A licence is not a one-off. A quiet restaurant holding one is bleeding, which is what
  // stops it being a cost you take once and forget.
  if(G.licence){
    bankIt("licence", -LICENCE_RENEWAL);
    say("money", `${siteLabel()}Liquor license renewed — $${LICENCE_RENEWAL} out.`);
  }

  if(campaign()){
    const spend = marketingSpend();
    bankIt("marketing", -spend);
    say("money", `${siteLabel()}${CHANNELS[G.campaign.channel].name} — $${spend.toLocaleString()} out.`);
  }
}

/* Which restaurant a rail line is about. Silent with one, so single-site play reads exactly
 * as it always did — a prefix on every line would be noise for the ninety percent case. */
function siteLabel(){
  return G.sites.length > 1 ? G.sites[G.active].name + " — " : "";
}

/* Runs one restaurant's night with the pointer parked on it, then puts it back. */
function withSite(i, fn){
  const was = G.active;
  G.active = i;
  try { return fn(); } finally { G.active = Math.min(was, G.sites.length - 1); }      // one may have been sold meanwhile
}

/*
 * EVERY RESTAURANT TRADES EVERY NIGHT, then the company's day ticks over once.
 *
 * The loop used to be "run the restaurant, advance the clock". It is now "run each
 * restaurant, then advance the clock" — which is the whole of what multi-location costs
 * here, because `runDay` already reads whichever site the pointer is on.
 */
function advance(days, stopOnInterrupt){
  // A CLOSED RESTAURANT DOES NOT TRADE. Without this the day buttons kept running services, billing
  // rent and accruing interest against a business that had already failed.
  if(isClosed()){ page.changed(); return; }

  let stoppedOn = null, stoppedOn_why = null;
  if(G.stoppedOnDay == null){ G.stoppedFor = null; G.stoppedOnDay = -999; }
  if(!G.toldOf) G.toldOf = {};

  for(let i=0;i<days;i++){
    let interrupted = null;

    for(let siteIndex = 0; siteIndex < G.sites.length; siteIndex++){
      if(notOpenYet(G.sites[siteIndex])){ withSite(siteIndex, () => trainingDay(G.sites[siteIndex])); continue; }
      withSite(siteIndex, () => {
        // Taken before the night, from the state the player last saw — committing to a
        // belief is the whole mechanic, and a forecast computed afterwards would just be a
        // second report. Day one uses the forecast the player actually saw and committed
        // against; after that it is recomputed, because reputation, skill and the pantry
        // have all moved.
        // WHAT THE ADVISOR SAID, recorded the moment it changes. Without this the log shows what
    // the player did and never what they were told, which is half the story missing — and it
    // is the half that says whether the advice was any good.
    const top = advise()[0];
    const headline = top ? `[${top.id}] ${top.head}` : "[quiet] Nothing needs you right now.";
    if(headline !== G.lastAdvice){ say("advice", "Advisor: " + headline); G.lastAdvice = headline; }

    // A NIGHT THE PLAYER ALREADY WATCHED IS NOT SIMULATED AGAIN. When the live clock has stepped
    // the active site's service through to closing, it hands the finished state in here rather than
    // letting advance() run a second, different night. The forecast comes with it, taken when the
    // doors opened: computing it now would be computing it AFTER the trading it is meant to predict,
    // which would make the autopsy compare the night against itself.
    const live = (LIVE_DONE && siteIndex === LIVE_DONE.S.site) ? LIVE_DONE : null;
    const before = live ? live.before : ((i === 0 && G.forecast) ? G.forecast : forecastDay(true));
        const d = live ? finishService(live.S) : runDay();
        if(live) LIVE_DONE = null;
        G.lastAutopsy = autopsy(before, d);

        const who = siteLabel();
        if(!G.lastAutopsy.asExpected && days <= 7)
          say(G.lastAutopsy.variance < 0 ? "warn" : "", `${who}Day ${G.day}: ${G.lastAutopsy.headline}`);
        // EVERY DAY GETS A LINE, INCLUDING THE QUIET ONES. Aaron: *"you need to be able to
        // see every single day."* Right — the log only spoke when something went wrong, so a
        // run reads as a list of disasters with the trajectory missing between them. A quiet
        // night is information: it is the shape of the business when nothing is on fire, and
        // you cannot see a slow decline in a log that only records incidents.
        //
        // One line per day carrying the numbers, and separate lines only for things that
        // genuinely happened. That is fewer entries than before, not more, because the four
        // conditional lines are folded into one.
        const lost = [];
        if(d.walkouts)    lost.push(`${d.walkouts} walked out`);
        if(d.balkedWait)  lost.push(`${d.balkedWait} put off by the wait`);
        if(d.balkedPrice) lost.push(`${d.balkedPrice} by the price`);
        if(d.noTable)     lost.push(`${d.noTable} turned away`);
        if(d.lostMenu)    lost.push(`${d.lostMenu} found nothing`);

        const profit = d.revenue - d.food - d.labor;
        say(d.covers ? "day" : "warn",
          `${who}Day ${G.day}: ${d.covers} covers, ${formatMoney(d.revenue)} in, ${formatMoney(profit)} kept. ` +
          `Standing ${Math.round(G.rep.standing*100)}, cash ${formatMoney(G.cash)}.` +
          (lost.length ? `  Lost: ${lost.join(", ")}.` : ""));

        if(d.remakes)
          say("warn", `${who}Day ${G.day}: ${d.remakes} plates remade${d.comped?`, ${d.comped} comped`:""} — ${formatMoney(d.wasted||0)} of food in the bin.`);

        // JUMPING AHEAD MUST STOP WHEN SOMETHING NEEDS DECIDING. Aaron: *"the only time I
        // got this was when I clicked sim until something happens; if I did 1w, 1m, it would
        // not stop me."* That was the fast-forward-with-interrupts loop only half wired.
        // Jumping a month is a bet that nothing needs you, and the game owes you the moment
        // that bet is wrong.
        //
        // With several restaurants the FIRST one with a problem stops the jump, and the view
        // switches to it — being stopped by a restaurant you are not looking at, and not
        // being shown which, would be worse than not stopping at all.
        //
        // `stopOnInterrupt` was ACCEPTED AND IGNORED for as long as this function has
        // existed — every path broke out regardless. Both UI callers pass true so nobody
        // noticed, and the first harness to pass false got one day of trading and four
        // failed assertions. A parameter that does not do what it says is worse than no
        // parameter: it makes a caller confident about behaviour it is not getting.
        // THE SAME SENTENCE FORTY TIMES IS NOT FORTY INTERRUPTIONS.
        //
        // Aaron's day-64 log reads "Stopped after 1 day of 7 — something needs you" on nearly
        // every day of the run, always for the same underlying problem, and CLAUDE.md recorded
        // this exact failure at M1(b): "almost every stop was the same sentence... perhaps
        // fifteen times across twenty days." Fast-forward compresses in-game time, so
        // repetition arrives far sooner in real playtime than a per-night design suggests.
        //
        // A jump is a bet that nothing needs you, and the game owes you the moment that bet is
        // wrong -- ONCE. Being told again tomorrow about a problem you have already seen and
        // chosen not to fix is not information, it is nagging, and it trains the player to
        // stop reading the stops entirely. So an interrupt halts a jump when it is NEW, or
        // when it has been long enough that it counts as news again.
        const int_ = checkInterrupts(d);
        if(int_ && stopOnInterrupt !== false && !interrupted){
          // `kind` is the stable one. Falling back to `title` made every interrupt look new,
          // because the title carries the nightly count -- "26 parties looked at the wait and
          // left" is a different string tomorrow for the identical problem.
          const kind = int_.kind || "interrupt";
          //
          // Remembered for each problem at each restaurant, not only the last one: two problems taking
          // turns used to stop every single day. Seen and left alone, it comes back after twice as
          // long each time. Running out of money never gets quieter than a fortnight.
          // What people think of you or your prices is one lesson, whichever restaurant it is learned at.
          const key = (kind === "price" || kind === "rep" ? "" : G.site.id + "/" + siteIndex + "/") + kind, was = G.toldOf[key];
          const over = !was || G.day - was.day > was.wait * 2;                // gone long enough to be a new problem
          if(over || G.day - was.day >= was.wait){
            G.toldOf[key] = { day:G.day, wait:over || kind === "cash" ? INTERRUPT_QUIET_DAYS : Math.min(120, was.wait * 2) };
            G.interrupt = int_;
            G.stoppedFor = kind;
            G.stoppedOnDay = G.day;
            interrupted = { at: siteIndex, kind: int_ };
          }
        }
      });
    }

    // The clock and the rent belong to the company, and tick once however many sites there are.
    for(const s of G.sites) s.pullStanding = s.rep.standing;
    G.day++;
    if(G.day % 30 === 0)
      for(let siteIndex = 0; siteIndex < G.sites.length; siteIndex++) withSite(siteIndex, () => { billTheMonth(); keepTheMonth(); shareTheMonth(); });
    if(G.day % 30 === 0){ rivalMonth(); franchiseMonth(); yearsMonth(); }
    if(G.day % TAX.every === 0) payTax();
    rivalDay();

    // AFTER every restaurant has traded and the month has been billed, so an objective about the
    // whole company is asked of a company whose day has actually finished.
    trackGoals();
    careerDay();
    yearsDay();
    leadDay();

    // Same reason, and in this order: a pending ask is JUDGED on the night just traded before a new
    // one can be offered, so the two can never land on the same day and read as one event.
    secretsTick();

    // THE BANK, in this order and for a reason. Interest lands with the rest of the month's bills;
    // THEN the account is checked, so a month that tips you under is caught the day it happens; THEN
    // the due date, so the final month's interest is included in what you have to find.
    for(let si = 0; si < G.sites.length; si++) withSite(si, resolveOffers);
    // Somebody is waiting for an answer that should not wait while weeks go by.
    const desk = urgentDesk();
    if(desk && stopOnInterrupt !== false && !interrupted){
      G.active = desk.site; G.interrupt = desk.ask;
      interrupted = { at:desk.site, kind:G.interrupt };
    }
    // What came of something you decided long ago, or a street that has changed.
    const came = stopOnInterrupt !== false && !interrupted ? keysNews() || storyNews() : null;
    if(came){ G.interrupt = came; interrupted = { at:G.active, kind:came }; }
    // THE EVE OF JUDGING: the basket is revealed as a fact of the calendar (so a fast-forwarded
    // game still gets one), and the clock stops for the choice when somebody is watching.
    const basket = revealBasket();
    if(basket && stopOnInterrupt !== false && !interrupted){
      const e2 = G.comps.entry;
      G.interrupt = {
        kind: "basket",
        title: `The market basket, on the eve of ${COMPETITIONS.filter(x=>x.id===e2.tier)[0].name}.`,
        body: `This year's theme is <b>${e2.theme.label.toLowerCase()}</b>, and your ` +
              `${RECIPES.filter(x=>x.id===e2.dishId)[0].name} goes up tomorrow. One ingredient from ` +
              `the basket goes on the plate — choose the one that suits the theme, or the dish, or ` +
              `walk past and let the judges call it timid.`,
        why: `Read the plate you actually entered. The right pick is on the table.`,
        acts: basket.map((opt, i) => ({
          label: `${opt.name} — ${opt.tags.join(", ")}`,
          fn: () => chooseBasket(i)
        }))
      };
      interrupted = { at: G.active, kind: G.interrupt };
      G.stoppedFor = "basket"; G.stoppedOnDay = G.day;
    }

    // Each of their moves stops the clock once.
    const move = rivalMove();
    if(move && G.rival.told !== move.kind + G.rival.since + "/" + (G.rival.hello || G.rival.askBy) &&
       stopOnInterrupt !== false && !interrupted){
      G.rival.told = move.kind + G.rival.since + "/" + (G.rival.hello || G.rival.askBy);
      G.interrupt = { kind: "rival", title: move.title, body: move.body, why: move.why, acts: move.acts };
      interrupted = { at: G.active, kind: G.interrupt };
      G.stoppedFor = "rival"; G.stoppedOnDay = G.day;
    }

    // The podium is always worth stopping for -- it is rare, it was paid for, and it is the one
    // night the whole restaurant was being compared to somebody else's.
    // If something else has already stopped today, the result waits for the next free day.
    const judged = resolveCompetition();
    if(judged) G.comps.podium = judged;
    const podium = G.comps.podium;
    if(podium && (stopOnInterrupt === false || !interrupted)) G.comps.podium = null;
    if(podium && stopOnInterrupt !== false && !interrupted){
      G.interrupt = {
        kind: "competition",
        title: podium.won ? `First place at ${podium.name}.` : `${podium.place}${podium.place===2?"nd":podium.place===3?"rd":"th"} at ${podium.name}.`,
        body: podium.podium.map((x,i) => `${i+1}. ${x.name} — ${x.score.toFixed(2)}`).join("<br>") +
              (podium.won ? `<br><br>The ${podium.dish} took it. $${podium.prize.toLocaleString()} in prize money, and the room will be fuller for weeks.`
                          : `<br><br>The judges' note: the ${podium.dish} was weakest on ${podium.weakest}.`) +
              (podium.basketNote ? `<br>${podium.basketNote}` : ``),
        why: podium.won ? `A win is news — far more people have now heard of you.`
                        : `The fee is spent either way. Fix the weak leg and enter again.`,
        acts: []
      };
      interrupted = { at: G.active, kind: G.interrupt };
      G.stoppedFor = "competition"; G.stoppedOnDay = G.day;
    }

    if(G.day % 30 === 0){ spendOnDevelopment(); chargeLoanInterest(); }
    if(G.cash < 0 && !G.loan) takeLoan();
    else failIfUnderTwice();
    settleLoanIfDue();
    if(G.day % 30 === 0) closeTheBooks();
    if(isClosed()){ stoppedOn = i + 1; stoppedOn_why = "the loan could not be paid"; break; }

    // Somebody in the story wants an answer, or has something to say. After the bank and every bill, so that
    // what they say about the money is about what is left.
    if([storyTime("closed"), storyTime("morning")][1] && stopOnInterrupt !== false && !interrupted) interrupted = { at:0, kind:null, story:true };

    if(interrupted){
      G.active = interrupted.at;
      stoppedOn = i + 1;
      // The headline of whatever stopped it, so the one line the player actually reads tells them
      // WHERE to look. "Something needs you" is the vague-stop failure already on record.
      stoppedOn_why = interrupted.kind && interrupted.kind.title
        ? interrupted.kind.title.replace(/\.$/, "")
        : null;
      break;
    }
  }

  // SAVED AT THE END OF EVERY ADVANCE, which is the one moment the state is quiet -- not mid-service,
  // where the live clock holds half a night in local variables that are not part of G.
  page.autosave();

  // Say plainly that the jump was cut short, or a "1m" that ran four days is baffling.
  if(stoppedOn !== null && stoppedOn < days)
    say("warn", `Stopped after ${stoppedOn} day${stoppedOn===1?"":"s"} of ${days} — ` +
                (stoppedOn_why || "something needs you") + ".");

  page.changed();
}

/*
 * WHAT A RESTAURANT IS WORTH TO SOMEBODY ELSE.
 *
 * Two halves, kept separate on screen because they are two different facts and blending them
 * would hide the interesting one (Binding Principle 2 — every outcome traces to a named cause):
 *
 *   THE FIT-OUT, at 45% — the same haircut as selling equipment piece by piece, because it is
 *   the same second-hand market. Consistency matters here: if breaking a restaurant up for
 *   parts paid better than selling it whole, everyone would do that instead.
 *
 *   GOODWILL, at four months of what it currently earns, and ONLY IF IT EARNS. This is the
 *   half that makes selling a decision rather than a bail-out button: a restaurant with a
 *   name and a full room is worth more than its cookers, and a failing one is not. It also
 *   gives reputation a CAPITAL value for the first time — until now standing bought footfall
 *   and nothing else, so the six months spent earning a name could never be realized.
 *
 * FOUR MONTHS IS CALIBRATED AGAINST THE REBUILD, NOT AGAINST REAL MULTIPLES, and the first
 * version got this badly wrong. It paid TWELVE months, and Aaron immediately sold a working
 * suburban restaurant for $173,276 — $167,381 of it goodwill — which is the arbitrage the
 * comment above wrongly claimed could not happen. "You are selling the ramp" was the right
 * idea and the wrong arithmetic: the ramp is about six months of reduced trade, and the
 * payout was twelve months of full trade.
 *
 * Selling and rebuilding on the same street breaks even at roughly
 *
 *     sale = what a rebuild costs (~$16k) + the ramp (~3 months of earnings)
 *
 * which after the fit-out half lands goodwill near 4x monthly. Set there so the exit is fair
 * and is not a business model.
 *
 * THE UNDERLYING REASON IT IS SO SENSITIVE IS WORTH RECORDING RATHER THAN TUNING AWAY: a
 * restaurant that earns $5,000 a month can be rebuilt from nothing for about $16,000 and six
 * months. Real ones cannot, which is why real ones sell for one to three times ANNUAL profit
 * without anybody farming them. Rebuilding being that cheap and that fast is the actual
 * imbalance; the multiple is just where it surfaces.
 */
const GOODWILL_MONTHS = 4;   // see restaurantValue — calibrated against the rebuild, not real multiples

/* What a month here really makes, after every bill (books.js). It used to stop at rent, so a place
   losing money to its running costs was called profitable, valued as one and sold as one. */
function trailingMonthlyProfit(){
  return G.metrics.length < 7 ? null : incomeStatement().profit;       // too new to be worth anything but its kit
}

function restaurantValue(i){
  const s = G.sites[i];
  const was = G.active;
  G.active = i;
  let earns;
  // A buyer pays for what comes back every month. A wedding or a comped dinner was this month's: counted here, each
  // dollar of it moved the price by four.
  try { earns = trailingMonthlyProfit(); if(earns != null) earns -= incomeStatement().oneOff; } finally { G.active = was; }

  const fitOut = Math.round(propertyAt(s) * RESALE_RATE);
  const goodwill = earns && earns > 0 ? Math.round(earns * GOODWILL_MONTHS) : 0;

  const building = s.owned ? Math.round(s.owned.price * THE_YEARS.resale) : 0;
  return { fitOut, goodwill, building, total: fitOut + goodwill + building, earns };
}

/*
 * SELLING UP. The counterpart to opening, and the way out of a bad decision.
 *
 * Aaron asked for it while sitting on a site that could not trade and was costing him $7,800 a
 * month. "Hard but doable" needs an exit — a mistake should be a cost you can trade out of,
 * not a wound that never closes. Same reasoning as equipment resale existing at all.
 *
 * You cannot sell the last one. That is not a business decision, it is quitting, and it wants
 * to be a different button than this one.
 */
function canSellSite(i){ return G.sites.length > 1 && i >= 0 && i < G.sites.length; }

function sellSite(i){
  if(!canSellSite(i)) return false;

  const s = G.sites[i];
  keysBeforeSale(s);
  const v = restaurantValue(i);
  countForTax(s);

  bankIt("sale", v.total - v.building);
  bankIt("property", v.building);
  withSite(i, () => clearDiary("the restaurant was sold"));
  G.sites.splice(i, 1);
  inviteFamily(G);
  if(G.active >= G.sites.length) G.active = G.sites.length - 1;

  didThat(`Sold ${s.name} for ${formatMoney(v.total)} — ${formatMoney(v.fitOut)} for the fit-out${v.building ? `, ${formatMoney(v.building)} for the building` : ""}` +
          (v.goodwill ? ` and ${formatMoney(v.goodwill)} of goodwill on what it was earning` : `, and nothing for goodwill: it was not making money`) +
          `. ${formatMoney(G.cash)} in the bank.`);
  return true;
}

/* A restaurant is a thing you name. Yours, and the company's. */
function renameCompany(name){
  name = (name || "").trim().slice(0, 40);
  G.name = name;
  didThat(name ? `The group is now ${name}.` : `Dropped the group name.`);
  return true;
}

function renameSite(i, name){
  name = (name || "").trim().slice(0, 40);
  if(!name) return false;
  G.sites[i].name = name;
  didThat(`Renamed to ${name}.`);
  return true;
}

/*
 * OPENING A SECOND RESTAURANT. Capital-gated, plus a name on the dearer pitches — Binding
 * Principle 4: "no quest flags or artificial unlocks; when the player can genuinely afford it,
 * they can do it." The suburban pitch is money alone; see `siteUnlocked` for why the other
 * three ask for awareness, and why awareness rather than standing.
 *
 * Key money is paid before you have sold anything, which is what makes the site choice bite:
 * a city pitch leaves far less to trade with than a suburban one.
 */
function canOpenSite(site, concept){
  // Key money AND the fit-out, because a restaurant you cannot trade from is not a
  // restaurant. The old gate asked for a flat $4,000 on top and then handed over a shell.
  // And the dear pitches want a name: nobody leases a City Center corner to a one-room unknown.
  return siteUnlocked(site) && G.cash >= siteKey(site) + fitOutCost(concept);
}

// Never reused, whatever has been sold: other things remember a restaurant by it.
function nextSiteId(){ return "r" + (1 + Math.max(-1, ...G.sites.map(s => +String(s.id).slice(1) || 0))); }

/* Fit out a second or later restaurant. You cannot cook in two, so its head cook is hired and paid,
   and the launch spending from the first opening is not charged again. */
function fitOutBranch(concept, from){
  const launch = LAUNCH_SPEND;
  LAUNCH_SPEND = 0;
  fitOutOpening(concept);
  LAUNCH_SPEND = launch;
  const head = makeStaff("cook", 0.55);
  G.cooks = [head];
  G.chefIsYou = false;
  if(!from || concept) return;

  // It opens as your restaurant does: your prices and supplier, the dishes its kitchen can cook,
  // and hours when its own street has people in it. All of it is yours to change.
  G.prices = Object.assign({}, from.prices);
  G.supplier = from.supplier;
  const card = [...from.onMenu].filter(id => {
    const r = RECIPES.find(x => x.id === id);
    return r && !r.licence && (G.stations[r.station] || []).length;
  });
  if(card.length >= 2) G.onMenu = new Set(card);
  const best = bestHoursForThisStreet().preset.w;
  if(hoursAreWorth(G.windows) <= 0) G.windows = best.map(w => ({ name:w.name, from:w.from, to:w.to }));
  for(const r of RECIPES) if(G.onMenu.has(r.id)) for(const k in r.ing) orderStock(k, 20);
}

/* `concept` opens a different kind of restaurant; without one it copies the one you are looking at. */
function openSite(site, concept){
  if(!canOpenSite(site, concept)) return null;

  const key = siteKey(site);
  const from = G.sites[G.active];
  const s = newSite(site, nextSiteId());
  G.sites.push(s);
  G.active = G.sites.length - 1;
  bankIt("keymoney", -key);

  // FIT IT OUT, or you have bought a lease and nothing else.
  fitOutBranch(concept || null, from);

  if(rivalOpen() && byTheRival(site)) moveRegard(RIVAL.openBesideThem);
  didThat(`Opened on ${site.name} — $${key.toLocaleString()} in key money and a starting ` +
          `fit-out, ${s.seats} covers, ${formatMoney(G.cash)} left. At that size it will not cover its wages: ` +
          `add seats, a cook and a server.`);
  offerKeys(from, s);
  return s;
}

function starBar(v){
  const n = Math.round(v);
  return `<span class="stars">${"★".repeat(Math.max(0,Math.min(5,n)))}<span class="off">${"★".repeat(Math.max(0,5-n))}</span></span>`;
}

function ratingFor(r){
  const q = ingredientQuality();
  const sp = stationSpeed(r.station);
  // PLATE SLOTS, NOT BOXES -- the third copy of the same mistake passLimit and kitchenThroughput
  // had, surviving in the one place that is display-only. A single hearth HOLDS six pizzas, so
  // dividing a nominal four-plate order by "1 unit" quadrupled the wait and the menu panel showed
  // Speed 0.0/5 for a dish the service was putting out in nine minutes. The service was always
  // right; this readout disagreed with it, which is this project's most repeated defect shape.
  const slots = Math.max(1, plateSlotsOn(r.station));
  const wait = Math.ceil(r.prep/sp) * Math.ceil(4/slots);
  const food = clamp01(q * stationCraft(r.station));
  const speed = scoreSpeed(wait, 30);
  const value = scoreValue(markup(r), 1, q, G.rep.standing);
  const room = comfortOf();
  // The floor is not a property of the dish, but it is part of what the plate scores — asked at a
  // typical full-ish room rather than right now, since this panel is read between services.
  const service = serviceScore(servableSeats());
  const overall = food*W.food + speed*W.speed + service*W.service + value*W.value + room*W.room;

  const losses = [["ingredients",(1-food)*W.food],["speed",(1-speed)*W.speed],
                  ["service",(1-service)*W.service],
                  ["value",(1-value)*W.value],["room",(1-room)*W.room]];
  losses.sort((a,b)=>b[1]-a[1]);
  const weakest = losses[0][0];

  let verdict;
  if(value < WALK_AWAY) verdict = "costs more than it looks worth";
  else if(Math.round(overall*5*10)/10 >= 4) verdict = "people are happy with this";
  else if(weakest==="speed") verdict = "takes too long to reach the table";
  else if(weakest==="service") verdict = "the floor cannot keep up with the room";
  else if(weakest==="value") verdict = "costs more than it looks worth";
  else if(weakest==="room") verdict = "the room lets it down";
  else verdict = value < 0.5 ? "budget ingredients at a price that implies better"
                             : "made with cheaper ingredients than it could be";

  return { food, speed, service, value, room, stars:overall*5, weakest, verdict };
}


// Which slice of the log is showing. Kept outside the render so it survives a redraw.
let RAIL_FILTER = "all";

/* Everything, oldest first, with the state it happened in. Oldest first because you read a
   run forwards — the log is newest-first because you glance at it, which is a different job. */
function fullTranscript(){
  const L = [];
  const rule = (s)=> L.push("", s, new Array(s.length+1).join("="));

  rule("THE PASS — full run transcript");
  L.push(`site: ${G.site.name}`);
  L.push(`seed: ${(G.seed>>>0).toString(16)}`);
  L.push(`day:  ${G.day}`);
  L.push(`hours: ${G.windows.map(w=>`${w.name} ${w.from}:00-${w.to}:00`).join(", ")}`);

  rule("WHERE IT STANDS NOW");
  const bind = bindingConstraint(daypartAt(G.windows[0] ? G.windows[0].from : 19));
  L.push(`cash          ${formatMoney(G.cash)}`);
  L.push(`standing      ${Math.round(G.rep.standing*100)}/100   (heard of you ${Math.round(awareness()*100)}%)`);
  L.push(`seats         ${G.seats} owned, ${servableSeats()} servable with ${G.servers.length} server(s)`);
  L.push(`brigade       ${G.cooks.length} cook(s) at ${(avgSkill(G.cooks)*5).toFixed(1)}/5`);
  L.push(`stations      ` + Object.keys(G.stations).filter(s=>!STORAGE_STATIONS_JS[s])
           .map(s=>`${s} x${G.stations[s].length}`).join(", "));
  L.push(`menu          ${[...G.onMenu].join(", ")}`);
  L.push(`supplier      ${supplierOf().name} (tier ${supplierOf().tier})`);
  L.push(`licence       ${G.licence ? "held" : "none"}`);
  L.push(`marketing     ${campaign() ? CHANNELS[G.campaign.channel].name + ", claiming " + CLAIMS[G.campaign.claim].label.toLowerCase() : "none"}`);
  L.push(`binding on    ${bind.kind} (room ${Math.round(bind.room)}/hr, pass ${Math.round(bind.pass)}/hr)`);
  L.push(`prices        ` + [...G.onMenu].map(id=>{
    const r = RECIPES.filter(x=>x.id===id)[0];
    return r ? `${r.name} $${G.prices[id].toFixed(2)} (${(G.prices[id]/r.base).toFixed(2)}x)` : id;
  }).join("; "));

  const card = scorecard(30);
  if(card){
    rule("WHAT GUESTS ARE SCORING IT ON (last " + card.days + " trading days, " + card.covers + " covers)");
    for(const a of card.axes)
      L.push(`${(a.label + "        ").slice(0,9)} ${a.stars.toFixed(1)}/5  ` +
             `${"#".repeat(Math.round(a.score*20)).padEnd(20, ".")}  ` +
             `weighs ${Math.round(a.weight*100)}% of the verdict`);
    L.push(`worst for you: ${card.worst.label} — ${card.worst.blurb}`);
  }

  const cm = monthlyCommitments();
  rule("WHAT IS PROMISED AWAY EVERY MONTH");
  cm.fixed.forEach(x => L.push(`${(x[0]+"                ").slice(0,16)} ${formatMoney(Math.round(x[1])).padStart(10)}   (cannot be walked away from)`));
  cm.chosen.forEach(x => L.push(`${(x[0]+"                ").slice(0,16)} ${formatMoney(Math.round(x[1])).padStart(10)}   (your choice — cancellable today)`));
  L.push(`${"committed".padEnd(16)} ${formatMoney(Math.round(cm.total)).padStart(10)}`);
  L.push(`${"trading clears".padEnd(16)} ${formatMoney(Math.round(cm.clears)).padStart(10)}   (takings less food, last ${cm.days} trading days)`);
  L.push(`${(cm.over > 0 ? "SHORT BY" : "spare").padEnd(16)} ${formatMoney(Math.round(Math.abs(cm.over))).padStart(10)}` +
         (cm.over > 0 ? `   — this comes out of the bank every month until it closes` : ``));

  rule("THE BOOKS");
  L.push(`revenue ${formatMoney(G.ledger.revenue)}   food ${formatMoney(G.ledger.food)}   labor ${formatMoney(G.ledger.labor)}`);
  // Running costs are charged every month and were printed nowhere -- the same omission as
  // the books panel, in the other place the player reads the accounts. A cost that moves the
  // bank balance and appears in no statement is the worst kind of wrong number.
  L.push(`rent ${formatMoney(G.ledger.rent)}   running ${formatMoney(G.ledger.running||0)}   capital ${formatMoney(G.ledger.capex)}   binned ${formatMoney(G.spoiled)}`);
  // PRIME COST OFF FOOD SERVED, and labelled with the window it covers. The ledger lines above are
  // cash -- what left the account -- which is why food can exceed revenue in an opening week without
  // anything being wrong. Dividing those two gave a new player "prime cost 146%" on a restaurant
  // whose bank balance rose every day.
  const tr = recentTrade(30);
  if(tr.days >= 3 && tr.revenue > 0)
    L.push(`prime cost ${Math.round((tr.food+tr.labor)/tr.revenue*100)}% ` +
           `(food served + wages, last ${tr.days} trading days)`);
  if(G.ledger.food > G.ledger.revenue && G.day < 60)
    L.push(`note: food spend is above revenue because the pantry was bought up front — ` +
           `stock is paid for on delivery and earns its money back as it is served.`);

  rule("WHAT THE ADVISOR SAYS RIGHT NOW");
  const now = counsel();
  if(!now.length) L.push("(nothing — it is allowed to say nothing)");
  now.forEach(a=>{
    L.push(`[${a.id}] ${a.head}`);
    L.push(`    ${a.body.replace(/\*\*/g,"")}`);
    const offers = [];
    if(a.buy) offers.push("buy " + a.buy.name);
    if(a.seats) offers.push("add 10 seats");
    if(a.upgrade) offers.push("swap in a " + a.upgrade.to.name);
    if(a.extend) offers.push("extend the building");
    if(a.needsWage) offers.push("hire a " + (a.role||"cook"));
    for(const o of a.options || []) offers.push(`${o.label} (${o.effect})`);
    L.push(`    offers: ${offers.length ? offers.join(", ") : "nothing"}`);
  });

  /* WHAT EACH DECISION ACTUALLY DID. This is the section that answers "does marketing have an
     impact" — a question the day log cannot settle, because it shows what happened and not what
     MOVED. Fourteen days either side of every recorded decision, so the comparison is like for
     like and the reader is not left eyeballing a thousand rows. */
  rule("WHAT EACH DECISION DID — 14 days before against 14 days after");
  const window_ = (from, to) => {
    const w = G.metrics.filter(m => m.day > from && m.day <= to);
    if(w.length < 3) return null;
    const avg = k => w.reduce((a,x)=>a+(x[k]||0),0)/w.length;
    return { covers:avg("covers"), profit:avg("profit"), sat:avg("sat"),
             standing:w[w.length-1].standing, known:avg("known"),
             walkouts:avg("walkouts"), balkPrice:avg("balkPrice") };
  };
  // GROUPED BY DAY, because a day is the smallest thing this can actually resolve.
  //
  // Aaron made fifteen changes on day 16 -- a hire, a chargrill, five extras, a supplier
  // switch -- and the report printed the SAME "+21.4 covers, +411 profit" fifteen times, once
  // under each. Read literally that says the chargrill was worth +21 covers and so was the
  // basil, which is worse than saying nothing: it is fifteen confident wrong attributions.
  //
  // Two weeks either side cannot separate two changes made the same afternoon, and
  // pretending otherwise is the whole problem. So the day is the unit, everything done that
  // day is listed together, and the numbers are stated once as what the DAY did.
  const byDay = {};
  G.log.filter(e => e.kind === "you").forEach(e => (byDay[e.day] = byDay[e.day] || []).push(e.text));
  const days = Object.keys(byDay).map(Number).sort((a,b) => a-b);

  if(!days.length) L.push("(no decisions recorded yet)");
  days.forEach(day => {
    const m = { day: day };
    const before = window_(m.day-14, m.day), after = window_(m.day, m.day+14);
    if(!before || !after) return;
    const d2 = (a,b,dp) => { const x = b-a; return (x>=0?"+":"") + x.toFixed(dp===undefined?1:dp); };

    const what = byDay[day];
    L.push(`d${String(m.day).padStart(4,"0")}  ${what.length === 1 ? what[0] : what.length + " changes made this day:"}`);
    if(what.length > 1) what.forEach(x => L.push(`          - ${x}`));
    if(what.length > 1)
      L.push(`        (these cannot be told apart — two weeks either side measures the DAY, not any one of them)`);
    L.push(`        covers ${before.covers.toFixed(1)} -> ${after.covers.toFixed(1)} (${d2(before.covers,after.covers)})` +
           `   profit ${Math.round(before.profit)} -> ${Math.round(after.profit)} (${d2(before.profit,after.profit,0)})`);
    L.push(`        satisfaction ${before.sat.toFixed(3)} -> ${after.sat.toFixed(3)} (${d2(before.sat,after.sat,3)})` +
           `   standing ${Math.round(before.standing*100)} -> ${Math.round(after.standing*100)}` +
           `   known ${Math.round(before.known*100)}% -> ${Math.round(after.known*100)}%`);
    L.push(`        walkouts ${before.walkouts.toFixed(1)} -> ${after.walkouts.toFixed(1)}` +
           `   put off by price ${before.balkPrice.toFixed(1)} -> ${after.balkPrice.toFixed(1)}`);
  });

  /* And the raw rows, so nothing is taken on trust. */
  rule("EVERY METRIC, EVERY DAY (comma separated)");
  if(G.metrics.length){
    // COMPLAINTS AND TABLES ARE NOT CSV CELLS, and putting them in destroyed the file.
    //
    // `complaints` is an object and `tables` an array of objects, so every row rendered them
    // as a run of "[object Object]" -- and because the array has a different length each day,
    // every row had a DIFFERENT number of columns. The header said 32 fields; the rows said
    // anything from 32 to 45. A spreadsheet cannot read it and neither can a person.
    //
    // They are summarised instead: how many complaints were made, and the worst thing said.
    // The full text belongs in the nightly card, which is where the player reads it.
    // THIRD INSTANCE OF THIS, and the note above was already here when `axes` was added. Any OBJECT
    // on the row renders as "[object Object]" and ruins the column. Complaints and tables are
    // summarised; the scorecard is worth more than that, so it is flattened into five real columns.
    const skip = { complaints:1, tables:1, axes:1, shifts:1 };
    const AX = ["food","service","speed","value","room"];
    const cols = Object.keys(G.metrics[0]).filter(k => !skip[k])
                   .concat(AX.map(a => "ax_" + a))
                   .concat(["complaints","worstSaid"]);

    const cell = v => {
      if(v == null) return "";
      const s = String(v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };

    L.push(cols.join(","));
    G.metrics.forEach(m => {
      const said = m.complaints ? Object.keys(m.complaints) : [];
      let count = 0, worst = "", worstAt = 0;
      for(const k of said){
        count += m.complaints[k].count;
        if(m.complaints[k].severity > worstAt){ worstAt = m.complaints[k].severity; worst = m.complaints[k].text; }
      }
      L.push(cols.map(k => {
        if(k === "complaints") return count;
        if(k === "worstSaid")  return cell(worst);
        if(k.indexOf("ax_") === 0) return m.axes ? cell(m.axes[k.slice(3)]) : "";
        return cell(m[k]);
      }).join(","));
    });
  }

  rule("EVERY DAY, OLDEST FIRST");
  L.push("(your own moves are marked YOU, advice is marked ADVISOR)");
  const marks = { you:"YOU     ", advice:"ADVISOR ", money:"money   ", bad:"lost    ", warn:"warn    ", day:"        " };
  [...G.log].reverse().forEach(e=>{
    L.push(`d${String(e.day).padStart(4,"0")}  ${marks[e.kind] || "        "}${e.text}`);
  });

  return L.join("\n");
}

/* THE LICENCE HAS TO BE WHERE THE PLAYER IS LOOKING. Twice now Aaron could not find it —
   first because it sat below the whole dish list, then again after course grouping made that
   list longer. Warnings on the dishes were not enough: they said what was wrong without
   offering the fix. A gate the player cannot find is not a gate, it is a bug.
   It now appears at the TOP of the menu, and in Build alongside every other capital purchase. */
/* A TREND WITHOUT A CAUSE IS JUST A WIGGLY LINE. Recording what the player changed, and when,
   is what turns "sales fell" into "sales fell after you raised the price" — Binding Principle 2
   asks that every outcome trace to a specific named cause, and this is the cheapest honest
   form of it. */
function noteDecision(dishId, what){
  G.decisions.push({ day: G.day, dish: dishId, what });
  if(G.decisions.length > 200) G.decisions.shift();

  // A decision that is about the WHOLE CARD has no dish to name, and printing the sentinel would
  // read "__card — whole card repriced to 1.34x." The text already says what it is.
  const dish = RECIPES.filter(r => r.id === dishId)[0];
  didThat(dish ? `${dish.name} — ${what}.` : `${what.charAt(0).toUpperCase()}${what.slice(1)}.`);
}

/* What happened to this dish lately, and what you did to it. */
function dishTrend(id){
  const line = G.dishHistory[id] || [];
  if(line.length < 6) return null;

  const window = Math.min(14, Math.floor(line.length/2));
  const recent = line.slice(-window);
  const before = line.slice(-window*2, -window);
  const avg = a => a.length ? a.reduce((x,y)=>x+y,0)/a.length : 0;
  const now = avg(recent), was = avg(before);

  const change = was > 0.2 ? (now - was)/was : (now > 0.2 ? 1 : 0);
  const since = G.decisions.filter(d => d.dish === id && G.day - d.day <= window*2);

  return { line: line.slice(-40), now, was, change, since };
}

function sparkline(values, width, height){
  if(!values.length) return "";
  const max = Math.max(1, ...values);
  const step = width / Math.max(1, values.length - 1);
  const pts = values.map((v,i)=>`${(i*step).toFixed(1)},${(height - (v/max)*height).toFixed(1)}`).join(" ");
  const area = `0,${height} ${pts} ${width},${height}`;
  return `<svg class="spark" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true">
    <polygon points="${area}" class="sparkfill"/>
    <polyline points="${pts}" class="sparkline"/>
    <circle cx="${width}" cy="${(height - (values[values.length-1]/max)*height).toFixed(1)}" r="2" class="sparkdot"/>
  </svg>`;
}

function totalSold(){ return Object.values(G.sold).reduce((a,b)=>a+b,0); }
function countOnMenu(){ return Math.max(1, G.onMenu.size); }
function avgMarginIn(category){
  const on = RECIPES.filter(r=>G.onMenu.has(r.id) && r.cat===category);
  if(!on.length) return 0;

  let units = 0, weighted = 0, plain = 0;
  for(const r of on){
    const sold = G.sold[r.id]||0;
    const margin = G.prices[r.id]-plateCost(r);
    units += sold; weighted += margin*sold; plain += margin;
  }
  return units > 0 ? weighted/units : plain/on.length;
}

/* Which single station is holding the kitchen back, and how many covers an hour it allows.
   COUNTING STATIONS WAS THE WRONG UNIT and it gave flatly wrong advice. Aaron's day 175 was
   told "7 stations for 12 seats — kitchen is idle, buy tables" while one second-hand oven was
   cooking half his dinner menu and 17 parties a night were leaving over the wait. Two of the
   seven were a fridge and a shelf, and the other five are not interchangeable: a station is
   only as useful as the share of the card it has to cook. */
/* THIRD COMPONENT, SAME QUESTION — and it was still answering it differently. The forecast
   and the Advisor were moved onto `passLimit()` last commit; this one was left on the old
   station-only `bottleneck()`, which ignores the brigade entirely. So Aaron's day 35 read
   "kitchen-bound, the pass is the limit" in the forecast and "the room is the bottleneck, BUY
   TABLES BEFORE ANYTHING ELSE" in Build, on the same screen, with one cook on the pass.

   The lesson was written down one commit earlier and applied to two of three callers. That is
   how this class of bug survives: a partial fix reads as a finished one. `bottleneck()` is
   deleted rather than left available. */
function balanceNote(){
  const dp = daypartAt(G.windows[0] ? G.windows[0].from : 19);
  const lim = passLimit(dp);
  if(!lim) return "no kitchen at all";

  const room = Math.round(servableSeats() * (60/dwellNow()));
  const allows = Math.round(lim.allows);

  if(allows < room * 0.8){
    return lim.kind === "brigade"
      ? `the brigade is the bottleneck — ${lim.cooks} cook${lim.cooks===1?"":"s"} at ${(lim.skill*5).toFixed(1)}/5 can move about ${allows} covers an hour, against ${room} the room could turn. Equipment will not help; this is hands.`
      : `the ${STATION_NAMES[lim.station] || lim.station} is the bottleneck — ${lim.units} unit${lim.units>1?"s":""} cooking ${lim.dishes} of the card allows about ${allows} covers an hour, against ${room} the room could turn.`;
  }
  if(room < allows * 0.8)
    return `the room is the bottleneck — ${room} covers an hour against a kitchen that could send ${allows}. Buy tables before anything else.`;
  return `${room} covers an hour of room against ${allows} of kitchen — about right.`;
}

/* Only says anything when it is worth saying — a suggestion attached to every dish every time
   is wallpaper, and within a run the player stops seeing it. */
function suggestFor(r){
  const s = G.suggest || (G.suggest = suggestedPosition());
  const want = r.base * s.position;
  const have = G.prices[r.id];
  if(have <= 0) return "";
  const off = Math.abs(want - have) / have;
  if(off < 0.08) return "";

  const dearer = want > have;
  const why = dearer
    ? "this crowd would pay it"
    : "you are losing more custom than the extra is worth";
  return ` · <span class="sugg" title="Worked out from where the whole card sits against what these dishes are designed to sell for — the point where what you charge times how many still come is highest. ${Math.round(s.gain*100)}% better than where the prices are now.">suggest $${want.toFixed(2)} — ${why}</span>`;
}

/* Morale as words plus the reason, because "0.42" is not something a player can act on and
   "underpaid" is. The market rate is shown so the fix has a number attached to it. */
function moraleLabel(p){
  const m = p.morale == null ? moraleTarget(p) : p.morale;
  const market = marketWage(p);
  const word = m >= 0.85 ? "happy here" : m >= 0.6 ? "content" : m >= 0.4 ? "grumbling" : "on the way out";
  const why = p.wage < market*0.9 ? ` — paid $${p.wage.toFixed(2)} against $${market.toFixed(2)} going rate`
            : hoursFor(p) > MORALE.longShift ? ` — ${hoursFor(p)}h days` : "";
  return `<span class="${m < 0.4 ? "bad" : m < 0.6 ? "warn" : "good"}">${word}</span>${why}`;
}

/* ---------- setup ---------- */

/*
 * TWO DECISIONS BEFORE YOU OPEN: what you are building, and where you put it.
 *
 * The concept comes FIRST because it decides the shape of the restaurant -- the card, the
 * prices, the hours, how many covers you fit and what the kitchen has to be. The site then
 * decides whether the street wants it, and how much capital survives opening day.
 *
 * The scouting figure under each pitch is the honest one: `menuDrawAt` for the concept's own
 * card against that street's crowd, at the hours the concept actually keeps. It is the same
 * function the service uses, pointed at a site you do not own yet -- which is what makes it a
 * forecast you can be wrong about rather than a recommendation.
 */
let chosenConcept = null;

/*
 * How well a concept's card suits a street, at the hours that concept keeps. Measured with the
 * SAME function the service uses, on a throwaway game state -- pointing the real machinery at
 * a hypothetical rather than writing a second, simpler version of it that would drift.
 */
/*
 * How well a concept's HOURS suit a street, against the best hours available on it. Scored the
 * same way the in-game advice scores them -- against a floor set by the street's own peak, so
 * a dead hour counts against you rather than merely adding nothing. Ranking by raw traffic
 * answers "open round the clock" for every pitch, which is how that advice was wrong the first
 * time it shipped.
 */
function hoursFitAt(concept, site){
  const saved = G;
  try {
    G = newGame(site, 1);
    return { worth: hoursAreWorth(concept.windows), best: bestHoursForThisStreet() };
  } finally {
    G = saved;
  }
}

function conceptFitAt(concept, site){
  const saved = G;
  try {
    G = newGame(site, 1);
    G.onMenu = new Set(concept.card);
    G.windows = concept.windows.map(w => ({name:w.name, from:w.from, to:w.to}));
    for(const id of concept.card){
      const r = RECIPES.filter(x => x.id === id)[0];
      if(r) G.prices[id] = +(designedPrice(r) * concept.pricePosition).toFixed(2);
    }

    let total = 0, n = 0;
    for(const w of G.windows){
      for(let h = w.from; n < 48 && h !== w.to; h = (h+1) % 24){
        total += menuDrawAt(daypartAt(h)); n++;
      }
    }
    return n ? total / n : 1;
  } finally {
    G = saved;
  }
}

/*
 * THE OPENING FIT-OUT — a kitchen, a room, one of each on the payroll, and food.
 *
 * SHARED BY EVERY RESTAURANT, and it did not used to be. `start` fitted the first one out and
 * `openSite` handed you a bare shell: no stations, no seats, nobody on the payroll and an
 * empty pantry. Aaron opened a City Center site for $12,000 and it served **zero covers in
 * sixty-five days** while paying $7,800 a month in rent, which is what took him to -$11,377.
 * The Advisor even said "nothing on the card suits dinner" — true, because there was no
 * kitchen to cook any of it.
 *
 * A restaurant you cannot trade from is not a restaurant, it is a standing order to a
 * landlord. Same lesson as everywhere else on this project: two places doing the same job
 * from different code will eventually disagree, so there is one of them now.
 */
/* ---------- CONCEPTS ---------- */
/*
 * WHAT YOU ARE ATTEMPTING, chosen before you open — mirrored from data/concepts.json.
 *
 * These were fixtures in a test file for months, doing real work (the whole distinct-winners
 * measurement runs on them) while being invisible to the game. They became data in the engine;
 * this is the half where a player picks one.
 *
 * A concept is a CARD, a PRICE POSITION, HOURS, and an opening shape — deliberately no
 * staffing beyond the fit-out and no floor plan. It says what you are attempting, not how well
 * you execute it, because Aaron's bar is "you should be able to win with any concept anywhere
 * if you run the restaurant properly" and that only means something if running it properly
 * stays the player's job.
 *
 * THE OPENING SHAPE IS THE POINT. Every restaurant used to open identically: twelve covers, the
 * same four boxes, the same cheap card — which measured at 67 covers a night at $11.33 a head
 * on the city pitch. Restaurant Empire's first scenario asked the player to REACH 35 covers at
 * about $29. We handed them 67 at a third of the check. Now a pizzeria opens wide and cheap and
 * a fine-dining room opens small and dear, and the covers-times-check arithmetic follows from
 * what you said you were building rather than from one default nobody chose.
 */
const CONCEPTS = [
  { id:"cheap-and-cheerful", name:"Cheap and cheerful",
    blurb:"A short card, priced under the odds. Nothing on it is hard to cook and nothing on it is exciting.",
    card:["margherita", "house-focaccia", "caprese-salad"],
    pricePosition:1.1,
    windows:[{name:"Dinner", from:18, to:23}],
    seats:20, comfort:0.4, seatSpend:200,
    kit:["oven-secondhand", "gm-basic", "cold-underbar", "dry-shelving"] },
  { id:"neighborhood-standard", name:"Neighborhood standard",
    blurb:"A short card of things people already like, priced a shade above the obvious. Hard to love, hard to get wrong.",
    card:["margherita", "house-focaccia", "caprese-salad", "sea-bass"],
    pricePosition:1.3,
    windows:[{name:"Dinner", from:18, to:23}],
    seats:16, comfort:0.55, seatSpend:240,
    kit:["oven-secondhand", "gm-basic", "grill-flat", "cold-underbar", "dry-shelving"] },
  { id:"pizzeria", name:"Pizza and sharing plates",
    blurb:"Two things, done fast and cheap. Families and locals; nobody comes for the wine list.",
    card:["margherita", "house-focaccia"],
    pricePosition:1.15,
    windows:[{name:"Dinner", from:18, to:23}],
    seats:24, comfort:0.45, seatSpend:220,
    kit:["oven-secondhand", "gm-basic", "cold-underbar", "dry-shelving"] },
  { id:"fine-dining", name:"Fine dining",
    blurb:"Expensive ingredients, long prep, and a price to match. Loved by more people than can afford it.",
    card:["sea-bass", "truffle-risotto", "caprese-salad"],
    pricePosition:1.4,
    windows:[{name:"Dinner", from:18, to:23}],
    seats:10, comfort:0.85, seatSpend:520,
    kit:["grill-flat", "saute-basic", "gm-basic", "cold-underbar", "dry-shelving"] },
  { id:"coffee-counter", name:"Coffee and counter",
    blurb:"Breakfast and lunch, out fast. Lives or dies on whether anyone walks past before two.",
    card:["flat-white", "house-focaccia", "eggs-benedict"],
    pricePosition:1.1,
    windows:[{name:"Breakfast", from:7, to:11}, {name:"Lunch", from:12, to:15}],
    seats:14, comfort:0.5, seatSpend:210,
    kit:["coffee-filter", "grill-flat", "gm-basic", "oven-secondhand", "cold-underbar", "dry-shelving"] },
  { id:"wine-bar", name:"Wine bar and small plates",
    blurb:"A bar that feeds you rather than a restaurant that pours. Needs a liquor license before it is anything at all.",
    card:["house-wine", "cellar-wine", "negroni", "caprese-salad"],
    pricePosition:1.4,
    windows:[{name:"Dinner", from:18, to:23}, {name:"Late", from:23, to:2}],
    seats:14, comfort:0.7, seatSpend:380,
    kit:["bar-speedrail", "gm-basic", "cold-underbar", "dry-shelving"] },
  { id:"broad-card", name:"The whole card",
    blurb:"Everything on the menu. Something for everyone, and a kitchen that pays for it in ticket time and mistakes.",
    card:["margherita", "house-focaccia", "caprese-salad", "sea-bass", "truffle-risotto", "eggs-benedict"],
    pricePosition:1.3,
    windows:[{name:"Dinner", from:18, to:23}],
    seats:16, comfort:0.55, seatSpend:260,
    kit:["oven-secondhand", "grill-flat", "saute-basic", "gm-basic", "cold-underbar", "dry-shelving"] }
];

function conceptById(id){ return CONCEPTS.filter(c => c.id === id)[0] || null; }

const FIT_OUT_KIT = ["oven-secondhand", "gm-basic", "cold-underbar", "dry-shelving"];
const FIT_OUT_TABLES = 1400;

function fitOutCost(c){
  if(c) return c.kit.reduce((a, id) => a + EQUIPMENT.find(e => e.id === id).cost, 0) +
    Math.round(FIT_OUT_TABLES * (c.seats/12) * (0.7 + c.comfort*0.6)) + (c.card.some(id => (dishOf(id) || {}).licence) ? LICENCE_FEE : 0);
  let total = FIT_OUT_TABLES;
  for(const id of FIT_OUT_KIT) total += EQUIPMENT.find(x=>x.id===id).cost;
  return total;
}

function fitOutOpening(concept){
  // No concept means the old default, so every existing probe and save keeps working.
  const kit = concept ? concept.kit : FIT_OUT_KIT;
  const seats = concept ? concept.seats : 12;
  const comfort = concept ? concept.comfort : 0.55;
  const spend = concept ? concept.seatSpend : 180;

  for(const id of kit) buyEquipSilent(id);

  G.seats = seats; G.seatSpend = spend;
  G.fittings.push({seats: seats, comfort: comfort, installedOn: G.day});

  if(concept){
    // A CONCEPT BUILT ON DRINK COMES WITH THE LICENCE, AND PAYS FOR IT.
    //
    // Without this, opening as a wine bar hands you a card where three of the five items
    // cannot legally be sold, and nothing says so until you notice the takings — which is
    // exactly the silent failure Aaron hit when he put alcohol on the menu without a licence.
    // Nobody opens a wine bar and then wonders about the paperwork. It comes out of the
    // opening capital, so a drinks-led concept is dear to start and earns it back at the bar.
    if(concept.card.some(id => (RECIPES.filter(x=>x.id===id)[0]||{}).licence)){
      bankIt("license_fee", -LICENCE_FEE);
      G.licence = true;
    }

    // THE CARD, THE PRICE AND THE HOURS ARE THE CONCEPT. Everything else -- who you hire, how
    // big the kitchen gets, what you source -- stays the player's job, because "you should be
    // able to win with any concept anywhere if you run it properly" only means something if
    // running it properly is still something you do.
    G.onMenu = new Set(concept.card);
    const hours = hoursAreWorth(concept.windows) > 0 ? concept.windows : bestHoursForThisStreet().preset.w;
    G.windows = hours.map(w => ({name:w.name, from:w.from, to:w.to}));
    // Every dish, not only the card: one added later starts where the rest of the card sits.
    for(const r of RECIPES) G.prices[r.id] = +(designedPrice(r) * concept.pricePosition).toFixed(2);
  }

  // The first cook is YOU, at your own ability — the whole opening is cooked by the player.
  const me = chefById(chosenChef);
  const chef = makeStaff("cook", me.skill);
  chef.name = chosenName || "You";
  chef.skill = me.skill; chef.claim = me.skill; chef.potential = Math.max(me.skill, 0.9);
  G.cooks.push(chef);
  G.servers.push(makeStaff("server", 0.5));
  for(let i=0;i<5;i++) G.applicants.push(makeStaff(i%2===0 ? "cook" : "server"));

  // A bigger, better-appointed room costs more to fit out. A fine-dining room is not a
  // pizzeria with fewer tables in it.
  const tables = Math.round(FIT_OUT_TABLES * (seats/12) * (0.7 + comfort*0.6));
  bankIt("furniture", -tables);

  // And something to cook. An empty pantry is the same problem one layer down.
  // THE OPENING ORDER, AND IT WAS BUYING FOOD FOR DISHES THE KITCHEN CANNOT COOK.
  //
  // Aaron's cold open bought thirty units of sea bass for a card with no grill on it and binned $932
  // of it on day five -- five per cent of his starting cash, on a dish no guest was ever offered. The
  // RESTOCK already refuses to do this (see wantedByACookableDish); the opening order had never been
  // asked.
  //
  // And a flat thirty was far too deep for anything that turns. Thirty units of a 0.22-portion fish
  // is a hundred and thirty plates, against a four-day shelf life and a sixteen-seat room that might
  // sell six a night: you would use twenty and bin a hundred and ten. Dry goods keep, so they can be
  // stocked properly; perishables get roughly what a couple of opening nights will actually eat.
  // AND THEN IT WAS TOO LEAN, which Aaron's very next cold open showed: TWO OF FOUR DISHES ran dry
  // during the first service. Two mistakes in the first estimate. `servableSeats() * 2` guessed 28
  // covers when the room actually did 34 -- covers come from SITTINGS, a fourteen-seat room turning
  // three times in a five-hour dinner is nearer fifty. And dividing evenly by four dishes assumed a
  // flat mix, when the cheap end of a card always outsells the dear end.
  //
  // So: covers from sittings, a generous share of them for every dish, and then the SAME par formula
  // the daily restock uses, rather than a second rule that can disagree with it.
  const sittings = dwellNow() > 0 ? (openHours()*60)/dwellNow() : 2;
  // HOW KNOWN THIS RESTAURANT IS ON ITS FIRST NIGHT, set once, here. See openingBuzz().
  G.rep.floor = openingBuzz(LAUNCH_SPEND);
  openInDebt();
  if(LAUNCH_SPEND > 0){
    bankIt("launch", -LAUNCH_SPEND);
  }

  const firstNight = Math.max(12, Math.round(servableSeats() * sittings));
  for(const id of menuIngredients()){
    if(!wantedByACookableDish(id)) continue;
    let qty = 30;                                  // dry goods keep; stock the shelf properly
    const keeps = keepsFor(id);
    if(keeps > 0){
      let per = 0;
      for(const r of RECIPES){
        if(!G.onMenu.has(r.id) || !r.ing[id]) continue;
        per = Math.max(per, r.ing[id]);
      }
      // Any one dish could be 40% of an opening night -- you do not know the mix yet.
      const estUsage = per * firstNight * 0.4;
      qty = Math.max(2, Math.ceil(estUsage * Math.min(keeps, 2) * 1.25));
    }
    orderStock(id, qty);
  }
}
function buyEquipSilent(id){
  const e = EQUIPMENT.find(x=>x.id===id);
  bankIt("equipment", -e.cost);
  (G.stations[e.station] = G.stations[e.station]||[]).push({ id:e.id, speed:e.speed, foot:e.foot, capacity:e.capacity||0, holds:e.holds||1, fitted:G.day });
}

/* ==========================================================================================
 * THE CLOCK.
 *
 * Paced like The Sims rather than second by second: one game minute per real second at 1x, so a
 * five-hour dinner service is about five minutes of watching. Pause whenever, speed through the
 * quiet stretches, and skip the rest if you have seen enough.
 *
 * Driven by requestAnimationFrame against WALL TIME, not by counting frames. A frame-counted clock
 * runs at whatever speed the monitor happens to be, which would make the same restaurant trade
 * differently on a 120Hz screen -- and the accumulator means a dropped frame or a backgrounded tab
 * catches up instead of losing minutes.
 *
 * The closed hours are skipped outright. There is no reason to watch nineteen hours of a locked
 * door to see the five that matter.
 * ========================================================================================== */
// 1x is a game minute a second, so a five-hour service is five real minutes. 12x takes that to
// twenty-five seconds, which is the speed for a night you only want the shape of. The tick is capped
// at a second of wall time regardless, so even 12x advances at most twelve minutes in one slice --
// pops still get checked between every one of them, and nothing can be skipped past.
const LIVE_MS_PER_MINUTE = 1000;      // 1x: a game minute a second
let LIVE = null;                      // the service being watched, or null
let LIVE_DONE = null;                 // a finished service waiting for advance() to bank it

function openHoursRange(){
  let from = null, to = null;
  for(let m = 0; m < 1440; m++){
    if(!isOpenAt(Math.floor(m/60))) continue;
    if(from === null) from = m;
    to = m + 1;
  }
  return from === null ? null : { from, to };
}
/* THE DAY IN OPEN MINUTES. A bar that shuts at two and reopens at six has a day from midnight to
   midnight with a hole in it, and anything planned into the hole used to go off all at once when the
   doors reopened. The small hours belong to the end of the evening, so they are counted last. */
function openMinuteList(){
  const all = [];
  for(let m = 0; m < 1440; m++) if(isOpenAt(Math.floor(m/60))) all.push(m);
  const gap = all.findIndex((m, i) => i && m !== all[i-1] + 1);
  return all.length < 1440 && all[0] === 0 && all[all.length-1] === 1439 && gap > 0
       ? all.slice(gap).concat(all.slice(0, gap)) : all;
}
/* The minute that far through what is open: 0 is the doors, 1 is closing. */
function openMinuteAt(share){
  const all = openMinuteList();
  return all[Math.min(all.length - 1, Math.max(0, Math.round(all.length * share)))];
}
function openMinutesBetween(from, to){
  let n = 0;
  for(let m = from; m < to; m = (Math.floor(m/60) + 1) * 60) if(isOpenAt(Math.floor(m/60) % 24)) n += Math.min(to, (Math.floor(m/60) + 1) * 60) - m;
  return n;
}
/* The next minute the doors are open, or `end` if there is none before it. */
function nextOpenMinute(m, end){
  while(m < end && !isOpenAt(Math.floor(m/60) % 24)) m = (Math.floor(m/60) + 1) * 60;
  return Math.min(m, end);
}
function hhmm(m){
  const h = Math.floor(m/60) % 24, mm = m % 60;
  return String(h).padStart(2,"0") + ":" + String(mm).padStart(2,"0");
}

/* ---------- how tonight is going, for the events (events.js, scenes.js) ---------- */
const USUAL_COUNTS = 8;              // how many plates of tonight it takes to argue with the usual
/* What a dish sells on an ordinary night, or null before there have been five of them. */
function usualSales(id){
  const line = (G.dishHistory[id] || []).slice(-14);
  return line.length < 5 ? null : line.reduce((a, b) => a + b, 0) / line.length;
}
/* Minutes between two times when this dish can be ordered: a breakfast dish has no evening. */
function minutesOnOffer(r, from, to){
  if(!r.dayparts.length) return openMinutesBetween(from, to);
  let n = 0;
  for(let m = from; m < to; m += 15) if(isOpenAt(Math.floor(m / 60) % 24) && r.dayparts.includes(daypartAt(Math.floor(m / 60) % 24))) n += Math.min(15, to - m);
  return n;
}
/* How many more of a dish tonight will ask for. Three sold in the first 45 minutes, stretched over the
   night, cried wolf 46 times out of 49. So tonight's pace is weighed against what the dish usually
   sells, and only a genuinely unusual night moves it far. A dish with no history goes on pace alone. */
function willWantOf(r, sold, elapsed, minutesLeft){
  const usual = usualSales(r.id);
  if(!usual) return Math.ceil(sold / elapsed * minutesLeft);
  const gone = elapsed / (elapsed + minutesLeft);
  const pace = (sold + USUAL_COUNTS) / (usual * gone + USUAL_COUNTS);
  return Math.ceil(usual * pace * (1 - gone));
}
function platesLeftOf(r){
  let worst = Infinity;
  for(const k in r.ing){
    const need = r.ing[k];
    if(need > 0) worst = Math.min(worst, Math.floor(stockOf(k) / need));
  }
  return worst === Infinity ? 0 : worst;
}
/* The tightest station in the kitchen right now, and the dish on it eating the most pass time. */
function passPinch(S, onNow){
  let station = null, ahead = 0;
  for(const st in S.freeAt){
    if(STORAGE_STATIONS_JS[st]) continue;
    let soonest = Infinity;
    for(const t of S.freeAt[st]) soonest = Math.min(soonest, t);
    if(soonest - S.m > ahead){ ahead = soonest - S.m; station = st; }
  }
  const hog = station
    ? onNow.filter(r => r.station === station).sort((a,b)=>soloCookTime(b)-soloCookTime(a))[0]
    : null;
  return { station, ahead, hog };
}

function pushFeed(text, bad){
  if(!LIVE) return;
  LIVE.feed.unshift({ text, bad: !!bad, at: LIVE.S.m });
  if(LIVE.feed.length > 5) LIVE.feed.pop();
}

/* WHAT CHANGED SINCE THE LAST TICK. Read as deltas off the day accumulator rather than by making
   the simulation report events, so the live view costs the engine nothing and cannot drift from it:
   if the counter moved, it happened. */
function readFeed(){
  const d = LIVE.S.d, seen = LIVE.seen;
  const seated = d.covers - seen.covers;
  if(seated > 0) pushFeed(`${seated} ${seated === 1 ? "cover" : "covers"} seated.`);
  if(d.walkouts > seen.walkouts) pushFeed(`A table gave up and left.`, true);
  if(d.noTable > seen.noTable) pushFeed(`Turned away — no table.`, true);
  if((d.remakes||0) > seen.remakes) pushFeed(`A plate went back.`, true);
  if(d.balkedWait > seen.balkedWait) pushFeed(`Took one look at the wait and went elsewhere.`, true);
  if(d.balkedPrice > seen.balkedPrice) pushFeed(`Read the card and kept walking.`, true);
  seen.covers = d.covers; seen.walkouts = d.walkouts; seen.noTable = d.noTable;
  seen.remakes = d.remakes||0; seen.balkedWait = d.balkedWait; seen.balkedPrice = d.balkedPrice;
}
