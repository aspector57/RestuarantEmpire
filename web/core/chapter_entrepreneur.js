/* THE ENTREPRENEUR, week one. Words: Claude's placeholders, for ChatGPT to replace. Keep the cast keys, the beat ids and
   what each choice does; everything said, and every name, is yours to change. Format: docs/story-handoff.md.
   Nobody here knows the player, and the player cannot cook. What is wrong with the place is how it is run. Load after story.js. */
"use strict";

CHAPTERS.entrepreneur = {
  restaurant:"Marlow & Third",
  cast:{
    priya:  { as:"staff", name:"Priya Nair",      about:"Head cook. Has outlasted two owners." },
    sol:    { as:"staff", name:"Sol Abrams",      about:"Cook. Quiet, tidy, on time." },
    kit:    { as:"staff", name:"Kit Navarro",     about:"Cook. Hired for a rush that never came." },
    lena:   { as:"staff", name:"Lena Fischer",    about:"Runs the floor. Kept the last owner's calendar too." },
    omar:   { as:"staff", name:"Omar Haddad",     about:"Server. Studying for the bar exam between tables." },
    bridget:{ as:"staff", name:"Bridget Shaw", body:"woman", about:"Server. Knows what everybody in the building opposite earns." },
    walter: { as:"guest", name:"Walter Finch",    job:"attorney",        about:"Lunch at half past twelve. Out by one." },
    jo:     { as:"guest", name:"Jo Ramirez",      job:"architect",       about:"Draws on the napkins." },
    vince:  { as:"phone", name:"Vince Marlow",    about:"Sold you the restaurant. Very pleased to have done so." },
    nadia:  { as:"phone", name:"Nadia Osei",      about:"Sat at the next desk for six years. Now lends money for a bank." }
  },
  beats:[
    { id:"signing", at:"morning", when:{ day:0 }, plays:"now",
      shots:[ { from:"door", look:"room", seconds:5 }, { from:"room", look:{ person:"lena" }, seconds:5 } ],
      lines:[
        { who:null,    say:"Six people are standing in a row, because somebody told them to. Nobody has told them what happens next." },
        { who:"lena",  say:"This is {player}. {player} owns the restaurant now." },
        { who:"priya", say:"Which kitchens have you worked in?" },
        { who:"you",   say:"None. I was in an office for eleven years." },
        { who:"priya", say:"The last one said he had worked in Paris. He had been to Paris. At least you said so." }
      ],
      choices:[
        { label:"\"You run the kitchen. I will stay out of your way.\"", hint:"Priya's morale goes up a little. No cost.", does:{ morale:{ who:"priya", by:0.08 } }, then:"\"Good,\" says Priya. \"That is the first useful thing an owner has said in here.\"" },
        { label:"\"Nobody loses their job today.\"", hint:"Everybody's morale goes up a little. No cost.", does:{ morale:{ who:"everyone", by:0.03 } }, then:"Six people breathe out. Bridget asks about tomorrow." }
      ] },
    { id:"walter-eats", at:"service", when:{ seated:"walter" }, plays:"now", until:6,
      shots:[ { from:"room", look:{ guest:"walter" }, fov:32, seconds:6 } ],
      lines:[
        { who:"omar",   say:"That is Mr. Finch. He has never once looked at the menu." },
        { who:"walter", say:"You are the new one. Do not change the bread." }
      ] },
    { id:"wrong-hours", at:"morning", when:{ day:1, same:"hours" }, plays:"waits", title:"When the street is awake", until:12,
      lines:[
        { who:"lena",  say:"I walked here at eight. There is a line for the coffee cart all the way past our window. We were shut." },
        { who:"priya", say:"And at eight in the evening I could play football out there. We were open." },
        { who:"lena",  say:"Mr. Marlow liked dinner. He liked to be seen having it." }
      ],
      choices:[
        { label:"Breakfast and lunch, and no dinner", hint:"Open when the offices are, and closed by three. The eggs Benedict on the menu can finally be sold.", does:{ hours:"Breakfast + lunch" }, then:"Priya sets an alarm for five, and shows it to you." },
        { label:"Breakfast, lunch and dinner", hint:"Everybody who passes can eat here. It takes two shifts, and wages more than double.", does:{ hours:"All day" }, then:"Lena draws the week on the back of a menu. It does not fit." },
        { label:"Keep the hours for now", hint:"Nothing changes. You can change them any time, on the Service page.", then:"The coffee cart does very well again." }
      ] },
    { id:"the-bank", at:"morning", when:{ day:2 }, plays:"now", title:"Nadia calls",
      lines:[
        { who:"nadia", say:"So you did it. I have your numbers in front of me, and I am going to talk to you like a friend, not like a bank." },
        { who:"nadia", say:"You have the savings. What you do not have is time. Six wages and your own, $6,400 of rent and a share of the takings on top. Every month it stays like this, it eats some of what you brought." },
        { who:"nadia", say:"If the account ever runs dry, we will cover it once, and I can hold you to half the usual interest. Then you have a year to pay it back. Try not to find out." }
      ] },
    { id:"the-promise", at:"morning", when:{ day:3, advertising:true }, plays:"waits", title:"What the advertising says", until:14,
      lines:[
        { who:"bridget", say:"Did you know there are people being paid to say this is the most beautiful room in the city?" },
        { who:"omar",    say:"Two of them came in yesterday. They looked at the room. Then they looked at their phones, to check the address." },
        { who:"lena",    say:"Mr. Marlow signed up for it in the spring. It is $1,300 a month." }
      ],
      choices:[
        { label:"Stop the advertising", hint:"Saves $1,300 a month. It has been bringing people in, and some of them will stop coming.", does:{ advertise:null }, then:"The last post goes up anyway. It is a picture of somebody else's chandelier." },
        { label:"Talk about the food instead", hint:"The same money and the same reach, for a promise the kitchen can keep. People go home a little happier.", does:{ advertise:{ channel:"influencer", claim:"ingredients" } }, then:"Priya is photographed holding a tomato. She looks as though she is about to fire it." },
        { label:"Leave it", hint:"Nothing changes. It brings people in, and some of them expected a better room.", then:"Bridget forwards you the next one. It has a violin on it." }
      ] },
    { id:"best-of-everything", at:"morning", when:{ day:4, same:["supplier", "prices"] }, plays:"waits", title:"What a plate costs", until:16,
      lines:[
        { who:"priya", say:"I buy the best there is. That was the instruction. Then we charge less than the place on the corner." },
        { who:"you",   say:"Why?" },
        { who:"priya", say:"Nobody ever asked me that. I think he put the prices up once, and somebody frowned." }
      ],
      choices:[
        { label:"Charge what it is worth", hint:"Every price up by a fifth. Some people will mind.", does:{ prices:1.2 }, then:"Walter Finch does not look at the menu, and so does not find out until Thursday." },
        { label:"Buy good, not best", hint:"Food costs about a third less, and is not quite as good. The best supplier only takes back a restaurant with a strong name.", does:{ supplier:"valley-produce" }, then:"Priya tries the new mozzarella and shrugs. From Priya, that is a good sign." },
        { label:"Leave it as it is", hint:"Nothing changes. Both can be changed later, on the Supplies and Menu pages.", then:"\"It is your money,\" says Priya." }
      ] },
    { id:"six-wages", at:"morning", when:{ day:5, here:"kit" }, plays:"waits", title:"More hands than work", until:14,
      lines:[
        { who:"lena", say:"You asked who does what. I wrote it down. Kit's page is short. It is not Kit's fault. Mr. Marlow hired for the restaurant he described to people." },
        { who:"kit",  say:"I can hear you. And I know." }
      ],
      choices:[
        { label:"Let Kit go, kindly", hint:"One wage less from today. The others will feel it.", does:{ letGo:"kit", morale:{ who:"everyone", by:-0.06 } }, then:"Kit shakes everybody's hand, including yours, and leaves the apron folded." },
        { label:"Keep Kit, and grow into it", hint:"Nothing changes on payroll. Kit is grateful, and it is noticed.", does:{ morale:[{ who:"kit", by:0.20 }, { who:"everyone", by:0.03 }], remember:{ who:"kit", what:"was kept on when there was not enough to do" } }, then:"Kit cleans the extractor. Nobody asked. Nobody has ever asked." }
      ] },
    { id:"coffee", at:"morning", when:{ day:6, offMenu:"flat-white" }, plays:"waits", title:"The line outside", until:20,
      lines:[
        { who:"omar", say:"We are in an office district and we do not sell coffee. I thought it was a rule. I asked. It is not a rule." },
        { who:"lena", say:"Mr. Marlow said coffee was for cafés." }
      ],
      choices:[
        { label:"Buy a brewer and put coffee on", hint:"Coffee joins the menu. It only sells at breakfast and lunch.", cost:{ machine:"coffee-filter" }, does:{ buy:"coffee-filter", putOn:"flat-white" }, then:"Omar has the first cup. Omar also has the second and third." },
        { label:"Not yet", hint:"Nothing changes. You can buy one any time, on the Properties page.", then:"The line for the cart goes past the window. Somebody in it waves." }
      ] },
    { id:"priya-asks", at:"morning", when:{ day:6, here:"priya" }, plays:"waits", title:"Priya asks what you are for", until:20,
      lines:[
        { who:"priya", say:"I can cook. Lena can run a room. So what is it that you do?" },
        { who:"you",   say:"I read the numbers." },
        { who:"priya", say:"Then read me one." }
      ],
      choices:[
        { label:"Show her the books, and give her a raise", hint:"10% more every hour. Priya stops looking for other work this year.", does:{ wage:{ who:"priya", by:1.10 }, settle:"priya", morale:{ who:"priya", by:0.15 }, remember:{ who:"priya", what:"was shown the books, and given a raise" } }, then:"She reads for ten minutes and finds a mistake. It is in your favor." },
        { label:"Show her the books", hint:"Free. She is pleased to be asked.", does:{ morale:{ who:"priya", by:0.08 } }, then:"\"So that is where it goes,\" she says." },
        { label:"\"I sign the checks.\"", hint:"Free. She will remember it, and she will be looking.", does:{ restless:"priya", morale:{ who:"priya", by:-0.12 } }, then:"\"So did he,\" says Priya." }
      ] },
    { id:"owner-week", at:"closed", when:{ day:6 },
      shots:[ { from:"pass", look:"room", seconds:5 } ],
      lines:[
        { who:"vince", say:"{player}! Vince. How are we finding it? Wonderful room, isn't it? I always said the room sells itself." },
        { who:"you",   say:"It sold itself to me." },
        { who:"vince", say:"Ha! Well. If you ever want to sell it back." },
        { who:null,    say:"He names a number. It is a good deal less than yours." },
        { who:"you",   say:"Call me in a year. I will name mine." }
      ] }
  ],
  aims:[]
};
