// The Entrepreneur · The spare key
"use strict";

CHAPTERS.entrepreneur = {
  restaurant:"Marlow & Third",
  cast:{
    priya:  { as:"staff", name:"Priya Nair",      about:"Head cook. Has outlasted two owners." },
    sol:    { as:"staff", name:"Sol Abrams",      about:"Cook. Quiet, tidy, on time." },
    kit:    { as:"staff", name:"Kit Navarro",     about:"Cook. Hired for a rush that never came." },
    lena:   { as:"staff", name:"Lena Fischer",    about:"Runs the floor. Kept the last owner's calendar too." },
    omar:   { as:"staff", name:"Omar Haddad",     about:"Server. Studying for the bar exam between tables." },
    bridget:{ as:"staff", name:"Bridget Shaw", about:"Server. Knows what everybody in the building opposite earns." },
    walter: { as:"guest", name:"Walter Finch",    job:"attorney",        about:"Lunch at half past twelve. Out by one." },
    jo:     { as:"guest", name:"Jo Ramirez",      job:"architect",       about:"Draws on the napkins." },
    vince:  { as:"phone", name:"Vince Marlow",    about:"Sold you the restaurant. Very pleased to have done so." },
    nadia:  { as:"phone", name:"Nadia Osei",      about:"Sat at the next desk for six years. Now lends money for a bank." }
  },
  beats:[
    { id:"signing", at:"morning", when:{ day:0 }, plays:"now",
      shots:[ { from:"door", look:"room", seconds:5 }, { from:"room", look:{ person:"lena" }, seconds:5 } ],
      lines:[
        { who:null,    say:"Vince has given you a ring of eleven keys and a photograph of six smiling employees. In person, nobody’s smiling." },
        { who:"lena",  say:"I’m Lena. I run the floor. That’s Priya in the kitchen. Before you ask, we only use two of those keys." },
        { who:"priya", say:"How many restaurants have you cooked in, {player}?" },
        { who:"you",   say:"Does setting off the smoke alarm in an office kitchen count?" },
        { who:"priya", say:"Good. Last owner said he’d cooked in Paris. Turned out he’d rented an apartment with a stove." }
      ],
      choices:[
        { label:"Priya, the kitchen is yours.", hint:"Priya's morale goes up a little. No cost.", does:{ morale:{ who:"priya", by:0.08 } }, then:"Priya hands you a roll of tape. “Put your name on anything you want to keep in the fridge.”" },
        { label:"Everybody has a job today.", hint:"Everybody's morale goes up a little. No cost.", does:{ morale:{ who:"everyone", by:0.03 } }, then:"Bridget raises a hand. “Does today include tomorrow morning?”" }
      ] },
    { id:"walter-eats", at:"service", when:{ seated:"walter" }, plays:"now", until:6,
      shots:[ { from:"room", look:{ guest:"walter" }, fov:32, seconds:6 } ],
      lines:[
        { who:"omar",   say:"Omar. I wait tables and study law. That’s Walter Finch. Gets here at twelve thirty, wants the check at twelve forty-five." },
        { who:"walter", say:"I’ve got fifteen minutes. You can introduce yourself while I’m chewing." }
      ] },
    { id:"wrong-hours", at:"morning", when:{ day:1, same:"hours" }, plays:"waits", title:"When the street is awake", until:12,
      lines:[
        { who:"lena",  say:"At eight this morning there were thirty people lined up for coffee outside our locked door." },
        { who:"priya", say:"At eight last night I watched a paper cup blow the whole length of the block. Took it eleven minutes." },
        { who:"lena",  say:"Vince liked a dinner shift. He could get his favorite table." }
      ],
      choices:[
        { label:"Open for breakfast and lunch", hint:"Open when the offices are, and closed by three. The eggs Benedict on the menu can finally be sold.", does:{ hours:"Breakfast + lunch" }, then:"Priya sets a five o’clock alarm. You set yours for four fifty-nine." },
        { label:"Stay open for all three meals", hint:"All three meals are available. It takes two shifts, and wages more than double.", does:{ hours:"All day" }, then:"Lena tries to fit the shifts on the back of a menu. She has to turn it sideways." },
        { label:"Keep lunch and dinner", hint:"Nothing changes. You can change them any time, on the Service page.", then:"The cart owner waves through the window. You wave back." }
      ] },
    { id:"the-bank", at:"morning", when:{ day:2 }, plays:"now", title:"Nadia calls",
      lines:[
        { who:"nadia", say:"It’s Nadia. Remember when we sat next to each other and you spent six months talking about buying a place? I miss those six months." },
        { who:"nadia", say:"Rent is $6,400 every thirty days, plus a cut of sales. Add payroll. How many breakfasts do you have to sell before you get to keep a dollar?" },
        { who:"nadia", say:"If you run dry the bank can cover you once, at half the usual interest. You get a year to pay it back. Please keep my number for social calls." }
      ] },
    { id:"the-promise", at:"morning", when:{ day:3, advertising:true }, plays:"waits", title:"What the advertising says", until:14,
      lines:[
        { who:"bridget", say:"Bridget, front of house. Look at this post. “The most beautiful dining room in the city.” You see that chandelier?" },
        { who:"omar",    say:"Someone came in looking for it. I showed them the exit sign. That lights up." },
        { who:"lena",    say:"We pay $1,300 a month for these posts. They do get people through the door." }
      ],
      choices:[
        { label:"Cancel the campaign", hint:"Saves $1,300 a month. It has been bringing people in, and some of them will stop coming.", does:{ advertise:null }, then:"One last post slips through. It’s a close-up of somebody else’s chandelier." },
        { label:"Advertise the ingredients", hint:"The same money and the same reach, for a promise the kitchen can keep. People go home a little happier.", does:{ advertise:{ channel:"influencer", claim:"ingredients" } }, then:"The photographer wants a smiling tomato farmer. You send a close-up of a tomato." },
        { label:"Keep the dining room ads", hint:"Nothing changes. It brings people in, and some of them expected a better room.", then:"Bridget sends you the next post. “Where are we supposed to put the string quartet?”" }
      ] },
    { id:"best-of-everything", at:"morning", when:{ day:4, same:["supplier", "prices"] }, plays:"waits", title:"What a plate costs", until:16,
      lines:[
        { who:"priya", say:"Look at this invoice. Top grade on every line. Now look at the place on the corner. They charge more than we do." },
        { who:"you",   say:"When did Vince last change the prices?" },
        { who:"priya", say:"Last winter. A customer frowned. He changed them back." }
      ],
      choices:[
        { label:"Raise menu prices 20%", hint:"Every price up by a fifth. Some people will mind.", does:{ prices:1.2 }, then:"You put the new prices in the window before anyone can order." },
        { label:"Switch to Valley Produce", hint:"Food costs about a third less, and is not quite as good. The best supplier only takes back a restaurant with a strong name.", does:{ supplier:"valley-produce" }, then:"Priya takes a bite of the new mozzarella, then a second bite. You sign." },
        { label:"Keep the current prices and supplier", hint:"Nothing changes. Both can be changed later, on the Supplies and Menu pages.", then:"Priya clips the invoice to the menu. “Try to look at both at once.”" }
      ] },
    { id:"six-wages", at:"morning", when:{ day:5, here:"kit" }, plays:"waits", title:"More hands than work", until:14,
      lines:[
        { who:"lena", say:"You wanted a page on everybody’s duties. Kit’s is short. Vince hired an extra cook for a rush he was certain was coming." },
        { who:"kit",  say:"It’s Kit. I’m the extra cook. Can I sit in on the part where you decide?" }
      ],
      choices:[
        { label:"Let Kit go", hint:"One wage less from today. Team morale falls.", does:{ letGo:"kit", morale:{ who:"everyone", by:-0.06 } }, then:"Kit hands you a small brass key. “Back door sticks. Give it a kick.”" },
        { label:"Keep Kit on payroll", hint:"Nothing changes on payroll. Kit is grateful, and it is noticed.", does:{ morale:[{ who:"kit", by:0.20 }, { who:"everyone", by:0.03 }], remember:{ who:"kit", what:"was kept on when there was not enough to do" } }, then:"Kit takes the key to the back door off a shoelace and puts it back in a pocket." }
      ] },
    { id:"coffee", at:"morning", when:{ day:6, offMenu:"flat-white" }, plays:"waits", title:"The line outside", until:20,
      lines:[
        { who:"omar", say:"The man at the coffee cart knows my exam schedule. I’m over there twice a day. Why aren’t we selling coffee?" },
        { who:"lena", say:"Vince said it made the place smell like breakfast. He meant that as a criticism." }
      ],
      choices:[
        { label:"Buy a brewer and add coffee", hint:"Coffee joins the menu. It only sells at breakfast and lunch.", cost:{ machine:"coffee-filter" }, does:{ buy:"coffee-filter", putOn:"flat-white" }, then:"Omar volunteers to test the first pot. By cup three he’s reciting case law." },
        { label:"Wait on coffee", hint:"Nothing changes. You can buy one any time, on the Properties page.", then:"“I’ll be across the street,” says Omar." }
      ] },
    { id:"priya-asks", at:"morning", when:{ day:6, here:"priya" }, plays:"waits", title:"Priya asks what you are for", until:20,
      lines:[
        { who:"priya", say:"Lena can fill a room. I can feed it. What are you good at?" },
        { who:"you",   say:"I can tell you exactly where the money goes." },
        { who:"priya", say:"Pull up a chair. I’ve got ten minutes." }
      ],
      choices:[
        { label:"Open the books and give Priya a raise", hint:"10% more every hour. Priya stops looking for other work this year.", does:{ wage:{ who:"priya", by:1.10 }, settle:"priya", morale:{ who:"priya", by:0.15 }, remember:{ who:"priya", what:"was shown the books, and given a raise" } }, then:"Priya writes her new hourly rate into the margin before you finish speaking." },
        { label:"Show Priya the books", hint:"Free. She is pleased to be asked.", does:{ morale:{ who:"priya", by:0.08 } }, then:"She pulls up a second chair. “You’re going to want to sit down for this.”" },
        { label:"I sign the checks.", hint:"No cost. Priya loses morale and starts looking for work.", does:{ restless:"priya", morale:{ who:"priya", by:-0.12 } }, then:"Priya pushes the chair back under the table. “So did Vince.”" }
      ] },
    { id:"owner-week", at:"closed", plays:"now", when:{ day:6 },
      shots:[ { from:"pass", look:"room", seconds:5 } ],
      lines:[
        { who:"vince", say:"It’s Vince! How’s my beautiful room? You know, I could take it off your hands if you’ve had second thoughts." },
        { who:"you",   say:"You’ve already got a number, haven’t you?" },
        { who:"vince", say:"I’d be doing you a favor." },
        { who:null,    say:"He offers less than you paid. A second later he texts a photo of a brass key." },
        { who:"you",   say:"Vince. Why do you still have a key?" }
      ] }
  ],
  aims:[]
};

// Weeks two to four. Days are zero-based. Closing checks run after the day advances.
CHAPTERS.entrepreneur.beats.push(
    {id:"key-ring", at:"morning", when:{day:7}, until:7, title:"Eleven keys", plays:"now",
      lines:[
        {who:null, say:"An envelope slides under the door. Inside is a brass key and a note from Vince. “Found another one. You’ll want to change the locks.”"},
        {who:"nadia", say:"You’re laughing. That’s your expensive laugh."},
        {who:"you", say:"I’m trying to remember how many copies I paid him for."}
      ]
    },
    {id:"cart", at:"morning", when:{day:8, chose:["wrong-hours",0]}, until:8, title:"The morning line",
      lines:[
        {who:"lena", say:"When we tried breakfast, the man at the coffee cart came over before his shift."},
        {who:"you", say:"To check out the competition?"},
        {who:"lena", say:"To ask where we got our gloves. He’s got a hole in his thumb."}
      ]
    },
    {id:"rota", at:"morning", when:{day:8, chose:["wrong-hours",1]}, until:8, title:"Two shifts",
      lines:[
        {who:null, say:"The schedule from your first attempt at all-day service is still in your pocket. There’s a line down the middle where the second shift starts. You add up the wages on both sides."}
      ]
    },
    {id:"locked", at:"morning", when:{day:8, same:"hours"}, until:8, title:"Eight in the morning",
      lines:[
        {who:null, say:"At eight you stand in the coffee line and count office badges. You get to forty before the man behind you asks if you’re taking orders."}
      ]
    },
    {id:"discount", at:"morning", when:{day:9}, until:10, title:"Eight cents",
      lines:[
        {who:"nadia", say:"I asked your supplier for a quote. Same order, same truck, same day. How come your bill is smaller?"},
        {who:"you", say:"For every dollar on their price list, I pay ninety-two cents."},
        {who:"nadia", say:"There it is. That was your expensive laugh."}
      ]
    },
    {id:"copies", at:"morning", when:{day:10}, until:10, title:"Who opens tomorrow?", plays:"now",
      lines:[
        {who:null, say:"The locksmith lays two new keys on the counter. One for you. One for whoever gets here first when you can’t."},
        {who:"you", say:"What would a signed set for the whole shift cost?"}
      ],
      choices:[
        {label:"Issue keys to the shift leads", hint:"The team gains morale. The locksmith keeps a record of every copy.", cost:190, does:{morale:{who:"everyone", by:0.11}}, then:"You sign the first line of the register and slide it across the counter."},
        {label:"Keep both and open up yourself", hint:"No cost or staffing change. You keep the spare.", does:{}, then:"You label the second key “spare” and put it on the same ring."}
      ]
    },
    {id:"tomato", at:"morning", when:{day:11, chose:["the-promise",1]}, until:11, title:"The campaign",
      lines:[
        {who:"bridget", say:"Remember the tomato post? Somebody just asked me which farm it came from."},
        {who:"you", say:"What did you tell them?"},
        {who:"bridget", say:"I read the box. First time I’ve been able to answer a question about one of our ads."}
      ]
    },
    {id:"ad-gone", at:"morning", when:{day:11, chose:["the-promise",0]}, until:11, title:"The quiet phone",
      lines:[
        {who:null, say:"The ad rep asks if you miss the calls about the chandelier. You nearly say no. Then you open the books to see what happened to sales after you canceled."}
      ]
    },
    {id:"kit-stays", at:"morning", when:{day:12, chose:["six-wages",1]}, until:12, title:"A full page",
      shots:[{from:{person:"kit", off:[1.75,0.25,-0.1]}, look:{person:"kit", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"kit", say:"When you kept me on, I started writing down every time somebody had to stop cooking to look for something."},
        {who:"you", say:"That’s a whole page."},
        {who:"kit", say:"That’s just the tongs."}
      ]
    },
    {id:"kit-cut", at:"morning", when:{day:12, chose:["six-wages",0]}, until:12, title:"One less wage",
      lines:[
        {who:null, say:"There’s a message from Kit. “Can I put you down as a reference? They’re going to ask why I left.”"},
        {who:"you", say:"Tell them to call me. I’ll tell them whose decision it was."}
      ]
    },
    {id:"audit-low", at:"closed", when:{day:13,lostMoney:true}, until:14, title:"The first call", plays:"now",
      lines:[
        {who:"nadia", say:"You’ve got less cash than you came in with. Before you cut another dollar, tell me which hour earns the least after wages."},
        {who:"you", say:"Can I call you back?"},
        {who:"nadia", say:"That’s the first sensible answer you’ve given me all week."}
      ]
    },
    {id:"audit-high", at:"closed", when:{day:13,madeMoney:true}, until:14, title:"The first call", plays:"now",
      lines:[
        {who:"nadia", say:"You’re at or above the opening balance. If I offered you another lease tomorrow, what would you ask for first?"},
        {who:"you", say:"Sales by hour. And a picture of the room with today’s newspaper in it."}
      ]
    },
    {id:"opening-team", at:"morning", when:{day:14, chose:["copies",0], here:"lena"}, until:14, title:"First one in",
      lines:[
        {who:null, say:"You arrive early to try your new key. Lena’s already inside. Through the glass she holds up a matching key like a tiny trophy."}
      ]
    },
    {id:"opening-alone", at:"morning", when:{day:14, chose:["copies",1]}, until:14, title:"A long walk",
      lines:[
        {who:null, say:"Halfway down the block you realize you’ve left both keys at home. You run back. The locksmith’s number is still on the fridge."}
      ]
    },
    {id:"head-cook", at:"morning", when:{day:15, here:"priya"}, until:17, title:"The chair",
      shots:[{from:{person:"priya", off:[1.75,0.25,-0.1]}, look:{person:"priya", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"priya", say:"A supplier just asked if I’m authorized to speak for the restaurant. I told him it depends what sort of day you’re having."},
        {who:"you", say:"What do you want me to tell him?"},
        {who:"priya", say:"Tell him who gets the last word on the food."}
      ],
      choices:[
        {label:"Give Priya the last word and a 5% raise", hint:"Priya gains morale and stops job hunting this year. Her hourly rate rises 5%.", does:{wage:{who:"priya", by:1.05}, settle:"priya", morale:{who:"priya", by:0.12}, remember:{who:"priya", what:"got the last word on food orders"}}, then:"She takes the phone. “Right. Let’s start with the bruised fruit.”"},
        {label:"Review every invoice together", hint:"A small morale gain for Priya. No raise or change to her job plans.", does:{morale:{who:"priya", by:0.04}}, then:"Priya puts two chairs side by side. “Bring the good calculator.”"}
      ]
    },
    {id:"empty-chair", at:"morning", when:{day:15, gone:"priya"}, until:15, title:"The chair",
      lines:[
        {who:null, say:"The supplier asks for Priya. You explain she’s gone. He asks who will check the delivery."},
        {who:null, say:"You open the staff page in your ledger. You know what everyone costs. You don’t know who can spot a bad box of fruit."}
      ]
    },
    {id:"witness", at:"service", when:{day:17, seated:"walter"}, until:22, title:"Fifteen minutes",
      lines:[
        {who:"walter", say:"I thought you were going to ask me to read a contract."},
        {who:"you", say:"You’ve got fifteen minutes for lunch. I’m trying to find out how much of it you get to spend eating."}
      ]
    },
    {id:"filter", at:"morning", when:{day:18,onMenu:"flat-white"}, until:18, title:"Exhibit A",
      lines:[
        {who:"omar", say:"You ever see a lawyer study for an exam? Three books open, one hand holding a cup."},
        {who:"you", say:"How do you turn the pages?"},
        {who:"omar", say:"That’s what the other hand’s for."}
      ]
    },
    {id:"name-on-box", at:"morning", when:{day:19}, until:19, title:"The second address", plays:"now",
      lines:[
        {who:"vince", say:"I’ve got another place. Corner unit. Same beautiful light. I’ll send the brochure."},
        {who:"you", say:"Send the hourly sales."},
        {who:"vince", say:"You used to be a lot more fun."},
        {who:"nadia", say:"You can get another lease or takeover for fifteen percent less than most buyers. You still have to run both kitchens."}
      ]
    },
    {id:"pitch", at:"morning", when:{day:20}, until:20, title:"A room full of buyers", plays:"now",
      lines:[
        {who:null, say:"Vince invites you to speak at a breakfast for local business owners. The invitation calls you “the first of many locations.” You take a pen to the word “many.”"},
        {who:"you", say:"What do I tell a room full of people who might eat here?"}
      ],
      choices:[
        {label:"Buy a tasting table and introduce the restaurant", hint:"About 190 people hear about the restaurant.", cost:260, does:{word:190}, then:"You cross out the whole line and write the address in large, legible letters."},
        {label:"Invite the team to speak", hint:"The team gains morale and about 65 people hear about you.", does:{morale:{who:"everyone", by:0.08}, word:65}, then:"You send one question ahead. “What do you wish an owner knew on day one?”"},
        {label:"Decline and send the question to your own crew", hint:"Spend nothing. The team gains a little morale.", does:{morale:{who:"everyone", by:0.04}}, then:"You leave a stack of blank cards beside the time sheets."}
      ]
    },
    {id:"pay-slip", at:"morning", when:{day:21, chose:["priya-asks",0]}, until:21, title:"In the margin",
      shots:[{from:{person:"priya", off:[1.75,0.25,-0.1]}, look:{person:"priya", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"priya", say:"I kept that first page of the books you showed me. Right there in the margin, my raise."},
        {who:"you", say:"Still checking the arithmetic?"},
        {who:"priya", say:"No. I like seeing my handwriting on the same page as yours."}
      ]
    },
    {id:"second-chair", at:"morning", when:{day:21, chose:["priya-asks",1]}, until:21, title:"A second opinion",
      shots:[{from:{person:"priya", off:[1.75,0.25,-0.1]}, look:{person:"priya", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"priya", say:"The first time you showed me the books, I thought you were going to ask me to take a pay cut."},
        {who:"you", say:"You pulled up a chair for me."},
        {who:"priya", say:"You looked like you needed it."}
      ]
    },
    {id:"checks", at:"morning", when:{day:21, chose:["priya-asks",2]}, until:21, title:"A signature",
      shots:[{from:{person:"priya", off:[1.75,0.25,-0.1]}, look:{person:"priya", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"priya", say:"Remember when I asked what you did here and you said you signed the checks?"},
        {who:"you", say:"Yeah."},
        {who:"priya", say:"I’ve got one for you. Read both sides first."}
      ]
    },
    {id:"fruit", at:"morning", when:{day:22, chose:["head-cook",0]}, until:22, title:"A credit slip",
      shots:[{from:{person:"priya", off:[1.75,0.25,-0.1]}, look:{person:"priya", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"priya", say:"First credit for bruised fruit. You want to frame it?"},
        {who:"you", say:"How much?"},
        {who:"priya", say:"Four dollars. The frame would cost nine."}
      ]
    },
    {id:"chairs", at:"morning", when:{day:22, chose:["head-cook",1]}, until:22, title:"Two chairs",
      shots:[{from:{person:"priya", off:[1.75,0.25,-0.1]}, look:{person:"priya", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"priya", say:"You added the same line twice."},
        {who:"you", say:"You sure?"},
        {who:"priya", say:"You can check. I brought the good calculator."}
      ]
    },
    {id:"tasting", at:"morning", when:{day:24, chose:["pitch",0]}, until:25, title:"The only question",
      lines:[
        {who:null, say:"After your tasting, a buyer holds out a card. You get halfway through your speech about expansion before she interrupts."},
        {who:null, say:"“Can I bring my dad here for lunch?”"},
        {who:"you", say:"Here’s my number. Call me and we’ll check the hours together."}
      ]
    },
    {id:"mic", at:"morning", when:{day:24, chose:["pitch",1]}, until:25, title:"The first answer",
      lines:[
        {who:null, say:"A recording arrives from the breakfast. “What do you wish an owner knew on day one?” A long pause. Then a voice from the back. “Our names.”"},
        {who:null, say:"You rewind to the pause."}
      ]
    },
    {id:"cards", at:"morning", when:{day:24, chose:["pitch",2]}, until:25, title:"The first answer",
      lines:[
        {who:null, say:"You find a single card on the stack. In your own handwriting, “How long can we keep this up?”"},
        {who:null, say:"You turn it over. There’s room for a second question. “Who should I ask?”"}
      ]
    },
    {id:"kit-reference", at:"morning", when:{day:26, chose:["six-wages",0]}, until:26, title:"A reference",
      lines:[
        {who:null, say:"A manager calls about Kit. “Would you hire this person again?”"},
        {who:"you", say:"I’d check how much work I had first. Then yes. Absolutely."}
      ]
    },
    {id:"kit-reference-in", at:"morning", when:{day:26, chose:["six-wages",1]}, until:26, title:"A reference",
      shots:[{from:{person:"kit", off:[1.75,0.25,-0.1]}, look:{person:"kit", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"kit", say:"I moved the tongs. Nobody’s asked where they are for three days."},
        {who:"you", say:"Put that on your page."},
        {who:"kit", say:"Already did."}
      ]
    },
    {id:"offer", at:"morning", when:{day:28}, until:28, title:"The last photograph",
      lines:[
        {who:null, say:"Vince finally sends a photograph of the second place. There’s a ring of keys on the counter. You zoom in and count them."},
        {who:"you", say:"Twelve."}
      ]
    },
    {id:"month-owner-low", at:"closed", when:{day:29,lostMoney:true}, until:30, title:"The counteroffer", plays:"now",
      lines:[
        {who:"vince", say:"I can still take the place off your hands. Tell me what you need."},
        {who:"you", say:"The sales figures for your best month. By hour. Leave the keys out of it."},
        {who:null, say:"You call Nadia. She picks up on the first ring."},
        {who:"you", say:"We’re below the opening balance. Can you come over before service? I want to show you where the money went."}
      ]
    },
    {id:"month-owner-high", at:"closed", when:{day:29,madeMoney:true}, until:30, title:"The counteroffer", plays:"now",
      lines:[
        {who:"vince", say:"What would you take for {restaurant}? Give me a number."},
        {who:"you", say:"Fifteen minutes."},
        {who:"vince", say:"What?"},
        {who:"you", say:"Come for lunch. I want you to see how much we can do in fifteen minutes."},
        {who:null, say:"You call Nadia. “Cash is at least where it started. And this is a social call. Are you free for lunch?”"}
      ]
    }

);
