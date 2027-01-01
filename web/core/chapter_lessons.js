/* THINGS WORTH TRYING -- aims every background shares. Words: ChatGPT's. Keep the ids. Plain data, no functions.
   One is shown at a time, the first whose `when` is true; `done` ticks it off, whether or not it was ever shown.
   about: menu service money staff supplies equipment marketing growth.   where: the page of the office it is on.
   What `when` and `done` may say is the list FACTS in story.js. */
"use strict";

SHARED_AIMS.push(
  { id:"open", about:"service", title:"Open for dinner", body:"Everybody knows their job. Watch one evening before you change anything.", where:null,
    when:{}, done:{ nights:1 } },
  { id:"takings", about:"money", title:"See where the money went", body:"The books show what came in last night and everything that came out of it.", where:"books",
    when:{ nights:1 }, done:{ saw:"books" } },
  { id:"oven", about:"equipment", title:"Something in the kitchen has stopped", body:"Repair it, or put the money toward a new one. Until then, whatever it cooks is off.", where:"build",
    when:{ broken:"oven" }, done:{ nights:1, told:"cold-oven", working:"oven" } },
  { id:"prices", about:"menu", title:"Decide what dinner costs", body:"Charge too little and a full room loses money. Charge too much and people stop setting out. Change one price and watch what happens.", where:"menu",
    when:{ nights:1, same:"prices" }, done:{ changed:"prices" } },
  { id:"card", about:"menu", title:"Look at what nobody orders", body:"Every dish slows the kitchen and has to be bought for. One that hardly sells should earn its place, or go.", where:"menu",
    when:{ nights:3, same:"menu" }, done:{ changed:"menu" } },
  { id:"larder", about:"supplies", title:"See who you buy from", body:"What you pay, how long it keeps, and how much ends up in the bin. Better food costs more and is noticed.", where:"pantry",
    when:{ nights:3 }, done:{ saw:"pantry" } },
  { id:"crew", about:"staff", title:"Look over the crew", body:"Who is good, who is tired, who is paid less than they could get up the road, and whether you need them all at lunch.", where:"team",
    when:{ nights:4 }, done:{ saw:"team" } },
  { id:"name", about:"marketing", title:"Tell people you are here", body:"Advertising brings people who have never heard of you. Only promise what the kitchen can keep.", where:"menu",
    when:{ nights:7, standingOver:48, knownUnder:85, cashOver:8000 }, done:{ advertising:true } },
  { id:"machine", about:"equipment", title:"Replace the oldest machine", body:"A good one is faster, takes less floor and does not stop on a Saturday.", where:"build",
    when:{ nights:10, cashOver:12000, same:"machines" }, done:{ changed:"machines" } },
  { id:"second", about:"growth", title:"Look at another street", body:"This place no longer needs you every night. Each street wants something different.", where:"build",
    when:{ nights:60, cashOver:60000, standingOver:60 }, done:{ restaurants:2 } }
);
