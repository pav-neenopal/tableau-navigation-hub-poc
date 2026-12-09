'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
const ICON={
  stacked:'<rect x="3" y="3" width="42" height="7" rx="2"/><rect x="3" y="12.5" width="42" height="7" rx="2"/><rect x="3" y="22" width="42" height="7" rx="2"/>',
  board:'<rect x="3" y="3" width="12" height="26" rx="2"/><rect x="18" y="3" width="12" height="26" rx="2"/><rect x="33" y="3" width="12" height="26" rx="2"/>',
  fixed:'<rect x="3" y="7" width="11" height="18" rx="2"/><rect x="17" y="7" width="11" height="18" rx="2"/><rect x="31" y="7" width="14" height="18" rx="2" opacity=".28"/>',
  fit:'<rect x="3" y="7" width="20" height="18" rx="2"/><rect x="26" y="7" width="19" height="18" rx="2"/>',
  section:'<rect x="3" y="3" width="42" height="26" rx="3" opacity=".3"/><rect x="8" y="9" width="14" height="14" rx="2"/><rect x="26" y="9" width="14" height="14" rx="2"/>',
  status:'<circle cx="9" cy="9" r="3.4"/><rect x="16" y="6.5" width="28" height="5" rx="2"/><circle cx="9" cy="23" r="3.4" opacity=".5"/><rect x="16" y="20.5" width="28" height="5" rx="2" opacity=".5"/>',
  cards:'<rect x="3" y="3" width="19" height="12" rx="2"/><rect x="26" y="3" width="19" height="12" rx="2"/><rect x="3" y="18" width="19" height="12" rx="2"/><rect x="26" y="18" width="19" height="12" rx="2"/>',
  list:'<rect x="3" y="4" width="42" height="5" rx="2"/><rect x="3" y="13.5" width="42" height="5" rx="2"/><rect x="3" y="23" width="42" height="5" rx="2"/>'
};
const GROUPS=[
  {k:'arrange',title:'Layout',opts:[['stacked','Stacked','Sections in rows'],['board','Board','Sections as columns']]},
  {k:'fit',title:'Cards',opts:[['fixed','Fixed size','Cards never resize'],['fit','Fit container','Cards fill the space']]},
  {k:'groupBy',title:'Group by',opts:[['section','Section','Hierarchy sections'],['status','Status','One area per status']]},
  {k:'view',title:'View',opts:[['cards','Cards','Visual cards'],['list','List','Compact table']],pro:['list']}
];
tableau.extensions.initializeDialogAsync().then(op=>{
  const P=JSON.parse(op),A=Object.assign({},P.A),cols=P.colors.map(c=>c.value||'');
  const ch=window.BroadcastChannel?new BroadcastChannel('navhub-live'):null;
  const collect=()=>Object.assign({},A,{colors:cols.slice()});
  const live=()=>{if(ch)ch.postMessage({live:collect()});};
  function draw(){
    let h='';
    GROUPS.forEach(g=>{
      h+=`<div class="card"><h3>${g.title}</h3><div class="opts">`+g.opts.map(o=>{const lock=g.pro&&g.pro.includes(o[0])&&!P.pro;
        return `<button class="opt${A[g.k]===o[0]?' on':''}" data-k="${g.k}" data-v="${o[0]}" ${lock?'disabled':''}><svg viewBox="0 0 48 32">${ICON[o[0]]}</svg><b>${o[1]}</b><span class="s">${o[2]}</span>${lock?'<span class="pro">PRO</span>':''}</button>`;}).join('')+'</div></div>';
    });
    h+=`<div class="card"><h3>Dark mode</h3><div class="switch"><div class="t"><b>Dark mode ${P.pro?'':'<span class="pro" style="position:static;margin-left:6px">PRO</span>'}</b><span class="s">Turns the whole hub dark. Your own colours are adapted automatically.</span></div><button class="tg${A.dark?' on':''}" id="dm" ${P.pro?'':'disabled'} aria-label="Dark mode"></button></div></div>`;
    h+='<div class="card"><h3>Colors</h3><p class="note">Pick your colours for light mode. Dark mode derives matching dark colours from them.</p>'+P.colors.map((c,i)=>`<div class="crow"><span class="cl">${esc(c.label)}</span><input type="color" id="cc${i}" value="${cols[i]||c.fallback}" ${cols[i]?'':'disabled'}><label class="chk"><input type="checkbox" id="cd${i}" ${cols[i]?'':'checked'}> Default</label></div>`).join('')+'</div>';
    $('body').innerHTML=h;
    $('body').querySelectorAll('.opt').forEach(b=>b.onclick=()=>{A[b.dataset.k]=b.dataset.v;draw();live();});
    if($('dm'))$('dm').onclick=()=>{A.dark=!A.dark;draw();live();};
    P.colors.forEach((c,i)=>{
      $('cc'+i).oninput=()=>{cols[i]=$('cc'+i).value;live();};
      $('cd'+i).onchange=()=>{if($('cd'+i).checked){cols[i]='';$('cc'+i).disabled=true;}else{cols[i]=$('cc'+i).value;$('cc'+i).disabled=false;}live();};
    });
  }
  draw();
  $('cancel').onclick=()=>tableau.extensions.ui.closeDialog('');
  $('save').onclick=()=>tableau.extensions.ui.closeDialog(JSON.stringify(collect()));
});
