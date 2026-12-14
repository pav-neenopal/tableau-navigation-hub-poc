'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
tableau.extensions.initializeDialogAsync().then(op=>{
  const P=JSON.parse(op),LV=P.levels||[],ITEMS=P.items||[],TY={tab:'Tab',group:'Group'};
  const lvTxt=l=>'Level '+l.n+(l.name?' \u00b7 '+l.name:'')+' \u00b7 '+TY[l.type];
  const cap=l=>'L'+l.n+(l.name?' \u00b7 '+l.name:'')+' \u00b7 '+TY[l.type];
  const typ=l=>l.type==='tab'?'tab':'group';
  $('legend').innerHTML='<span class="chip root">Hub</span><span class="arr">\u203a</span>'+LV.map(l=>`<span class="chip ${typ(l)}">${esc(lvTxt(l))}</span>`).join('<span class="arr">\u203a</span>')+'<span class="arr">\u203a</span><span class="chip leaf">Dashboards</span>';
  $('sum').textContent=ITEMS.length+' dashboard'+(ITEMS.length===1?'':'s')+' \u00b7 '+LV.length+' levels'+(P.hidden?' \u00b7 '+P.hidden+' more hidden on the Free plan':'')+' \u00b7 Click a node to fold or unfold it';
  function build(items){
    const root={name:P.title||'Navigation Hub',kids:new Map(),items:[],count:0};
    items.forEach(it=>{let n=root;n.count++;(it.p||[]).forEach(v=>{let k=n.kids.get(v);if(!k){k={name:v,kids:new Map(),items:[],count:0};n.kids.set(v,k);}k.count++;n=k;});n.items.push(it);});
    return root;
  }
  /* default: small hubs open fully; larger ones open the hub and the first level */
  const isOpen=(d,mode)=>d<0||mode==='all'||(mode==='default'&&(ITEMS.length<=30||d<1));
  function wrap(head,kids,d,mode,leafy){
    const el=document.createElement('div');el.className='tn';el.appendChild(head);
    if(kids.length){const k=document.createElement('div');k.className='tk'+(leafy?' lv':'');kids.forEach(x=>k.appendChild(x));el.appendChild(k);
      head.onclick=()=>el.classList.toggle('closed');if(!isOpen(d,mode))el.classList.add('closed');}
    return el;
  }
  function nodeBtn(cls,c,v,count,kids){const b=document.createElement('button');b.type='button';b.className='nb '+cls;
    b.innerHTML=`${kids?'<span class="cr">\u25b8</span>':''}<span class="t"><span class="c">${esc(c)}</span><span class="v" title="${esc(v)}">${esc(v)}</span></span><span class="ct" title="Dashboards under this node">${count}</span>`;return b;}
  function leafEl(it){
    const a=document.createElement('a');a.className='nb leaf';a.href=it.link;a.target='_blank';a.rel='noopener noreferrer';a.title='Open '+it.name;
    a.innerHTML=`<span class="dot" style="background:${esc(it.color)}"></span><span class="ln">${esc(it.name)}</span><span class="st" style="background:${esc(it.color)}22;color:${esc(it.color)}">${esc(it.status)}</span>${it.vers?`<span class="vc" title="${esc(it.vers.join(', '))}">${it.vers.length} versions</span>`:''}<span class="go">\u2197</span>`;
    const el=document.createElement('div');el.className='tn';el.appendChild(a);return el;
  }
  function nodeEl(n,d,mode){
    const lv=LV[d],kids=(d+1<LV.length?[...n.kids.values()].map(k=>nodeEl(k,d+1,mode)):[]).concat(n.items.map(leafEl));
    return wrap(nodeBtn(typ(lv),cap(lv),n.name,n.count,kids.length>0),kids,d,mode,d+1>=LV.length);
  }
  let mode='default';
  function draw(){
    const q=$('q').value.trim().toLowerCase(),items=q?ITEMS.filter(i=>String(i.name).toLowerCase().includes(q)):ITEMS,t=$('tree');t.innerHTML='';
    if(!items.length){t.innerHTML='<div class="empty">'+(ITEMS.length?'No dashboards match your search.':'No dashboards yet.')+'</div>';return;}
    const m=q?'all':mode,r=build(items),kids=[...r.kids.values()].map(k=>nodeEl(k,0,m));
    const box=document.createElement('div');box.className='canvas';box.appendChild(wrap(nodeBtn('root','Hub',r.name,r.count,kids.length>0),kids,-1,m));t.appendChild(box);
  }
  $('q').oninput=draw;$('exp').onclick=()=>{mode='all';draw();};$('col').onclick=()=>{mode='none';draw();};
  $('close').onclick=()=>tableau.extensions.ui.closeDialog('');
  draw();
});
