// The Chef · In somebody else’s hand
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
        { who:null,    say:"Two rolls of knives on the pass. Yours, and the gray one Ilse never let you touch. A key falls out of the cloth." },
        { who:"tomas", say:"That’s yours. I tried it on the front door before you got here." },
        { who:"you",   say:"Did Ilse say anything else, Tomas?" },
        { who:"tomas", say:"“Tell {player} the blue towel is for glass.” Nineteen years between us and that’s the whole speech." },
        { who:"tomas", say:"I’ll show you where I keep the tickets. Pick a spot where you can see the door. You’ll have time to count the people who walk past." }
      ],
      choices:[
        { label:"Call the orders with me, Tomas.", hint:"Tomas's morale goes up a little. No cost.", does:{ morale:{ who:"tomas", by:0.06 } }, then:"Tomas slides the rail six inches to the left. Now you can both reach it." },
        { label:"Bring me a spoon for every pan.", hint:"Everyone on staff gains a little morale.", does:{ morale:{ who:"everyone", by:0.03 } }, then:"Wren brings a dozen spoons. “Can I taste after you?”" }
      ] },
    { id:"ilse-eats", at:"service", when:{ seated:"ilse" }, plays:"now", until:6,
      shots:[ { from:"room", look:{ guest:"ilse" }, fov:32, seconds:6 } ],
      lines:[
        { who:"celeste", say:"By the wall. She booked as Mrs. Smith. Asked if we still fold the napkins wrong." },
        { who:"ilse",    say:"I can see you looking, Chef. Send me something while it’s hot." }
      ] },
    { id:"the-order", at:"morning", when:{ day:1, same:"supplier" }, plays:"waits", title:"The bill for the food", until:12,
      lines:[
        { who:"wren",    say:"I’m Wren. I check the deliveries. Can you look at this? For every dollar a guest spends, we send the supplier about fifty cents." },
        { who:"celeste", say:"Celeste. I run the floor. I can tell you the name of the farmer who grew every carrot in that box. At that price I ought to know his children." }
      ],
      choices:[
        { label:"Order from Valley Produce", hint:"Food costs about a third less, and is not quite as good. Ilse's supplier only takes back a restaurant with a strong name.", does:{ supplier:"valley-produce" }, then:"Wren draws the new driver a map. “If you hit the club, you’ve gone too far.”" },
        { label:"Keep the supplier and raise prices 15%", hint:"All menu prices rise 15%. Some guests may balk.", does:{ prices:1.15 }, then:"Celeste rehearses the new prices on the empty dining room." },
        { label:"Sign for today’s order", hint:"Nothing changes. Both can be changed later, on the Supplies and Menu pages.", then:"Wren puts the invoice on your hook. It takes two tries to get it through the stack." }
      ] },
    { id:"the-rent", at:"morning", when:{ day:2 }, plays:"now", title:"Dana calls about the rent",
      lines:[
        { who:"dana", say:"It’s Dana. I keep the books. I found a pay envelope in Ilse’s desk with your name on it. Nineteen dollars and a bus ticket." },
        { who:"dana", say:"Your first shift, she says. These days the rent alone is $7,200 every thirty days. Check what’s left after you pay for food." },
        { who:"dana", say:"There’s a stack of envelopes with her name on them too. The last few are empty." }
      ] },
    { id:"lunch", at:"morning", when:{ day:3, same:"hours" }, plays:"waits", title:"Who is out at noon", until:14,
      lines:[
        { who:"hugo",    say:"Hugo, lunch shift. I can tell you the names of both dogs that go by at noon. Want to hear them?" },
        { who:"celeste", say:"We used to turn every table before the matinee. They took the seats out of that theater three years ago." }
      ],
      choices:[
        { label:"Serve dinner only", hint:"Dinner only. Fewer hours to pay for, and fewer people fed.", does:{ hours:"Dinner only" }, then:"Hugo takes his lunch apron home. “Mabel and Roy. In case you wondered.”" },
        { label:"Keep the lunch shift", hint:"Nothing changes. You can change the hours any time, on the Service page.", then:"A terrier stops at the glass. Hugo gives a little salute." }
      ] },
    { id:"tomas", at:"morning", when:{ day:4, here:"tomas" }, plays:"waits", title:"Tomas would like a minute", until:14,
      lines:[
        { who:"tomas", say:"My daughter made a sign at school. “Reyes.” Gold paint on a piece of wood. She thought I was getting the place." },
        { who:"you",   say:"I thought you were getting it too." },
        { who:"tomas", say:"It’s still on the kitchen table at home. What do I tell her when I get back tonight?" }
      ],
      choices:[
        { label:"Raise Tomas’s pay 15%", hint:"15% more every hour. Tomas stops looking this year.", does:{ wage:{ who:"tomas", by:1.15 }, settle:"tomas", morale:{ who:"tomas", by:0.15 }, remember:{ who:"tomas", what:"was passed over for the restaurant, and given a raise" } }, then:"“I can tell her that.” He folds the new pay slip into a very small square." },
        { label:"Feature Tomas’s sea bass", hint:"Servers recommend it. Tomas is pleased, but may still listen to other offers.", does:{ feature:"sea-bass", morale:{ who:"tomas", by:0.15 }, remember:{ who:"tomas", what:"his sea bass went to the top of the menu" } }, then:"Tomas borrows the menu for the walk home." },
        { label:"I can’t make a promise yet.", hint:"Honest, and free. Tomas will be looking.", does:{ restless:"tomas", morale:{ who:"tomas", by:-0.10 } }, then:"“Then I’d better take a few calls.” He hangs his towel on the hook." }
      ] },
    { id:"notebook", at:"morning", when:{ day:5 }, plays:"waits", title:"The dish you never finished", until:20,
      lines:[
        { who:null,  say:"Your old school notebook is wedged under the short leg of the desk. Two pages have the same verdict in Ilse’s red pencil. “Nearly.”" },
        { who:"you", say:"I was nineteen. I’m going to need something else to hold the desk up." }
      ],
      choices:[
        { label:"Finish the risotto", hint:"At no cost, the risotto is better from tonight, and people will pay more for it.", does:{ develop:{ dish:"truffle-risotto", by:3000 } }, then:"One ladle less stock. A minute under a lid. You write down the minute." },
        { label:"Finish the sea bass", hint:"At no cost, the sea bass is better from tonight, and people will pay more for it.", does:{ develop:{ dish:"sea-bass", by:3000 } }, then:"You can hear when the skin lets go of the pan. You write “listen” beside the drawing." }
      ] },
    { id:"across-the-street", at:"morning", when:{ day:6, here:"frankie" }, plays:"waits", title:"An idea from across the street", until:20,
      lines:[
        { who:"frankie", say:"I’m Frankie. I run the club opposite. Four hundred people walk past your window on a good night. My doorman thought you were a private dining club." },
        { who:"frankie", say:"Give my crew supper once. All night long people ask them where to eat." }
      ],
      choices:[
        { label:"Feed Frankie’s crew", hint:"$350 of food. About 200 more people hear of you.", cost:350, does:{ word:200, loyalty:{ who:"frankie", by:0.08 } }, then:"The doorman asks for two menus. One for each pocket." },
        { label:"Pass on the supper", hint:"No expense. Frankie loses a little loyalty.", does:{ loyalty:{ who:"frankie", by:-0.05 } }, then:"“Fair enough. I’ll tell him the place is open to the public.”" }
      ] },
    { id:"chef-week", at:"closed", plays:"now", when:{ day:6 },
      shots:[ { from:"pass", look:"room", seconds:5 } ],
      lines:[
        { who:null,  say:"As you hang up the last pan, Ilse calls. You can hear the quiz show she watches with the sound turned all the way up." },
        { who:"ilse", say:"Did you find your book?" },
        { who:"you", say:"You wrote “nearly” on everything." },
        { who:"ilse", say:"Turn it sideways. I wrote the rest in the margin." }
      ] }
  ],
  // In place of the shared one: here it is the first problem, not a later one.
  aims:[
    { id:"name", about:"marketing", title:"Tell people you are here", body:"The food is good and almost nobody passing knows it. Advertising brings people who have never heard of you. Only promise what the kitchen can keep.", where:"menu",
      when:{ nights:3, knownUnder:60, cashOver:2500 }, done:{ advertising:true } }
  ]
};

// Weeks two to four. Days are zero-based. Closing checks run after the day advances.
CHAPTERS.chef.beats.push(
    {id:"margin", at:"morning", when:{day:7}, until:7, title:"The rest of the sentence", plays:"now",
      lines:[
        {who:null, say:"Turned sideways, the cramped red writing is perfectly clear. “Nearly ready to teach this. Give somebody the book and keep your hands in your pockets.”"},
        {who:"you", say:"I remember that lesson. She had to sew my pockets shut."}
      ]
    },
    {id:"crates", at:"morning", when:{day:8, chose:["the-order",0]}, until:8, title:"Two carrots",
      shots:[{from:{person:"wren", off:[1.75,0.25,-0.1]}, look:{person:"wren", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"wren", say:"I tried the new carrots raw. They’re a bit woody at the fat end."},
        {who:"you", say:"And cooked?"},
        {who:"wren", say:"I knew you’d ask. Here. I cut the ends smaller so they’d finish together."}
      ]
    },
    {id:"price-test", at:"morning", when:{day:8, chose:["the-order",1]}, until:8, title:"Worth the price",
      lines:[
        {who:"celeste", say:"A man asked me what makes a carrot worth that much. I told him about the farmer."},
        {who:"you", say:"Did it help?"},
        {who:"celeste", say:"He wants to meet the farmer."}
      ]
    },
    {id:"wren-test", at:"morning", when:{day:9}, until:9, title:"The second spoon",
      shots:[{from:{person:"wren", off:[1.75,0.25,-0.1]}, look:{person:"wren", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"wren", say:"I made the same sauce twice. Try this one first."},
        {who:"you", say:"Sharper. What changed?"},
        {who:"wren", say:"The spoon. First one was warm."},
        {who:null, say:"You reach for a third spoon. Wren has it ready."}
      ]
    },
    {id:"class", at:"morning", when:{day:10}, until:10, title:"Before the doors open", plays:"now",
      lines:[
        {who:null, say:"An envelope arrives from the culinary school. They’re collecting one handwritten lesson from every kitchen on the street. Yours is due at the end of the month."},
        {who:"you", say:"One page. Enough room for a single mistake and how to fix it."}
      ],
      choices:[
        {label:"Test the lesson together over a staff meal", hint:"Everyone gains morale. The school hears about the kitchen from the team.", cost:120, does:{morale:{who:"everyone", by:0.1}, word:40}, then:"At the top of the page you write “Things I’ve sent back.” By the bottom you’re laughing."},
        {label:"Use the last blank page in your notebook", hint:"Spend nothing. The team gets a small morale boost.", does:{morale:{who:"everyone", by:0.03}}, then:"You pass the book around. The first comment appears in the margin. “How hot is hot?”"}
      ]
    },
    {id:"reyes-pay", at:"morning", when:{day:11, chose:["tomas",0]}, until:11, title:"A new sign",
      shots:[{from:{person:"tomas", off:[1.75,0.25,-0.1]}, look:{person:"tomas", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"tomas", say:"My daughter took the raise as evidence that I could afford a bigger sign. We’re negotiating over glitter."}
      ]
    },
    {id:"reyes-bass", at:"morning", when:{day:11, chose:["tomas",1]}, until:11, title:"Proof",
      shots:[{from:{person:"tomas", off:[1.75,0.25,-0.1]}, look:{person:"tomas", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"tomas", say:"My daughter brought that menu to school for show and tell. I had to explain to the teacher why a fish was in her book bag."}
      ]
    },
    {id:"reyes-call", at:"morning", when:{day:11, chose:["tomas",2]}, until:11, title:"An hour off",
      shots:[{from:{person:"tomas", off:[1.75,0.25,-0.1]}, look:{person:"tomas", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"tomas", say:"I took one of those calls. They asked what I’d learned here."},
        {who:"you", say:"What did you say?"},
        {who:"tomas", say:"I said I could do the job of the person who got the job."}
      ]
    },
    {id:"rice-minute", at:"morning", when:{day:12, chose:["notebook",0]}, until:12, title:"A minute",
      lines:[
        {who:null, say:"You time a minute with the lid on. Long enough to wash the ladle. Long enough to be absolutely certain you’ve ruined it. You put that in the lesson."}
      ]
    },
    {id:"fish-sound", at:"morning", when:{day:12, chose:["notebook",1]}, until:12, title:"A sound",
      lines:[
        {who:null, say:"“Listen” means very little on paper. You try to spell the noise a hot pan makes when the skin comes free. It takes half a page."}
      ]
    },
    {id:"school-low", at:"closed", when:{day:13,lostMoney:true}, until:14, title:"The cost of a lesson", plays:"now",
      lines:[
        {who:"dana", say:"We’ve dipped below the opening balance. What would it cost to cook that school lesson thirty times?"},
        {who:"you", say:"Thirty portions of ingredients."},
        {who:"dana", say:"And how many hours of somebody’s life? Put those on the page too."}
      ]
    },
    {id:"school-high", at:"closed", when:{day:13,madeMoney:true}, until:14, title:"The cost of a lesson", plays:"now",
      lines:[
        {who:"dana", say:"We’re at or above the opening balance. Can I put a line in your lesson?"},
        {who:"you", say:"Go on."},
        {who:"dana", say:"“Pay the person who teaches it.” I’ll send you a clean envelope."}
      ]
    },
    {id:"lesson-lead", at:"morning", when:{day:15, here:"wren"}, until:16, title:"Hands in pockets",
      shots:[{from:{person:"wren", off:[1.75,0.25,-0.1]}, look:{person:"wren", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"wren", say:"Let me teach you something. Stand there. Hands in your pockets."},
        {who:null, say:"You get through four seconds before reaching for the pan."},
        {who:"wren", say:"Chef. Pockets."}
      ],
      choices:[
        {label:"Let Wren finish the demonstration", hint:"Wren gains confidence and stops looking for work this year.", does:{settle:"wren", morale:{who:"wren", by:0.12}, remember:{who:"wren", what:"taught the chef a lesson in patience"}}, then:"Wren waits for you to ask for a second taste. You do."},
        {label:"Take over and work on the sea bass", hint:"Free recipe development for the sea bass. Wren loses morale.", does:{develop:{dish:"sea-bass", by:3000}, morale:{who:"wren", by:-0.06}}, then:"The fish comes out beautifully. Wren has put the notebook away."}
      ]
    },
    {id:"lesson-alone", at:"morning", when:{day:15, gone:"wren"}, until:15, title:"Hands in pockets",
      lines:[
        {who:null, say:"Wren’s old prep list is still taped inside the cupboard. Every instruction starts with a verb. You cross out six adjectives on your page."}
      ]
    },
    {id:"fast", at:"morning", when:{day:17}, until:18, title:"Twice as fast",
      lines:[
        {who:"dana", say:"I checked the training records. People pick things up twice as fast working beside you. Even you."},
        {who:"you", say:"Ilse used to say the quickest way to learn a thing was to have somebody catch you doing it wrong."}
      ]
    },
    {id:"taste", at:"service", when:{day:18, seated:"ilse"}, until:24, title:"A clean plate",
      lines:[
        {who:"ilse", say:"I have a complaint."},
        {who:"you", say:"What happened?"},
        {who:"ilse", say:"I’ve been here ten minutes and nobody’s asked my permission to do anything. It’s wonderful."}
      ]
    },
    {id:"proofs", at:"morning", when:{day:19, chose:["class",0]}, until:19, title:"The proof",
      lines:[
        {who:null, say:"The school sends a proof. The editor has put “Chef {player}” above a whole column of mistakes from the staff meal."},
        {who:"you", say:"I’ll own the one about the salt."}
      ]
    },
    {id:"notes", at:"morning", when:{day:19, chose:["class",1]}, until:19, title:"Fine print",
      lines:[
        {who:null, say:"The school sends your page back neatly typeset. They’ve cut every question from the margin. You get a red pencil and put them back."}
      ]
    },
    {id:"byline", at:"morning", when:{day:20}, until:20, title:"One line for the author", plays:"now",
      lines:[
        {who:null, say:"The editor calls. “One line for the author, Chef. We go to print tonight.”"},
        {who:null, say:"You look at the handwriting. There are three different ways of making a seven on this page alone."}
      ],
      choices:[
        {label:"Credit the whole kitchen", hint:"The entire team gains morale. About 70 people hear of the restaurant.", does:{morale:{who:"everyone", by:0.1}, word:70}, then:"“That fits,” says the editor. “Just.”"},
        {label:"Sign your name and give a public demonstration", hint:"About 180 people hear of the restaurant. The team loses a little morale.", does:{word:180, morale:{who:"everyone", by:-0.04}}, then:"They ask for a photograph. You have to crop out the hand steadying the pan."}
      ]
    },
    {id:"spoons", at:"morning", when:{day:22, chose:["lesson-lead",0]}, until:22, title:"An empty hook",
      shots:[{from:{person:"wren", off:[1.75,0.25,-0.1]}, look:{person:"wren", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"wren", say:"I’ve got a new student. Keeps grabbing the pan before I’m done."},
        {who:"you", say:"Who?"},
        {who:"wren", say:"You. Same time tomorrow?"}
      ]
    },
    {id:"shut-book", at:"morning", when:{day:22, chose:["lesson-lead",1]}, until:22, title:"A closed notebook",
      shots:[{from:{person:"wren", off:[1.75,0.25,-0.1]}, look:{person:"wren", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"you", say:"I took the pan out of your hand. I’m sorry."},
        {who:"wren", say:"I had a question written down for you. I can’t remember it now."},
        {who:null, say:"You wait. Wren goes to get the book."}
      ]
    },
    {id:"sign", at:"morning", when:{day:24, here:"tomas"}, until:25, title:"Gold paint",
      shots:[{from:{person:"tomas", off:[1.75,0.25,-0.1]}, look:{person:"tomas", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"tomas", say:"My daughter wants to know what to do with her sign."},
        {who:"you", say:"I could use a teacher for the next lesson. Her father, if he’s interested."},
        {who:"tomas", say:"She’ll want to see it in writing."}
      ],
      choices:[
        {label:"Pay Tomas to teach the next lesson", hint:"Tomas gains morale and stops job hunting this year.", cost:240, does:{settle:"tomas", morale:{who:"tomas", by:0.12}}, then:"He writes “Reyes” on a card. Underneath, in smaller letters, “Bring a spoon.”"},
        {label:"Ask him to trade lessons with you", hint:"A small morale gain for Tomas. No change to his pay or job plans.", does:{morale:{who:"tomas", by:0.04}}, then:"“Fine. First lesson. How to tell somebody you wanted their job.”"}
      ]
    },
    {id:"sign-gone", at:"morning", when:{day:24, gone:"tomas"}, until:24, title:"Gold paint",
      lines:[
        {who:null, say:"A photo arrives from Tomas. A gold sign reading “Reyes” hangs above a stove in a small apartment. Two sets of hands are rolling pasta."},
        {who:"you", say:"Tell her to dust the board first."}
      ]
    },
    {id:"copies", at:"morning", when:{day:27, chose:["byline",0]}, until:28, title:"The contributor copies",
      lines:[
        {who:null, say:"A box arrives addressed to the kitchen. The school has sent a copy for every person on the rota. You write a name inside each cover. Yours goes on the last one."}
      ]
    },
    {id:"demo", at:"morning", when:{day:27, chose:["byline",1]}, until:28, title:"After the demonstration",
      lines:[
        {who:null, say:"The first question from the audience is about the photograph. “Whose hand is that on the edge?”"},
        {who:null, say:"You spend the next ten minutes telling them about the people outside the frame."}
      ]
    },
    {id:"month-chef-low", at:"closed", when:{day:29,lostMoney:true}, until:30, title:"A clean envelope", plays:"now",
      lines:[
        {who:"dana", say:"We’ve used some of the opening cash. Tomorrow, bring me a dish you love and the invoice for everything that goes into it."},
        {who:null, say:"A copy of the lesson comes back in Ilse’s gray knife roll. In the margin, in red, “What did it cost?”"},
        {who:"you", say:"I’m finding out tomorrow."},
        {who:null, say:"You leave the knife roll where a student can reach it."}
      ]
    },
    {id:"month-chef-high", at:"closed", when:{day:29,madeMoney:true}, until:30, title:"A clean envelope", plays:"now",
      lines:[
        {who:"dana", say:"The balance is at least where it started. I’ve put a fresh pay envelope on your desk."},
        {who:null, say:"Inside is your page, covered in red pencil. At the bottom Ilse has written, “I’ve tried it twice. Could you show me that last bit?”"},
        {who:null, say:"You write “Bring a spoon.” For once, you get to sign the note “Chef.”"}
      ]
    }
);
