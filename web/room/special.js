// A special competes for an existing order. It never creates extra guests.
const bases=[
 ['Flatbread','oven',6,10,{flour:.22,tomato:.12,'olive-oil':.02}],
 ['Risotto','saute',12,16,{'arborio-rice':.12,parmesan:.06,butter:.03}],
 ['Sea bass','grill',10,25,{'sea-bass':.23,'olive-oil':.02}],
 ['Caprese','garde-manger',3,9,{tomato:.25,mozzarella:.15}]
];
const toppings=[
 ['Basil pesto',1,2,{basil:.05,'olive-oil':.03,parmesan:.02},0x458947],
 ['Cured ham',2,5,{'cured-ham':.09},0xc05344],
 ['Black truffle',3,11,{truffle:3},0x453126],
 ['Lemon zest',1,1,{lemon:.08,'olive-oil':.01},0xf5c948]
];
const matches=[[0,1],[0,2],[0,3],[0,1,3]];
function dishName(raw){
 return String(raw||'').replace(/[^\p{L}\p{M}\p{N} ’'.,&-]/gu,'').trim().slice(0,32);
}
function createDish(recipe){
 if(!recipe)return null;
 const {base,top,tier,price}=recipe;
 if(![base,top,tier,price].every(Number.isInteger)||!bases[base]||!toppings[top]||!sources[tier]||price<1||price>99)return null;
 const [title,station,prep,value,ingredients]=bases[base];
 const [flavor,minutes,extra,addition,color]=toppings[top];
 const ingredientBill=part=>Object.entries(part).reduce((v,[k,q])=>v+q*sources[tier].prices[k],0);
 const cost=Math.round(100*(ingredientBill(ingredients)+ingredientBill(addition)))/100;
 const paired=matches[base].includes(top);
 const reference=Math.round((value+extra)*(paired?1.08:.91)*[.89,1,1.14][tier]);
 return {name:dishName(recipe.name)||title+' · '+flavor,station,time:prep+minutes,price:reference,
   cost,ask:price,paired,color,tier,base,top,special:true};
}
function affinity(d,segment){
 return [d.time<=8,d.price>=18,d.ask<=15,d.tier===2||d.top===2][segment];
}
function wantsSpecial(d,id,day,discount){
 const fit=affinity(d,id%4);
 const chance=.25+(fit?.35:0)+(d.paired?.12:-.08)+.65*(1-(d.ask-discount)/d.price);
 return ((id*43+day*17+13)%100)/100<Math.min(.92,Math.max(0,chance));
}
function featureReport(s){
 if(!s.feature)return '';
 const paid=s.parties.filter(p=>p.dish.special&&p.review);
 const sales=paid.reduce((sum,p)=>sum+p.bill,0),qty=paid.length*2;
 const rating=paid.reduce((sum,p)=>sum+p.review.score,0)/paid.length;
 return '<hr><small>House special</small><b>'+s.feature.name+'</b>'+row('Portions sold',qty)+
   row('Sales after discounts',cash(sales))+row('After ingredients',cash(sales-qty*s.feature.cost))+
   (qty?row('Guest rating',rating.toFixed(1)+'/5'):'<p>No sales. Try a lower price or another pairing.</p>');
}
const ambitions=[
 ['The Entrepreneur','Earn $500 in cumulative operating profit','profit',500],
 ['The Chef','Serve 20 special portions rated 4 or 5','plates',20],
 ['Neighborhood Legend','Reach 65 reputation','bestRep',65]
];
function trackAmbitions(s,profit){
 const a=career.progress??={profit:0,plates:0,bestRep:0,earned:{}};
 a.profit=Math.round((a.profit+profit)*100)/100;
 a.plates+=2*s.parties.filter(p=>p.dish.special&&p.review?.score>=4).length;
 a.bestRep=Math.max(a.bestRep,career.rep);
 let result='';
 for(const [title,,key,goal] of ambitions){
   if(!a.earned[key]&&a[key]>=goal){
     a.earned[key]=career.day;
     result+='<p class="quote">First milestone · '+title+'</p>';
   }
 }
 return result;
}
let draft=null;
function specialPanel(){
 draft??=createDish(career.recipe)?{...career.recipe}:{name:'',base:0,top:0,tier:1,price:14};
 const select=(key,label,options)=>'<label>'+label+'<select onchange="editRecipe(\''+key+'\',+this.value)">'+options.map((name,i)=>'<option value="'+i+'" '+(i===draft[key]?'selected':'')+'>'+name+'</option>').join('')+'</select></label>';
 const live=career.featured&&createDish(career.recipe);
 return '<div class="recipe"><small>'+(live?'On sale · '+live.name+' · $'+live.ask:'No house special tonight')+'</small>'+
 '<label>Dish name<input maxlength="32" placeholder="Name your creation" value="'+dishName(draft.name).replace(/&/g,'&amp;')+'" oninput="draft.name=this.value"></label>'+
 select('base','Base',bases.map(b=>b[0]))+select('top','Finish',toppings.map(t=>t[0]))+
 select('tier','Supplier',sources.map(s=>s.name))+
 '<div class="row"><span>Price per guest</span><button onclick="editRecipe(\'price\',draft.price-1)">−</button><b id="ask">$'+draft.price+'</b><button onclick="editRecipe(\'price\',draft.price+1)">+</button></div>'+
 '<p>Only published changes are served.</p><div id="economics"></div><button class="check on" onclick="publishRecipe(true)">Put on tonight’s menu →</button>'+
 (live?'<button class="check" onclick="publishRecipe(false)">Take off menu</button>':'')+'</div>';
}
function editRecipe(key,value){
 if(key)draft[key]=key==='price'?Math.max(1,Math.min(99,value)):value;
 const d=createDish(draft);if(!d)return;
 $('ask').textContent='$'+d.ask;
 const fans=tastes.filter((p,i)=>affinity(d,i)).map(p=>p.label);
 $('economics').innerHTML=row('Ingredient cost',cash(d.cost))+row('Per plate before wages',cash(d.ask-d.cost))+
 row('Prep time',d.time+' min')+row('Reference price','$'+d.price)+
 '<p>'+(d.paired?'Classic pairing.':'Unusual pairing lowers demand.')+' '+(fans.length?'Appeals to '+fans.join(', ')+'.':'No particular crowd favors this dish.')+'</p>';
 platePreview(d);
}
function publishRecipe(active){
 if(!career||sim)return;
 if(active)career.recipe={...draft,name:dishName(draft.name)};
 career.featured=active;draft=null;refresh();
 tell((active?'House special added. ':'House special removed. ')+saveNight());
}
function goalPanel(){
 const progress=career.progress||{};
 return '<p>First milestones · pursue all three together. Results count from this update onward.</p>'+
 ambitions.map(([title,label,key,goal])=>{
   const value=progress[key]??(key==='bestRep'?career.rep:0);
   return '<div class="quote"><b>'+title+'</b><p>'+label+'</p><progress max="'+goal+'" value="'+Math.max(0,value)+'"></progress>'+
    '<p>'+(progress.earned?.[key]?'Earned on night '+progress.earned[key]:(key==='profit'?cash(value):value)+' / '+goal)+'</p></div>'
 }).join('');
}
