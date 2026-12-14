'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
/* entries are separated by commas (semicolons and new lines are accepted too) */
const split=s=>[...new Set(String(s||'').split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean))];
const FORMULA="(IFNULL([User],'')='' AND IFNULL([User Group],'')='') OR IFNULL([User],'')=USERNAME() OR ISMEMBER(IFNULL([User Group],''))";
tableau.extensions.initializeDialogAsync().then(op=>{
  const P=JSON.parse(op),items=P.items.map(i=>Object.assign({},i));
  let sel=new Set(),q='',enforce=!!P.enforce;
  const done=o=>tableau.extensions.ui.closeDialog(JSON.stringify(o));
  const entries=()=>items.map(i=>({id:i.id,users:split(i.users).join(', '),groups:split(i.groups).join(', ')}));
  const shown=()=>{const t=q.trim().toLowerCase();return items.filter(i=>!t||(i.name+' '+i.path.join(' ')).toLowerCase().includes(t));};
  const foot=(l,r)=>{$('foot').innerHTML='<div class="l"></div><div class="r"></div>';l.forEach(b=>$('foot').firstChild.appendChild(b));r.forEach(b=>$('foot').lastChild.appendChild(b));};
  const mk=(t,cls,fn,id)=>{const b=document.createElement('button');b.textContent=t;if(cls)b.className=cls;if(id)b.id=id;b.onclick=fn;return b;};
  const stats=()=>{let r=0;items.forEach(i=>{if(split(i.users).length||split(i.groups).length)r++;});return{r,o:items.length-r};};

  /* ---------- step 1: enter ---------- */
  function drawEdit(){
    $('s1').className='stp on';$('s2').className='stp';
    $('sub').textContent='Fill in users, user groups or both for each dashboard. Separate several with commas. Leave both empty to show the dashboard to everyone.';
    $('body').innerHTML=`<div class="card"><div class="tools"><input class="f" id="q" type="search" placeholder="Find a dashboard or level…" value="${esc(q)}"><span class="stat" id="stat"></span></div>
      <div class="bulk" id="bulk" hidden><div class="c"><label>User names to apply</label><input type="text" id="bu" placeholder="alice@acme.com, bob@acme.com"></div><div class="c"><label>User groups to apply</label><input type="text" id="bg" placeholder="Finance, Sales Leads"></div>
      <button class="primary" id="badd">Add to <span class="bn"></span> selected</button><button id="brep">Replace</button><button id="bclr">Clear</button></div></div>
      <div class="tw"><table><thead><tr><th class="ck"><input type="checkbox" id="all" title="Select all shown"></th><th>Dashboard</th><th style="width:31%">User names</th><th style="width:27%">User groups</th></tr></thead><tbody id="rows"></tbody></table></div>`;
    $('q').oninput=()=>{q=$('q').value;drawRows();};
    $('all').onchange=()=>{shown().forEach(i=>$('all').checked?sel.add(i.id):sel.delete(i.id));drawRows();};
    const bulk=fn=>()=>{const u=split($('bu').value),g=split($('bg').value);items.forEach(i=>{if(sel.has(i.id))fn(i,u,g);});$('bu').value='';$('bg').value='';drawRows();};
    $('badd').onclick=bulk((i,u,g)=>{i.users=split(i.users).concat(u).filter((x,k,a)=>a.indexOf(x)===k).join(', ');i.groups=split(i.groups).concat(g).filter((x,k,a)=>a.indexOf(x)===k).join(', ');});
    $('brep').onclick=bulk((i,u,g)=>{i.users=u.join(', ');i.groups=g.join(', ');});
    $('bclr').onclick=()=>{items.forEach(i=>{if(sel.has(i.id)){i.users='';i.groups='';}});drawRows();};
    drawRows();
    foot([mk('Cancel','',()=>done({}))],[mk('Save','',()=>done({entries:entries(),enforce,download:false}),'save'),mk('Review and generate CSV →','primary',drawVerify,'next')]);
  }
  function drawRows(){
    const list=shown();
    $('rows').innerHTML=list.length?list.map(i=>`<tr><td class="ck"><input type="checkbox" data-s="${esc(i.id)}" ${sel.has(i.id)?'checked':''}></td><td><div class="nm">${esc(i.name)}</div><div class="pth">${esc(i.path.join(' › '))}</div></td><td><input type="text" data-u="${esc(i.id)}" value="${esc(i.users)}" placeholder="user names"></td><td><input type="text" data-g="${esc(i.id)}" value="${esc(i.groups)}" placeholder="user groups"></td></tr>`).join(''):'<tr><td colspan="4" class="empty">No dashboards match.</td></tr>';
    const by=id=>items.find(i=>i.id===id);
    $('rows').querySelectorAll('[data-s]').forEach(c=>c.onchange=()=>{c.checked?sel.add(c.dataset.s):sel.delete(c.dataset.s);cnt();});
    $('rows').querySelectorAll('[data-u]').forEach(x=>{x.oninput=()=>{by(x.dataset.u).users=x.value;st();};x.onblur=()=>{x.value=split(x.value).join(', ');by(x.dataset.u).users=x.value;};});
    $('rows').querySelectorAll('[data-g]').forEach(x=>{x.oninput=()=>{by(x.dataset.g).groups=x.value;st();};x.onblur=()=>{x.value=split(x.value).join(', ');by(x.dataset.g).groups=x.value;};});
    $('all').checked=list.length>0&&list.every(i=>sel.has(i.id));
    cnt();st();
  }
  function cnt(){const n=[...sel].filter(id=>items.some(i=>i.id===id)).length;$('bulk').hidden=!n;document.querySelectorAll('.bn').forEach(e=>e.textContent=n);}
  function st(){const s=stats();$('stat').textContent=items.length+' dashboards · '+s.r+' restricted · '+s.o+' open to everyone';}

  /* ---------- step 2: verify ---------- */
  function drawVerify(){
    $('s1').className='stp';$('s2').className='stp on';
    $('sub').textContent='Check the users and user groups below. They are exactly what will be written to the CSV.';
    const U=new Map(),G=new Map(),open=[];let rowsN=0;
    items.forEach(i=>{const u=split(i.users),g=split(i.groups);u.forEach(x=>U.set(x,(U.get(x)||0)+1));g.forEach(x=>G.set(x,(G.get(x)||0)+1));if(!u.length&&!g.length)open.push(i);rowsN+=Math.max(1,u.length+g.length);});
    const warns=[],variants=(m,label)=>{const by=new Map();[...m.keys()].forEach(k=>{const l=k.toLowerCase();by.set(l,(by.get(l)||[]).concat(k));});by.forEach(v=>{if(v.length>1)warns.push(`<b>${label}</b> ${v.map(esc).join(' and ')} differ only by upper/lower case. Tableau compares them exactly, so make sure the spelling matches the real name.`);});};
    variants(U,'User names');variants(G,'User groups');
    [...U.keys()].filter(u=>/\s/.test(u)&&u.includes('@')).forEach(u=>warns.push(`<b>User name</b> “${esc(u)}” looks like an email address but contains a space. Did you forget a comma?`));
    const chips=(m,c)=>m.size?[...m].sort((a,b)=>a[0].localeCompare(b[0])).map(([k,n])=>`<span class="chip ${c}">${esc(k)}<i>×${n}</i></span>`).join(''):'<span class="stat">None entered</span>';
    $('body').innerHTML=`<div class="sum"><div class="k"><b>${items.length-open.length}</b><span>dashboards restricted</span></div><div class="k"><b>${open.length}</b><span>open to everyone</span></div><div class="k"><b>${U.size}</b><span>distinct user names</span></div><div class="k"><b>${G.size}</b><span>distinct user groups</span></div><div class="k"><b>${rowsN}</b><span>CSV rows (one per user or group)</span></div></div>
      ${warns.length?warns.map(w=>`<div class="warn">${w}</div>`).join(''):'<div class="ok">No problems found. Every entry looks consistent.</div>'}
      <div class="two"><div class="card"><h3>User names (${U.size})</h3><div class="chips">${chips(U,'u')}</div><div class="hint">The number is how many dashboards each user can see.</div></div><div class="card"><h3>User groups (${G.size})</h3><div class="chips">${chips(G,'g')}</div><div class="hint">The number is how many dashboards each group can see.</div></div></div>
      ${open.length?`<div class="card"><h3>Open to everyone (${open.length})</h3><p class="hint">These have no user or group, so every viewer will see them: ${open.slice(0,8).map(i=>esc(i.name)).join(', ')}${open.length>8?' and '+(open.length-8)+' more':''}.</p></div>`:''}
      <div class="card"><h3>Next in Tableau</h3><ol><li>Download the CSV and add it to this workbook as a <b>data source</b>.</li><li>Create a calculated field named <code>Allowed</code>:<textarea id="fm" rows="3" readonly>${esc(FORMULA)}</textarea><button id="cp" style="margin-top:6px;padding:5px 12px">Copy formula</button></li>
        <li>Build a worksheet with <b>${P.levels.map((l,i)=>'Level '+(i+1)+(l.name?' ('+esc(l.name)+')':'')).join(', ')}, Dashboard Name</b> and <b>Allowed</b> as dimensions and place it on this dashboard (it can be tiny or floating).</li><li>Turn on the switch below. The hub finds that worksheet by itself and shows each viewer only the dashboards they are allowed to see.</li></ol>
        <div class="sw"><input type="checkbox" id="enf" ${enforce?'checked':''}><label for="enf"><b>Turn on access control for viewers</b><div class="hint">Switch this on once the worksheet is on the dashboard. While it is on and the worksheet is missing, viewers see no dashboards. Authors always see everything unless they use “Preview access”.</div></label></div></div>`;
    $('fm').onclick=()=>$('fm').select();
    $('cp').onclick=()=>{$('fm').select();try{(navigator.clipboard?navigator.clipboard.writeText(FORMULA):Promise.reject()).then(()=>$('cp').textContent='Copied',()=>document.execCommand('copy'));}catch(e){try{document.execCommand('copy');}catch(x){}}};
    $('enf').onchange=()=>{enforce=$('enf').checked;};
    foot([mk('← Back','',drawEdit,'back')],[mk('Cancel','',()=>done({})),mk('Confirm and download CSV','primary',()=>done({entries:entries(),enforce,download:true}),'confirm')]);
  }
  drawEdit();
});
