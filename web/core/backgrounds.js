/* WHO YOU WERE BEFORE -- the three ways into a career. Each is somebody with money, a hand in the kitchen and a
   restaurant that is already there. None of them closes any ambition (career.js). Load after difficulty.js.
   The restaurants themselves are in inherited.js; what people say is in chapter_*.js. No page code. */
"use strict";

/* edge: the advantage nobody else gets, for the whole career, in words for the menu. perks: the same thing in figures.
   Each works from the first night without being bought or switched on. What each is worth: tools/probe-edges.js.
     back    days between a guest's visits          warmth  how much a good evening wins somebody over
     leaves  how easily staff are tempted away      learn   how fast everybody improves
     develop what a dollar of work on a dish is worth     food  what suppliers charge     loan  what the bank charges */
const BACKGROUNDS = [
  { id:"heir", name:"The Heir", line:"The family restaurant is yours now.",
    strengths:["Regulars who have eaten here for years","Staff who stayed","A name the neighborhood knows"],
    limits:["Everything in the kitchen is old","A menu and prices nobody has looked at in years"],
    edge:{ name:"The family name", does:["Good evenings win guests over half again as fast, and they come back sooner","Your staff are half as likely to be tempted away"] },
    skill:0.50, fame:0.02, perks:{ warmth:1.5, back:0.85, leaves:0.5 } },
  { id:"chef", name:"The Chef", line:"The person who taught you to cook is handing you the keys.",
    strengths:["The best cook in the building is you","A cellar, and a kitchen that knows what good is"],
    limits:["Very little money","A dining room people have stopped coming to"],
    edge:{ name:"A born teacher", does:["Everybody in the building gets better twice as fast","Work on a dish goes half again as far"] },
    skill:0.85, fame:0.10, perks:{ learn:2, develop:1.5 } },
  { id:"entrepreneur", name:"The Entrepreneur", line:"You left a good job and put your savings into a restaurant that is losing money.",
    strengths:["The most money","Time to put things right before it runs out"],
    limits:["You can barely cook","Nobody in the building knows you"],
    edge:{ name:"A head for business", does:["Every supplier charges you 8% less","Another restaurant costs you 15% less, and the bank charges half the interest"] },
    skill:0.25, fame:0.05, perks:{ food:0.92, loan:0.5, deals:0.85 } }
];
const backgroundById = id => BACKGROUNDS.find(b => b.id === id) || null;
/* The background being played, or null in a sandbox game and in every save from before careers. */
const cameFrom = () => backgroundById(chosenChef);
const comesWith = what => { const b = cameFrom(); return (b && b.perks[what]) || 1; };
