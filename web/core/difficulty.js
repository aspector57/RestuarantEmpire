/* THREE WAYS TO PLAY. The same rules and the same prices: what differs is how patient the world is with
   somebody learning. Nothing here is a disaster or a surcharge, and each line can be said to the player.
   Load after rules.js. */
"use strict";

const DIFFICULTIES = [
  { id:"relaxed", name:"Relaxed", says:"Room to learn. Mistakes cost you a week, not the restaurant.",
    rentFree:60, leaves:0.5, memory:0.6, patience:4, word:1.3, stretch:1.15, scouting:0.6, rivals:0.4, swing:0, loan:0.010, owes:0,
    means:["The landlord gives you two months to fit out before the rent starts.", "Guests wait a little longer and forgive a bad night sooner.",
           "Staff are loyal, and are mostly what their CV says.", "Every night of the week is much the same."] },
  { id:"standard", name:"Standard", says:"A real business with a fair chance.",
    rentFree:0, leaves:1, memory:1, patience:0, word:1, stretch:1, scouting:1, rivals:1, swing:0.15, loan:0.015, owes:0,
    means:["Rent from the first month.", "Weekends are busier, or quieter if you feed offices.", "Good people get offers. A bad week is remembered."] },
  { id:"realistic", name:"Realistic", says:"Borrowed money, thin margins and a long memory. Half the restaurants left to run themselves are gone within a year.",
    rentFree:0, leaves:1.5, memory:1.5, patience:-3, word:0.65, stretch:0.8, scouting:1.4, rivals:1.8, swing:0.38, loan:0.022, owes:12000,
    means:["$12,000 of your money is the bank's, due in a year. Go under once and it is over.", "Saturday is twice Monday, and you staff for both.", "It takes longer to be known, and a bad night is not forgotten.",
           "Guests compare prices, and will not wait.", "Good staff are hard to spot and hard to keep. Success brings competition quickly."] }
];
const difficultyById = id => DIFFICULTIES.find(d => d.id === id) || DIFFICULTIES[1];
let chosenDifficulty = "standard";
const hard = what => difficultyById(G.difficulty)[what];
/* It can be changed in the middle of a game: nothing already earned is touched. */
function setDifficulty(id){
  if(!DIFFICULTIES.some(d => d.id === id) || (G.difficulty || "standard") === id) return false;
  G.difficulty = id;
  didThat(`Playing on ${difficultyById(id).name.toLowerCase()} from today.`);
  return true;
}

/* How this night of the week compares with an ordinary one. A year of them averages out. */
const WEEK = { street:[-1, -0.7, -0.2, 0.1, 1.1, 1.3, -0.6], offices:[0.4, 0.5, 0.6, 0.6, 0.4, -1.2, -1.3] };
function dayRush(day = G.day){
  const lean = (G.site.id === "business-district" ? WEEK.offices : WEEK.street)[((day % 7) + 7) % 7];
  return 1 + hard("swing") * lean * (lean < 0 ? habitDip() : 1);
}
/* The first restaurant only. The money is already in the opening cash: this is who it belongs to. */
function openInDebt(){
  const owed = hard("owes");
  if(owed && G.sites.length === 1 && G.day === 0 && !G.loan) G.loan = { amount:owed, owed, takenOn:0, dueOn:LOAN.months * 30 };
}
const rentHoliday = () => G.sites.length === 1 && G.day < hard("rentFree");
