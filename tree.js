'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
tableau.extensions.initializeDialogAsync().then(op=>{
  const P=JSON.parse(op),LV=P.levels,TY={tab:'Switch',group:'Section'};
  $('legend').innerHTML=LV.map(l=>`<span class="chip ${l.type}">Level ${l.n} · ${TY[l.type]}</span>`).join('<span class="arr">›</span>')+'<span class="arr">›</span><span class="chip leaf">Dashboards</span>';
  $('sum').textContent=P.items.length+' dashboard'+(P.items.length===1?'':'s')+' · '+LV.length+' levels'+(P.hidden?' · '+P.hidden+' more hidden on the Free plan':'');
  function build(items){
    const root={kids:new Map(),items:[],count:0};
    items.forEach(it=>{let n=root;n.count++;it.p.forEach(v=>{let k=n.kids.get(v);if(!k){k={name:v,kids:new Map(),items:[],count:0};n.kids.set(v,k);}k.count++;n=k;});n.items.push(it);});
    return root;
  }
  function nodeEl(n,d,mode){
    const lv=LV[d],el=document.createElement('div');el.className='node'+((mode==='all'||(mode==='default'&&d===0))?' open':'');
    el.innerHTML=`<button class="nh"><span class="caret">▸</span><span class="lvb ${lv.type}">L${lv.n}</span><span class="nm" title="${esc(n.name)}">${esc(n.name)}</span><span class="ct">${n.count}</span></button><div class="kids"><div class="inner"></div></div>`;
    el.querySelector('.nh').onclick=()=>el.classList.toggle('open');
    const inner=el.querySelector('.inner');
    if(d+1<LV.length)[...n.kids.values()].forEach(k=>inner.appendChild(nodeEl(k,d+1,mode)));
    n.items.forEach(it=>{const a=document.createElement('a');a.className='leaf';a.href=it.link;a.target='_blank';a.rel='noopener noreferrer';
      a.innerHTML=`<span class="dot" style="background:${esc(it.color)}"></span><span class="ln" title="${esc(it.name)}">${esc(it.name)}</span><span class="st" style="background:${esc(it.color)}22;color:${esc(it.color)}">${esc(it.status)}</span>${it.vers?`<span class="vc" title="${esc(it.vers.join(', '))}">${it.vers.length} versions</span>`:''}<span class="go">↗</span>`;inner.appendChild(a);});
    return el;
  }
  function draw(mode){
    const q=$('q').value.trim().toLowerCase(),items=q?P.items.filter(i=>i.name.toLowerCase().includes(q)):P.items,t=$('tree');t.innerHTML='';
    if(!items.length){t.innerHTML='<div class="empty">'+(P.items.length?'No dashboards match your search.':'No dashboards yet.')+'</div>';return;}
    [...build(items).kids.values()].forEach(k=>t.appendChild(nodeEl(k,0,q?'all':mode)));
  }
  const all=open=>document.querySelectorAll('.node').forEach(n=>n.classList.toggle('open',open));
  $('q').oninput=()=>draw('default');$('exp').onclick=()=>all(true);$('col').onclick=()=>all(false);
  $('close').onclick=()=>tableau.extensions.ui.closeDialog('');
  draw('default');
});
