'use strict';
const $=id=>document.getElementById(id);
const TY={tab:'Tab',group:'Group'};
tableau.extensions.initializeDialogAsync().then(op=>{
  const P=JSON.parse(op),done=o=>tableau.extensions.ui.closeDialog(JSON.stringify(o));
  let lv=P.levels.map(l=>({slot:l.slot,type:l.type})),fill=new Set(),pend=null;
  const used=()=>lv.map(l=>l.slot),nextSlot=()=>[0,1,2,3].find(s=>!used().includes(s));
  function draw(){
    const pro=P.pro;
    const flow=lv.map((l,i)=>`<span class="chip ${l.type}">Level ${i+1} · ${TY[l.type]}</span>`).join('<span class="arr">›</span>')+'<span class="arr">›</span><span class="chip leaf">Dashboards</span>';
    let h=`<div class="card"><h3>Structure</h3><div class="flow">${flow}</div>`+(pro?'':'<p class="hint">The Free plan has two fixed levels. Upgrade to Pro to add levels and choose a type for each.</p>')+'</div>';
    h+='<div class="card"><h3>Levels</h3><ul class="lvl">'+lv.map((l,i)=>`<li class="row"><span class="idx">Level ${i+1}</span>`+(pro
      ?`<select data-t="${i}"><option value="tab"${l.type==='tab'?' selected':''}>Tab</option><option value="group"${l.type==='group'?' selected':''}>Group</option></select><span class="acts"><button data-up="${i}" ${i?'':'disabled'} title="Move up">↑</button><button data-dn="${i}" ${i<lv.length-1?'':'disabled'} title="Move down">↓</button><button data-rm="${i}" ${lv.length>2?'':'disabled'} title="Remove level">✕</button></span>`
      :`<span class="chip ${l.type}">${TY[l.type]}</span>`)+'</li>').join('')+'</ul>';
    if(pro){
      if(pend)h+=`<div class="confirm"><b>Add Level ${lv.length+1}?</b><br>${pend.n} existing dashboard${pend.n===1?' has':'s have'} no value for this level. They will all be placed under “${pend.def}”. You can change any of them later when editing the dashboard.<div class="b"><button class="primary" id="cfOk">Add level</button><button id="cfNo">Cancel</button></div></div>`;
      else h+=`<button id="add" ${lv.length>=4?'disabled':''}>＋ Add level</button>${lv.length>=4?' <span class="hint">Maximum of 4 levels.</span>':''}<p class="hint">Removing a level only hides it. Its values are kept and used again if you add the level back.</p>`;
    }
    h+='</div><div class="card"><h3>Level types</h3><p><b>Tab</b>: each value becomes a tab. Viewers click a tab to see what is under it, one tab at a time. Best for big divisions such as departments or regions.</p><p><b>Group</b>: every value is always visible as its own titled container, and the dashboards sit inside it. Groups nest inside each other in level order. Best for topics within a tab.</p></div>';
    $('body').innerHTML=h;
    $('save').disabled=!!pend;
    $('body').querySelectorAll('[data-t]').forEach(s=>s.onchange=()=>{lv[+s.dataset.t].type=s.value;draw();});
    $('body').querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{const i=+b.dataset.up;[lv[i-1],lv[i]]=[lv[i],lv[i-1]];draw();});
    $('body').querySelectorAll('[data-dn]').forEach(b=>b.onclick=()=>{const i=+b.dataset.dn;[lv[i+1],lv[i]]=[lv[i],lv[i+1]];draw();});
    $('body').querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{lv.splice(+b.dataset.rm,1);draw();});
    const add=$('add');if(add)add.onclick=()=>{const s=nextSlot();if(s===undefined)return;const n=P.empty[s]||0;
      if(n>0){pend={slot:s,n,def:P.defaults[s]};draw();}else{lv.push({slot:s,type:'group'});draw();}};
    if($('cfOk'))$('cfOk').onclick=()=>{lv.push({slot:pend.slot,type:'group'});fill.add(pend.slot);pend=null;draw();};
    if($('cfNo'))$('cfNo').onclick=()=>{pend=null;draw();};
  }
  const mk=(t,cls,fn,id)=>{const b=document.createElement('button');b.textContent=t;if(cls)b.className=cls;if(id)b.id=id;b.onclick=fn;$('foot').appendChild(b);return b;};
  mk(P.pro?'Cancel':'Close','',()=>done({}));
  if(P.pro)mk('Save','primary',()=>done({hier:lv,fill:[...fill].filter(s=>used().includes(s))}),'save');
  else{const d=document.createElement('span');d.id='save';d.hidden=true;$('foot').appendChild(d);}
  draw();
});
