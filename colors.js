'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const HEX=/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;
function norm(v){const m=HEX.exec(String(v||'').trim());if(!m)return '';let h=m[1];if(h.length===3)h=h.split('').map(c=>c+c).join('');return '#'+h.toUpperCase();}
function lum(h){const n=parseInt(h.slice(1),16),c=[n>>16&255,n>>8&255,n&255].map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);});return .2126*c[0]+.7152*c[1]+.0722*c[2];}
const contrast=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
/* Tableau's standard palettes */
const PALETTES=[
  {name:'Tableau 10',c:['#4E79A7','#F28E2B','#E15759','#76B7B2','#59A14F','#EDC948','#B07AA1','#FF9DA7','#9C755F','#BAB0AC']},
  {name:'Color Blind',c:['#1170AA','#FC7D0B','#A3ACB9','#57606C','#5FA2CE','#C85200','#7B848F','#A3CCE9','#FFBC79','#C8D0D9']},
  {name:'Dark and muted',c:['#27364B','#2E9E5B','#E0A100','#4A6FE0','#D64545','#1D9AA0','#8A56C9','#D6458A','#7F9A21','#5B7390']}
];
tableau.extensions.initializeDialogAsync().then(op=>{
  const P=JSON.parse(op),S=(P.statuses||[]).map(s=>({key:s.key,label:s.label,def:norm(s.fallback)||'#27364B',val:norm(s.color)}));
  const ch=window.BroadcastChannel?new BroadcastChannel('navhub-live'):null;
  const out=()=>Object.fromEntries(S.map(s=>[s.key,{color:s.val}]));   /* empty colour = use the default */
  const live=()=>{if(ch)ch.postMessage({live:out()});};
  let sel=0,typing=null;
  const eff=s=>s.val||s.def;
  function drawList(){
    $('list').innerHTML=S.map((s,i)=>`<button class="row${i===sel?' on':''}" data-i="${i}" title="${esc(s.label)}"><span class="sw" style="background:${eff(s)}"></span><span class="nm">${esc(s.label)}</span>${s.val?`<span class="hx">${s.val}</span>`:'<span class="def">Default</span>'}</button>`).join('');
    $('list').querySelectorAll('.row').forEach(b=>b.onclick=()=>{sel=+b.dataset.i;typing=null;draw();});
  }
  function set(v){const s=S[sel];s.val=v&&v!==s.def?v:'';typing=null;draw();live();}   /* picking the default colour stores nothing */
  function drawPane(){
    const s=S[sel];if(!s){$('pane').innerHTML='<p>No statuses yet. Add dashboards first.</p>';return;}
    const c=eff(s),hexTxt=typing!=null?typing:c.slice(1),white=contrast(c,'#FFFFFF');
    $('pane').innerHTML=`<div class="sec"><h3>${esc(s.label)}</h3><div class="cur">
        <span class="big" style="background:${c}"></span>
        <label class="hexbox" id="hb"><span>#</span><input id="hex" maxlength="6" spellcheck="false" autocomplete="off" aria-label="Hex colour code" value="${esc(hexTxt)}"></label>
        <span class="pick" title="Open colour picker"><svg viewBox="0 0 24 24"><path d="M20.7 5.6l-2.3-2.3a1 1 0 0 0-1.4 0l-3.1 3.1-1.4-1.4-1.4 1.4 1.4 1.4L4 16.3V20h3.7l8.5-8.5 1.4 1.4 1.4-1.4-1.4-1.4 3.1-3.1a1 1 0 0 0 0-1.4zM6.9 18H6v-.9l8.1-8.1.9.9L6.9 18z"/></svg><input type="color" id="picker" value="${c.toLowerCase()}" aria-label="Colour picker"></span>
        <button class="btn" id="reset" ${s.val?'':'disabled'}>Reset to default</button></div>
        <div class="err" id="err"></div></div>
      <div class="sec"><h3>Palettes</h3>${PALETTES.map(p=>`<div class="pal"><b>${p.name}</b><div class="grid">${p.c.map(x=>`<button class="chip${x===c?' on':''}" data-c="${x}" style="background:${x}" title="${x}" aria-label="${p.name} ${x}"></button>`).join('')}</div></div>`).join('')}</div>
      <div class="sec"><h3>Preview</h3><div class="prev">
        <div class="pv-row"><span class="pv-l">Status tag</span><span class="tag" style="background:${c}22;color:${c}">${esc(s.label)}</span></div>
        <div class="pv-row"><span class="pv-l">Filter chip</span><span class="fchip" style="border-color:${c};color:${c}">${esc(s.label)}</span><span class="fchip" style="background:${c};border-color:${c};color:#fff">${esc(s.label)}</span><span style="color:#8a94a3;font-size:11px">off / on</span></div>
        <div class="pv-row"><span class="pv-l">Summary tile</span><div class="tile" style="border-top:4px solid ${c}"><div class="t">${esc(s.label)}</div><div class="n">6 Dashboards</div></div></div>
        ${white<3?`<div class="warn">White text is hard to read on this colour (contrast ${white.toFixed(1)}:1). It is used on the selected filter chip, so a darker colour works better.</div>`:''}
      </div></div>`;
    const hx=$('hex');
    hx.oninput=()=>{typing=hx.value.replace(/[^0-9a-f]/gi,'').slice(0,6);if(hx.value!==typing)hx.value=typing;
      const v=norm(typing);$('hb').classList.toggle('bad',!v&&typing.length>0);$('err').textContent='';
      if(v&&(typing.length===6)){const s2=S[sel];s2.val=v!==s2.def?v:'';drawList();live();refreshPreview();}};
    hx.onblur=()=>{const v=norm(typing!=null?typing:hx.value);if(typing!=null&&!v){$('err').textContent='Enter a 3 or 6 digit hex code, for example 2E9E5B.';$('hb').classList.add('bad');return;}if(v)set(v);};
    hx.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();hx.blur();}};
    $('picker').oninput=e=>{const s2=S[sel],v=norm(e.target.value);s2.val=v!==s2.def?v:'';typing=null;drawList();live();refreshPreview(true);};
    $('picker').onchange=e=>set(norm(e.target.value));
    $('reset').onclick=()=>set('');
    $('pane').querySelectorAll('.chip').forEach(b=>b.onclick=()=>set(b.dataset.c));
  }
  function refreshPreview(fromPicker){   /* keeps the hex field focused while typing */
    const s=S[sel],c=eff(s);document.querySelector('.big').style.background=c;
    if(fromPicker)$('hex').value=c.slice(1);
    const r=$('reset');if(r)r.disabled=!s.val;
    document.querySelectorAll('.chip').forEach(b=>b.classList.toggle('on',b.dataset.c===c));
    const p=document.querySelector('.prev');if(p){const t=p.querySelector('.tag'),f=p.querySelectorAll('.fchip'),tl=p.querySelector('.tile');
      t.style.background=c+'22';t.style.color=c;f[0].style.borderColor=c;f[0].style.color=c;f[1].style.background=c;f[1].style.borderColor=c;tl.style.borderTopColor=c;}
  }
  function draw(){drawList();drawPane();}
  draw();
  $('resetAll').onclick=()=>{S.forEach(s=>s.val='');typing=null;draw();live();};
  $('cancel').onclick=()=>tableau.extensions.ui.closeDialog('');
  $('save').onclick=()=>{const hx=$('hex');if(hx&&typing!=null){const v=norm(typing);if(!v){$('err').textContent='Fix the hex code before saving.';return;}S[sel].val=v!==S[sel].def?v:'';}
    tableau.extensions.ui.closeDialog(JSON.stringify(out()));};
});
