'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const TY={tab:'Tab',group:'Group'};
tableau.extensions.initializeDialogAsync().then(op=>{
  const P=JSON.parse(op),pro=!!P.pro,done=o=>tableau.extensions.ui.closeDialog(JSON.stringify(o));
  const names=Object.assign({},P.names||{}),S=P.samples||[];   /* names are kept per data column, so they follow a level when it moves */
  let lv=P.levels.map(l=>({slot:l.slot,type:l.type})),fill=new Set(),pend=null;
  const used=()=>lv.map(l=>l.slot),nextSlot=()=>[0,1,2,3].find(s=>!used().includes(s));
  const nm=s=>String(names[s]||'').trim();
  const label=(l,i)=>'Level '+(i+1)+(nm(l.slot)?' \u00b7 '+nm(l.slot):'')+' \u00b7 '+TY[l.type];
  const vals=s=>{const v=S[s]||{},list=v.list||[],n=Number(v.n)||0;return n?'Values: '+list.map(esc).join(', ')+(n>list.length?' and '+(n-list.length)+' more':''):'No values yet';};
  function drawFlow(){const f=$('flow');if(f)f.innerHTML=lv.map((l,i)=>`<span class="chip ${l.type}">${esc(label(l,i))}</span>`).join('<span class="arr">\u203a</span>')+'<span class="arr">\u203a</span><span class="chip leaf">Dashboards</span>';}
  function draw(){
    let h='<div class="card"><h3>Structure</h3><div class="flow" id="flow"></div>'+(pro?'':'<p class="hint">The Free plan has two fixed levels, a Tab and a Group. You can name them. Upgrade to Pro to add levels and choose a type for each.</p>')+'</div>';
    h+='<div class="card"><h3>Levels</h3><p class="hint" style="margin:0 0 4px">Names are optional. They label the levels in the hub, the Add dashboard form, the list view and the hierarchy tree.</p><ul class="lvl">'+lv.map((l,i)=>`<li class="row"><span class="idx">Level ${i+1}</span><div class="lv-main"><input type="text" class="nmi" data-n="${l.slot}" maxlength="40" placeholder="Name (optional)" value="${esc(nm(l.slot))}"><div class="vals" title="${vals(l.slot)}">${vals(l.slot)}</div></div>`+(pro
      ?`<select data-t="${i}" title="Level type"><option value="tab"${l.type==='tab'?' selected':''}>Tab</option><option value="group"${l.type==='group'?' selected':''}>Group</option></select><span class="acts"><button data-up="${i}" ${i?'':'disabled'} title="Move up">\u2191</button><button data-dn="${i}" ${i<lv.length-1?'':'disabled'} title="Move down">\u2193</button><button data-rm="${i}" ${lv.length>2?'':'disabled'} title="Remove level">\u2715</button></span>`
      :`<span class="chip ${l.type}">${TY[l.type]}</span>`)+'</li>').join('')+'</ul>';
    if(pro){
      if(pend)h+=`<div class="confirm"><b>Add Level ${lv.length+1}${nm(pend.slot)?' \u00b7 '+esc(nm(pend.slot)):''}?</b><br>${pend.n} existing dashboard${pend.n===1?' has':'s have'} no value for this level. They will all be placed under \u201c${esc(pend.def)}\u201d. You can change any of them later when editing the dashboard.<div class="b"><button class="primary" id="cfOk">Add level</button><button id="cfNo">Cancel</button></div></div>`;
      else h+=`<button id="add" ${lv.length>=4?'disabled':''}>\uff0b Add level</button>${lv.length>=4?' <span class="hint">Maximum of 4 levels.</span>':''}<p class="hint">Removing a level only hides it. Its values and name are kept and used again if you add the level back.</p>`;
    }
    h+='</div><div class="card"><h3>Level types</h3><p><b>Tab</b>: each value becomes a tab. Viewers click a tab to see what is under it, one tab at a time. Best for big divisions such as departments or regions.</p><p><b>Group</b>: every value is always visible as its own titled container, and the dashboards sit inside it. Groups nest inside each other in level order. Best for topics within a tab.</p></div>';
    $('body').innerHTML=h;drawFlow();
    $('save').disabled=!!pend;
    const B=$('body');
    B.querySelectorAll('.nmi').forEach(x=>x.oninput=()=>{names[x.dataset.n]=x.value;drawFlow();});
    B.querySelectorAll('[data-t]').forEach(s=>s.onchange=()=>{lv[+s.dataset.t].type=s.value;draw();});
    B.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{const i=+b.dataset.up;[lv[i-1],lv[i]]=[lv[i],lv[i-1]];draw();});
    B.querySelectorAll('[data-dn]').forEach(b=>b.onclick=()=>{const i=+b.dataset.dn;[lv[i+1],lv[i]]=[lv[i],lv[i+1]];draw();});
    B.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{lv.splice(+b.dataset.rm,1);draw();});
    const add=$('add');if(add)add.onclick=()=>{const s=nextSlot();if(s===undefined)return;const n=P.empty[s]||0;
      if(n>0){pend={slot:s,n,def:P.defaults[s]};draw();}else{lv.push({slot:s,type:'group'});draw();}};
    if($('cfOk'))$('cfOk').onclick=()=>{lv.push({slot:pend.slot,type:'group'});fill.add(pend.slot);pend=null;draw();};
    if($('cfNo'))$('cfNo').onclick=()=>{pend=null;draw();};
  }
  const mk=(t,cls,fn,id)=>{const b=document.createElement('button');b.textContent=t;if(cls)b.className=cls;if(id)b.id=id;b.onclick=fn;$('foot').appendChild(b);return b;};
  mk('Cancel','',()=>done({}));
  mk('Save','primary',()=>done({hier:pro?lv:null,fill:[...fill].filter(s=>used().includes(s)),
    names:Object.fromEntries([0,1,2,3].map(s=>[s,nm(s)]).filter(x=>x[1]))}),'save');
  draw();
});
