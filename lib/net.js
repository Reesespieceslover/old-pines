// Old Pines online play without accounts. Friends in the same room code connect browser to browser (PeerJS).
// One browser is the hub and passes everyone's state along. If the hub leaves, the others elect a new one.
window.PinesNet=(()=>{
 const PRE='old-pines-valley-',ALPH='ABCDEFGHJKMNPQRSTUVWXYZ23456789',MAX=12;
 const clean=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8);
 const make=()=>{let c;do c=Array.from(crypto.getRandomValues(new Uint32Array(5)),v=>ALPH[v%ALPH.length]).join('');while(window.pinesBad&&window.pinesBad(c));return c};
 function room(code,status,heard=()=>{}){
  const me='p'+make()+make(),all=new Map();let pres={},snap=[],hub=false,peer=null,link=null,conns=new Map(),dead=false,tries=0,timer=0;
  const mk=()=>{snap=[{peer:me,isMe:true,sameTab:true,kind:'viewer',presence:pres},...[...all].map(([id,v])=>v.obj)]};mk();
  const put=(id,p)=>{if(typeof id!=='string'||id===me||id.length>24||!p||typeof p!=='object')return;if(!all.has(id)&&all.size>=MAX)return;all.set(id,{obj:{peer:id,isMe:false,sameTab:false,kind:'viewer',presence:p},t:performance.now()});mk()};
  const drop=id=>{const o=out.get(id);if(o){out.delete(id);try{o.close()}catch(e){}}const n=inc.get(id);if(n){inc.delete(id);try{n.close()}catch(e){}heard(id,null)}if(all.delete(id))mk()};
  // voice: whoever has their mic on calls everyone else directly. Calls are answered without a mic, so nobody is heard by accident
  let mic=null;const out=new Map(),inc=new Map(),who=pid=>{for(const[id,v]of all)if(v.obj.presence.pj===pid)return id;return null};
  const dial=()=>{if(!mic||!peer||!peer.open)return;for(const[id,v]of all){const pj=v.obj.presence.pj,c0=out.get(id);if(typeof pj!=='string'||pj.length>70||c0&&c0.pj===pj)continue;if(c0){out.delete(id);try{c0.close()}catch(e){}}const c=peer.call(pj,mic);if(!c)continue;c.pj=pj;out.set(id,c);const end=()=>{if(out.get(id)===c)out.delete(id)};c.on('close',end);c.on('error',end)}};
  const ring=p=>p.on('call',c=>{let n=0;const go=()=>{if(p!==peer)return;const id=who(c.peer);if(!id){if(++n<8)setTimeout(go,600);else c.close();return}const old=inc.get(id);inc.set(id,c);if(old)try{old.close()}catch(e){}c.on('stream',st=>{if(inc.get(id)===c)heard(id,st)});const end=()=>{if(inc.get(id)===c){inc.delete(id);heard(id,null)}};c.on('close',end);c.on('error',end);c.answer()};go()});
  const tell=(c,m)=>{try{if(c.open)c.send(m)}catch(e){}};
  const small=m=>{try{return JSON.stringify(m).length<6000}catch(e){return false}};
  const again=ms=>{clearTimeout(timer);if(!dead)timer=setTimeout(begin,ms)};
  const shut=()=>{for(const id of inc.keys())heard(id,null);for(const c of[...out.values(),...inc.values()])try{c.close()}catch(e){}out.clear();inc.clear();for(const c of conns.values())try{c.close()}catch(e){}conns.clear();const p=peer;peer=link=null;hub=false;if(p)try{p.destroy()}catch(e){}};
  // try to be the hub for this code. If somebody already is, join them
  function begin(){shut();const p=peer=new Peer(PRE+code.toLowerCase(),window.PINES_PEER||{});let settled=false;
   p.on('open',()=>{if(p!==peer)return;settled=true;hub=true;tries=0;pres={...pres,pj:p.id};mk();status('open')});ring(p);
   p.on('connection',c=>{let id=null;c.on('data',m=>{if(p!==peer||!m||!small(m))return;
     if(m.hi&&typeof m.hi==='string'&&!id){if(conns.size>=MAX-1){tell(c,{full:1});setTimeout(()=>c.close(),400);return}id=m.hi.slice(0,24);conns.set(id,c);tell(c,{i:me,p:pres});for(const[k,v]of all)if(k!==id)tell(c,{i:k,p:v.obj.presence})}
     if(id&&m.p){put(id,m.p);for(const[k,o]of conns)if(k!==id)tell(o,{i:id,p:m.p})}});
    const gone=()=>{if(id&&conns.get(id)===c){conns.delete(id);drop(id);for(const o of conns.values())tell(o,{bye:id})}};c.on('close',gone);c.on('error',gone)});
   p.on('disconnected',()=>{if(p===peer&&!p.destroyed)setTimeout(()=>{if(p===peer&&!p.destroyed)try{p.reconnect()}catch(e){}},1500)});
   p.on('error',e=>{if(p!==peer)return;if(!settled&&e.type==='unavailable-id')return guest();if(settled&&['network','server-error','socket-error','socket-closed','peer-unavailable','webrtc'].includes(e.type))return;if(['browser-incompatible','ssl-unavailable'].includes(e.type)){dead=true;status('fail');return}status(++tries>4?'fail':'wait');again(1500+tries*900)})}
  function guest(){shut();const p=peer=new Peer(window.PINES_PEER||{});let ok=false;const lost=()=>{if(p!==peer)return;peer=null;try{p.destroy()}catch(e){}if(ok){all.clear();mk()}status(ok?'moving':++tries>4?'fail':'wait');again(ok?600+Math.random()*2200:1200+Math.random()*1200)};
   const lim=setTimeout(()=>{if(!ok)lost()},14000);
   ring(p);p.on('open',()=>{if(p!==peer)return;pres={...pres,pj:p.id};mk();const c=link=p.connect(PRE+code.toLowerCase(),{reliable:true,serialization:'json'});
    c.on('open',()=>{clearTimeout(lim);ok=true;tries=0;tell(c,{hi:me,p:pres});status('open')});
    c.on('data',m=>{if(p!==peer||!m||!small(m))return;last=performance.now();if(m.full){dead=true;status('full');shut();return}if(m.bye)drop(m.bye);else if(m.i&&m.p)put(m.i,m.p)});c.on('close',lost);c.on('error',lost)});
   p.on('error',e=>{if(ok&&['network','server-error','socket-error','socket-closed'].includes(e.type))return;clearTimeout(lim);lost()})}
  let last=performance.now();
  setInterval(()=>{if(dead)return;dial();const now=performance.now(),m=hub?{i:me,p:pres}:{p:pres};if(hub)for(const c of conns.values())tell(c,m);else if(link)tell(link,m);
   for(const[id,v]of all)if(now-v.t>12000)drop(id);if(!hub&&link&&link.open&&now-last>12000){last=now;try{link.close()}catch(e){}}},3000);
  begin();
  return{code,peers:()=>snap,presence:async p=>{const o={...pres,...p};for(const k in o)if(o[k]===null)delete o[k];pres=o;mk();if(hub)for(const c of conns.values())tell(c,{i:me,p:pres});else if(link)tell(link,{p:pres})},mic(st){mic=st;if(st)dial();else{for(const c of out.values())try{c.close()}catch(e){}out.clear()}},get hub(){return hub},end(){dead=true;clearTimeout(timer);shut()}}}
 return{room,make,clean}})();
