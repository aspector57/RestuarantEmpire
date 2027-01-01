/* THE HEIR, the working half -- the first week's business decisions, and the people who bring them. The story itself is
   ChatGPT's, in chapter_heir.js; this is added to it. These words are Claude's placeholders, for ChatGPT to replace.
   Keep the ids and the keys of the cast: the restaurant uses them. Format: docs/story-handoff.md. */
"use strict";

CHAPTERS.heir.restaurant = CHAPTERS.heir.restaurant || "Rosalba's";
Object.assign(CHAPTERS.heir.cast, {
    nico:     { as:"staff", name:"Nico Farrow",      about:"Cook. New, quick, and not very good yet." },
    dolores:  { as:"staff", name:"Dolores Quinn", body:"woman", about:"Runs the floor. Knows everybody's birthday." },
    pete:     { as:"staff", name:"Pete Lamb", body:"man", about:"Server. Four years, never late." },
    okafor:   { as:"guest", name:"Grace Okafor",     job:"retired schoolteacher", about:"Has eaten here since it opened." },
    brennans: { as:"guest", name:"Joan Brennan",     job:"bus driver",            about:"Brings the whole family." },
    ruth:     { as:"guest", name:"Ruth Abbott",      job:"pensioner",             about:"Focaccia, a glass of water, the window." },
    lindqvist:{ as:"guest", name:"Edith Lindqvist",  job:"piano teacher",         about:"Comes for the sea bass with her husband." },
    desmond:  { as:"guest", name:"Desmond Hale",     job:"barber",                about:"The shop three doors down." },
    amara:    { as:"guest", name:"Amara Vance",      job:"librarian",             about:"Reads at the table." },
    bea:      { as:"phone", name:"Bea Castillo",     about:"Did your aunt's books, and now does yours." }
});
CHAPTERS.heir.beats.push(
    { id:"first-okafor", at:"service", when:{ seated:"okafor" }, plays:"now", until:3,
      shots:[ { from:"room", look:{ guest:"okafor" }, fov:32, seconds:6 } ],
      lines:[
        { who:"dolores", say:"That is Mrs. Okafor. She taught half this street to read. She will have the risotto. She always has the risotto." },
        { who:"okafor",  say:"You are the one who drew on the checks. Your aunt said you would come back. Sit up straight." }
      ] },
    { id:"old-prices", at:"morning", when:{ day:1, same:"prices" }, plays:"waits", title:"The prices on the menu", until:12,
      lines:[
        { who:"nico",    say:"Can I say something? The pizza place by the station charges nearly twice what we do for a margherita. And theirs is frozen." },
        { who:"dolores", say:"Your aunt would not put the prices up on people she had known for thirty years." }
      ],
      choices:[
        { label:"Put everything up a fifth", hint:"More from every plate. Regulars will notice; most will stay.", does:{ prices:1.2, word:-20 }, then:"Dolores prints the new menus herself. She keeps one of the old ones." },
        { label:"Put it up by a third", hint:"Nearly what others charge. Some of the oldest regulars will say so.", does:{ prices:1.33, word:-60, loyalty:[{ who:"ruth", by:-0.1 }, { who:"desmond", by:-0.05 }] }, then:"Ruth reads the menu twice, and then puts on her glasses and reads it again." },
        { label:"Leave them for now", hint:"Nothing changes. You can set each price yourself on the menu page.", does:{ loyalty:{ who:"ruth", by:0.05 } }, then:"The old menus stay. So does the old problem." }
      ] },
    { id:"the-books", at:"morning", when:{ day:2 }, plays:"now", title:"Bea calls about the books",
      lines:[
        { who:"bea", say:"{player}? Bea. I did your aunt's books. I am sorry for your loss, and I am sorry about what I am going to say next." },
        { who:"bea", say:"There is enough in the bank for a few bad months, not for a few bad years. Rent goes out every thirty days whether anybody eats or not." },
        { who:"bea", say:"Lunch is the one I would look at. She kept it open for company." }
      ] },
    { id:"cold-oven", at:"morning", when:{ day:3, worn:"oven", working:"oven" }, plays:"now", title:"The oven", until:9, start:{ breaks:"oven" },
      shots:[ { from:[0, 1.0, -.4], look:{ station:"oven" }, fov:38, seconds:7 } ],
      lines:[
        { who:"sal",  say:"Oven will not light. It has been coming for a year." },
        { who:"nico", say:"No oven is no pizza and no bread. That is most of what we sell." }
      ],
      choices:[
        { label:"Get the engineer out today", hint:"Everything working by tonight. It is still an old oven.", cost:"repair", does:{ repair:true }, then:"It lights on the fourth try. Sal pats it when nobody is looking." },
        { label:"Open without it, and think about a new one", hint:"No pizza or focaccia until you repair it or buy another (The building).", then:"Dolores turns the menu over and crosses out the front." }
      ] },
    { id:"risotto", at:"morning", when:{ day:4, onMenu:"truffle-risotto", soldUnder:["truffle-risotto", 90], here:"okafor" }, plays:"waits", title:"The risotto", until:20,
      lines:[
        { who:"sal",     say:"I make a pot of stock every morning for that risotto. Some nights I sell ten, some nights three, and every one of them is sixteen minutes of a pan. Your aunt would not hear of dropping it." },
        { who:"dolores", say:"Mrs. Okafor has never ordered anything else." }
      ],
      choices:[
        { label:"Take it off", hint:"A shorter card is a faster kitchen. You lose what it earns, and Mrs. Okafor will notice.", does:{ takeOff:"truffle-risotto", loyalty:{ who:"okafor", by:-0.15 }, remember:{ who:"okafor", what:"her risotto came off the menu" } }, then:"Sal washes the pan, and hangs it up at the back." },
        { label:"Make it the dish we push", hint:"Servers recommend it. It earns more a plate than the pizza does, and takes nearly twice as long to cook.", does:{ feature:"truffle-risotto", morale:{ who:"sal", by:0.08 } }, then:"Pete practices saying \"arborio\" in the mirror." },
        { label:"Leave it alone", hint:"Nothing changes.", does:{ loyalty:{ who:"okafor", by:0.03 } }, then:"Some things are allowed to lose money." }
      ] },
    { id:"nico-offer", at:"morning", when:{ day:5, here:"nico" }, plays:"waits", title:"Nico has been asked to go elsewhere", until:12,
      lines:[
        { who:"nico", say:"The place by the station offered me a job. More money. I would be doing chips." },
        { who:"sal",  say:"The kid burns things. The kid also comes in an hour early to practice. I was worse." }
      ],
      choices:[
        { label:"Match it", hint:"A tenth more every hour. Nico stops looking this year.", does:{ wage:{ who:"nico", by:1.1 }, settle:"nico", morale:{ who:"nico", by:0.15 }, remember:{ who:"nico", what:"was offered a job by the station, and you matched it" } }, then:"Nico asks whether that means coming in even earlier." },
        { label:"\"Stay and Sal will teach you properly.\"", hint:"No more money, and Nico is pleased for now, but may still listen to the next offer.", does:{ morale:[{ who:"nico", by:0.10 }, { who:"sal", by:0.04 }] }, then:"Sal never agreed to any such thing. There is already room made at the stove." },
        { label:"\"I cannot ask you to turn down more money.\"", hint:"Nico is free to go, and will be looking.", does:{ restless:"nico", morale:{ who:"nico", by:-0.10 } }, then:"Nico says it needs thinking about, and thinks about it very loudly." }
      ] }
);
