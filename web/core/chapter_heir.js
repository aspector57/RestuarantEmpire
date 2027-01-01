// The Heir, week one. Days start at zero. Only the arrival interrupts play.
// The other conversations can wait. The last page works without the original staff.
CHAPTERS.heir = {
  cast: {
    sal: { as:'staff', name:'Sal Moretti', about:'Head cook for nineteen years. Keeps the books out of the kitchen.' }
  },
  beats: [
    {
      id:'keys', at:'morning', when:{day:0}, plays:'now',
      shots:[{from:'door',look:'room',seconds:5},{from:'room',look:'pass',seconds:4}],
      lines:[
        {who:null,say:'The lawyer handed you a brass key and a thick envelope. The key works. The envelope is still in the car.'},
        {who:'sal',say:'You still have to lift the door a little. There you go.'},
        {who:'you',say:'I thought my aunt got that fixed.'},
        {who:'sal',say:'She did. Twice.'},
        {who:null,say:'A strip of masking tape on the counter reads “{player} — supper in the fridge.” The ink has faded to purple.'},
        {who:'sal',say:'We’ve been losing money. I can get us through dinner, but I need to know who’s making the calls.'}
      ],
      choices:[
        {label:'Walk me through a night, Sal.',hint:'Sal gets a small morale boost. No cost.',does:{morale:{who:'sal',by:0.05}},then:'Sal unties an apron from the hook. “First thing you learn is which end of this goes up.”'},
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
        {who:null,say:'You finally open the envelope. The deed to {restaurant}, a receipt for two door repairs, and a blank guest check.'},
        {who:null,say:'At the top, in purple ink, your aunt wrote “What would you change first?”'},
        {who:'you',say:'How much room do I get?'},
        {who:null,say:'You turn it over. She’s left you the whole back.'}
      ]
    }
  ],
  // Leave objective completion to the career engine until its aim schema lands.
  aims:[]
};
