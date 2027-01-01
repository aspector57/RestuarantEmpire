/* WHO YOU WERE BEFORE -- the three ways into a career. Each is somebody with money, a hand in the kitchen and a
   restaurant that is already there. None of them closes any ambition (career.js). Load after difficulty.js.
   The restaurants themselves are in inherited.js; what people say is in chapter_*.js. No page code. */
"use strict";

const BACKGROUNDS = [
  { id:"heir", name:"The Heir", line:"The family restaurant is yours now.",
    strengths:["Regulars who have eaten here for years","Staff who stayed","A name the neighborhood knows"],
    limits:["Everything in the kitchen is old","A menu and prices nobody has looked at in years"],
    skill:0.50, fame:0.02, perks:{ leaves:0.75 } },
  { id:"chef", name:"The Chef", line:"The person who taught you to cook is handing you the keys.",
    strengths:["The best cook in the building is you","Dishes are perfected faster"],
    limits:["Very little money","A dining room people have stopped coming to"],
    skill:0.85, fame:0.10, perks:{ develop:1.4 } },
  { id:"entrepreneur", name:"The Entrepreneur", line:"You left a good job and put your savings into a restaurant that is losing money.",
    strengths:["The most money","You negotiate: another restaurant costs you 15% less","The bank charges you half"],
    limits:["You can barely cook","Nobody in the building knows you"],
    skill:0.25, fame:0.05, perks:{ loan:0.5, deals:0.85 } }
];
const backgroundById = id => BACKGROUNDS.find(b => b.id === id) || null;
/* The background being played, or null in a sandbox game and in every save from before careers. */
const cameFrom = () => backgroundById(chosenChef);
const comesWith = what => { const b = cameFrom(); return (b && b.perks[what]) || 1; };
