// One tile is a two-seat table including both chairs, or one kitchen unit.
const entrance=58, initial={2:'Cold',3:'Prep',4:'Range',5:'Pass',0:'Wine',8:'Plant',18:'Flowers',19:'Booth',23:'Table',25:'Booth',38:'Table',42:'Cafe',44:'Plant',36:'Lamp',53:'Jukebox'};
const isDining=k=>['Table','Booth','Cafe'].includes(k);
function appeal(map){
 const seats=Object.keys(map).map(Number).filter(i=>isDining(map[i]));
 if(!seats.length)return 0;
 return seats.reduce((sum,i)=>{
   const [x,z]=point(i);
   let decor=0,open=0;
   for(let j=0;j<63;j++){
     const [u,v]=point(j),d=Math.abs(u-x)+Math.abs(v-z);
     if(d===1&&(!map[j]||map[j]==='Door'))open++;
     if(d<=2&&['Plant','Flowers','Wine','Fountain','Jukebox','Lamp'].includes(map[j]))decor++;
   }
   return sum+(map[i]==='Booth'?.14:map[i]==='Cafe'?-.04:0)+Math.min(.12,decor*.06)-(open<2?.16:0);
 },0)/seats.length;
}
function route(map,start,end){
  const queue=[[start]], seen=new Set([start]);
  for(const p of queue){
    const i=p[p.length-1];
    if(i===end)return p.slice(1);
    for(const j of [i-9,i+9,i-1,i+1]){
      if(j<0||j>=63||Math.abs(i%9-j%9)>1||seen.has(j))continue;
      if(j===end&&map[end])return p.slice(1);
      if(!map[j]||map[j]==='Door'){seen.add(j);queue.push([...p,j])}
    }
  }
  return null;
}
function valid(map){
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
function review(p,map){
 const late=p.wait-p.profile.goal, booth=p.profile===tastes[1]&&map[p.table]==='Booth';
 const pricey=p.bill>p.dish.price*2.1&&p.profile===tastes[2];
 const score=Math.max(1,Math.min(5,4+(late<=-5||booth?1:0)-Math.ceil(Math.max(0,late)/10)-(pricey?1:0)));
 return {score,text:late>0?'Our food took '+Math.round(p.wait)+' minutes. We hoped for '+p.profile.goal+'.':pricey?'A little expensive for us.':booth?'Loved the cozy booth.':p.dish.name+' arrived in '+Math.round(p.wait)+' minutes.'};
}
function dinner(map,prices,career=null){
 const day=career?.day||0;
 const arrivals=career?Math.max(12,Math.min(20,17+Math.trunc((career.rep-50)/8))):17;
 const interval=Math.floor(164/(arrivals-1));
  const keys=Object.keys(map).map(Number), unit=name=>keys.find(k=>map[k]===name);
  const tables=keys.filter(k=>isDining(map[k])),appealBonus=appeal(map);
  const staff=['Chef','Server',...(career?.helper?['Sous chef']:[]),...(career?.runner?['Runner']:[])].map((role,i)=>{
    const pos=role==='Runner'?entrance:route(map,entrance,unit(role==='Runner'?'Pass':['Prep','Pass','Cold'][i])).pop()??entrance;
    return {role,pos,path:[],xy:point(pos)}
  });
  const s={arrivals,declined:0,minute:0,staff,parties:[],served:0,lost:0,sales:0,cost:0,steps:0,wait:0,log:'Doors open',done:false};
  const changes={walk:'read',read:'order',order:'cook',cook:'ready',ready:'eat',eat:'exit',exit:'gone'};
  function change(p){
    p.state=changes[p.state];p.since=s.minute;p.busy=false;
    if(p.state==='eat'){p.wait=s.minute-p.arrival;p.review=review(p,map);s.wait+=s.minute-p.arrival;s.log='Served '+p.dish.name}
    if(p.state==='exit'){
      p.dirty=true;s.served+=2;s.sales+=p.bill;s.log='Table paid $'+p.bill;
      p.path=route(map,p.pos,entrance);
    }
  }
  function move(a){
    if(!a.path.length)return false;
    const target=a.path[0],to=point(target);
    a.frac=(a.frac||0)+.25;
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
        if(chef&&a.stops.length===1)a.cooking=a.job.dish.time*.65;
        return;
      }
      if((a.time-=.25)>0)return;
      if(a.clearing){
        a.job.dirty=false;a.job.busy=false;a.clearing=false;
      }else change(a.job);
      a.job=null;a.task='';a.target=null;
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
      a.time=a.clearing?1.5:1;
    }
  }
  s.tick=()=>{
    if(s.done)return;
    const t=s.minute+=.25;
    if(t>=1&&t<1+arrivals*interval&&(t-1)%interval===0){
      const n=(t-1)/interval,id=(n+day*3)%guests.length;
      const profile=tastes[id%4],i=(n*3+2+day)%5,dish=menu[i];
      if(prices[i]>dish.price*(1+appealBonus+(career?profile.markup:((t*7)%13)/20))){s.declined+=2;s.lost+=2;s.log='Two walked past · price'}
      else{
        s.parties.push({id,profile,name:guests[id],arrival:t,state:'queue',dish,bill:2*prices[i],pos:entrance,xy:point(entrance),path:[]});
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
