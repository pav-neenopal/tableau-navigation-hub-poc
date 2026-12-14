'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const hx=c=>/^#[0-9a-f]{6}$/i.test(String(c||''))?c:'transparent';   /* only real colours reach a style attribute */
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
  const P=JSON.parse(op),A=Object.assign({},P.A),FREE=P.free||3,T=P.themes||[],F=P.fonts||[];
  const ch=window.BroadcastChannel?new BroadcastChannel('navhub-live'):null;
  const live=()=>{if(ch)ch.postMessage({live:Object.assign({},A)});};
  const lock=i=>!P.pro&&i>=FREE;
  const PRO='<span class="pro">PRO</span>';
  const isDark=()=>!!(P.pro&&A.dark);
  const pal=t=>isDark()?t.dark:t.light;
  function preview(){
    const t=T.find(x=>x.id===A.theme)||T[0],c=pal(t),f=F.find(x=>x.id===A.font)||F[0];
    const card=n=>`<div class="pv-card" style="background:${hx(c.cardBg)};border-color:${hx(c.line)}"><div class="pv-img" style="background:${hx(c.line)}"></div><div class="pv-ct" style="color:${hx(c.cardInk)}">${n}</div><div class="pv-meta"><span class="pv-st">Live</span><span style="color:${hx(c.accent)};font-weight:700">Open dashboard \u2197</span></div></div>`;
    return `<div id="pv" style="font-family:${esc(f.stack)}"><div class="pv-page" style="background:${hx(c.pageBg)}">`
      +`<div class="pv-hdr" style="background:${hx(c.headerBg)}"><div class="pv-t" style="color:${hx(c.title)}">Navigation Hub</div><div class="pv-d" style="color:${hx(c.desc)}">Every dashboard in one place</div></div>`
      +`<div class="pv-tabs"><span class="pv-tab" style="background:${hx(c.cardBg)};color:${hx(c.title)};border-bottom-color:${hx(c.accent)}">Finance</span><span class="pv-tab" style="color:${hx(c.tabs)}">Sales</span><span class="pv-tab" style="color:${hx(c.tabs)}">Operations</span></div>`
      +`<div class="pv-sec" style="background:${hx(c.preview)}"><div class="pv-h" style="color:${hx(c.headings)}">Revenue</div><div class="pv-grid">${card('Revenue Overview')}${card('Monthly Trends')}</div></div></div></div>`;
  }
  function draw(){
    const y=$('body').scrollTop;
    let h='<div class="card"><h3>Preview</h3>'+preview()+'</div>';
    h+='<div class="card"><h3>Colour theme</h3><div class="themes">'+T.map((t,i)=>{const c=pal(t),l=lock(i);
      return `<button class="th${A.theme===t.id?' on':''}" data-th="${esc(t.id)}" ${l?'disabled':''}><span class="sw">${['pageBg','cardBg','title','accent','headings'].map(k=>`<i style="background:${hx(c[k])}"></i>`).join('')}</span><b>${esc(t.name)}</b><span class="s">${esc(t.tag)}</span>${l?PRO:''}</button>`;}).join('')+'</div>'
      +(P.pro?'':`<p class="note" style="margin-top:10px">The Free plan includes ${FREE} themes. Pro unlocks all ${T.length}, each with a matching dark mode.</p>`)+'</div>';
    h+=`<div class="card"><h3>Dark mode</h3><div class="switch"><div class="t"><b>Dark mode ${P.pro?'':'<span class="pro" style="position:static;margin-left:6px">PRO</span>'}</b><span class="s">Switches the selected theme to its matching dark version.</span></div><button class="tg${isDark()?' on':''}" id="dm" ${P.pro?'':'disabled'} aria-label="Dark mode"></button></div></div>`;
    h+='<div class="card"><h3>Font</h3><div class="fonts">'+F.map((f,i)=>{const l=lock(i);
      return `<button class="fo${A.font===f.id?' on':''}" data-fo="${esc(f.id)}" ${l?'disabled':''}><span class="aa" style="font-family:${esc(f.stack)}">Aa</span><span class="ft"><b style="font-family:${esc(f.stack)}">${esc(f.name)}</b><span class="s">${esc(f.tag)}</span></span>${l?PRO:''}</button>`;}).join('')+'</div>'
      +'<p class="note" style="margin-top:10px">One font for the whole hub. Titles, switch buttons, section headings, card names and descriptions each keep their own size and weight.</p></div>';
    GROUPS.forEach(g=>{
      h+=`<div class="card"><h3>${g.title}</h3><div class="opts">`+g.opts.map(o=>{const lk=g.pro&&g.pro.includes(o[0])&&!P.pro;
        return `<button class="opt${A[g.k]===o[0]?' on':''}" data-k="${g.k}" data-v="${o[0]}" ${lk?'disabled':''}><svg viewBox="0 0 48 32">${ICON[o[0]]}</svg><b>${o[1]}</b><span class="s">${o[2]}</span>${lk?PRO:''}</button>`;}).join('')+'</div></div>';
    });
    $('body').innerHTML=h;$('body').scrollTop=y;
    $('body').querySelectorAll('.th').forEach(b=>b.onclick=()=>{A.theme=b.dataset.th;draw();live();});
    $('body').querySelectorAll('.fo').forEach(b=>b.onclick=()=>{A.font=b.dataset.fo;draw();live();});
    $('body').querySelectorAll('.opt').forEach(b=>b.onclick=()=>{A[b.dataset.k]=b.dataset.v;draw();live();});
    if($('dm'))$('dm').onclick=()=>{A.dark=!A.dark;draw();live();};
  }
  draw();
  $('cancel').onclick=()=>tableau.extensions.ui.closeDialog('');
  $('save').onclick=()=>tableau.extensions.ui.closeDialog(JSON.stringify(Object.assign({},A)));
});
