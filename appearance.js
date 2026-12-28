'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const hx=c=>/^#[0-9a-f]{6}$/i.test(String(c||''))?c:'transparent';   /* only real colours reach a style attribute */
const ICON={
  stacked:'<rect x="3" y="3" width="42" height="7" rx="2"/><rect x="3" y="12.5" width="42" height="7" rx="2"/><rect x="3" y="22" width="42" height="7" rx="2"/>',
  board:'<rect x="3" y="3" width="12" height="26" rx="2"/><rect x="18" y="3" width="12" height="26" rx="2"/><rect x="33" y="3" width="12" height="26" rx="2"/>',
  fixed:'<rect x="3" y="7" width="11" height="18" rx="2"/><rect x="17" y="7" width="11" height="18" rx="2"/><rect x="31" y="7" width="14" height="18" rx="2" opacity=".28"/>',
  row:'<rect x="3" y="8" width="7" height="16" rx="1.5"/><rect x="12" y="8" width="7" height="16" rx="1.5"/><rect x="21" y="8" width="7" height="16" rx="1.5"/><rect x="30" y="8" width="7" height="16" rx="1.5"/><rect x="39" y="8" width="6" height="16" rx="1.5"/>',
  wrap3:'<rect x="3" y="3" width="13" height="12" rx="1.5"/><rect x="18" y="3" width="12" height="12" rx="1.5"/><rect x="32" y="3" width="13" height="12" rx="1.5"/><rect x="3" y="17" width="13" height="12" rx="1.5"/><rect x="18" y="17" width="12" height="12" rx="1.5"/>',
  fit:'<rect x="3" y="7" width="20" height="18" rx="2"/><rect x="26" y="7" width="19" height="18" rx="2"/>',
  section:'<rect x="3" y="3" width="42" height="26" rx="3" opacity=".3"/><rect x="8" y="9" width="14" height="14" rx="2"/><rect x="26" y="9" width="14" height="14" rx="2"/>',
  status:'<circle cx="9" cy="9" r="3.4"/><rect x="16" y="6.5" width="28" height="5" rx="2"/><circle cx="9" cy="23" r="3.4" opacity=".5"/><rect x="16" y="20.5" width="28" height="5" rx="2" opacity=".5"/>',
  cards:'<rect x="3" y="3" width="19" height="12" rx="2"/><rect x="26" y="3" width="19" height="12" rx="2"/><rect x="3" y="18" width="19" height="12" rx="2"/><rect x="26" y="18" width="19" height="12" rx="2"/>',
  manual:'<rect x="3" y="5" width="30" height="5" rx="2"/><rect x="3" y="13.5" width="42" height="5" rx="2"/><rect x="3" y="22" width="22" height="5" rx="2"/>',
  name:'<text x="4" y="22" font-size="15" font-weight="700" font-family="Segoe UI,Arial">A</text><text x="17" y="22" font-size="11" font-family="Segoe UI,Arial">\u2192</text><text x="31" y="22" font-size="15" font-weight="700" font-family="Segoe UI,Arial">Z</text>',
  count:'<rect x="4" y="20" width="8" height="8" rx="1.5"/><rect x="16" y="14" width="8" height="14" rx="1.5"/><rect x="28" y="8" width="8" height="20" rx="1.5"/><rect x="40" y="3" width="5" height="25" rx="1.5" opacity=".4"/>',
  'name-asc':'<text x="4" y="22" font-size="14" font-weight="700" font-family="Segoe UI,Arial">A</text><path d="M20 16h10m-4-4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2"/><text x="34" y="22" font-size="14" font-weight="700" font-family="Segoe UI,Arial">Z</text>',
  'name-desc':'<text x="4" y="22" font-size="14" font-weight="700" font-family="Segoe UI,Arial">Z</text><path d="M20 16h10m-4-4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2"/><text x="34" y="22" font-size="14" font-weight="700" font-family="Segoe UI,Arial">A</text>',
  'count-asc':'<rect x="6" y="20" width="8" height="8" rx="1.5"/><rect x="20" y="13" width="8" height="15" rx="1.5"/><rect x="34" y="5" width="8" height="23" rx="1.5"/>',
  'count-desc':'<rect x="6" y="5" width="8" height="23" rx="1.5"/><rect x="20" y="13" width="8" height="15" rx="1.5"/><rect x="34" y="20" width="8" height="8" rx="1.5"/>',
  asc:'<path d="M24 5l9 10h-6v12h-6V15h-6z"/>',
  desc:'<path d="M24 27l9-10h-6V5h-6v12h-6z"/>',
  list:'<rect x="3" y="4" width="42" height="5" rx="2"/><rect x="3" y="13.5" width="42" height="5" rx="2"/><rect x="3" y="23" width="42" height="5" rx="2"/>'
};
const GROUPS=[
  {k:'arrange',title:'Layout',opts:[['stacked','Stacked','Groups in rows'],['board','Board','Groups as columns']]},
  {k:'boardCols',title:'Board columns',onlyIf:['arrange','board'],opts:[['row','One row','All columns side by side, equal width'],['wrap3','3 per row','Equal columns, wrapping to the next row']]},
  {k:'fit',title:'Cards',opts:[['fixed','Fixed size','Three equal slots per row'],['fit','Fit container','1 to 3 cards fill the row']]},
  {k:'groupBy',title:'Group by',opts:[['section','Group','Hierarchy groups'],['status','Status','One area per status']]},
  {k:'sort',title:'Sort by',cols:3,opts:[['manual','As added','Order dashboards were added'],['name','Alphabetical','Tabs, groups and dashboards by name'],['count','Number of dashboards','Tabs and groups by how many dashboards they hold']]},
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
  function draw(){
    const y=$('body').scrollTop;
    let h='<div class="card"><h3>Colour theme</h3><div class="themes">'+T.map((t,i)=>{const c=pal(t),l=lock(i);
      return `<button class="th${A.theme===t.id?' on':''}" data-th="${esc(t.id)}" ${l?'disabled':''}><span class="sw">${['pageBg','cardBg','title','accent','headings'].map(k=>`<i style="background:${hx(c[k])}"></i>`).join('')}</span><b>${esc(t.name)}</b><span class="s">${esc(t.tag)}</span>${l?PRO:''}</button>`;}).join('')+'</div>'
      +(P.pro?'':`<p class="note" style="margin-top:10px">The Free plan includes ${FREE} themes. Pro unlocks all ${T.length}, each with a matching dark mode.</p>`)+'</div>';
    h+=`<div class="card"><h3>Dark mode</h3><div class="switch"><div class="t"><b>Dark mode ${P.pro?'':'<span class="pro" style="position:static;margin-left:6px">PRO</span>'}</b><span class="s">Switches the selected theme to its matching dark version.</span></div><button class="tg${isDark()?' on':''}" id="dm" ${P.pro?'':'disabled'} aria-label="Dark mode"></button></div></div>`;
    h+=`<div class="card"><h3>Pop-up windows</h3><div class="switch"><div class="t"><b>Resizable pop-up windows</b><span class="s">${P.canWin
      ?'Opens Add dashboard, Export / Import and the other pop-ups as their own window, so you can resize and move them. This is your personal setting and applies from the next pop-up you open.'
      :'Pop-ups always fit your screen. Resizable pop-up windows need a newer version of Tableau.'}</span></div><button class="tg${A.popWin?' on':''}" id="pw" ${P.canWin?'':'disabled'} aria-label="Resizable pop-up windows"></button></div></div>`;
    h+='<div class="card"><h3>Font</h3><div class="fonts">'+F.map((f,i)=>{const l=lock(i);
      return `<button class="fo${A.font===f.id?' on':''}" data-fo="${esc(f.id)}" ${l?'disabled':''}><span class="aa" style="font-family:${esc(f.stack)}">Aa</span><span class="ft"><b style="font-family:${esc(f.stack)}">${esc(f.name)}</b><span class="s">${esc(f.tag)}</span></span>${l?PRO:''}</button>`;}).join('')+'</div>'
      +'<p class="note" style="margin-top:10px">One font for the whole hub. Titles, tabs, group headings, card names and descriptions each keep their own size and weight.</p></div>';
    GROUPS.forEach(g=>{
      if(g.onlyIf&&A[g.onlyIf[0]]!==g.onlyIf[1])return;
      if(g.k==='sort'){
        const dir=A.sortDir==='desc'?'desc':'asc',curS=(A.sortBy==='name'||A.sortBy==='count')?A.sortBy:'manual';
        h+=`<div class="card"><h3>${g.title}</h3><div class="opts" style="grid-template-columns:repeat(3,1fr)">`+g.opts.map(o=>{
          const on=curS===o[0],two=o[0]!=='manual';
          return `<div class="opt sopt${on?' on':''}" role="button" tabindex="0" data-k="sort" data-v="${o[0]}" aria-pressed="${on}"><svg viewBox="0 0 48 32">${ICON[o[0]]}</svg><b>${o[1]}</b><span class="s">${o[2]}</span>`
            +(two?`<span class="dir" role="group" aria-label="${o[1]} order"><button type="button" class="dbtn${on&&dir==='asc'?' sel':''}" data-sd="${o[0]}:asc" title="${o[0]==='name'?'A to Z':'Fewest first'}">Asc</button><button type="button" class="dbtn${on&&dir==='desc'?' sel':''}" data-sd="${o[0]}:desc" title="${o[0]==='name'?'Z to A':'Most first'}">Desc</button></span>`:'')
            +`</div>`;}).join('')+'</div></div>';return;}
      h+=`<div class="card"><h3>${g.title}</h3><div class="opts${g.cols===5?' c5':''}"${g.cols?' style="grid-template-columns:repeat('+g.cols+',1fr)"':''}>`+g.opts.map(o=>{const lk=g.pro&&g.pro.includes(o[0])&&!P.pro;
        const cur=g.k==='sort'?(A.sortBy==='name'||A.sortBy==='count'?A.sortBy+'-'+(A.sortDir==='desc'?'desc':'asc'):'manual'):A[g.k];
        return `<button class="opt${cur===o[0]?' on':''}" data-k="${g.k}" data-v="${o[0]}" ${lk?'disabled':''}><svg viewBox="0 0 48 32">${ICON[o[0]]}</svg><b>${o[1]}</b><span class="s">${o[2]}</span>${lk?PRO:''}</button>`;}).join('')+'</div></div>';
    });
    $('body').innerHTML=h;$('body').scrollTop=y;
    $('body').querySelectorAll('.th').forEach(b=>b.onclick=()=>{A.theme=b.dataset.th;draw();live();});
    $('body').querySelectorAll('.fo').forEach(b=>b.onclick=()=>{A.font=b.dataset.fo;draw();live();});
    $('body').querySelectorAll('.opt:not(.sopt)').forEach(b=>b.onclick=()=>{A[b.dataset.k]=b.dataset.v;draw();live();});
    $('body').querySelectorAll('.sopt').forEach(c=>{
      const pick=()=>{const v=c.dataset.v;if(v==='manual'){A.sortBy='manual';A.sortDir='asc';}else{if(A.sortBy!==v)A.sortDir='asc';A.sortBy=v;}draw();live();};   /* choosing a card starts at Asc */
      c.onclick=pick;c.onkeydown=e=>{if((e.key==='Enter'||e.key===' ')&&e.target===c){e.preventDefault();pick();}};});
    $('body').querySelectorAll('.dbtn').forEach(b=>b.onclick=e=>{e.stopPropagation();const p=b.dataset.sd.split(':');A.sortBy=p[0];A.sortDir=p[1];draw();live();});
    if($('dm'))$('dm').onclick=()=>{A.dark=!A.dark;draw();live();};
    if($('pw'))$('pw').onclick=()=>{A.popWin=!A.popWin;draw();};
  }
  draw();
  $('cancel').onclick=()=>tableau.extensions.ui.closeDialog('');
  $('save').onclick=()=>tableau.extensions.ui.closeDialog(JSON.stringify(Object.assign({},A)));
});
