/* THE CHEF, week one. Words: Claude's placeholders, for ChatGPT to replace. Keep the cast keys, the beat ids and what
   each choice does; everything said, and every name, is yours to change. Format: docs/story-handoff.md.
   Ilse is alive and comes in to eat: she is a real guest, and can be disappointed. Load after story.js. */
"use strict";

CHAPTERS.chef = {
  restaurant:"Ilse's",
  cast:{
    ilse:    { as:"guest", name:"Ilse Maren",      job:"retired chef",        about:"Taught you to cook. Her knees gave out before she did." },
    tomas:   { as:"staff", name:"Tomas Reyes",     about:"Ran the kitchen for Ilse these last years. Thought it would be his." },
    wren:    { as:"staff", name:"Wren Adeyemi",    about:"Started in the spring. Writes everything down." },
    celeste: { as:"staff", name:"Celeste Roy", body:"woman", about:"Runs the floor, and the cellar." },
    hugo:    { as:"staff", name:"Hugo Lind",       about:"Server. Came for a summer, six years ago." },
    marcus:  { as:"guest", name:"Marcus Bell",     job:"gallery owner",       about:"Has had the same table since the street had a theater." },
    yun:     { as:"guest", name:"Yun Park",        job:"wine importer",       about:"Sells Celeste half the cellar, and drinks some of it." },
    frankie: { as:"guest", name:"Frankie Doyle",   job:"runs the club across the street", about:"Eats at six, before the noise." },
    dana:    { as:"phone", name:"Dana Whitlock",   about:"Kept Ilse's books." }
  },
  beats:[
    { id:"handover", at:"morning", when:{ day:0 }, plays:"now",
      shots:[ { from:"door", look:"room", seconds:5 }, { from:{ person:"tomas", off:[1.75, .25, -.1] }, to:{ person:"tomas", off:[1.5, .2, -.2] }, look:{ person:"tomas", off:[0, -.24, 0] }, fov:42, seconds:6 } ],
      lines:[
        { who:null,    say:"Ilse has left her knives on the pass, rolled in the same gray cloth. There is no note. There is a key." },
        { who:"tomas", say:"She said you would be early." },
        { who:"you",   say:"Where is she?" },
        { who:"tomas", say:"Home. She said if she were here, you would ask her things." },
        { who:"tomas", say:"The food is still good. You will see that. What you will also see is how few people are here to eat it." }
      ],
      choices:[
        { label:"\"Run the pass with me tonight.\"", hint:"Tomas's morale goes up a little. No cost.", does:{ morale:{ who:"tomas", by:0.06 } }, then:"Tomas moves the tickets to where you can both reach them." },
        { label:"\"I want to taste everything first.\"", hint:"The whole kitchen's morale goes up a little. No cost.", does:{ morale:{ who:"everyone", by:0.03 } }, then:"Wren lines up eleven spoons, and then a twelfth." }
      ] },
    { id:"ilse-eats", at:"service", when:{ seated:"ilse" }, plays:"now", until:6,
      shots:[ { from:"room", look:{ guest:"ilse" }, fov:32, seconds:6 } ],
      lines:[
        { who:"celeste", say:"Table by the wall. She booked under another name." },
        { who:"ilse",    say:"I am a customer. Go away and cook." }
      ] },
    { id:"the-order", at:"morning", when:{ day:1, same:"supplier" }, plays:"waits", title:"The bill for the food", until:12,
      lines:[
        { who:"wren",    say:"Chef, I added it up. Half of everything we take goes straight to the supplier. I did it twice, because I thought I had it wrong." },
        { who:"celeste", say:"Ilse would not buy anything but the best. In the years when every table was taken, she did not have to think about it." }
      ],
      choices:[
        { label:"Buy from somebody less expensive", hint:"Food costs about a third less, and is not quite as good. Ilse's supplier only takes back a restaurant with a strong name.", does:{ supplier:"valley-produce" }, then:"The new driver does not know which door to use. Wren draws a map." },
        { label:"Keep the best, and make the menu say so", hint:"The same food, and every price up 15%.", does:{ prices:1.15 }, then:"Celeste reads the new prices aloud, slowly, to hear whether they sound reasonable." },
        { label:"Leave it as it is", hint:"Nothing changes. Both can be changed later, on the Supplies and Menu pages.", then:"Wren signs for the crates." }
      ] },
    { id:"the-rent", at:"morning", when:{ day:2 }, plays:"now", title:"Dana calls about the rent",
      lines:[
        { who:"dana", say:"{player}? Dana Whitlock. I do the books there, for as long as there are books." },
        { who:"dana", say:"The rent goes out every thirty days. What is in the bank covers it about once. After that, it has to come from the tables." },
        { who:"dana", say:"Ilse paid herself last. Then she stopped paying herself. I would rather you did not learn that from her." }
      ] },
    { id:"lunch", at:"morning", when:{ day:3, same:"hours" }, plays:"waits", title:"Who is out at noon", until:14,
      lines:[
        { who:"hugo",    say:"I counted. At noon the street is two dog walkers and a man hosing down the club." },
        { who:"celeste", say:"When the theater was open there was a matinee crowd. Nobody told the lunch menu it had closed." }
      ],
      choices:[
        { label:"Stop serving lunch", hint:"Dinner only. Fewer hours to pay for, and fewer people fed.", does:{ hours:"Dinner only" }, then:"Hugo turns the sign around, and then goes back to check that he did." },
        { label:"Keep lunch for now", hint:"Nothing changes. You can change the hours any time, on the Service page.", then:"The man with the hose waves. Hugo waves back." }
      ] },
    { id:"tomas", at:"morning", when:{ day:4, here:"tomas" }, plays:"waits", title:"Tomas would like a minute", until:14,
      lines:[
        { who:"tomas", say:"I will say it once. I thought she would give it to me." },
        { who:"you",   say:"So did I." },
        { who:"tomas", say:"I have two children and a good name in this town. I need to know whether there is a future here or only a past." }
      ],
      choices:[
        { label:"Give him a raise", hint:"15% more every hour. Tomas stops looking this year.", does:{ wage:{ who:"tomas", by:1.15 }, settle:"tomas", morale:{ who:"tomas", by:0.15 }, remember:{ who:"tomas", what:"was passed over for the restaurant, and given a raise" } }, then:"\"All right,\" says Tomas, and ties his apron a little tighter." },
        { label:"Put his sea bass at the top of the menu", hint:"Servers recommend it. Tomas is pleased, but may still listen to other offers.", does:{ feature:"sea-bass", morale:{ who:"tomas", by:0.15 }, remember:{ who:"tomas", what:"his sea bass went to the top of the menu" } }, then:"He reads it three times and says the font is wrong." },
        { label:"\"I cannot promise you anything yet.\"", hint:"Honest, and free. Tomas will be looking.", does:{ restless:"tomas", morale:{ who:"tomas", by:-0.10 } }, then:"\"Thank you for not pretending,\" he says. It does not sound like thanks." }
      ] },
    { id:"notebook", at:"morning", when:{ day:5 }, plays:"waits", title:"The dish you never finished", until:20,
      lines:[
        { who:null,  say:"In the drawer under the pass is a school notebook. The handwriting is yours, from when you were nineteen. Two dishes are marked \"nearly.\"" },
        { who:"you", say:"She kept it." }
      ],
      choices:[
        { label:"Finish the risotto", hint:"Your own work, and free: the risotto is better from tonight, and people will pay more for it.", does:{ develop:{ dish:"truffle-risotto", by:3000 } }, then:"The answer turns out to be less of everything. It usually was." },
        { label:"Finish the sea bass", hint:"Your own work, and free: the sea bass is better from tonight, and people will pay more for it.", does:{ develop:{ dish:"sea-bass", by:3000 } }, then:"You cook it nine times. Wren eats six of them." }
      ] },
    { id:"across-the-street", at:"morning", when:{ day:6, here:"frankie" }, plays:"waits", title:"An idea from across the street", until:20,
      lines:[
        { who:"frankie", say:"Four hundred people a night walk past your window to get to my door. Not one of them knows you are open." },
        { who:"frankie", say:"Feed my staff one night. They talk to everybody." }
      ],
      choices:[
        { label:"Cook for the whole club", hint:"$350 of food. About 200 more people hear of you.", cost:350, does:{ word:200, loyalty:{ who:"frankie", by:0.08 } }, then:"The doorman asks what the black bits are, and then asks for more of them." },
        { label:"\"We are not that kind of place.\"", hint:"Nothing changes.", does:{ loyalty:{ who:"frankie", by:-0.05 } }, then:"\"What kind is that?\" says Frankie. \"Empty?\"" }
      ] },
    { id:"chef-week", at:"closed", when:{ day:6 },
      shots:[ { from:"pass", look:"room", seconds:5 } ],
      lines:[
        { who:null,  say:"The telephone rings as you hang up the last pan." },
        { who:"ilse", say:"Well?" },
        { who:"you", say:"We are still open." },
        { who:"ilse", say:"Good. That was always the hard part. The cooking, I was never worried about." }
      ] }
  ],
  // In place of the shared one: here it is the first problem, not a later one.
  aims:[
    { id:"name", about:"marketing", title:"Tell people you are here", body:"The food is good and almost nobody passing knows it. Advertising brings people who have never heard of you. Only promise what the kitchen can keep.", where:"menu",
      when:{ nights:3, knownUnder:60, cashOver:2500 }, done:{ advertising:true } }
  ]
};
