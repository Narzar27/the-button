const choices = [
 ['The Button','Each press pays $10,000. Somewhere, a shell cracks. After three presses your little brother calls.','“Can you come home? My shell is cracking.”','Press again','Stop','You made $40,000.','The call goes quiet. A new crack runs down your own shell. Your brother was calling to warn you.','You pull the plug.','The machine spits out $30,000. You leave it there and run home. Your brother is waiting with two rolls of tape.','The last receipt reads “Next payment from your brother.”','Inside the tape is a tiny note. “Thanks for picking up.”'],
 ['The Last Seat','The last train out has one empty seat. A little egg behind you is holding a ticket for yesterday.','“Does mine still count?”','Take it','Give it up','You board alone.','The little egg waves. On the back of your ticket you find two words. “Admit two.”','You give up the seat.','He holds your hand through the window. The conductor sees your ticket and opens the door for both of you.','The train stops. You still have time to pull the emergency cord.','The conductor punches two tiny hearts into your ticket.'],
 ['The Echo','A radio plays tomorrow’s news. It says your best friend will betray you. You have one call before midnight.','“Are we still meeting tomorrow?”','Confront','Trust','You demand an answer.','Your friend hangs up. Tomorrow’s headline changes. Now it says you betrayed each other.','You agree to meet.','Your friend brings the broken radio you lost years ago. It only plays the things you fear most.','The radio has no batteries.','You turn the dial and hear yourself laughing.']
];
const day=()=>new Date().toISOString().slice(0,10);
const safe=(k,v)=>{try{if(v!==undefined)localStorage.setItem(k,JSON.stringify(v));return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}};
export function launch(root,api){
 const prior=safe('eggville-v1')||{};
 const saved={};
 for(const key of [1,2,3]){
  if(['a','b'].includes(prior[key]?.pick))saved[key]=prior[key];
 }
 let id=1, log=saved, view='story', polling, busy=false, warn='', stats=null;
 let revision=0;
 const title=()=>choices[id-1][0];
 const actions=(a,b)=>'<div class="actions"><button data-a="a">'+a+'</button><button data-a="b">'+b+'</button></div>';
 const painter=()=>{let row=log[id],pick=row?.pick,c=choices[id-1],n=pick==='a'?5:7;
 let html='<div class="mast"><button class="brand" data-a="home"><i></i> Eggville</button><button class="past" data-a="history">My choices &nbsp;↗</button></div>';
 if(view==='history'){
 html+='<section><small>ON THIS DEVICE</small><h1>My choices</h1>'+choices.map((q,i)=>'<button class="row" data-a="'+(i+1)+'">'+q[0]+'<b>'+(log[i+1]?q[log[i+1].pick==='a'?3:4]:'Play ›')+'</b></button>').join('')+'<p>'+Object.keys(log).length+' of 3 played · '+streak()+' day streak</p><button class="past" data-a="back">← Back</button></section>'
 }else{
 html+='<article><div class="scene '+(row?'ending '+pick:'')+'"><img alt="" src="'+api.base+(row?(pick==='a'?'press':'stop'):'cover')+'.webp"><div class="tag">DILEMMA 0'+id+'</div>'+(id===1?'<div class="cash">'+(pick==='a'?'$40,000':'$30,000')+'</div>':'')+'</div><section aria-live="polite">';
 if(!row)html+='<small>WHAT WOULD YOU DO?</small><h1>'+c[0]+'</h1><p>'+c[1]+'</p><strong>'+c[2]+'</strong>'+actions(c[3],c[4])+'<footer>Choose for free. Tap the egg for a bonus ending.</footer>';
 else{
 html+='<small>YOU CHOSE '+c[pick==='a'?3:4].toUpperCase()+'</small><h1>'+c[n]+'</h1><p>'+c[n+1]+'</p><div id="poll"></div>';
 html+=row.bonus?'<div class="bonus"><small>AFTER THE CREDITS</small><p>'+c[pick==='a'?9:10]+'</p></div>':api.onReward?'<div class="prompt">Tap the <b>world record egg</b> to reveal your bonus ending. No paid taps used.</div>':'<button class="egg" data-a="tap" '+(busy?'disabled':'')+'><i></i><span>Tap the egg for a bonus scene<em>'+api.hint()+'</em></span></button>';
 html+='<footer id="msg">'+warn+'</footer><div class="links"><button data-a="next">'+(Object.keys(log).length===3?'My choices':'Next dilemma →')+'</button><button data-a="share">Share</button></div>';

 }
 html+='</section></article>'}
 root.innerHTML=html;
 api.onReward?.(view==='story' && row && !row.bonus ? message=>{
   if (row.bonus || row!==log[id]) return;
   row.bonus=true;
   safe('eggville-v1',log);
   warn=message;
   painter();
 }:undefined);
 show();};
 function streak(){let ds=new Set(Object.values(log).map(r=>r.day)),i=0;for(;i<3&&ds.has(new Date(Date.now()-i*86400000).toISOString().slice(0,10));i++);return i}
 function show(){let el=root.querySelector('#poll');if(!el)return;
 if(!stats){el.textContent=api.live?'Checking votes…':'Preview · Votes stay on this device';return}
 if(stats.fail){el.innerHTML='Saved on this device. <button data-a="retry">Retry vote ↻</button>';return}
 const c=choices[id-1],total=stats.a+stats.b,p=total?Math.round(100*stats.a/total):0;
 el.innerHTML=total?'<div class="spread"><b>'+c[3]+' '+p+'%</b><b>'+c[4]+' '+(100-p)+'%</b></div><div class="bar"><div style="width:'+p+'%"></div></div>'+total+' vote'+(total===1?'':'s')+' · Community result':'No votes yet'}
 async function sync(){if(!api.live||!log[id]||view!=='story')return;let seq=++revision;
 try{let response=await api.vote(id,log[id].pick);if(seq!==revision)return;stats=response;if(response.mine!==log[id].pick){log[id].pick=response.mine;safe('eggville-v1',log);painter()}}
 catch{if(seq!==revision)return;stats={fail:true}}show()}
 function go(v){revision++;stats=null;warn='';view='story';id=v;painter();sync()}
 root.onclick=async e=>{let a=e.target.closest('[data-a]')?.dataset.a;if(!a||busy||api.locked?.())return;
 if(a==='a'||a==='b'){if(log[id])return;log[id]={pick:a,day:day()};safe('eggville-v1',log);painter();sync()}
 if(a==='history'){revision++;view='history';painter()}
 if(a==='home')go(1);if(a==='back')go(id);if(/^[123]$/.test(a))go(+a);
 if(a==='next'){revision++;let q=choices.findIndex((_,i)=>!log[i+1]);if(q<0){view='history';painter()}else go(q+1)}
 if(a==='retry')sync();
 if(!api.onReward&&a==='tap'&&log[id]&&!log[id].bonus){busy=true;painter();try{warn=await api.tap();log[id].bonus=true;safe('eggville-v1',log)}catch{warn='Bonus unlocked locally. Could not confirm the global tap.';log[id].bonus=true;safe('eggville-v1',log)}finally{busy=false;painter()}}
 if(a==='share'){let url=location.origin+'/?d='+id;try{if(navigator.share)await navigator.share({title:title(),text:'What would you do in '+title()+'?',url});else{await navigator.clipboard.writeText(url);warn='Link copied.';painter()}}catch{if(api.live){warn='Share this page from your browser.';painter()}}}
 };
 go([1,2,3].includes(+new URLSearchParams(location.search).get('d'))?+new URLSearchParams(location.search).get('d'):1);
 polling=setInterval(()=>{if(!document.hidden&&stats&&!stats.fail&&view==='story')sync()},20000);
 return ()=>{revision++;clearInterval(polling);root.onclick=null}
}
