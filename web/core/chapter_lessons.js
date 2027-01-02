/* THINGS WORTH TRYING -- aims every background shares. Words: ChatGPT's. Keep the ids. Plain data, no functions.
   One is shown at a time, the first whose `when` is true; `done` ticks it off, whether or not it was ever shown.
   about: menu service money staff supplies equipment marketing growth.   where: the page of the office it is on.
   What `when` and `done` may say is the list FACTS in story.js. */
"use strict";

SHARED_AIMS.push(
  { id:"open", about:"service", title:"Watch your first shift", body:"Choose Open for service. Your team handles orders. Watch one table from arrival to check, then look at what you earned.", where:null,
    when:{}, done:{ nights:1 } },
  { id:"takings", about:"money", title:"What did you keep?", body:"Compare sales with food and wages. The first delivery can cover several days, so give it a week before judging your costs.", where:"books",
    when:{ nights:1 }, done:{ saw:"books" } },
  { id:"oven", about:"equipment", title:"Get the oven working", body:"Find the oven under Maintenance. Compare the repair bill with a replacement under Equipment. Until it works, oven dishes are unavailable.", where:"build",
    when:{ broken:"oven" }, done:{ nights:1, told:"cold-oven", working:"oven" } },
  { id:"prices", about:"menu", title:"Try a small price change", body:"Move one price slider a single step. Check how many sold after the next shift. A higher price only helps if enough guests still order it.", where:"menu",
    when:{ nights:1, same:"prices" }, done:{ changed:"prices" } },
  { id:"card", about:"menu", title:"Give a slow seller a night off", body:"Compare dishes in the same course. Try taking a slow seller off the menu and watch whether orders move to something more profitable.", where:"menu",
    when:{ nights:3, same:"menu" }, done:{ changed:"menu" } },
  { id:"larder", about:"supplies", title:"Follow the food bill", body:"Compare suppliers under Sourcing. A cheaper delivery can cost more per plate if too much spoils. You can look without switching.", where:"pantry",
    when:{ nights:3 }, done:{ saw:"pantry" } },
  { id:"crew", about:"staff", title:"Who needs a break?", body:"Check fatigue and pay before hiring. If one person is worn out, look at the shift schedule before adding another paycheck.", where:"team",
    when:{ nights:4 }, done:{ saw:"team" } },
  { id:"name", about:"marketing", title:"Bring in new guests", body:"Pick a promise your team can keep, then compare the monthly cost of each advertising channel. Start with one.", where:"menu",
    when:{ nights:7, standingOver:48, knownUnder:85, cashOver:8000 }, done:{ advertising:true } },
  { id:"machine", about:"equipment", title:"Find the bottleneck", body:"Check which station holds up orders. Compare speed, floor space and price under Equipment before replacing a machine.", where:"build",
    when:{ nights:10, cashOver:12000, same:"machines" }, done:{ changed:"machines" } },
  { id:"second", about:"growth", title:"Scout a second location", body:"Check the street buttons at the top for opening costs. If none appear yet, keep building cash and awareness. Leave enough to pay both rents.", where:"build",
    when:{ nights:60, cashOver:60000, standingOver:60 }, done:{ restaurants:2 } }
);
