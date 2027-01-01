/* Rosalba’s first week. Cast keys and choice order are shared with the simulation and saves. */
"use strict";

CHAPTERS.heir.restaurant = CHAPTERS.heir.restaurant || "Rosalba's";
Object.assign(CHAPTERS.heir.cast, {
    nico:     { as:"staff", name:"Nico Farrow",      about:"Prep cook. Comes in early to practice." },
    dolores:  { as:"staff", name:"Dolores Quinn",    about:"Runs the floor. Knows everybody's birthday." },
    pete:     { as:"staff", name:"Pete Lamb",        about:"Server. Four years, never late." },
    okafor:   { as:"guest", name:"Grace Okafor",     job:"retired schoolteacher", about:"Has eaten here since it opened." },
    brennans: { as:"guest", name:"Joan Brennan",     job:"bus driver",            about:"Brings the whole family." },
    ruth:     { as:"guest", name:"Ruth Abbott",      job:"retiree",             about:"Focaccia, a glass of water, the window." },
    lindqvist:{ as:"guest", name:"Edith Lindqvist",  job:"piano teacher",         about:"Comes for the sea bass with her husband." },
    desmond:  { as:"guest", name:"Desmond Hale",     job:"barber",                about:"The shop three doors down." },
    amara:    { as:"guest", name:"Amara Vance",      job:"librarian",             about:"Reads at the table." },
    bea:      { as:"phone", name:"Bea Castillo",     about:"Rosalba’s bookkeeper. Still calls before lunch." }
});
CHAPTERS.heir.beats.push(
    { id:"first-okafor", at:"service", when:{ seated:"okafor" }, plays:"now", until:3,
      shots:[ { from:"room", look:{ guest:"okafor" }, fov:32, seconds:6 } ],
      lines:[
        { who:"dolores", say:"Mrs. Okafor taught half the neighborhood to read. Watch. She’s going to ask for a pencil." },
        { who:"okafor",  say:"There you are! Do you still draw on the checks? I kept the one of me with the enormous hat." }
      ] },
    { id:"old-prices", at:"morning", when:{ day:1, same:"prices" }, plays:"waits", title:"The prices on the menu", until:12,
      lines:[
        { who:"nico",    say:"I picked up a pizza by the station last night. For what they charged me, I could’ve had two here." },
        { who:"dolores", say:"Ruth brings exact change for her focaccia. I’m the one who has to tell her if we raise prices. How much are we talking?" }
      ],
      choices:[
        { label:"Raise prices 20%", hint:"Charge more across the menu. Word of mouth takes a small hit.", does:{ prices:1.2, word:-20 }, then:"Dolores slips a new menu under the glass at the front door. “Let’s give them a chance to see it before they sit down.”" },
        { label:"Raise prices 33%", hint:"Word of mouth takes a bigger hit. Ruth and Desmond lose some loyalty.", does:{ prices:1.33, word:-60, loyalty:[{ who:"ruth", by:-0.1 }, { who:"desmond", by:-0.05 }] }, then:"Dolores puts the price of the focaccia in big letters. “I’ll tell Ruth myself.”" },
        { label:"Hold prices steady", hint:"Ruth gains a little loyalty. You can still adjust individual prices later.", does:{ loyalty:{ who:"ruth", by:0.05 } }, then:"Dolores taps the menu. “All right. Which of these can we actually afford to sell?”" }
      ] },
    { id:"the-books", at:"morning", when:{ day:2 }, plays:"now", title:"Bea calls about the books",
      lines:[
        { who:"bea", say:"{player}? It’s Bea Castillo. I kept the books for Rosalba. I’ve been putting off this call." },
        { who:"bea", say:"She paid me to tell her the truth, so here goes. Rent alone is $3,600 a month. We need to look at what’s left after each shift." },
        { who:"bea", say:"Start with lunch. I once asked her why she kept it going. She said, “Bea, where else am I going to see everybody?”" }
      ] },
    { id:"cold-oven", at:"morning", when:{ day:3, worn:"oven", working:"oven" }, plays:"now", title:"The oven", until:9, start:{ breaks:"oven" },
      shots:[ { from:[0, 1.0, -.4], look:{ station:"oven" }, fov:38, seconds:7 } ],
      lines:[
        { who:"sal",  say:"I put my coffee on top of the oven to keep it warm. Half an hour later, it’s cold. So’s the oven." },
        { who:"nico", say:"I’ve got dough ready. Do I call the repair shop or start crossing things off the menu?" }
      ],
      choices:[
        { label:"Call for repairs", hint:"Repair all broken equipment today. The oven will still be old.", cost:"repair", does:{ repair:true }, then:"The oven catches. Sal takes a sip of cold coffee and puts the cup back on top." },
        { label:"Wait on repairs", hint:"No charge today. Pizza and focaccia need a working oven.", then:"Nico covers the dough and writes tomorrow’s date on the lid." }
      ] },
    { id:"risotto", at:"morning", when:{ day:4, onMenu:"truffle-risotto", soldUnder:["truffle-risotto", 90], here:"okafor" }, plays:"waits", title:"The risotto", until:20,
      lines:[
        { who:"sal",     say:"That risotto takes sixteen minutes at the stove. I can sell three in a night and spend the whole rush making them." },
        { who:"dolores", say:"Grace Okafor has a birthday dinner here every year. She orders the risotto, hands me the menu and says, “Maybe next year I’ll read it.”" }
      ],
      choices:[
        { label:"Take it off the menu", hint:"Free up the stove. Grace loses loyalty and will remember the change.", does:{ takeOff:"truffle-risotto", loyalty:{ who:"okafor", by:-0.15 }, remember:{ who:"okafor", what:"her risotto came off the menu" } }, then:"Sal hangs the risotto pan on the back hook. “I’ll tell Grace when I see her.”" },
        { label:"Feature the risotto", hint:"Servers recommend it. Sal’s morale improves, but each order ties up the stove.", does:{ feature:"truffle-risotto", morale:{ who:"sal", by:0.08 } }, then:"Sal takes a spoon from the drawer. “All right. Taste the stock.”" },
        { label:"Keep it on the menu", hint:"Keep the current featured dish. Grace gains a little loyalty.", does:{ loyalty:{ who:"okafor", by:0.03 } }, then:"Dolores smiles. “Maybe next year.”" }
      ] },
    { id:"nico-offer", at:"morning", when:{ day:5, here:"nico" }, plays:"waits", title:"Nico has been asked to go elsewhere", until:12,
      lines:[
        { who:"nico", say:"The place by the station offered me ten percent more to work the fryer. I told them I’d call back today." },
        { who:"sal",  say:"He came in early all week to work on his knife cuts. We’ve got enough diced onions to last until March." }
      ],
      choices:[
        { label:"Match the offer", hint:"Nico earns 10% more per hour. His morale improves and he stops job hunting this year.", does:{ wage:{ who:"nico", by:1.1 }, settle:"nico", morale:{ who:"nico", by:0.15 }, remember:{ who:"nico", what:"was offered a job by the station, and you matched it" } }, then:"Nico steps outside to make the call. Through the window you see him reading the number off his palm." },
        { label:"Offer time to learn from Sal", hint:"No raise. Both cooks get a morale boost. Nico may still consider other offers.", does:{ morale:[{ who:"nico", by:0.10 }, { who:"sal", by:0.04 }] }, then:"“Tomorrow, you do the stock,” Sal says. Nico’s already reaching for a pencil." },
        { label:"Let Nico keep looking", hint:"No raise. Nico’s morale drops and he starts looking for another job.", does:{ restless:"nico", morale:{ who:"nico", by:-0.10 } }, then:"“Thanks for being straight with me.” Nico folds his apron carefully before he makes the call." }
      ] }
);
