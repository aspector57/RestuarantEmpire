// One tile is a two-seat table including both chairs, or one kitchen unit.
const entrance=58, initial={2:'Cold',3:'Prep',4:'Range',5:'Pass',19:'Table',23:'Table',25:'Table',38:'Table',42:'Table',44:'Plant'};
function route(map,start,end){
  const queue=[[start]], seen=new Set([start]);
  for(const p of queue){
    const i=p[p.length-1];
    if(i===end)return p.slice(1);
    for(const j of [i-9,i+9,i-1,i+1]){
      if(j<0||j>=63||Math.abs(i%9-j%9)>1||seen.has(j))continue;
      if(j===end&&map[end])return p.slice(1);
      if(!map[j]){seen.add(j);queue.push([...p,j])}
    }
  }
  return null;
}
function valid(map){
  return !map[entrance]&&Object.keys(map).every(k=>map[k]==='Plant'||route(map,entrance,+k)!==null);
}
const point=i=>[i%9-4,Math.floor(i/9)-3];
function dinner(map,prices){
  const keys=Object.keys(map).map(Number), unit=name=>keys.find(k=>map[k]===name);
  const tables=keys.filter(k=>map[k]==='Table');
  const staff=['Chef','Server'].map((role,i)=>{
    const pos=route(map,entrance,unit(i?'Pass':'Prep')).pop()??entrance;
    return {role,pos,path:[],xy:point(pos)}
  });
  const s={minute:0,staff,parties:[],served:0,lost:0,sales:0,cost:0,steps:0,wait:0,log:'Doors open',done:false};
  const changes={walk:'order',order:'cook',cook:'ready',ready:'eat',eat:'exit',exit:'gone'};
  function change(p){
    p.state=changes[p.state];p.since=s.minute;p.busy=false;
    if(p.state==='eat'){s.wait+=s.minute-p.arrival;s.log='Served '+p.dish.name}
    if(p.state==='exit'){
      s.served+=2;s.sales+=p.bill;s.log='Table paid $'+p.bill;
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
    const chef=a.role==='Chef';
    if(move(a))return;
    if(a.job){
      if(a.cooking){
        if((a.cooking-=.25)>0)return;
        a.cooking=0;
      }
      if(a.stops.length){
        const stop=a.stops.shift();
        a.path=route(map,a.pos,stop);a.task=map[stop];
        if(chef&&a.stops.length===1)a.cooking=a.job.dish.time*.65;
        return;
      }
      if((a.time-=.25)>0)return;
      change(a.job);a.job=null;a.task='';
    }
    const find=state=>s.parties.find(p=>!p.busy&&p.state===state);
    const p=chef?find('cook'):find('ready')||find('order');
    if(!p)return;
    p.busy=true;a.job=p;
    if(chef){
      s.cost+=2*p.dish.cost;
      a.stops=['Cold','Prep',...(p.dish.station==='garde-manger'?[]:['Range']),'Pass'].map(unit);
      a.time=.25;
    }else{
      a.stops=p.state==='ready'?[unit('Pass'),p.table]:[p.table];
      a.time=1;
    }
  }
  s.tick=()=>{
    if(s.done)return;
    const t=s.minute+=.25;
    if(t<=165&&(t-1)%10===0){
      const i=((t-1)/10*3+2)%5,dish=menu[i];
      const table=tables.find(k=>!s.parties.some(p=>p.table===k&&p.state!=='gone'));
      if(prices[i]>dish.price*(1+((t*7)%13)/20)){s.lost+=2;s.log='Two walked past · price'}
      else if(table===undefined){s.lost+=2;s.log='Two turned away · full'}
      else{
        s.parties.push({arrival:t,state:'walk',table,dish,bill:2*prices[i],pos:entrance,xy:point(entrance),path:route(map,entrance,table)});
        s.log='Two arrived · '+dish.name;
      }
    }
    for(const p of s.parties){
      if(['walk','exit'].includes(p.state)&&!move(p))change(p);
      if(p.state==='eat'&&t-p.since>=17)change(p);
    }
    staff.forEach(work);
    s.done=t>=180&&s.parties.every(p=>p.state==='gone');
  };
  return s;
}
