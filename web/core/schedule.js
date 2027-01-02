/* WHEN THE CAREERS SPEAK, AND HOW LOUDLY -- the calmer first month of docs/first-month.md, laid over the chapters.
   The chapters keep the days and words they were written with; `setSchedule(false)` puts every one of them back, which is how
   the two are compared (tools/attention.js). Two things happen here and nothing else:

   days:  a decision moves to a quieter day. Its choices, its deadline and what comes of it stay; what comes of it may now
          arrive later too, because an answer given on day 12 should still be heard from.
   heard: a scene that asks nothing becomes one line in passing (see isOverheard in story.js). The line here is the one heard;
          the whole scene is in the scrapbook. */
"use strict";

const SCHEDULE = {
  heir:{
    days:{ "risotto":[7, 20], "rice-back":[9, 24], "ten-percent":[11, 14], "stockpot":[12, 15] },
    heard:{
      "carbon":[null, "On the back of an old guest check, in your aunt’s handwriting. “First night we paid everybody, including me.”"],
      "pencil":["sal", "See that little dot next to a price? That’s where she meant to go back and check what the ingredients cost."],
      "waiting":[null, "Someone has folded a menu lengthwise and wedged it between the salt and pepper. They got tired of waiting."],
      "tuesday":["sal", "A woman called to ask if we’d still do the little plate on Tuesdays."],
      "door":[null, "“Lift it a little first.” You’re already lifting it."],
      "habit":["dolores", "Now they hear whose kid you are and come right back to give you another shot."],
      "rice-back":[null, "A note from Grace, on lined paper. “We could get a whole conversation in while we waited.”"],
      "hat":["okafor", "I found my portrait. You got the hat right. You left off my ears."],
      "ten-percent":["nico", "I told my mother you matched the station. I bought a bread knife. Don’t tell her."],
      "stockpot":["nico", "I did the stock like we talked about. Sal went back for another spoonful."],
      "ink":[null, "Someone has drawn a dotted line on the library’s map, from the bus stop to your door. “Six minutes if you hurry.”"],
      "label":[null, "Under your name at the library, a visitor has added “usually sat under table six.”"],
      "bread-gone":[null, "You send Nico a photo of an old braided loaf. “That one’s Rosalba’s. Look at the crooked end.”"],
      "seat":["okafor", "See this chair? Rosalba used to sit here for thirty seconds at a time. Took us all of dinner to finish a story."],
      "sal-day":["sal", "Rosalba’s first change was getting rid of my soup. I didn’t speak to her for a week."],
      "signature":[null, "A slip of paper comes back in a bread bag. “Please ask Nico Farrow if he teaches.”"],
      "bags":[null, "At the library a little girl is teaching her father how to tie a bread bag. He’s on his fourth try."],
      "changed-sign":[null, "The library calls to check the spelling of {restaurant}. You don’t start with “It used to be.”"],
      "same-sign":["you", "There’s a picture of her by the register. What would you like to know?"],
      "credit":["bea", "I’m claiming that hand reaching for the check."],
      "ears":[null, "Grace’s note on the drawing reads, “Both ears this time. Full marks.”"],
      "hinge":[null, "The carpenter on the door. “The next person who lifts it like that will pull it right off the hinge.”"]
    }
  },
  chef:{
    days:{ "tomas":[8, 16], "across-the-street":[17, 22], "crates":[8, 14], "price-test":[8, 14], "reyes-pay":[11, 20], "reyes-bass":[11, 20], "reyes-call":[11, 20], "rice-minute":[12, 22], "fish-sound":[12, 22] },
    heard:{
      "crates":["wren", "I tried the new carrots raw. A bit woody at the fat end. I cut those smaller so they’d finish together."],
      "price-test":["celeste", "A man asked me what makes a carrot worth that much. Now he wants to meet the farmer."],
      "wren-test":[null, "Wren sets down a third spoon. “That one’s warm too.”"],
      "reyes-pay":["tomas", "My daughter took the raise as evidence that I could afford a bigger sign. We’re negotiating over glitter."],
      "reyes-bass":["tomas", "My daughter brought that menu to school for show and tell. I had to explain why a fish was in her book bag."],
      "reyes-call":["tomas", "I took one of those calls. I said I could do the job of the person who got the job."],
      "rice-minute":[null, "You time a minute with the lid on. Long enough to be absolutely certain you’ve ruined it."],
      "fish-sound":[null, "You try to spell the noise a hot pan makes when the skin comes free. It takes half a page."],
      "lesson-alone":[null, "Wren’s old prep list is still taped inside the cupboard. Every instruction starts with a verb."],
      "fast":["dana", "I checked the training records. People pick things up twice as fast working beside you. Even you."],
      "taste":["ilse", "I’ve been here ten minutes and nobody’s asked my permission to do anything. It’s wonderful."],
      "proofs":[null, "A proof from the school. “Chef {player}” sits above a whole column of mistakes from the staff meal."],
      "notes":[null, "Your page comes back neatly typeset, with every question cut. You get a red pencil and put them back."],
      "spoons":["wren", "I’ve got a new student. Keeps grabbing the pan before I’m done."],
      "shut-book":["wren", "I had a question written down for you. I can’t remember it now."],
      "sign-gone":[null, "A photo from Tomas. A gold sign reading “Reyes” hangs above a stove in a small apartment."],
      "copies":[null, "The school has sent a copy for every person on the schedule. You write a name inside each cover."],
      "demo":[null, "The first question from the audience is about the photograph. “Whose hand is that on the edge?”"]
    }
  },
  entrepreneur:{
    days:{ "best-of-everything":[4, 16], "priya-asks":[12, 20], "coffee":[16, 22], "filter":[18, 26], "cart":[8, 14], "rota":[8, 14], "locked":[8, 10], "tomato":[11, 16], "ad-gone":[11, 16], "kit-stays":[12, 16], "kit-cut":[12, 16],
      "pay-slip":[21, 26], "second-chair":[21, 26], "checks":[21, 26] },
    heard:{
      "cart":["lena", "The man at the coffee cart came over before his shift. He wanted to know where we got our gloves."],
      "rota":[null, "The schedule from your first all-day service is still in your pocket, wages added up on both sides."],
      "locked":[null, "At eight you count office badges in the coffee line. At forty, the man behind you asks if you’re taking orders."],
      "discount":["nadia", "Same order, same truck, same day. How come your bill is smaller than my quote?"],
      "tomato":["bridget", "Somebody just asked me which farm the tomato came from. First time I’ve been able to answer."],
      "ad-gone":[null, "The ad rep asks if you miss the calls about the chandelier. You nearly say no."],
      "kit-stays":["kit", "I’m writing down every time somebody stops cooking to look for something. I’m going to need the back of the page."],
      "kit-cut":[null, "A message from Kit. “Can I put you down as a reference? They’re going to ask why I left.”"],
      "opening-team":[null, "You arrive early to try your key. Through the glass Lena holds up a matching one like a tiny trophy."],
      "opening-alone":[null, "Halfway down the block you realize you’ve left both keys at home. You run back."],
      "empty-chair":[null, "The supplier asks for Priya. You know what everyone costs. You don’t know who can spot a bad box of fruit."],
      "witness":["walter", "I thought you were going to ask me to read a contract."],
      "filter":["omar", "You ever see a lawyer study for an exam? Three books open, one hand holding a cup."],
      "pay-slip":["priya", "I kept that first page of the books you showed me. I like seeing my handwriting on the same page as yours."],
      "second-chair":["priya", "The first time you showed me the books, I thought you were going to ask me to take a pay cut."],
      "checks":["priya", "I’ve got a check for you to sign. Read both sides first."],
      "fruit":["priya", "First credit for bruised fruit. You want to frame it?"],
      "chairs":["priya", "You added the same line twice. You can check. I brought the good calculator."],
      "tasting":[null, "A buyer from your tasting holds out a card. “Can I bring my dad here for lunch?”"],
      "mic":[null, "On the recording somebody asks what they wish an owner knew on day one. A voice from the back. “Our names.”"],
      "cards":[null, "One card left on the stack, in your own handwriting. “How long can we keep this up?”"],
      "kit-reference":[null, "A manager calls about Kit. “Would you hire this person again?” Yes. Absolutely."],
      "kit-reference-in":["kit", "I moved the tongs. Nobody’s asked where they are for three days."],
      "offer":[null, "Vince’s photo of the second place has a ring of keys on the counter. You zoom in and count them. Twelve."]
    }
  }
};

const WRITTEN = new Map();                                  // what each scene was, for putting it back
function setSchedule(on){
  for(const [id, plan] of Object.entries(SCHEDULE)) for(const b of CHAPTERS[id].beats){
    const was = WRITTEN.get(b) || { when:b.when, until:b.until, plays:b.plays, heard:b.heard };
    WRITTEN.set(b, was); Object.assign(b, was);
    if(!on) continue;
    const day = plan.days[b.id], said = plan.heard[b.id];
    if(day){ b.when = { ...was.when, day:day[0] }; b.until = day[1]; }
    if(said){ b.plays = "overheard"; b.heard = { who:said[0], say:said[1] }; }
  }
  STORY_CALM = on;
}
setSchedule(true);
