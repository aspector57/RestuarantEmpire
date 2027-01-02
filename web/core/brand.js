/* WHO YOU ARE AND WHAT IT SAYS OVER THE DOOR -- the owner the player made, and each restaurant's sign, colors and aprons.
   It is how things look and nothing else: no rule reads it, so nobody is a better cook or a richer owner for their face.

     SIM.company().owner      null (never made one), or { person, skin, hair, shirt, apron, build }
     SIM.restaurant(i).brand  null, or { mark, colors:[main, paper, accent], cook:{ cut, color }, server:{ cut, color }, menu }
     SIM.logo()               a picture the player brought, or null
     setOwner { look, name }  setBrand { brand, name }  setLogo { picture }

   Ids and colors are saved, never pictures of the results. The one picture is a logo the player brought, and it has to be small:
   a save must still fit in a browser. A restaurant without a design of its own uses the first one's. No page code, no chance. */
"use strict";

const LOGO_MOST = 60000;                                     // letters of a data: address, about 45 KB
const BRAND_MARKS = ["tomato", "slice", "cloche", "wheat", "fish", "letter", "own"];
const CUTS = ["bib", "waist", "none"];
const plainName = (s, n) => String(s == null ? "" : s).replace(/[<>&"\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, n);

/* null in any of these means "as they came". */
function cleanOwner(o){
  if(!o || typeof o.person !== "string" || !/^\w{3,40}$/.test(o.person)) return null;
  const pick = (v, n) => Number.isInteger(v) && v >= 0 && v < n ? v : null;
  return { person:o.person, skin:pick(o.skin, 8), hair:pick(o.hair, 5), shirt:pick(o.shirt, 8), apron:pick(o.apron, 8), build:[-1, 0, 1].includes(o.build) ? o.build : 0 };
}
function cleanBrand(b){
  if(!b || !BRAND_MARKS.includes(b.mark) || !Array.isArray(b.colors) || b.colors.length !== 3 || !b.colors.every(c => /^#[0-9a-f]{6}$/i.test(c))) return null;
  const dress = d => ({ cut:d && CUTS.includes(d.cut) ? d.cut : "none", color:d && [0, 1, 2].includes(d.color) ? d.color : 0 });
  return { mark:b.mark, colors:b.colors.map(c => c.toLowerCase()), cook:dress(b.cook), server:dress(b.server), menu:[0, 1, 2].includes(b.menu) ? b.menu : 0 };
}
const brandOf = i => (G.sites[i] && G.sites[i].brand) || (G.sites[0] && G.sites[0].brand) || null;

const BRAND_ACTIONS = {
  setOwner: a => {
    const look = a.look == null ? null : cleanOwner(a.look), name = plainName(a.name, 30);
    if(a.look != null && !look) return "That is not somebody we can draw.";
    G.owner = look;
    if(!name) return;
    chosenName = name; if(G.chapter) G.chapter.player = name;
    for(const s of G.sites) if(s.chefIsYou && s.cooks[0]) s.cooks[0].name = name;
  },
  setBrand: a => {
    const brand = a.brand == null ? null : cleanBrand(a.brand), name = plainName(a.name, 40);
    if(a.brand != null && !brand) return "That design could not be read.";
    if(brand && brand.mark === "own" && !G.logo) return "There is no picture to put on the sign.";
    G.brand = brand;
    if(name && name !== (G.sites[G.active].name || G.site.name)) renameSite(G.active, name);
  },
  setLogo: a => {
    if(a.picture == null){ G.logo = null; for(const s of G.sites) if(s.brand && s.brand.mark === "own") s.brand.mark = "letter"; return; }
    if(typeof a.picture !== "string" || !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(a.picture)) return "Use a PNG or JPEG picture.";
    if(a.picture.length > LOGO_MOST) return "That picture is too large to keep with a save.";
    G.logo = a.picture;
  }
};
