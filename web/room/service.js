// One tile is a two-seat table including both chairs, or one kitchen unit.
// The room is nine tiles wide and grows toward the street, so a tile keeps its number when it grows.
// The kitchen is the back two rows, or three once there are too many machines for two.
let roomDepth=7,entrance=58,kitchenRows=2,kitchenEnd=18,staffEntry=13,serviceAisle=22;
function setDepth(d,k=2){roomDepth=d;entrance=9*(d-1)+4;kitchenRows=k;kitchenEnd=9*k;staffEntry=9*k-5;serviceAisle=9*k+4}
const initial={2:'Cold',3:'Prep',4:'Pass',5:'Range',0:'Wine',8:'Plant',18:'Flowers',19:'Booth',23:'Table',25:'Booth',38:'Table',42:'Cafe',44:'Plant',36:'Lamp',53:'Jukebox'};
const isDining=k=>['Table','Booth','Cafe','Folding','Grand'].includes(k);
// The kitchen rows are staff-only. A partition lies on the tile edge
// between rows, so the furnished room retains all five tables.
const kitchenUnit=k=>['Cold','Prep','Range','Pass'].includes(k);
const legacyOpen=new WeakSet();
function zoneError(i,k){
 if(i===staffEntry||i===serviceAisle)return 'Leave the kitchen doorway clear.';
 if(isDining(k)&&i<kitchenEnd)return 'Tables belong in the dining room.';
 if(kitchenUnit(k)&&i>=kitchenEnd)return 'Place kitchen equipment behind the staff door.';
 return '';
}
// A linked restaurant says where its walls are, on the lines between tiles. wallsOf: map → { "x,z,back"|"x,z,left": kind }.
const wallsOf=new WeakMap(),opening=k=>k==='door'||k==='arch';
const edgeOf=(a,b)=>Math.abs(a-b)===1?Math.max(a,b)%9+','+Math.floor(a/9)+',left':a%9+','+Math.floor(Math.max(a,b)/9)+',back';
function crossesWall(a,b,walls){
 if(walls){const k=walls[edgeOf(a,b)];return !!k&&!opening(k)}
 return (a<kitchenEnd)!==(b<kitchenEnd)&&Math.min(a,b)!==staffEntry;
}
function appeal(map){
 const seats=Object.keys(map).map(Number).filter(i=>isDining(map[i]));
 if(!seats.length)return 0;
 return seats.reduce((sum,i)=>{
   const [x,z]=point(i);
   let decor=0,open=0;
   for(let j=0;j<9*roomDepth;j++){
     const [u,v]=point(j),d=Math.abs(u-x)+Math.abs(v-z);
     if(!legacyOpen.has(map)&&(i<kitchenEnd)!==(j<kitchenEnd))continue;
     if(d===1&&(!map[j]||map[j]==='Door'))open++;
     if(d<=2&&['Plant','Flowers','Wine','Fountain','Jukebox','Lamp'].includes(map[j]))decor++;
   }
   return sum+(map[i]==='Booth'?.14:map[i]==='Cafe'?-.04:0)+Math.min(.12,decor*.06)-(open<2?.16:0);
 },0)/seats.length;
}
function route(map,start,end){
  const queue=[[start]], seen=new Set([start]), walls=wallsOf.get(map);
  for(const p of queue){
    const i=p[p.length-1];
    if(i===end)return p.slice(1);
    for(const j of [i-9,i+9,i-1,i+1]){
      if(j<0||j>=9*roomDepth||Math.abs(i%9-j%9)>1||seen.has(j))continue;
      if(!legacyOpen.has(map)&&crossesWall(i,j,walls))continue;
      if(j===end&&map[end])return p.slice(1);
      if(!map[j]||map[j]==='Door'){seen.add(j);queue.push([...p,j])}
    }
  }
  return null;
}
function valid(map){
  if(!legacyOpen.has(map)&&Object.keys(map).some(i=>zoneError(+i,map[i])))return false;
  return !map[entrance]&&Object.keys(map).every(k=>(!isDining(map[k])&&!['Cold','Prep','Range','Pass'].includes(map[k]))||route(map,entrance,+k)!==null);
}
const point=i=>[i%9-4,Math.floor(i/9)-3];
const guests=['Maya & Leo','Tess & Rae','Sam & Kim','Ada & Ben','Lou & Eli','Jin & Sol','Nina & Gio','Finn & Jo','Vic & Ana','Tony & Nic','Max & Ali','Ivy & Luca','Lily & Kai','Ian & Omar','Rose & Ed','Luis & Bea','Mia & Theo','Pat & Val','Cam & Oli','Jay & Eve'];
const tastes=[
 {label:'Pre-theater',goal:27,queue:4,markup:.18,tip:'We have tickets. Speed matters.'},
 {label:'Date night',goal:52,queue:8,markup:.38,tip:'We’d love a booth for two.'},
 {label:'Value seekers',goal:40,queue:6,markup:.06,tip:'We’re watching what we spend.'},
 {label:'Food lovers',goal:46,queue:7,markup:.28,tip:'Happy to wait for something special.'}
];
function review(p,map,style=0){
 const late=p.wait-p.profile.goal, booth=p.profile===tastes[1]&&map[p.table]==='Booth';
 const pricey=p.bill>p.dish.price*2.1&&p.profile===tastes[2];
 const atmosphere=style===1&&p.profile===tastes[1]||style===2&&p.profile===tastes[3]||style===3&&p.profile===tastes[0]||style===0&&p.profile===tastes[2];
 const score=Math.max(1,Math.min(5,4+(atmosphere&&late<=0?1:0)+(late<=-5||booth?1:0)-Math.ceil(Math.max(0,late)/10)-(pricey?1:0)));
 return {score,text:late>0?'Our food took '+Math.round(p.wait)+' minutes. We hoped for '+p.profile.goal+'.':pricey?'A little expensive for us.':atmosphere?'The room was just our style.':booth?'Loved the cozy booth.':p.dish.name+' arrived in '+Math.round(p.wait)+' minutes.'};
}
// Roles retain the old shift flags so v1 saves still run with the original wages.
const roster=[
 ['Alex','Chef',0,60,91],['Lina','Server',0,60,93],
 ['Rosa','Sous chef',120,75,90],['Nico','Runner',72,73,90],
 ['Dani','Sous chef',68,39,98],['Bea','Runner',42,38,97],
 ['Omar','Sous chef',148,92,95],['Kit','Runner',96,91,94]
].map(([name,role,wage,base,cap],id)=>({id,name,role,wage,base,cap}));
const rivals=[
 {name:'Clover Deli',owner:'June',focus:2,offer:'Two-for-one sandwiches',color:0x1c7669},
 {name:'Ruby Room',owner:'Emil',focus:1,offer:'Candlelit supper',color:0xb23f48},
 {name:'The Matinee',owner:'Joan',focus:0,offer:'Express dinner',color:0x39659b}
];
function team(c){
 const ids=[0,1];
 if(c?.helper)ids.push([2,4,6].includes(c.cookId)?c.cookId:2);
 if(c?.runner)ids.push([3,5,7].includes(c.floorId)?c.floorId:3);
 return ids.map(id=>{
   const r=roster[id],trained=c?.skills?.[id]||0;
   return {...r,skill:Math.min(r.cap,r.base+trained)};
 });
}
function block(c){
 return rivals.map((r,i)=>({...r,rep:c.street?.[i]?.rep??50,wins:c.street?.[i]?.wins??0,
   special:(c.day+i)%3===1}));
}
function chooseNeighbor(c,profile,price,dish,room,id){
 const segment=tastes.indexOf(profile);
 const rival=block(c).find(r=>r.focus===segment);
 if(!rival)return -1;
 // Same diners make the same comparison if the night is replayed.
 const pull=(rival.rep-c.rep)/180+(rival.special?.28:0)+.16+(price/dish.price-1)-room;
 const roll=((id*37+c.day*23)%101)/101;
 return roll<Math.min(.84,Math.max(0,pull))?rivals.findIndex(r=>r.focus===segment):-1;
}

function dinner(map,prices,career=null,style=0){
 const day=career?.day||0;
 const arrivals=career?Math.max(12,Math.min(20,17+Math.trunc((career.rep-50)/8))):17;
 const interval=Math.floor(164/(arrivals-1));
  const keys=Object.keys(map).map(Number), unit=name=>keys.find(k=>map[k]===name);
  const tables=keys.filter(k=>isDining(map[k])),appealBonus=appeal(map);
  const staff=team(career).map(r=>{
    const role=r.role;
    const pos=role==='Runner'?entrance:route(map,entrance,unit(['Prep','Pass','Cold'][Math.min(r.id,2)])).pop()??entrance;
    return {...r,completed:0,pos,path:[],xy:point(pos)}
  });
  const feature=career?.featured?createDish(career.recipe):null;
  const s={feature,discounts:0,diverted:[0,0,0],arrivals,declined:0,minute:0,staff,parties:[],served:0,lost:0,sales:0,cost:0,steps:0,wait:0,log:'Doors open',done:false};
  const changes={walk:'read',read:'order',order:'cook',cook:'ready',ready:'eat',eat:'exit',exit:'gone'};
  function change(p){
    p.state=changes[p.state];p.since=s.minute;p.busy=false;
    if(p.state==='eat'){p.wait=s.minute-p.arrival;p.review=review(p,map,style);s.wait+=s.minute-p.arrival;s.log='Served '+p.dish.name}
    if(p.state==='exit'){
      p.dirty=true;s.served+=2;s.sales+=p.bill;s.discounts+=2*p.discount;s.log='Table paid $'+p.bill;
      p.path=route(map,p.pos,entrance);
    }
  }
  function move(a){
    if(!a.path.length)return false;
    const target=a.path[0],to=point(target);
    const stride=a.role&&career?(a.skill>=85?3:a.skill<50?5:4):4;
    a.frac=Math.min(1,(a.frac||0)+1/stride);
    a.xy=point(a.pos).map((n,i)=>n+(to[i]-n)*a.frac);
    if(a.frac>=1){a.pos=a.path.shift();a.frac=0;if(a.role)s.steps++}
    return true;
  }
  function work(a){
    const chef=a.role==='Chef'||a.role==='Sous chef';
    if(move(a))return;
    if(a.job){
      if(a.cooking){
        if((a.cooking-=.25)>0)return;
        a.cooking=0;
      }
      if(a.stops.length){
        const stop=a.stops.shift();
        a.path=route(map,a.pos,stop);a.task=map[stop];a.target=stop;
        if(chef&&a.stops.length===1)a.cooking=a.job.dish.time*.65*(career?1+(60-a.skill)/80:1);
        return;
      }
      if((a.time-=.25)>0)return;
      if(a.clearing){
        a.job.dirty=false;a.job.busy=false;a.clearing=false;
      }else change(a.job);
      a.completed++;a.job=null;a.task='';a.target=null;
    }
    const find=state=>s.parties.find(p=>!p.busy&&p.state===state);
    const p=chef?find('cook'):find('ready')||find('order')||s.parties.find(p=>p.dirty&&!p.busy);
    if(!p)return;
    p.busy=true;a.job=p;
    if(chef){
      s.cost+=2*p.dish.cost;
      a.stops=['Cold','Prep',...(p.dish.station==='garde-manger'?[]:['Range']),'Pass'].map(unit);
      a.time=.25;
    }else{
      a.clearing=!!p.dirty;
      a.stops=p.state==='ready'?[unit('Pass'),p.table]:[p.table];
      a.time=(a.clearing?1.5:1)*(career?1+(60-a.skill)/65:1);
    }
  }
  s.tick=()=>{
    if(s.done)return;
    const t=s.minute+=.25;
    if(t>=1&&t<1+arrivals*interval&&(t-1)%interval===0){
      const n=(t-1)/interval,id=(n+day*3)%guests.length;
      const profile=tastes[id%4],i=(n*3+2+day)%5;
      const offer=career?.offer===id%4?2:0;
      const special=feature&&wantsSpecial(feature,id,day,offer);
      const dish=special?feature:menu[i],ask=special?feature.ask:prices[i];
      const discount=Math.min(offer,ask/2);
      const quote=ask-discount;
      const competitor=career?chooseNeighbor(career,profile,quote,dish,appealBonus,id):-1;
      if(quote>dish.price*(1+appealBonus+(career?profile.markup:((t*7)%13)/20))){s.declined+=2;s.lost+=2;s.log='Two walked past · price'}
      else if(competitor>=0){
        s.diverted[competitor]+=2;s.lost+=2;s.log=guests[id]+' chose '+rivals[competitor].name;
      }else{
        s.parties.push({id,profile,name:guests[id],arrival:t,state:'queue',dish,discount,bill:2*quote,pos:entrance,xy:point(entrance),path:[]});
        s.log='Two waiting at the door';
      }
    }
    for(const p of s.parties){
      if(p.state==='queue'&&t-p.arrival>=1){
        const table=tables.find(k=>!s.parties.some(q=>q.table===k&&(q.dirty||!['exit','gone'].includes(q.state))));
        if(table!==undefined){
          p.table=table;p.state='walk';p.path=route(map,entrance,table);
          s.log='On the way to table '+(tables.indexOf(table)+1);
        }else if(t-p.arrival>=(career?p.profile.queue:6)){
          p.state='left';s.lost+=2;s.log=p.name+' left after '+(t-p.arrival)+' minutes';
        }
      }
      if(p.state==='read'&&t-p.since>=3)change(p);
      if(['walk','exit'].includes(p.state)&&!move(p))change(p);
      if(p.state==='eat'&&t-p.since>=17)change(p);
    }
    staff.forEach(work);
    s.done=t>=180&&s.parties.every(p=>!p.dirty&&['gone','left'].includes(p.state));
  };
  return s;
}
