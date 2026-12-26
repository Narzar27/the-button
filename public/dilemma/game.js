// Keep poll 1 for the existing Button votes. Polls 2 and 3 were prototypes.
const episode = {number:20, poll:1, title:'The Button', a:'Press again', b:'Stop'};
// At publication, archive the final tally with {title,number,a,b,counts:{a,b}}.
const archive = [];
function result(item, counts) {
  const total = counts.a + counts.b;
  if (!total) return 'No votes yet';
  const percent = Math.round(100 * counts.a / total);
  return `<div class="spread"><b>${item.a} ${percent}%</b><b>${item.b} ${100-percent}%</b></div>
    <div class="bar"><div style="width:${percent}%"></div></div>
    ${total.toLocaleString()} vote${total===1?'':'s'}`;
}
export function launch(root, api) {
  const key = 'eggville-v1';
  const read = () => {
    try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
  };
  const previous = read()[episode.poll]?.pick;
  let pick = ['a','b'].includes(previous) ? previous : null;
  let busy = false, closed = false, failed = false, counts = null, history = false;
  function paint(){
    const mast = `<div class="mast"><span class="brand"><i></i> Eggville</span>
      <button class="past" data-a="history">${history?'Back to vote':'Past results'}</button></div>`;
    if (history) {
      root.innerHTML = mast + '<section><small>FINAL RESULTS</small>' +
        (archive.length ? archive.map(item => `<h2>Ep. ${item.number} · ${item.title}</h2>${result(item,item.counts)}`).join('')
        : '<p>The Button is the first audience vote. Final results will appear here when Episode 21 is published.</p>') + '</section>';
      return;
    }
    const poll = !pick ? `<small>YOU DECIDE EPISODE 21</small><h1>${episode.title}</h1>
      <p>Each press earns Benedict $10,000 and cracks someone’s shell. Three presses in, his little brother calls.</p>
      <strong>“Can you come home? There’s a crack in my shell.”</strong>
      <div class="actions"><button data-a="a">${episode.a}</button><button data-a="b">${episode.b}</button></div>
      <footer>One free vote per browser. The winning choice becomes Episode 21.</footer>`
      : `<small>${counts?'YOUR VOTE':failed?'NOT CONFIRMED':'CHECKING VOTE'}</small><h1>${episode[pick]}</h1>
        <div id="poll">${counts?result(episode,counts)+' · Live results':''}
        ${failed?'<p>Could not refresh the vote. <button data-a="retry">Retry</button></p>':''}</div>
        <p>Episode 21 will show what Benedict does next. Who else heard the call?</p>
        <div class="links"><button data-a="share">Share the vote</button><span id="status"></span></div>`;
    root.innerHTML = mast + `<article><div class="scene"><img src="/dilemma/cover.webp" alt="Benedict at the red button">
      <div class="tag">EPISODE ${episode.number}</div><div class="cash">$30,000</div></div>
      <section aria-live="polite">${poll}</section></article>`;
  }
  async function sync(){
    if (!pick || busy || closed) return;
    busy = true;
    try {
      const data = await api.vote(episode.poll,pick);
      if (closed) return;
      if (!['a','b'].includes(data.mine) || ![data.a,data.b].every(n=>Number.isSafeInteger(n)&&n>=0)) throw Error();
      const changed = !counts || counts.a!==data.a || counts.b!==data.b || failed || pick!==data.mine;
      pick = data.mine;
      counts = data;
      failed = false;
      try {localStorage.setItem(key,JSON.stringify({...read(),[episode.poll]:{pick}}));} catch {}
      if (changed && !history) paint();
    } catch {
      failed = true;
      if (!closed && !history) paint();
    } finally {busy=false;}
  }
  root.onclick = async event => {
    const action = event.target.closest('[data-a]')?.dataset.a;
    if (action==='history') {history=!history;paint();return;}
    if (history) return;
    if (!pick && ['a','b'].includes(action)) {pick=action;paint();await sync();}
    if (action==='retry') await sync();
    if (action==='share') {
      const status = root.querySelector('#status');
      const url = location.origin+'/';
      try {
        if (navigator.share) await navigator.share({title:'Eggville',text:'Press again or stop? Decide Episode 21.',url});
        else {await navigator.clipboard.writeText(url); status.textContent='Link copied';}
      } catch {status.textContent='Share the homepage';}
    }
  };
  paint();
  sync();
  const timer=setInterval(()=>{if(!document.hidden&&!history&&counts)sync();},20000);
  return ()=>{closed=true;clearInterval(timer);root.onclick=null;};
}
