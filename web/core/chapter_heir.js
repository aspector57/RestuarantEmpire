// The Heir, week one. Days start at zero. Only the arrival interrupts play.
// The other conversations can wait. The last page works without the original staff.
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
      id:'firstWeek',at:'closed',when:{day:6},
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
