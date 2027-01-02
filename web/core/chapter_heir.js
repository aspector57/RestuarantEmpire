// The Heir · The bottom copy
CHAPTERS.heir = {
  cast: {
    sal: { as:'staff', name:'Sal Moretti', about:'Head cook for nineteen years. Keeps the books out of the kitchen.' }
  },
  beats: [
    {
      id:'keys', at:'morning', when:{day:0}, plays:'now',
      shots:[
        {from:{person:'sal',off:[1.75,.25,-.1]},to:{person:'sal',off:[1.5,.2,-.2]},look:{person:'sal',off:[0,-.24,0]},fov:42,seconds:7}
      ],
      lines:[
        {who:null,say:'Aunt Rosalba left you the restaurant. Her lawyer handed you a brass key and a thick envelope. The envelope is still in the car.'},
        {who:'sal',say:'Lift the door a little, {player}. There you go.'},
        {who:'you',say:'Sal! I thought she got that fixed.'},
        {who:'sal',say:'She did. Twice.'},
        {who:'dolores',say:'Dolores. I run the floor. Last time I saw you, you were under table six with a box of crayons.'},
        {who:'pete',say:'I’m Pete. I wait tables with Dolores. We still find the occasional crayon.'},
        {who:'nico',say:'I’m Nico. I cook with Sal. He’s letting me do the bread today.'},
        {who:'sal',say:'I said we’d see.'},
        {who:null,say:'Sal hands you your aunt’s apron. There’s a pencil in the pocket, sharpened at both ends.'},
        {who:'sal',say:'We’ve been losing money. I can get us through dinner. Where do you want to start?'}
      ],
      choices:[
        {label:'Walk me through a night, Sal.',hint:'Sal gets a small morale boost. No cost.',does:{morale:{who:'sal',by:0.05}},then:'“Stand here by the pass. Every plate in the room comes by this spot.”'},
        {label:'I’ll take the floor. You run the kitchen.',hint:'Sal gets the same morale boost. No cost.',does:{morale:{who:'sal',by:0.05}},then:'“Good. If I ring twice, something’s getting cold.”'}
      ]
    },
    {
      id:'carbon',at:'closed',when:{day:0},
      lines:[
        {who:null,say:'Under the register is a stack of old guest checks. One has a crooked drawing of a waitress carrying six plates.'},
        {who:'you',say:'I drew that. She used to give me the bottom copy to keep me busy.'},
        {who:null,say:'On the back, in your aunt’s handwriting, is a single line. “First night we paid everybody, including me.”'}
      ]
    },
    {
      id:'pencil',at:'morning',when:{day:1},
      lines:[
        {who:'sal',say:'See that little dot next to a price? That’s where she meant to go back and check what the ingredients cost.'},
        {who:'you',say:'There’s a dot next to almost everything.'},
        {who:'sal',say:'Yeah. Start with the dish you sell the most.'}
      ]
    },
    {
      id:'waiting',at:'service',when:{walkoutsTonight:3},
      lines:[
        {who:null,say:'Another party leaves. Someone has folded a menu lengthwise and wedged it between the salt and pepper.'},
        {who:'you',say:'Where did we lose the time? I’d better check the tables before I put another person on payroll.'}
      ]
    },
    {
      id:'tuesday',at:'morning',when:{day:3},
      lines:[
        {who:'sal',say:'A woman called to ask if we’d still do the little plate on Tuesdays.'},
        {who:'you',say:'What’s the little plate?'},
        {who:'sal',say:'Whatever she orders, on two plates. She and her sister like to try each other’s dinner.'},
        {who:'you',say:'Next time she calls, tell her yes.'}
      ]
    },
    {
      id:'door',at:'morning',when:{day:5},
      lines:[
        {who:null,say:'You catch yourself lifting the door before you turn the key.'},
        {who:'you',say:'That was quick.'}
      ]
    },
    {
      id:'firstWeek',at:'closed',plays:'now',when:{day:6},
      shots:[{from:'pass',look:'door',seconds:5}],
      lines:[
        {who:null,say:'You finally open the envelope. The lease for {restaurant}, a receipt for two door repairs, and a blank guest check.'},
        {who:null,say:'At the top, in purple ink, your aunt wrote “What would you change first?”'},
        {who:'you',say:'How much room do I get?'},
        {who:null,say:'You turn it over. She’s left you the whole back.'}
      ]
    }
  ],
  aims:[]
};

// Weeks two to four. Days are zero-based. Closing checks run after the day advances.
CHAPTERS.heir.beats.push(
    {id:"drawer", at:"morning", when:{day:7}, until:7, title:"The bottom drawer", plays:"now",
      lines:[
        {who:null, say:"The bottom drawer sticks. You pull hard enough to spill a hundred guest checks across the floor. On every one, a drawing in crayon."},
        {who:"bea", say:"Rosalba used to bring a handful over at tax time. I’d have to tell her again that a picture of a horse isn’t a receipt."},
        {who:"you", say:"That’s a greyhound. He belonged to the butcher."}
      ]
    },
    {id:"habit", at:"morning", when:{day:8}, until:8, title:"An extra chance",
      lines:[
        {who:"dolores", say:"You know how long it took me to get people here to try a new place? Two years. Now they hear whose kid you are and come right back to give you another shot."},
        {who:"you", say:"What do I do with the second shot?"},
        {who:"dolores", say:"Remember what went wrong the first time."}
      ]
    },
    {id:"rice-back", at:"morning", when:{day:9, chose:["risotto",0]}, until:9, title:"A letter from Grace",
      lines:[
        {who:null, say:"A note arrives on lined paper. “I heard about the risotto. For the record, I liked it because we could get a whole conversation in while we waited. Grace.”"},
        {who:"you", say:"Sixteen minutes. I’d been counting them the other way."}
      ]
    },
    {id:"hat", at:"morning", when:{day:9, here:"okafor"}, until:10, title:"A very tall hat",
      lines:[
        {who:"okafor", say:"I found my portrait. You got the hat right. You left off my ears."},
        {who:"you", say:"I still can’t do ears."},
        {who:"okafor", say:"Then I’ll wear my hair down. Where’s your pencil?"}
      ]
    },
    {id:"window", at:"morning", when:{day:10}, until:10, title:"Room in the window", plays:"now",
      lines:[
        {who:null, say:"Amara from the library wants to borrow the drawings for a neighborhood exhibit. The print shop can make copies. Or you can take the originals over in a shoebox."},
        {who:"you", say:"I’d have to let people see what I did to their noses."}
      ],
      choices:[
        {label:"Print a neighborhood map with the drawings", hint:"About 140 people hear about the restaurant.", cost:180, does:{word:140}, then:"The printer calls. “Is the butcher’s dog meant to be bigger than the butcher?”"},
        {label:"Lend the originals and invite the team to sign the labels", hint:"The team gets a small morale boost.", does:{morale:{who:"everyone", by:0.05}}, then:"Under “Artist unknown,” someone pencils in your full name."}
      ]
    },
    {id:"ten-percent", at:"morning", when:{day:11, chose:["nico-offer",0]}, until:11, title:"Payday",
      shots:[{from:{person:"nico", off:[1.75,0.25,-0.1]}, look:{person:"nico", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"nico", say:"I told my mother you matched the station. She made me promise to put the extra ten percent away."},
        {who:"you", say:"And?"},
        {who:"nico", say:"I bought a bread knife. Don’t tell her."}
      ]
    },
    {id:"stockpot", at:"morning", when:{day:12, chose:["nico-offer",1]}, until:12, title:"A spoon for Sal",
      shots:[{from:{person:"nico", off:[1.75,0.25,-0.1]}, look:{person:"nico", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"nico", say:"I did the stock like we talked about. Sal went back for another spoonful."},
        {who:"sal", say:"First one was hot."},
        {who:"nico", say:"He blew on the third."}
      ]
    },
    {id:"ledger-low", at:"closed", when:{day:13,lostMoney:true}, until:14, title:"Two columns", plays:"now",
      lines:[
        {who:"bea", say:"There’s less cash than you started with. Put a check next to something you can afford to keep doing for your regulars."},
        {who:"you", say:"Splitting dinner onto two plates."},
        {who:"bea", say:"There. Now tell me which dish pays for the person washing both."}
      ]
    },
    {id:"ledger-high", at:"closed", when:{day:13,madeMoney:true}, until:14, title:"Two columns", plays:"now",
      lines:[
        {who:"bea", say:"You’ve held on to your starting cash. Rosalba would have asked what you’re saving up for."},
        {who:"you", say:"I’d like to pay somebody to fix the door."},
        {who:"bea", say:"Get a warranty."}
      ]
    },
    {id:"ink", at:"morning", when:{day:14, chose:["window",0]}, until:15, title:"A landmark",
      lines:[
        {who:null, say:"A map comes back from the library. Someone has drawn a dotted line from the bus stop straight to your door. In purple ink, “Six minutes if you hurry.”"}
      ]
    },
    {id:"label", at:"morning", when:{day:14, chose:["window",1]}, until:15, title:"The caption",
      lines:[
        {who:null, say:"The library sends a photo of the display. Under your full name, a visitor has added “usually sat under table six.”"}
      ]
    },
    {id:"bread", at:"morning", when:{day:15, here:"nico"}, until:17, title:"The first slice",
      shots:[{from:{person:"nico", off:[1.75,0.25,-0.1]}, look:{person:"nico", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"nico", say:"I want to bring a loaf to the library. I’ve been practicing that braid Rosalba did. Mine comes out a little crooked."},
        {who:"you", say:"Hers did too. She always put that end in the basket first."}
      ],
      choices:[
        {label:"Send it with Nico’s name on the bag", hint:"Nico gains morale and stops job hunting this year.", does:{settle:"nico", morale:{who:"nico", by:0.1}, remember:{who:"nico", what:"signed his first loaf for the library"}}, then:"He signs just “Nico.” Then he adds his last name, very carefully."},
        {label:"Send a batch from the whole kitchen", hint:"About 100 people hear about you. The team gains morale.", cost:95, does:{word:100, morale:{who:"everyone", by:0.04}}, then:"You tie the bags. Nico unties the first three and shows you how."}
      ]
    },
    {id:"bread-gone", at:"morning", when:{day:15, gone:"nico"}, until:15, title:"Forwarding address",
      lines:[
        {who:null, say:"The library asks who made the braided loaf in an old kitchen photo. You find Nico’s number on the rota and send him the picture."},
        {who:null, say:"A reply comes back. “That one’s Rosalba’s. Look at the crooked end.”"}
      ]
    },
    {id:"seat", at:"service", when:{day:17, seated:"okafor"}, until:20, title:"The other chair",
      lines:[
        {who:"okafor", say:"See this chair? Rosalba used to sit here for thirty seconds at a time. Took us all of dinner to finish a story."},
        {who:"you", say:"I’ve got thirty seconds."}
      ]
    },
    {id:"sal-day", at:"morning", when:{day:18}, until:19, title:"The red pencil",
      shots:[{from:{person:"sal", off:[1.75,0.25,-0.1]}, look:{person:"sal", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:"sal", say:"Rosalba’s first change was getting rid of my soup. I didn’t speak to her for a week."},
        {who:"you", say:"What was wrong with it?"},
        {who:"sal", say:"Nothing. I sold two bowls a week. Both to her."}
      ]
    },
    {id:"portrait", at:"morning", when:{day:20}, until:20, title:"A blank space", plays:"now",
      lines:[
        {who:null, say:"The library wants one more picture. “What does the restaurant look like now?” You put a clean check on the counter. For the first time in years, you draw the room."},
        {who:"you", say:"Who goes in the middle?"}
      ],
      choices:[
        {label:"Draw the team passing plates", hint:"Everyone on staff gains morale.", does:{morale:{who:"everyone", by:0.09}}, then:"You run out of room for elbows. It looks exactly like a rush."},
        {label:"Draw Grace with her enormous hat", hint:"Grace gains loyalty. About 60 people hear about you.", does:{loyalty:{who:"okafor", by:0.12}, word:60}, then:"The brim reaches all the way into the kitchen."}
      ]
    },
    {id:"signature", at:"morning", when:{day:22, chose:["bread",0]}, until:22, title:"A request in writing",
      shots:[{from:{person:"nico", off:[1.75,0.25,-0.1]}, look:{person:"nico", off:[0,-0.24,0]}, seconds:3}],
      lines:[
        {who:null, say:"A slip of paper comes back in a bread bag. “Please ask Nico Farrow if he teaches.”"},
        {who:"you", say:"Do you?"},
        {who:"nico", say:"I could show somebody the braid."}
      ]
    },
    {id:"bags", at:"morning", when:{day:22, chose:["bread",1]}, until:22, title:"Knots",
      lines:[
        {who:null, say:"At the library a little girl is teaching her father how to tie a bread bag. He’s on his fourth try."},
        {who:"you", say:"Took me three."}
      ]
    },
    {id:"changed-sign", at:"morning", when:{day:23, changed:"name"}, until:23, title:"Fresh paint",
      lines:[
        {who:null, say:"The library calls to check the spelling of {restaurant}. You say it twice. The second time you don’t start with “It used to be.”"}
      ]
    },
    {id:"same-sign", at:"morning", when:{day:23, same:"name"}, until:23, title:"The name on the door",
      lines:[
        {who:null, say:"Someone asks if there’s still a Rosalba here. For once you have an answer ready."},
        {who:"you", say:"There’s a picture of her by the register. What would you like to know?"}
      ]
    },
    {id:"credit", at:"morning", when:{day:25, chose:["portrait",0]}, until:26, title:"A correction",
      lines:[
        {who:null, say:"Bea sends a photograph of your new drawing. Every elbow has somebody’s initials beside it."},
        {who:"bea", say:"I’m claiming that hand reaching for the check."}
      ]
    },
    {id:"ears", at:"morning", when:{day:25, chose:["portrait",1]}, until:26, title:"A correction",
      lines:[
        {who:null, say:"A letter arrives from Grace. “Thank you for the hat. I’m delighted to have both ears.” There’s a gold star next to your name."}
      ]
    },
    {id:"hinge", at:"morning", when:{day:27}, until:28, title:"The estimate",
      lines:[
        {who:null, say:"The carpenter lifts the door, closes it, opens it again."},
        {who:"you", say:"Can you fix it?"},
        {who:null, say:"“Sure. But the next person who lifts it like that will pull it right off the hinge.”"}
      ]
    },
    {id:"month-heir-low", at:"closed", when:{day:29,lostMoney:true}, until:30, title:"The top copy", plays:"now",
      lines:[
        {who:"bea", say:"You’re down on the month. I’ll be over in the morning. Bring the menu and a pencil."},
        {who:null, say:"You turn over a guest check. “What would you change first?”"},
        {who:"you", say:"I’d ask for help sooner."},
        {who:null, say:"You write “Breakfast with Bea” on the top copy. On the bottom you draw two cups and a stack of menus. You keep the bottom copy."}
      ]
    },
    {id:"month-heir-high", at:"closed", when:{day:29,madeMoney:true}, until:30, title:"The top copy", plays:"now",
      lines:[
        {who:"bea", say:"You’ve got at least as much cash as you started with. What would you change first, {player}?"},
        {who:"you", say:"I’d give the kid the top copy."},
        {who:null, say:"You draw the restaurant on a fresh guest check. In the window, just tall enough to see over the sill, is a child holding a pencil."},
        {who:null, say:"You sign it, tear off the top copy and tuck it into Rosalba’s envelope."}
      ]
    }
);
