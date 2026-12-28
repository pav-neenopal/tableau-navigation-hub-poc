/* Navigation Hub V1 - Tableau Dashboard Extension (Free tier) */
'use strict';
const $ = (id) => document.getElementById(id);
const state = { rows: [], sectors: [], activeSector: '', status: 'All', worksheetName: '', images: {}, pendingImageLink: '' };
let isAuthoring=false;
const LV_FIELDS=['Dashboard Tab Name','Dashboard Category','Dashboard Level 3','Dashboard Level 4'];   /* data slot of each level */
const TYPE_NAME={tab:'Tab',group:'Group'};   /* Tab = a row of tabs, one value shown at a time; Group = every value always visible in its own container */
const LV_DEFAULT=['Dashboards','General','General','General'];
const cleanName=v=>String(v==null?'':v).replace(/[\u0000-\u001f]/g,'').trim().slice(0,40);
function lvNames(){const n=state.theme&&state.theme.lvNames,o={};if(n&&typeof n==='object')[0,1,2,3].forEach(s=>{const v=cleanName(n[s]);if(v)o[s]=v;});return o;}
const lvName=slot=>lvNames()[slot]||'';
const lvLabel=(l,i)=>'Level '+(i+1)+(lvName(l.slot)?' \u00b7 '+lvName(l.slot):'')+' \u00b7 '+TYPE_NAME[l.type];   /* e.g. Level 1 \u00b7 Business Unit \u00b7 Tab */
/* Hierarchy = ordered list of levels {slot,type}. type 'tab' = one value visible at a time (buttons), 'group' = always visible containers.
   Free uses the first and last level only, as Tab -> Group. Pro uses all levels (up to 4) with any type. */
function hierCfg(){const h=state.theme.hier;return(Array.isArray(h)&&h.length>=2&&h.length<=4&&h.every(l=>l&&l.slot>=0&&l.slot<=3&&(l.type==='tab'||l.type==='group')))?h.map(l=>({slot:l.slot,type:l.type})):[{slot:0,type:'tab'},{slot:1,type:'group'}];}
function levels(){const h=hierCfg();return isPro()?h:[{slot:h[0].slot,type:'tab'},{slot:h[h.length-1].slot,type:'group'}];}
const lvVal=(r,l)=>norm(r[LV_FIELDS[l.slot]])||LV_DEFAULT[l.slot];
/* ---- pop-up size: every dialog is fitted to the screen so its buttons are always reachable.
   "Resizable window" mode opens pop-ups as their own window that the user can resize and move (only where the API offers DialogStyle.Window).
   It is a personal setting saved in this browser, on by default in Tableau Desktop. ---- */
const POPWIN_KEY='navhub.popupWindow';
const canWin=()=>!!(window.tableau&&tableau.DialogStyle&&tableau.DialogStyle.Window);
function popWin(){
  if(!canWin())return false;
  let v=null;try{v=localStorage.getItem(POPWIN_KEY);}catch(e){}
  if(v!==null)return v==='1';
  try{return String(tableau.extensions.environment.context).toLowerCase()==='desktop';}catch(e){return false;}
}
function setPopWin(on){try{localStorage.setItem(POPWIN_KEY,on?'1':'0');}catch(e){}}
function dlgOpts(w,h,style){
  const s=window.screen||{},aw=Number(s.availWidth)||0,ah=Number(s.availHeight)||0;
  const o={width:Math.round(aw?Math.max(360,Math.min(w,aw-80)):w),height:Math.round(ah?Math.max(320,Math.min(h,ah-140)):h)};   /* room for Tableau's title bar and the taskbar */
  if(window.tableau&&tableau.DialogStyle)o.dialogStyle=popWin()?tableau.DialogStyle.Window:(style==='modeless'?tableau.DialogStyle.Modeless:tableau.DialogStyle.Modal);
  return o;
}
const FREE_LIMIT=25;const isPro=()=>state.license==='pro';
document.body.classList.add('viewer');
const DEFAULT_THEME={title:{text:'Navigation Hub',color:'',font:'',size:26,w:null,h:null},desc:{text:'',color:'',font:'',size:14,w:null,h:null},logo:{src:'',w:null,h:56},header:{radius:10,height:null,padding:16,outer:0},summary:{radius:10,height:null,padding:12,outer:0,bg:''},tile:{w:null,h:null,bg:''},tileTitle:{},tileNum:{},statusColors:{},tabs:{},headings:{},headerBg:'',pageBg:'',preset:'slate',font:'modern'};
state.cardStyles={};state.sheetRows=[];state.manual=[];state.session=null;state.search={};state.lastTab=null;state.listMode=false;state.link=null;state.iid='';state.skipDetect=false;state.cols=4;state.license='free';
state.theme=JSON.parse(JSON.stringify(DEFAULT_THEME));
function px(v){return (v||v===0)?v+'px':'';}
/* ---- colour helpers; dark mode derives dark versions of whatever colours the author picked ---- */
const hex2rgb=h=>{const m=/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(h||'').trim());if(!m)return null;let x=m[1];if(x.length===3)x=x.split('').map(c=>c+c).join('');return[0,2,4].map(i=>parseInt(x.substr(i,2),16));};
const rgb2hex=v=>'#'+v.map(n=>Math.max(0,Math.min(255,Math.round(n))).toString(16).padStart(2,'0')).join('');
function rgb2hsl(c){const r=c[0]/255,g=c[1]/255,b=c[2]/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;let h=0,s=0;
  if(mx!==mn){const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?((g-b)/d+(g<b?6:0)):mx===g?(b-r)/d+2:(r-g)/d+4;h/=6;}return[h,s,l];}
function hsl2rgb(c){const h=c[0],s=c[1],l=c[2];if(!s)return[l*255,l*255,l*255];
  const f=(p,q,t)=>{t=(t+1)%1;return t<1/6?p+(q-p)*6*t:t<1/2?q:t<2/3?p+(q-p)*(2/3-t)*6:p;},q=l<.5?l*(1+s):l+s-l*s,p=2*l-q;
  return[f(p,q,h+1/3)*255,f(p,q,h)*255,f(p,q,h-1/3)*255];}
/* role: 'bg' -> deep version of the same hue, 'text' -> light version, 'accent' -> brightened so it reads on dark */
function darkOf(c,role){const rgb=hex2rgb(c);if(!rgb)return c;let h=rgb2hsl(rgb),l=h[2],s=h[1];
  if(role==='bg'){l=.08+(1-l)*.2;s*=.7;}else if(role==='text'){l=Math.max(.74,1-l);s*=.8;}else{l=Math.min(.78,Math.max(.58,1-l+.12));}
  return rgb2hex(hsl2rgb([h[0],s,l]));}
const DM=()=>isPro()&&!!state.theme.dark;
/* ---- colour themes and fonts ----
   Every theme has a light palette and a matching dark palette. Free gets the first FREE_PRESETS themes and fonts (light only);
   Pro gets all of them plus dark mode. There are no per-element custom colours or fonts on either plan. */
const FREE_PRESETS=3;
const TK=['pageBg','headerBg','title','desc','accent','tabs','headings','summaryBg','tileBg','tileTitle','tileNum','cardBg','cardInk','line','preview'];
const pal=v=>Object.fromEntries(TK.map((k,i)=>[k,v[i]]));
const mkTheme=(id,name,tag,light,dark)=>({id,name,tag,light:pal(light),dark:pal(dark)});
const THEMES=[
  mkTheme('slate','Executive Slate','Cool greys with a navy accent. Calm and corporate.',
    ['#f4f6f9','#ffffff','#1b2a41','#5b6b82','#2f4b7c','#55637a','#6b7a90','transparent','#ffffff','#6b7a90','#1b2a41','#ffffff','#1b2a41','#e1e6ee','#e8edf4'],
    ['#12161d','#181d26','#eef1f6','#a3adbd','#7f9fd6','#b2bccb','#8792a4','transparent','#1c222c','#98a3b4','#eef1f6','#1c222c','#e9edf3','#2c3442','#252c38']),
  mkTheme('ivory','Ivory Ledger','Warm paper tones with an oxblood accent. Classic and refined.',
    ['#f7f3ec','#fffdf8','#2b2623','#7a6e63','#8c2f39','#6d6259','#8a7d70','transparent','#fffdf8','#8a7d70','#2b2623','#fffdf9','#2b2623','#e8dfd2','#efe7da'],
    ['#1a1714','#211d19','#f3ece2','#b5a99b','#d9737e','#c2b6a8','#998c7e','transparent','#26211c','#a89b8d','#f3ece2','#26211c','#efe7dc','#3a332b','#2f2923']),
  mkTheme('onyx','Onyx Amber','Crisp monochrome with an amber accent. Sharp and editorial.',
    ['#f5f5f4','#ffffff','#1c1c1e','#636366','#a16207','#57575c','#77777c','transparent','#ffffff','#77777c','#1c1c1e','#ffffff','#1c1c1e','#e4e4e2','#ececea'],
    ['#121212','#1a1a1a','#f4f4f2','#a8a8a4','#f0b43c','#b8b8b4','#8e8e8a','transparent','#1e1e1e','#9e9e9a','#f4f4f2','#1e1e1e','#f0f0ee','#303030','#282828']),
  mkTheme('sage','Sage Boardroom','Soft greens with a forest accent. Fresh but formal.',
    ['#f1f5f2','#ffffff','#1f3a2e','#5f7066','#2f6b4f','#56685d','#6f8277','transparent','#ffffff','#6f8277','#1f3a2e','#ffffff','#1f3a2e','#dbe5de','#e3ebe5'],
    ['#111814','#161f1a','#e8f1eb','#9fb2a6','#6fc19a','#adc0b3','#84978a','transparent','#1a241e','#93a699','#e8f1eb','#1a241e','#e4eee7','#2a3a31','#223029']),
  mkTheme('frost','Nordic Frost','Icy blues with a teal accent. Crisp and modern.',
    ['#eef4f7','#ffffff','#16324f','#5a7088','#1f7a8c','#4f6578','#6c8396','transparent','#ffffff','#6c8396','#16324f','#ffffff','#16324f','#d8e4eb','#e1ecf1'],
    ['#0d1620','#121d29','#e6f0f6','#9cb2c4','#5cc3d3','#a9bfd0','#8098ac','transparent','#16222f','#93a9bb','#e6f0f6','#16222f','#e2edf4','#263849','#1e2e3d']),
  mkTheme('indigo','Royal Indigo','Lavender greys with a deep indigo accent. Confident.',
    ['#f3f2f8','#ffffff','#1f1b4d','#67658a','#4b3fa8','#5c5a80','#7a789c','transparent','#ffffff','#7a789c','#1f1b4d','#ffffff','#1f1b4d','#e2e0ef','#e9e7f4'],
    ['#13121f','#191828','#ecebf7','#a9a7c6','#9d93f0','#b6b4d2','#8b89ab','transparent','#1e1d30','#a09ebe','#ecebf7','#1e1d30','#e8e7f5','#31304a','#28273e']),
  mkTheme('bordeaux','Bordeaux Reserve','Blush greys with a wine accent. Luxurious and understated.',
    ['#f6f2f3','#ffffff','#3a1f2b','#7d6670','#7b1e3a','#6e5862','#8d7680','transparent','#ffffff','#8d7680','#3a1f2b','#ffffff','#3a1f2b','#eadde2','#f0e6ea'],
    ['#1a1215','#21171b','#f4e9ed','#b9a2ab','#e07a98','#c6b0b9','#9c8690','transparent','#271b20','#ad97a0','#f4e9ed','#271b20','#f0e4e9','#3d2c33','#33242a']),
  mkTheme('admiralty','Admiralty Gold','Navy and antique gold on ivory. Premium, ceremonial.',
    ['#f5f3ee','#ffffff','#14233c','#5d6878','#9a7b2f','#4d5a6d','#7a8494','transparent','#ffffff','#7a8494','#14233c','#ffffff','#14233c','#e4e0d6','#ebe7dd'],
    ['#0f1a2b','#15233a','#f1f5fb','#a9b7cc','#d4af37','#b4c0d3','#8fa0b8','transparent','#18263d','#9fb0c8','#f1f5fb','#18263d','#eef3fa','#2a3b57','#22324d']),
  mkTheme('graphite','Graphite Copper','Charcoal greys with a copper glow. Bold and sophisticated.',
    ['#f4f3f1','#ffffff','#22252a','#6b6f76','#b06a3b','#5d6168','#7d8189','transparent','#ffffff','#7d8189','#22252a','#ffffff','#22252a','#e3e1dd','#eceae6'],
    ['#17191d','#1f2228','#f2f2f0','#a3a7ae','#d08a5b','#b3b7be','#8e939b','transparent','#22262d','#9ba0a8','#f2f2f0','#22262d','#eeeeec','#30353d','#2b3038'])];
/* system fonts only: nothing is downloaded, so it works behind any firewall. Sizes and weights per role are set in styles.css */
const FONTS=[
  {id:'modern',name:'Modern Sans',tag:'Segoe UI. Clean and neutral.',stack:"'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif"},
  {id:'tableau',name:'Tableau',tag:'Matches the look of Tableau.',stack:"'Tableau Book', 'Tableau Regular', 'Segoe UI', Arial, sans-serif"},
  {id:'classic',name:'Classic Serif',tag:'Georgia. Formal, report style.',stack:"Georgia, Cambria, 'Times New Roman', serif"},
  {id:'humanist',name:'Humanist',tag:'Calibri. Friendly, Office-like.',stack:"Calibri, Candara, 'Segoe UI', 'Gill Sans', Arial, sans-serif"},
  {id:'geometric',name:'Geometric',tag:'Century Gothic. Modern and airy.',stack:"'Century Gothic', 'Avenir Next', Avenir, Futura, 'Segoe UI', sans-serif"},
  {id:'editorial',name:'Editorial Serif',tag:'Palatino. Annual-report elegance.',stack:"'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif"},
  {id:'swiss',name:'Swiss Grotesk',tag:'Helvetica. Crisp and precise.',stack:"'Helvetica Neue', Helvetica, Arial, sans-serif"},
  {id:'trebuchet',name:'Trebuchet',tag:'Trebuchet MS. Compact and readable.',stack:"'Trebuchet MS', 'Lucida Grande', 'Segoe UI', sans-serif"}];
const themeList=()=>isPro()?THEMES:THEMES.slice(0,FREE_PRESETS);
const fontList=()=>isPro()?FONTS:FONTS.slice(0,FREE_PRESETS);
function preset(){const id=state.theme&&state.theme.preset;return themeList().find(x=>x.id===id)||THEMES[0];}   /* a Pro or removed theme falls back to Executive Slate */
function hubFont(){const id=state.theme&&state.theme.font;return fontList().find(x=>x.id===id)||FONTS[0];}
/* Container colours, both derived from the page background so containers stand out from it and from the cards.
   Light background -> darker border and a slightly darker fill; dark background -> lighter border and a slightly lighter fill. */
function containerColors(bg){
  const m=/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(bg||'').trim());let h=m?m[1]:'f5f7fa';
  if(h.length===3)h=h.split('').map(c=>c+c).join('');
  const rgb=[0,2,4].map(i=>parseInt(h.substr(i,2),16));
  const lin=rgb.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);});
  const light=(.2126*lin[0]+.7152*lin[1]+.0722*lin[2])>.4,to=light?0:255;
  const mix=k=>'rgb('+rgb.map(v=>Math.round(v+(to-v)*k)).join(',')+')';
  const ks=[0,1,2,3];   /* one shade per nesting depth, so inner containers differ from the ones around them */
  return {light,fill:ks.map(k=>mix(light?.09+.07*k:.08+.045*k)),border:ks.map(k=>mix(light?.2+.07*k:.2+.05*k))};
}
function applyTheme(){
  const t=state.theme,r=document.documentElement.style,P=preset(),F=hubFont(),dm=DM(),c=dm?P.dark:P.light,pro=isPro();
  const set=(v,x)=>x?r.setProperty(v,x):r.removeProperty(v);
  const te=$('appTitle');te.textContent=t.title.text||DEFAULT_THEME.title.text;te.style.color='';te.style.fontFamily='';te.style.fontSize='';
  $('titleBox').style.width=px(t.title.w);$('titleBox').style.height=px(t.title.h);
  const d=t.desc,de=$('appDesc'),db=$('descBox');
  de.textContent=d.text||(isAuthoring?'Add description':'');de.classList.toggle('placeholder',!d.text);
  de.style.color='';de.style.fontFamily='';de.style.fontSize='';
  db.style.width=px(d.w);db.style.height=px(d.h);db.hidden=!d.text&&!isAuthoring;
  const has=pro&&!!t.logo.src,lb=$('logoBox');
  if(has)$('logoImg').src=t.logo.src;$('logoImg').hidden=!has;$('logoEmpty').hidden=has;$('logoRemoveBtn').hidden=!has;
  lb.hidden=!pro||(!has&&!isAuthoring);lb.style.height=px(t.logo.h||56);lb.style.width=px(t.logo.w);
  const hb=$('headerBox'),H0=DEFAULT_THEME.header;hb.style.borderRadius=px(H0.radius);hb.style.height=px(H0.height);hb.style.padding=px(H0.padding);hb.style.margin=px(H0.outer);   /* header layout is fixed */
  const sb=$('summaryBox'),s=t.summary;sb.style.borderRadius=px(s.radius);sb.style.height=px(s.height);sb.style.padding=px(s.padding);sb.style.margin=px(s.outer)+' '+px(s.outer)+' '+(s.outer?px(s.outer):'15px');
  /* colours come only from the selected theme: its light palette, or its dark palette when Pro dark mode is on */
  document.body.classList.toggle('dark',dm);
  [['--page-bg','pageBg'],['--header-bg','headerBg'],['--summary-bg','summaryBg'],['--accent','accent'],['--title-ink','title'],['--desc-ink','desc'],['--tab-ink','tabs'],['--heading-ink','headings'],
   ['--tile-bg','tileBg'],['--tile-title-ink','tileTitle'],['--tile-num-ink','tileNum'],['--card-bg','cardBg'],['--card-ink','cardInk'],['--card-line','line'],['--preview-bg','preview']].forEach(([v,k])=>set(v,c[k]));
  const cc=containerColors(c.pageBg);cc.fill.forEach((f,k)=>{r.setProperty('--cf'+k,f);r.setProperty('--cb'+k,cc.border[k]);});
  const ink=lt=>lt?['#1f2937','#566072']:['#eef2f7','#b6c0ce'],pi=ink(cc.light),hd=ink(/^#/.test(c.headerBg)?containerColors(c.headerBg).light:cc.light);
  r.setProperty('--ink',pi[0]);r.setProperty('--ink-soft',pi[1]);r.setProperty('--hdr-ink',hd[0]);r.setProperty('--hdr-ink-soft',hd[1]);
  if(dm){set('--dk-s1',c.cardBg);set('--dk-s2',c.preview);set('--dk-line',c.line);}else ['--dk-s1','--dk-s2','--dk-line'].forEach(v=>r.removeProperty(v));
  /* one font family for the whole hub; each text role keeps its own size and weight (styles.css) */
  r.fontFamily=F.stack;
}
function mergeTheme(t){const m=Object.assign({},DEFAULT_THEME,t);['title','desc','logo','header','summary','tile','tileTitle','tileNum','tabs','headings'].forEach(k=>{m[k]=Object.assign({},DEFAULT_THEME[k],t[k]||{});});return m;}
async function saveTheme(){
  if(!isAuthoring) throw new Error('Editing is only available in authoring mode.');
  tableau.extensions.settings.set('hub.theme',JSON.stringify(state.theme));
  await tableau.extensions.settings.saveAsync();
}
async function openDialog(payload,page){
  if(!isAuthoring) return null;
  try{
    const url=new URL(page||'dialog.html',location.href).href;
    const sz=payload.size||{width:420,height:Math.min(780,payload.groups.reduce((s,g)=>s+(g.numsOnly?50:(g.colorOnly?120:(g.textOnly?110:(g.allowText?330:270))))+Math.ceil((g.nums||[]).length/2)*66,130))};
    const opts=dlgOpts(sz.width,sz.height,'modeless');   /* modeless: the hub stays visible while editing */
    const res=await tableau.extensions.ui.displayDialogAsync(url,JSON.stringify(payload),opts);
    return res?JSON.parse(res):null;
  }catch(e){ console.warn('Dialog closed or failed:',e); if(e&&e.errorCode&&e.errorCode!=='dialog-closed-by-user') $('dataState').textContent='Dialog error: '+e.message; return null; }
}
/* Live preview: the dialog broadcasts its values on every change, the hub applies them at once.
   Save keeps them; Cancel / closing the dialog restores the snapshot taken before it opened. */
async function dlg(payload,mutate,after,page){
  const lm=state.listMode,snap=JSON.stringify({t:state.theme,c:state.cardStyles}),ch=window.BroadcastChannel?new BroadcastChannel('navhub-live'):null;
  if(ch)ch.onmessage=e=>{if(e.data&&e.data.live){mutate(e.data.live);after();}};
  const r=await openDialog(payload,page);
  if(ch)ch.close();
  if(r){mutate(r);after();return true;}
  const s=JSON.parse(snap);state.theme=s.t;state.cardStyles=s.c;state.listMode=lm;after();return false;
}
const redraw=()=>{applyTheme();render();};
async function persist(){try{await saveTheme();}catch(e){alert('Could not save: '+e.message);}}
const WH=[{key:'w',label:'Width (px)'},{key:'h',label:'Height (px)'}];
const BOX=[{key:'radius',label:'Corner rounding (px)'},{key:'height',label:'Height (px)'},{key:'padding',label:'Inner padding (px)'},{key:'outer',label:'Outer padding (px)'}];
const proNums=n=>isPro()?n:[];   /* sizes and dimensions are Pro; Free edits text, font and colours only */
async function editTitle(){
  if(await dlg({heading:'Edit title',groups:[{key:'title',label:'Title',allowText:true,textOnly:true,nums:proNums(WH),values:state.theme.title}]},r=>{state.theme.title=Object.assign({},state.theme.title,r.title);},redraw))persist();
}
async function editDesc(){
  if(await dlg({heading:'Edit description',groups:[{key:'desc',label:'Description',allowText:true,textOnly:true,nums:proNums(WH),values:state.theme.desc}]},r=>{state.theme.desc=Object.assign({},state.theme.desc,r.desc);if(!r.desc.text)state.theme.desc.text='';},redraw))persist();
}
async function editLogoSize(){
  if(!isPro())return;
  if(await dlg({heading:'Logo size',groups:[{key:'logo',label:'Logo container',numsOnly:true,nums:WH,values:state.theme.logo}]},r=>{state.theme.logo=Object.assign({},state.theme.logo,r.logo);},redraw))persist();
}
async function editStatusColors(){
  const all=[...new Set(allRows().map(r=>r.Status))],sc=state.theme.statusColors||{};
  const statuses=[{key:'__all',label:'All statuses / Total'}].concat(all.map(s=>({key:skey(s),label:s})))
    .map(x=>({key:x.key,label:x.label,color:/^#[0-9a-f]{6}$/i.test(sc[x.key]||'')?sc[x.key]:'',fallback:defaultAccent(x.key==='__all'?'__all':x.label)}));
  const mutate=r=>{if(!r||typeof r!=='object')return;const o={};Object.keys(r).forEach(k=>{const c=r[k]&&r[k].color;if(/^#[0-9a-f]{6}$/i.test(c||''))o[k]=c.toLowerCase();});state.theme.statusColors=o;};
  if(await dlg({size:{width:720,height:640},statuses},mutate,redraw,'colors.html'))persist();
}
async function editSummary(){
  if(!isPro())return;
  if(await dlg({heading:'Summary layout',groups:[{key:'summary',label:'Summary container',numsOnly:true,nums:BOX,values:state.theme.summary}]},r=>{state.theme.summary=Object.assign({},state.theme.summary,r.summary);},redraw))persist();
}
async function editTile(){
  if(!isPro())return;
  if(await dlg({heading:'Tile size',groups:[{key:'tile',label:'All tiles',numsOnly:true,nums:WH,values:state.theme.tile}]},r=>{state.theme.tile=Object.assign({},state.theme.tile,r.tile);},redraw))persist();
}
async function logoFromFile(file){
  if(!isAuthoring||!file)return;
  try{
    const data=await new Promise((res,rej)=>{const f=new FileReader();f.onload=()=>res(f.result);f.onerror=rej;f.readAsDataURL(file);});
    const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=data;});
    const s=Math.min(1,400/img.width,200/img.height);const cv=document.createElement('canvas');cv.width=Math.round(img.width*s);cv.height=Math.round(img.height*s);
    cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
    state.theme.logo=Object.assign({},state.theme.logo,{src:cv.toDataURL('image/png')});applyTheme();persist();
  }catch(e){alert('Logo could not be saved: '+e.message);}
}
function norm(v){ return String(v ?? '').trim(); }
function safeLink(u){u=norm(u);return /^https?:\/\//i.test(u)?u:'#';}
/* ---- multi-version cards: rows with the same levels and name are versions of one dashboard (different link, own Version tag) ---- */
const rid=r=>r.manualId||r['Dashboard Link'];
const vKey=r=>LV_FIELDS.map(f=>norm(r[f]).toLowerCase()).join('\u0001')+'\u0002'+norm(r['Dashboard Name']).toLowerCase();
const verLabel=r=>norm(r.Version)||'Default';
const allRows=()=>state.sheetRows.concat(state.manual);
const dashCount=()=>new Set(allRows().map(vKey)).size;
function pickVersion(k,vs){const v=vs.find(x=>rid(x)===state.vsel[k]);return v||vs.find(x=>/^prod(uction)?$/i.test(norm(x.Version)))||vs[0];}
function primaryLinkFor(row){const k=vKey(row);return(state.manual.find(m=>vKey(m)===k)||row)['Dashboard Link'];}
function forgetCard(gone){
  const sibs=state.manual.filter(m=>m!==gone&&vKey(m)===vKey(gone)),pk=gone['Dashboard Link'];
  if(!sibs.length){delete state.images[pk];delete state.cardStyles[pk];return;}
  if(state.manual.find(m=>vKey(m)===vKey(gone))===gone){const nk=sibs[0]['Dashboard Link'];['images','cardStyles'].forEach(k=>{if(state[k][pk]){state[k][nk]=state[k][pk];delete state[k][pk];}});}   /* the card's image and format follow the next version */
}
function bindVsel(root){root.querySelectorAll('[data-vsel]').forEach(s=>s.addEventListener('change',()=>{state.vsel[s.dataset.vsel]=s.value;rebuildRows();render();}));}
/* ---- access control: Users / UserGroups are stored on each dashboard; viewers are filtered by an access worksheet built from the CSV ---- */
const splitList=s=>[...new Set(String(s||'').split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean))];
function dashGroups(){const m=new Map();allRows().forEach(r=>{const k=vKey(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r);});return[...m.values()];}
const accessOn=()=>isPro()&&!!(state.theme.access&&state.theme.access.on);
const accessActive=()=>accessOn()&&(!isAuthoring||state.accessPreview);   /* authors see everything unless they preview */
const accessKey=(r,m)=>hierCfg().slice(0,m).map(l=>lvVal(r,l).toLowerCase()).join('\u0001')+'\u0002'+norm(r['Dashboard Name']).toLowerCase();
const cellText=c=>norm(c&&c.formattedValue!==undefined&&c.formattedValue!==null?c.formattedValue:(c&&c.value));
const cellTrue=c=>c&&(c.value===true||/^true$/i.test(String(c.value))||/^true$/i.test(String(c.formattedValue)));
async function readSheet(ws){
  if(ws.getSummaryDataReaderAsync){const rd=await ws.getSummaryDataReaderAsync(10000,{ignoreSelection:true});let columns=null,rows=[];for(let i=0;i<rd.pageCount;i++){const pg=await rd.getPageAsync(i);columns=pg.columns;rows=rows.concat(pg.data);}await rd.releaseAsync();return{columns:columns||[],rows};}
  const t=await ws.getSummaryDataAsync({ignoreSelection:true,maxRows:0});return{columns:t.columns,rows:t.data};
}
/* finds the worksheet that has Dashboard Name + Allowed (and Level 1..n) and keeps the dashboards the current viewer is allowed to see */
async function loadAccess(){
  state.allowed=null;state.accessErr='';
  if(!accessOn())return;
  try{
    for(const ws of tableau.extensions.dashboardContent.dashboard.worksheets){
      const t=await readSheet(ws),names=t.columns.map(c=>String(c.fieldName).toLowerCase().replace(/[^a-z0-9]/g,''));
      const ia=names.indexOf('allowed'),inm=names.indexOf('dashboardname');if(ia<0||inm<0)continue;
      const lv=[];names.forEach((n,i)=>{const m=/^level(\d+)$/.exec(n);if(m)lv[+m[1]-1]=i;});
      let m=0;while(lv[m]!==undefined)m++;
      const set=new Set();
      t.rows.forEach(row=>{if(!cellTrue(row[ia]))return;const v=[];for(let p=0;p<m;p++)v.push(cellText(row[lv[p]]).toLowerCase());set.add(v.join('\u0001')+'\u0002'+cellText(row[inm]).toLowerCase());});
      state.allowed={set,m,sheet:ws.name};return;
    }
    state.accessErr='The access worksheet (Dashboard Name and Allowed) was not found on this dashboard.';
  }catch(e){state.accessErr='The access worksheet could not be read: '+e.message;}
}
function updateAccessUi(){const b=$('accessViewBtn');if(!b)return;b.hidden=!accessOn();b.textContent='Preview access: '+(state.accessPreview?'On':'Off');}
function downloadAccessCsv(){
  const H=hierCfg(),out=[H.map((l,i)=>'Level '+(i+1)).concat(['Dashboard Name','User','User Group'])];
  dashGroups().forEach(vs=>{const p=vs[0],base=H.map(l=>lvVal(p,l)).concat([p['Dashboard Name']]),u=splitList(p.Users),g=splitList(p.UserGroups);
    if(!u.length&&!g.length)out.push(base.concat(['','']));   /* no entries = everyone */
    u.forEach(x=>out.push(base.concat([x,''])));g.forEach(x=>out.push(base.concat(['',x])));});
  csvDownload('dashboard-access.csv',out);
}
async function accessDialog(){
  if(!isAuthoring||!isPro())return;
  try{
    const H=hierCfg(),opts=dlgOpts(960,720);
    const items=dashGroups().map(vs=>{const p=vs[0];return{id:rid(p),name:p['Dashboard Name'],path:H.map(l=>lvVal(p,l)),users:p.Users||'',groups:p.UserGroups||''};});
    const res=await tableau.extensions.ui.displayDialogAsync(new URL('access.html',location.href).href,JSON.stringify({items,levels:H.map((l,i)=>({n:i+1,type:l.type,name:lvName(l.slot)})),enforce:accessOn()}),opts);
    const r=JSON.parse(res||'{}');if(!r.entries)return;
    r.entries.forEach(e=>{const row=allRows().find(x=>rid(x)===e.id);if(!row)return;
      allRows().filter(x=>vKey(x)===vKey(row)).forEach(x=>{if(e.users)x.Users=e.users;else delete x.Users;if(e.groups)x.UserGroups=e.groups;else delete x.UserGroups;});});   /* every version shares the dashboard's access */
    state.theme.access={on:!!r.enforce};
    await saveAll();await saveTheme();
    if(r.download)downloadAccessCsv();
    await loadAccess();updateAccessUi();refresh();
  }catch(e){console.warn('Access control dialog closed or failed:',e);}
}
function rebuildRows(){
  const rows=allRows(),canon={},groups=new Map();
  rows.forEach(r=>{const k=String(r.Status).toLowerCase();r.Status=canon[k]||(canon[k]=r.Status);});
  rows.forEach(r=>{const k=vKey(r);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);});
  const reps=[];
  groups.forEach((vs,k)=>{if(accessActive()&&!(state.allowed&&state.allowed.set.has(accessKey(vs[0],state.allowed.m))))return;const multi=isPro()&&vs.length>1,sel=multi?pickVersion(k,vs):vs[0],rep=Object.assign({},sel);rep.__k=k;rep.__vers=multi?vs:null;reps.push(rep);});   /* one card per dashboard; Free shows the first version only */
  state.rows=isPro()?reps:reps.slice(0,FREE_LIMIT);
}
async function saveAll(){
  if(!isAuthoring) throw new Error('Editing is only available in authoring mode.');
  const s=tableau.extensions.settings;
  s.set('hub.manual',JSON.stringify(state.manual));s.set('hub.images',JSON.stringify(state.images));s.set('hub.cards',JSON.stringify(state.cardStyles));
  await s.saveAsync();regWrite();
}
async function saveManual(){return saveAll();}
async function moveCard(id,path){
  const it=state.manual.find(m=>m.manualId===id);if(!it)return;
  const sibs=state.manual.filter(m=>vKey(m)===vKey(it));   /* every version of the dashboard moves together */
  let changed=false;
  path.forEach(([slot,v])=>{const f=slot==='status'?'Status':LV_FIELDS[slot];sibs.forEach(m=>{if(m[f]!==v){m[f]=v;changed=true;}});});
  if(!changed)return;
  try{await saveAll();}catch(e){alert('Could not save: '+e.message);}
  rebuildRows();render();
}
async function addDashboard(editId,tplId){
  if(!isAuthoring) return;
  if(!editId&&!tplId&&!isPro()&&dashCount()>=FREE_LIMIT){alert('The Free plan supports up to '+FREE_LIMIT+' dashboards. Upgrade to Pro for unlimited dashboards.');return;}
  try{
    const cur=editId?state.manual.find(m=>m.manualId===editId):null,tpl=tplId?state.manual.find(m=>m.manualId===tplId):null,src=cur||tpl;
    const L=levels(),opts=dlgOpts(560,(L.length>2?820:740)+(isPro()?90:0));
    const uniq=k=>[...new Set(state.rows.map(r=>r[k]))];
    const lvs=L.map((l,i)=>({slot:l.slot,field:LV_FIELDS[l.slot],dflt:LV_DEFAULT[l.slot],label:lvLabel(l,i),options:[...new Set(state.rows.map(r=>lvVal(r,l)))],def:i===0&&l.type==='tab'?state.activeSector:''}));
    const res=await tableau.extensions.ui.displayDialogAsync(new URL('add.html',location.href).href,JSON.stringify({pro:isPro(),versions:[...new Set(state.manual.map(m=>norm(m.Version)).filter(Boolean))],statuses:uniq('Status'),levels:lvs,edit:cur?Object.assign({},cur):null,tpl:tpl?Object.assign({},tpl):null,image:src?(state.images[primaryLinkFor(src)]||''):''}),opts);
    const r=JSON.parse(res||'{}');
    if(!r.item) return;
    const img=r.item.image,rmImg=!!r.item.removeImage;delete r.item.image;delete r.item.removeImage;
    if(tpl)LV_FIELDS.forEach(f=>{if(r.item[f]===undefined&&tpl[f]!==undefined)r.item[f]=tpl[f];});   /* a new version inherits the levels that are hidden on this plan */
    let target;
    if(cur){
      const sibs=state.manual.filter(m=>m!==cur&&vKey(m)===vKey(cur));   /* other versions keep following the shared details */
      const common=Object.assign({},r.item);delete common['Dashboard Link'];delete common.Version;
      const oldL=cur['Dashboard Link'],newL=r.item['Dashboard Link'];
      Object.assign(cur,r.item);sibs.forEach(s=>Object.assign(s,common));
      if(oldL!==newL){['images','cardStyles'].forEach(k=>{if(state[k][oldL]){state[k][newL]=state[k][oldL];delete state[k][oldL];}});}
      target=cur;
    } else {target=Object.assign({manualId:'m'+Date.now()},r.item);state.manual.push(target);}
    if(img) state.images[primaryLinkFor(target)]=img;
    else if(rmImg&&cur) delete state.images[primaryLinkFor(target)];   /* Remove image in the Edit dialog */
    await saveAll();await refresh();
  }catch(e){console.warn('Add dashboard dialog closed or failed:',e);}
}
function normalizeStatus(s){ return norm(s)||'No status'; }
const KNOWN_ACCENT={live:'#2e9e5b',development:'#e0a100',review:'#4a6fe0'};
const ACCENT_PALETTE=['#d64545','#1d9aa0','#8a56c9','#d6458a','#7f9a21','#5b7390'];
function skey(s){return s==='__all'?'__all':String(s).toLowerCase().trim();}
function defaultAccent(s){
  const key=skey(s);if(key==='__all')return '#27364b';
  const k=key.replace(/[^a-z]/g,'');
  if(KNOWN_ACCENT[k])return KNOWN_ACCENT[k];
  if(k==='inreview'||k==='qc')return KNOWN_ACCENT.review;
  if(k==='dev'||k==='indevelopment')return KNOWN_ACCENT.development;
  if(k==='published'||k==='production')return KNOWN_ACCENT.live;
  let h=0;for(const ch of k)h=(h*31+ch.charCodeAt(0))>>>0;return ACCENT_PALETTE[h%ACCENT_PALETTE.length];
}
function accentFor(s){const sc=(state.theme.statusColors||{})[skey(s)],c=/^#[0-9a-f]{6}$/i.test(sc||'')?sc:defaultAccent(s);return(s==='__all'&&DM())?darkOf(c,'accent'):c;}
function statusInline(s){const c=accentFor(s);return escapeHtml('background:'+c+'22;color:'+c);}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function statusClass(s){return s.toLowerCase().replace(/[^a-z]/g,'');}
function groupBy(arr,key){return arr.reduce((a,r)=>((a[r[key]] ||= []).push(r),a),{});}
function imageFor(row){return state.images[row['Dashboard Link']] || '';}
function renderSummary(rows){
  const t=state.theme,box=$('summaryBox');
  box.hidden=!state.rows.length;
  const statuses=[...new Set(state.rows.map(r=>r.Status))];
  const items=[['Total',rows.length,accentFor('__all')],...statuses.map(s=>[s,rows.filter(r=>r.Status===s).length,accentFor(s)])];
  const tw=Number(t.tile.w)||0,th=Number(t.tile.h)||0,ts=[tw?'flex:0 0 '+tw+'px':'',th?'height:'+th+'px':''].filter(Boolean).join(';');
  $('summaryTiles').innerHTML=items.map(([lab,n,ac])=>`<div class="sum-tile hdr-box" data-label="Tile" style="${escapeHtml([ts,'border-top:4px solid '+ac].filter(Boolean).join(';'))}"><div class="sum-title"><span>${escapeHtml(lab)}</span></div><div class="sum-num"><span>${n} ${n===1?'Dashboard':'Dashboards'}</span></div><span class="hdr-tools author-only pro-only"><button data-sum="size" title="Tile size">\u270e</button></span></div>`).join('');
}
let NARROW=false;   /* true when cards sit in a single narrow column (Board layout) */
const lineage=(r,L)=>{const g=L.filter(l=>l.type==='group');return(g.length?g:L).map(l=>lvVal(r,l)).join(' › ');};
function tabBar(key,vals,sel){return '<div class="level-tabs">'+vals.map(v=>`<button class="sector-tab lvtab ${v===sel?'active':''}" data-lvtab="${escapeHtml(key)}" data-val="${escapeHtml(v)}">${escapeHtml(v)}</button>`).join('')+'</div>';}
function ctrHtml(v,count,p,dg,side,inner){return `<section class="ctr d${Math.min(dg,3)}${side?' side':''}" data-path="${escapeHtml(JSON.stringify(p))}"><div class="ctr-head category-heading"><span class="ctr-name">${escapeHtml(v)}</span><span class="grp-count">${count}</span></div><div class="ctr-body">${inner}</div></section>`;}
const groupsWrap=(board,inner)=>'<div class="groups '+(board?'board '+boardCols():'stack')+' '+(fitMode()?'fit':'fixed')+'">'+inner+'</div>';
function leafHtml(rows,u){return `<div class="card-grid" style="${gridStyle(rows.length,u)}">${sortRows(rows).map(r=>cardHtml(r,rows.length)).join('')}</div>`;}
/* one level of the hierarchy: tab levels become a button row, group levels become nested containers */
function lvHtml(rows,i,anc,path,dg,L,lastG,u){
  if(i>=L.length)return leafHtml(rows,u);
  const lv=L[i];
  if(lv.type==='tab'){
    if(i===0)return lvHtml(rows,1,[state.activeSector],[[lv.slot,state.activeSector]],dg,L,lastG,u);   /* root tabs live in the top tab bar */
    const vals=sortVals([...new Set(rows.map(r=>lvVal(r,lv)))],rows,r=>lvVal(r,lv)),key=anc.join('\u0001')+'|'+i;
    let sel=state.sel[key];if(!vals.includes(sel))sel=state.sel[key]=vals[0];
    return tabBar(key,vals,sel)+lvHtml(rows.filter(r=>lvVal(r,lv)===sel),i+1,anc.concat(sel),path.concat([[lv.slot,sel]]),dg,L,lastG,u);
  }
  const m=new Map();rows.forEach(r=>{const v=lvVal(r,lv);if(!m.has(v))m.set(v,[]);m.get(v).push(r);});
  const board=arrange()==='board'&&i===lastG,side=dg>0&&!board,u2=u+(dg>0?36:0)+(side?156:0);
  return groupsWrap(board,sortVals([...m.keys()],rows,r=>lvVal(r,lv)).map(v=>[v,m.get(v)]).map(([v,rs])=>{const p=path.concat([[lv.slot,v]]);return ctrHtml(v,rs.length,p,dg,side,lvHtml(rs,i+1,anc.concat(v),p,dg+1,L,lastG,u2));}).join(''));
}
/* grouped by status: containers are statuses, extra tab levels stay as button rows, group levels become the lineage tag on each card */
function statusHtml(rows,L){
  let rs=rows,bars='',anc=L[0].type==='tab'?[state.activeSector]:[];
  L.forEach((lv,i)=>{if(lv.type!=='tab'||i===0)return;
    const vals=sortVals([...new Set(rs.map(r=>lvVal(r,lv)))],rs,r=>lvVal(r,lv)),key='s'+anc.join('\u0001')+'|'+i;
    let sel=state.sel[key];if(!vals.includes(sel))sel=state.sel[key]=vals[0];
    bars+=tabBar(key,vals,sel);rs=rs.filter(r=>lvVal(r,lv)===sel);anc=anc.concat(sel);});
  const m=new Map();rs.forEach(r=>{if(!m.has(r.Status))m.set(r.Status,[]);m.get(r.Status).push(r);});
  return bars+groupsWrap(arrange()==='board',sortVals([...m.keys()],rs,r=>r.Status).map(v=>[v,m.get(v)]).map(([s,x])=>ctrHtml(s,x.length,[['status',s]],0,false,leafHtml(x,0))).join(''));
}
function render(){
  const L=levels(),byStatus=groupKey()==='Status',root=L[0],content=$('dashboardContent');
  if(accessActive()&&!state.allowed){$('sectorTabs').hidden=true;$('sectorTabs').innerHTML='';$('summaryBox').hidden=true;$('statusFilter').innerHTML='';content.innerHTML='<div class="empty-state">'+(isAuthoring?'Access preview: ':'Access control is on, but ')+escapeHtml(state.accessErr||'it is not ready yet.')+(isAuthoring?'':' Please contact the workbook author.')+'</div>';return;}
  const rootTab=root.type==='tab'&&!state.listMode,lastG=L.map(l=>l.type).lastIndexOf('group');
  NARROW=arrange()==='board'&&(byStatus||lastG>=0);
  const sectors=rootTab?sortVals([...new Set(state.rows.map(r=>lvVal(r,root)))],state.rows,r=>lvVal(r,root)):[];
  state.sectors=sectors;
  if(rootTab){if(!sectors.includes(state.activeSector))state.activeSector=sectors[0]||'';}else state.activeSector='';
  if(state.lastTab!==searchKey()){state.lastTab=searchKey();$('nameSearch').value=state.search[searchKey()]||'';}
  $('sectorTabs').hidden=!rootTab;
  $('sectorTabs').innerHTML=rootTab?sectors.map(s=>`<button class="sector-tab ${s===state.activeSector?'active':''}" data-sector="${escapeHtml(s)}">${escapeHtml(s)}</button>`).join(''):'';
  $('sectorTabs').querySelectorAll('[data-sector]').forEach(b=>b.addEventListener('click',()=>{state.activeSector=b.dataset.sector;render();}));
  const secRows=rootTab?state.rows.filter(r=>lvVal(r,root)===state.activeSector):state.rows;
  const statuses=[...new Set(secRows.map(r=>r.Status))];
  if(state.status!=='All'&&!statuses.includes(state.status)) state.status='All';
  $('statusFilter').innerHTML=['All',...statuses].map(s=>{const ac=accentFor(s==='All'?'__all':s),on=s===state.status;
    return `<button class="filter-chip ${on?'active':''}" data-status="${escapeHtml(s)}" style="${escapeHtml(on?'background:'+ac+';border-color:'+ac+';color:#fff':'border-color:'+ac+';color:'+ac)}">${escapeHtml(s)}</button>`;}).join('')+'<button class="edit-btn author-only" data-edit-status title="Edit status colors">✎</button>';
  $('statusFilter').querySelectorAll('.filter-chip').forEach(b=>b.addEventListener('click',()=>{state.status=b.dataset.status;render();}));
  const es=$('statusFilter').querySelector('[data-edit-status]');if(es)es.addEventListener('click',editStatusColors);
  renderSummary(secRows);if(state.listMode)$('summaryBox').hidden=true;
  let rows=secRows;
  if(state.status!=='All') rows=rows.filter(r=>r.Status===state.status);
  const q=(state.search[searchKey()]||'').trim().toLowerCase();if(q)rows=rows.filter(r=>String(r['Dashboard Name']).toLowerCase().includes(q));
  if(!rows.length){
    if(isAuthoring&&!allRows().length){   /* new or empty hub */
      content.innerHTML=`<div class="empty-state onboard"><b>This hub has no dashboards yet</b><span>Add your first dashboard${isPro()?', or start from a hub package saved in another workbook':''}.</span><div class="ob-acts"><button id="obAdd">\uff0b Add dashboard</button>${isPro()?'<button id="obPkg" class="secondary">Start from a hub package</button>':''}</div>${isPro()?'':'<span class="ob-note">Starting from a hub package is a Pro feature.</span>'}</div>`;
      $('obAdd').onclick=()=>addDashboard();if($('obPkg'))$('obPkg').onclick=()=>transferDialog('import');return;}
    content.innerHTML='<div class="empty-state">No dashboards match this selection.</div>';return;}
  if(state.listMode){content.innerHTML=tableHtml(rows);bindVsel(content);
    content.querySelectorAll('th[data-sort]').forEach(h=>h.addEventListener('click',()=>{const k=h.dataset.sort;state.sort=state.sort.k===k?{k,d:-state.sort.d}:{k,d:1};render();}));return;}
  let html;
  if(byStatus)html=statusHtml(rows,L);
  else{html=lvHtml(rows,0,[],[],0,L,lastG,0);if(lastG<0)html='<section class="ctr d0 plain"><div class="ctr-body">'+html+'</div></section>';}
  content.innerHTML=html;
  equalizeBoard(content);requestAnimationFrame(()=>equalizeBoard(content));setTimeout(()=>equalizeBoard(content),350);
  content.querySelectorAll('[data-lvtab]').forEach(b=>b.addEventListener('click',()=>{state.sel[b.dataset.lvtab]=b.dataset.val;render();}));
  content.querySelectorAll('[data-edit]').forEach(b=>b.addEventListener('click',()=>addDashboard(b.dataset.edit)));
  if(isAuthoring){
    content.querySelectorAll('.dashboard-card[draggable]').forEach(c=>{
      c.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',c.dataset.id);e.dataTransfer.effectAllowed='move';c.classList.add('dragging');});
      c.addEventListener('dragend',()=>c.classList.remove('dragging'));});
    content.querySelectorAll('section.ctr[data-path]').forEach(sec=>{
      sec.addEventListener('dragover',e=>{e.preventDefault();e.stopPropagation();content.querySelectorAll('.drop-over').forEach(x=>{if(x!==sec)x.classList.remove('drop-over');});sec.classList.add('drop-over');});
      sec.addEventListener('dragleave',e=>{if(!sec.contains(e.relatedTarget))sec.classList.remove('drop-over');});
      sec.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();sec.classList.remove('drop-over');moveCard(e.dataTransfer.getData('text/plain'),JSON.parse(sec.dataset.path));});});
  }
  content.querySelectorAll('[data-del]').forEach(b=>b.addEventListener('click',async()=>{const gone=state.manual.find(m=>m.manualId===b.dataset.del);if(gone)forgetCard(gone);state.manual=state.manual.filter(m=>m.manualId!==b.dataset.del);try{await saveManual();}catch(e){alert('Could not save: '+e.message);}rebuildRows();render();}));
  content.querySelectorAll('[data-addver]').forEach(b=>b.addEventListener('click',()=>addDashboard(null,b.dataset.addver)));
  bindVsel(content);
  content.querySelectorAll('[data-image]').forEach(b=>b.addEventListener('click',()=>chooseImage(b.dataset.image)));
  content.querySelectorAll('.card-desc').forEach(d=>{const t=()=>{const o=d.classList.toggle('open');d.setAttribute('aria-expanded',o);d.title=o?'Click to collapse':'Click to read the full description';};d.addEventListener('click',()=>{t();equalizeBoard(content);});d.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();t();equalizeBoard(content);}});});
  content.querySelectorAll('[data-zoom]').forEach(b=>b.addEventListener('click',()=>zoomImage(b.dataset.zoom,b.dataset.nav,b.dataset.title)));
  content.querySelectorAll('[data-remove-image]').forEach(b=>b.addEventListener('click',()=>removeImage(b.dataset.removeImage)));
}
/* board columns: the same container height for all, equal to the column with the most dashboards.
   Columns are reset, then every one is set to the height of the tallest. It re-runs whenever the cards inside change size
   (images loading, descriptions opening, window resizing) via a ResizeObserver. */
let eqObs=null,eqT=0;
function equalizeBoard(root){
  root=root||$('dashboardContent');
  if(eqObs)eqObs.disconnect();
  root.querySelectorAll('.groups.board').forEach(g=>{
    const cols=[...g.children].filter(x=>x.matches('section.ctr'));
    cols.forEach(x=>{x.style.minHeight='';});                       /* back to natural height */
    if(cols.length<2)return;
    const tallest=Math.ceil(Math.max(...cols.map(x=>x.getBoundingClientRect().height)));
    cols.forEach(x=>{x.style.minHeight=tallest+'px';});
  });
  if(window.ResizeObserver){
    if(!eqObs)eqObs=new ResizeObserver(()=>{clearTimeout(eqT);eqT=setTimeout(()=>equalizeBoard(),50);});
    root.querySelectorAll('.groups.board .card-grid, .groups.board .card-desc').forEach(n=>eqObs.observe(n));   /* only content boxes: columns themselves are being resized here */
  }
}
function cardHtml(r,cnt){
  const key=primaryLinkFor(r),cs=state.cardStyles[key]||{},nav=safeLink(r['Dashboard Link']),img=state.images[key]||'',title=r['Dashboard Name'],id=escapeHtml(r.manualId||'');
  const L=levels(),byStatus=groupKey()==='Status',tag=byStatus?lineage(r,L):r.Status,tip=byStatus?'Lineage: '+L.map(l=>lvVal(r,l)).join(' › '):'Status',desc=norm(r.Description).slice(0,1000);
  const vsel=r.__vers?`<select class="vsel" data-vsel="${escapeHtml(r.__k)}" title="Version">${r.__vers.map(v=>`<option value="${escapeHtml(rid(v))}"${rid(v)===rid(r)?' selected':''}>${escapeHtml(verLabel(v))}</option>`).join('')}</select>`:'';
  return `<article class="dashboard-card" data-id="${id}" ${isAuthoring?'draggable="true"':''}>${img?`<button type="button" class="preview zoomable" draggable="false" data-zoom="${escapeHtml(key)}" data-nav="${escapeHtml(nav)}" data-title="${escapeHtml(title)}" title="Click to enlarge" aria-label="Enlarge the preview of ${escapeHtml(title)}"><img draggable="false" src="${escapeHtml(img)}" alt="${escapeHtml(title)} preview" /></button>`:isAuthoring?`<button type="button" class="preview add-img" draggable="false" data-image="${escapeHtml(key)}" title="Add an image" aria-label="Add an image for ${escapeHtml(title)}"><span class="image-empty"><span class="plus">＋</span><span>Add image</span></span></button>`:`<div class="preview"><span class="image-empty"><span>No preview</span></span></div>`}<div class="card-body"><div class="card-title">${escapeHtml(title)}</div>${desc?`<div class="card-desc" title="Click to read the full description" tabindex="0" role="button" aria-expanded="false"><p>${escapeHtml(desc)}</p></div>`:''}<div class="card-bottom"><span class="${byStatus?'status grouptag':'status '+statusClass(tag)}" style="${byStatus?'':statusInline(tag)}" title="${escapeHtml(tip)}">${escapeHtml(tag)}</span>${vsel}<a class="open-link" draggable="false" href="${escapeHtml(nav)}" target="_blank" rel="noopener noreferrer">Open dashboard ↗</a></div></div>${isAuthoring?`<div class="card-actions"><button data-edit="${id}">Edit</button><button data-del="${id}" title="${r.__vers?'Deletes the version shown':'Delete'}">Delete</button>${isPro()?`<button data-addver="${id}" title="Add another version of this dashboard">＋ Version</button>`:''}</div>`:''}</article>`;
}
async function initTableau(){
  if(!window.tableau?.extensions){$('dataState').textContent='Tableau API unavailable (open inside Tableau or use local preview).';return;}
  try{
    await tableau.extensions.initializeAsync();
    state.images=JSON.parse(tableau.extensions.settings.get('hub.images')||'{}');
    try{const t=JSON.parse(tableau.extensions.settings.get('hub.theme')||'{}');state.theme=mergeTheme(t);}catch(e){}
    try{state.manual=JSON.parse(tableau.extensions.settings.get('hub.manual')||'[]');}catch(e){}
    try{state.cardStyles=JSON.parse(tableau.extensions.settings.get('hub.cards')||'{}');}catch(e){}
    {const S=tableau.extensions.settings;state.license=S.get('hub.license')==='pro'?'pro':'free';state.listMode=isPro()&&S.get('hub.mode')==='list';state.iid=S.get('hub.iid')||'';state.skipDetect=!!S.get('hub.skip');try{state.link=JSON.parse(S.get('hub.link')||'null');}catch(e){}}
    isAuthoring=tableau.extensions.environment.mode==='authoring';
    document.body.classList.toggle('viewer',!isAuthoring);
    applyTheme();applyLicense();
    await initLink();await loadAccess();updateAccessUi();refresh();
  }catch(e){console.error(e);$('dataState').textContent='Tableau initialization failed: '+e.message;}
}
async function saveImages(){
  if(!isAuthoring) throw new Error('Editing is only available in authoring mode.');
  tableau.extensions.settings.set('hub.images',JSON.stringify(state.images));
  await tableau.extensions.settings.saveAsync();
}
function chooseImage(link){
  if(!isAuthoring) return;
  state.pendingImageLink=link;$('imagePicker').value='';$('imagePicker').click();
}
async function compressImage(file){
  const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});
  const img=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=data;});
  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;
  let sx=0,sy=0,sw=img.width,sh=Math.round(img.width*9/16);
  if(sh>img.height){sh=img.height;sw=Math.round(sh*16/9);sx=Math.round((img.width-sw)/2);}
  const ctx=canvas.getContext('2d');ctx.drawImage(img,sx,sy,sw,sh,0,0,640,360);return canvas.toDataURL('image/jpeg',0.78);
}
async function removeImage(link){delete state.images[link];try{await saveImages();render();}catch(e){alert('Could not save image settings: '+e.message);}}
/* enlarged card image, shown over the hub. Authors can also replace or remove the image from here */
function closeZoom(){const z=$('zoomBox');if(z)z.remove();}
function zoomImage(key,nav,title){
  const src=state.images[key];if(!src)return;closeZoom();
  const o=document.createElement('div');o.id='zoomBox';o.className='zoom';
  o.innerHTML=`<div class="zoom-in" role="dialog" aria-modal="true" aria-label="Image preview"><div class="zoom-img"><img src="${escapeHtml(src)}" alt="${escapeHtml(title||'')} preview"></div>`
    +`<div class="zoom-bar"><b title="${escapeHtml(title||'')}">${escapeHtml(title||'')}</b><span class="zoom-acts">`
    +(isAuthoring?'<button class="secondary" data-zr>Replace image</button><button class="secondary" data-zd>Remove image</button>':'')
    +`<a class="open-link" href="${escapeHtml(safeLink(nav))}" target="_blank" rel="noopener noreferrer">Open dashboard \u2197</a><button class="secondary zoom-x" data-zc title="Close" aria-label="Close">\u2715</button></span></div></div>`;
  o.addEventListener('click',e=>{if(e.target===o||e.target.classList.contains('zoom-img'))closeZoom();});
  o.querySelector('[data-zc]').onclick=closeZoom;
  if(isAuthoring){o.querySelector('[data-zr]').onclick=()=>{closeZoom();chooseImage(key);};o.querySelector('[data-zd]').onclick=()=>{closeZoom();removeImage(key);};}
  document.body.appendChild(o);o.querySelector('[data-zc]').focus();
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeZoom();});
$('editTitleBtn').addEventListener('click',editTitle);
$('addDashBtn').addEventListener('click',()=>addDashboard());
$('editDescBtn').addEventListener('click',editDesc);
$('logoSizeBtn').addEventListener('click',editLogoSize);
$('logoUploadBtn').addEventListener('click',()=>{if(isAuthoring){$('logoPicker').value='';$('logoPicker').click();}});
$('logoEmpty').addEventListener('click',()=>$('logoUploadBtn').click());
$('logoPicker').addEventListener('change',e=>logoFromFile(e.target.files&&e.target.files[0]));
$('logoRemoveBtn').addEventListener('click',()=>{state.theme.logo=Object.assign({},state.theme.logo,{src:''});applyTheme();persist();});
$('appearanceBtn').addEventListener('click',editAppearance);
$('summaryBox').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='summaryLayoutBtn')return editSummary();
  const k=b.dataset.sum;if(k==='size')editTile();});
$('imagePicker').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file||!state.pendingImageLink)return;if(file.size>12*1024*1024){alert('Choose an image smaller than 12 MB.');return;}try{state.images[state.pendingImageLink]=await compressImage(file);await saveImages();render();}catch(err){alert('Image could not be saved. Try a smaller JPG or PNG. '+err.message);}});
function refresh(){
  rebuildRows();render();const n=dashCount(),shown=state.rows.length;
  $('dataState').textContent=!n?(isAuthoring?(isPro()?'Add a dashboard or load a hub package to get started.':'Click “Add dashboard” to get started.'):'No dashboards added yet. Please contact the workbook author.'):
    accessActive()?(isAuthoring?'Access preview: '+shown+' of '+n+' dashboards':shown+' dashboard'+(shown===1?'':'s')):
    (!isPro()&&n>FREE_LIMIT?'Showing '+FREE_LIMIT+' of '+n+' dashboards (Free plan limit)':n+' dashboards');
}
/* ---- CSV import / export ---- */
function csvParse(t){
  t=t.replace(/^\uFEFF/,'');const out=[];let row=[],f='',q=false;
  for(let i=0;i<t.length;i++){const c=t[i];
    if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++;}else q=false;}else f+=c;}
    else if(c==='"')q=true;else if(c===','){row.push(f);f='';}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;row.push(f);f='';out.push(row);row=[];}
    else f+=c;}
  if(f!==''||row.length){row.push(f);out.push(row);}
  return out.filter(r=>r.some(x=>norm(x)));
}
const csvCell=v=>{v=String(v==null?'':v);if(/^[=+\-@]/.test(v))v="'"+v;return /[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;};
function csvDownload(name,rows){
  const b=new Blob(['\uFEFF'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function exportCsv(){
  const L=levels(),pro=isPro(),seen=new Set();
  const rows=pro?allRows():allRows().filter(r=>{const k=vKey(r);if(seen.has(k))return false;seen.add(k);return true;});   /* Free: one row per dashboard, no versions */
  csvDownload('dashboards.csv',[L.map((l,i)=>'Level '+(i+1)+(lvName(l.slot)?' ('+lvName(l.slot)+')':'')).concat(['Dashboard Name','Status','Link'],pro?['Version']:[])].concat(rows.map(r=>L.map(l=>lvVal(r,l)).concat([r['Dashboard Name'],r.Status,r['Dashboard Link']],pro?[norm(r.Version)]:[]))));
}
async function importCsv(text){
  if(!isAuthoring||!isPro()||!text)return;
  try{
    const t=csvParse(text);if(t.length<2)throw new Error('The file has no data rows.');
    const hd=t[0].map(x=>norm(x)),h=hd.map(x=>x.toLowerCase().replace(/[^a-z]/g,'')),ix=k=>h.indexOf(k);
    const I={name:ix('dashboardname'),st:ix('status'),link:ix('link'),ver:ix('version')},L=levels(),colFor=[];
    const hn=[];hd.forEach((x,i)=>{const m=/^level\s*(\d+)(.*)$/i.exec(x);if(m){colFor[+m[1]-1]=i;hn[+m[1]-1]=cleanName(m[2].replace(/^[\s(\-\u2013:\u00b7|]+|[\s)]+$/g,''));}});
    if(colFor[0]===undefined&&ix('tabname')>=0)colFor[0]=ix('tabname');      /* older files */
    if(colFor[1]===undefined&&ix('groupname')>=0)colFor[1]=ix('groupname');
    if(I.name<0||I.link<0)throw new Error('Required columns: Level 1 … Level '+L.length+', Dashboard Name, Status, Link');
    let add=0,upd=0,skip=0;
    t.slice(1).forEach((r,n)=>{
      const g=i=>i<0?'':norm(r[i]),link=g(I.link),name=g(I.name);
      if(!name||!/^https?:\/\//i.test(link)){skip++;return;}
      const it={'Dashboard Name':name,'Dashboard Link':link,Status:g(I.st)||'No status'};if(I.ver>=0)it.Version=g(I.ver);
      L.forEach((l,p)=>{it[LV_FIELDS[l.slot]]=(colFor[p]===undefined?'':g(colFor[p]))||LV_DEFAULT[l.slot];});
      const cur=state.manual.find(m=>m['Dashboard Link'].toLowerCase()===link.toLowerCase());
      if(cur){Object.assign(cur,it);upd++;}else{state.manual.push(Object.assign({manualId:'m'+Date.now()+'_'+n},it));add++;}
    });
    const nm=lvNames();let nmc=false;L.forEach((l,p)=>{if(hn[p]&&!nm[l.slot]){nm[l.slot]=hn[p];nmc=true;}});
    if(nmc){state.theme.lvNames=nm;await saveTheme();}   /* names from the CSV headers fill empty level names */
    await saveAll();await refresh();
    alert('Import done: '+add+' added, '+upd+' updated'+(skip?', '+skip+' skipped (missing name or valid https link)':'')+'.');
  }catch(e){alert('Import failed: '+e.message);}
}
/* ---- hub package (Pro): one file with everything the hub stores, to start a hub in another workbook ----
   Saved: dashboards (levels, status, description, link, versions, access lists), card images, logo, theme, font, dark mode,
   layout, card widths, hierarchy, header and summary sizes, status colours, access setting and view.
   Not saved: the license, this hub's own ID (hub.iid) and links to other hubs, so a package can start a hub anywhere.
   Everything is validated on load, so a crafted file cannot inject script or styles. */
const PKG_VERSION=2,ROW_FIELDS=['Dashboard Name','Dashboard Link','Status','Description','Version','Users','UserGroups'].concat(LV_FIELDS);
const IMG_RE=/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/]+=*$/,HEX_RE=/^#[0-9a-f]{6}$/i,SPANS=['1','2','3','4','full'],IMG_MAX=3*1024*1024;
const clip=(v,n)=>String(v==null?'':v).slice(0,n||300);
const num=v=>{if(v===null||v===''||v===undefined)return null;const n=Number(v);return isFinite(n)?Math.max(0,Math.min(4000,Math.round(n))):null;};
function pickNums(src,def,keys){src=src&&typeof src==='object'?src:{};const r={};keys.forEach(k=>{r[k]=src[k]===undefined?def[k]:num(src[k]);});return r;}
function cleanTheme(t,warn){
  t=t&&typeof t==='object'?t:{};warn=warn||(()=>{});const D=DEFAULT_THEME,o=JSON.parse(JSON.stringify(D));
  o.title=Object.assign(o.title,{text:clip((t.title||{}).text,200).trim()||D.title.text},pickNums(t.title,D.title,['w','h']));
  o.desc=Object.assign(o.desc,{text:clip((t.desc||{}).text,500).trim()},pickNums(t.desc,D.desc,['w','h']));
  const ls=String((t.logo||{}).src||'').replace(/\s+/g,''),okLogo=ls.length<=IMG_MAX&&IMG_RE.test(ls);
  o.logo=Object.assign(o.logo,pickNums(t.logo,D.logo,['w','h']),{src:okLogo?ls:''});if(ls&&!okLogo)warn('The logo was not a valid PNG, JPEG, WebP or GIF image under 3 MB, so it was left out.');
  o.header=Object.assign(o.header,pickNums(t.header,D.header,['radius','height','padding','outer']));
  o.summary=Object.assign(o.summary,pickNums(t.summary,D.summary,['radius','height','padding','outer']));
  o.tile=Object.assign(o.tile,pickNums(t.tile,D.tile,['w','h']));
  const sc={};Object.entries(t.statusColors&&typeof t.statusColors==='object'?t.statusColors:{}).forEach(([k,v])=>{if(HEX_RE.test(String(v||'')))sc[clip(k,80).toLowerCase().trim()]=v;});o.statusColors=sc;
  const P=THEMES.find(x=>x.id===t.preset);o.preset=P?P.id:'slate';if(t.preset&&!P)warn('The colour theme in the package is not available any more, so Executive Slate is used.');
  const F=FONTS.find(x=>x.id===t.font);o.font=F?F.id:'modern';if(t.font&&!F)warn('The font in the package is not available any more, so Modern Sans is used.');
  o.dark=!!t.dark;
  const ly=t.layout&&typeof t.layout==='object'?t.layout:{};o.layout={arrange:ly.arrange==='board'?'board':'stacked',fit:ly.fit==='fit'?'fit':'fixed',groupBy:ly.groupBy==='status'?'status':'group',boardCols:ly.boardCols==='wrap3'?'wrap3':'row',sort:{by:['name','count'].includes((ly.sort||{}).by)?ly.sort.by:'manual',dir:(ly.sort||{}).dir==='desc'?'desc':'asc'}};
  const h=t.hier;if(Array.isArray(h)&&h.length>=2&&h.length<=4&&h.every(l=>l&&[0,1,2,3].includes(l.slot)&&(l.type==='tab'||l.type==='group'))&&new Set(h.map(l=>l.slot)).size===h.length)o.hier=h.map(l=>({slot:l.slot,type:l.type}));
  o.lvNames={};{const ln=t.lvNames&&typeof t.lvNames==='object'?t.lvNames:{};[0,1,2,3].forEach(s=>{const v=cleanName(ln[s]);if(v)o.lvNames[s]=v;});}
  o.access={on:!!(t.access&&t.access.on)};
  return o;
}
function cleanRows(rows,warn){
  if(!Array.isArray(rows))return[];const out=[],ids=new Set();let bad=0;
  rows.forEach((r,i)=>{
    if(!r||typeof r!=='object'){bad++;return;}
    const c={};ROW_FIELDS.forEach(k=>{const v=clip(r[k],k==='Description'?1000:(k==='Users'||k==='UserGroups'?4000:300)).trim();if(v)c[k]=v;});
    if(!c['Dashboard Name']||!/^https?:\/\//i.test(c['Dashboard Link']||'')){bad++;return;}
    if(!c.Status)c.Status='No status';
    let id=clip(r.manualId,60).replace(/[^\w-]/g,'');if(!id||ids.has(id))id='m'+Date.now().toString(36)+'_'+i;ids.add(id);c.manualId=id;
    out.push(c);});
  if(bad&&warn)warn(bad+' row'+(bad===1?' was':'s were')+' left out because the dashboard name or https link was missing.');
  return out;
}
function cleanImages(imgs,links,warn){
  const o={};let bad=0;
  Object.entries(imgs&&typeof imgs==='object'?imgs:{}).forEach(([k,v])=>{if(!links.has(k))return;const s=String(v||'').replace(/\s+/g,'');if(s.length<=IMG_MAX&&IMG_RE.test(s))o[k]=s;else bad++;});
  if(bad&&warn)warn(bad+' card image'+(bad===1?' was':'s were')+' not a valid PNG, JPEG or WebP image and left out.');
  return o;
}
function cleanCards(cards,links){const o={};Object.entries(cards&&typeof cards==='object'?cards:{}).forEach(([k,v])=>{const s=v&&String(v.span||'');if((!links||links.has(k))&&SPANS.includes(s))o[k]={span:s};});return o;}
function buildPackage(opt){
  opt=opt||{};
  const rows=cleanRows(state.manual).map(r=>{if(!opt.access){delete r.Users;delete r.UserGroups;}return r;}),links=new Set(rows.map(r=>r['Dashboard Link']));
  const theme=cleanTheme(state.theme);if(!opt.access)theme.access={on:false};
  return {hub:'navigation-hub',kind:'package',version:PKG_VERSION,exportedAt:new Date().toISOString(),
    source:{title:state.theme.title.text||'Navigation Hub',workbook:wbName()},
    theme,rows,images:opt.images?cleanImages(state.images,links):{},cards:cleanCards(state.cardStyles,links),view:{mode:state.listMode?'list':'cards'}};
}
function download(name,text,type){const b=new Blob([text],{type});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}
function exportPackage(opt){
  const base=clip(state.theme.title.text,60).replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'-')||'Navigation-Hub';
  download(base+'_hub-package_'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(buildPackage(opt)),'application/json');
}
async function restorePackage(text){
  if(!isAuthoring||!isPro()||!text)return;
  let b;try{b=JSON.parse(text);}catch(e){alert('This file is not a hub package (it is not valid JSON).');return;}
  if(!b||b.hub!=='navigation-hub'||!Array.isArray(b.rows)){alert('This file is not a Navigation Hub package.');return;}
  if((Number(b.version)||1)>PKG_VERSION){alert('This package was made by a newer version of Navigation Hub. Update the extension and try again.');return;}
  const W=[],warn=m=>W.push(m),rows=cleanRows(b.rows,warn),links=new Set(rows.map(r=>r['Dashboard Link']));
  const theme=cleanTheme(b.theme,warn),images=cleanImages(b.images,links,warn),cards=cleanCards(b.cards,links),mode=((b.view&&b.view.mode==='list')||b.mode==='list')?'list':'cards';
  const S=tableau.extensions.settings,before=S.getAll();
  try{
    S.set('hub.manual',JSON.stringify(rows));S.set('hub.images',JSON.stringify(images));S.set('hub.cards',JSON.stringify(cards));
    S.set('hub.theme',JSON.stringify(theme));S.set('hub.mode',mode);
    if(S.get('hub.link'))S.erase('hub.link');   /* a loaded hub stands on its own */
    await S.saveAsync();
  }catch(e){   /* put the old settings back, so a failed load changes nothing */
    try{Object.keys(S.getAll()).forEach(k=>{if(!(k in before))S.erase(k);});Object.entries(before).forEach(([k,v])=>S.set(k,v));}catch(x){}
    alert('The package could not be loaded, so nothing was changed. '+((e&&e.message)||'')+(Object.keys(images).length?'\n\nLarge images are the usual cause. Try a package saved without card images.':''));
    return;
  }
  state.manual=rows;state.images=images;state.cardStyles=cards;state.theme=mergeTheme(theme);state.listMode=mode==='list';state.link=null;
  state.sel={};state.vsel={};state.search={};state.lastTab=null;state.activeSector='';state.status='All';
  applyTheme();applyLicense();await loadAccess();updateAccessUi();refresh();regWrite();
  alert('Hub package loaded: '+dashCount()+' dashboards, '+Object.keys(images).length+' card images, '+(theme.logo.src?'the logo, ':'')+preset().name+' theme, '+hubFont().name+' font.'+(W.length?'\n\n'+W.join('\n'):''));
}
/* ---- Export / Import: one dialog for the CSV dashboard list and the hub package ----
   Free: export CSV. Pro: export CSV or package, import CSV (adds/updates) or package (replaces the hub). */
async function transferDialog(focus){
  if(!isAuthoring)return;
  try{
    const pro=isPro(),opts=dlgOpts(620,pro?780:470);
    const size=o=>new Blob([JSON.stringify(buildPackage(o))]).size;
    const info={pro,version:PKG_VERSION,focus:focus==='import'?'import':'export',count:allRows().length,levels:levels().length,lvNames:levels().map(l=>lvName(l.slot)),
      current:{title:state.theme.title.text||'Navigation Hub',dashboards:dashCount(),rows:state.manual.length},
      themes:THEMES.map(t=>({id:t.id,name:t.name})),fonts:FONTS.map(f=>({id:f.id,name:f.name}))};
    if(pro)Object.assign(info.current,{images:Object.keys(state.images).length,logo:!!(state.theme.logo&&state.theme.logo.src),
      access:state.manual.filter(r=>r.Users||r.UserGroups).length,theme:preset().name,font:hubFont().name,dark:!!state.theme.dark,
      levels:levels().length,view:state.listMode?'list':'cards',bytes:{all:size({images:true,access:true}),noImages:size({images:false,access:true})}});
    const res=await tableau.extensions.ui.displayDialogAsync(new URL('csv.html',location.href).href,JSON.stringify(info),opts);
    const r=JSON.parse(res||'{}');
    if(r.action==='export-csv')exportCsv();
    else if(r.action==='export-package'&&pro)exportPackage({images:!!r.images,access:!!r.access});
    else if(r.action==='import-csv'&&pro)await importCsv(r.text);
    else if(r.action==='import-package'&&pro)await restorePackage(r.text);
  }catch(e){console.warn('Export / Import dialog closed or failed:',e);}
}
$('csvBtn').addEventListener('click',()=>transferDialog());
/* ---- layout helpers ---- */
const L_GAP=15,L_MIN=245,L_FIXED=260,CONT_PAD=40;
const fitMode=()=>((state.theme.layout||{}).fit==='fit');   /* fixed = card size never changes, fit = cards stretch to the container */
function innerW(u){return Math.max(240,($('dashboardContent').clientWidth||900)-CONT_PAD-(u||0));}
const arrange=()=>((state.theme.layout||{}).arrange==='board')?'board':'stacked';   /* stacked = groups in rows, board = groups in columns */
const groupKey=()=>((state.theme.layout||{}).groupBy==='status')?'Status':'Dashboard Category';
/* ---- sort: tabs, groups and status areas by name or by number of dashboards; dashboards by name ---- */
const sortCfg=()=>{const s=(state.theme.layout||{}).sort||{};return{by:['name','count'].includes(s.by)?s.by:'manual',dir:s.dir==='desc'?'desc':'asc'};};
const byName=(a,b)=>String(a).localeCompare(String(b),undefined,{sensitivity:'base',numeric:true});
function sortVals(vals,rows,valFn){
  const c=sortCfg();if(c.by==='manual')return vals;
  const m=c.dir==='desc'?-1:1,n=new Map();
  if(c.by==='count')rows.forEach(r=>{const v=valFn(r);n.set(v,(n.get(v)||0)+1);});
  return vals.slice().sort((a,b)=>c.by==='count'?(((n.get(a)||0)-(n.get(b)||0))*m||byName(a,b)):byName(a,b)*m);   /* equal counts fall back to A to Z */
}
function sortRows(rows){const c=sortCfg();if(c.by==='manual')return rows;const m=c.dir==='desc'?-1:1;return rows.slice().sort((a,b)=>byName(a['Dashboard Name'],b['Dashboard Name'])*m);}
const MAX_COLS=3,MIN_CARD=200;   /* at most 3 cards per row; fewer only when a card would be narrower than MIN_CARD */
function colsNow(u){const w=innerW(u);return Math.max(1,Math.min(MAX_COLS,Math.floor((w+L_GAP)/(MIN_CARD+L_GAP))));}
const boardCols=()=>((state.theme.layout||{}).boardCols==='wrap3')?'wrap3':'row';   /* board: all group columns in one row, or 3 per row */
function gridStyle(count,u){
  if(NARROW){state.cols=1;return 'grid-template-columns:minmax(0,1fr);gap:12px;--ph:140px';}
  const n=colsNow(u);state.cols=n;
  const c=fitMode()?Math.max(1,Math.min(n,count||1)):n,cw=(innerW(u)-(c-1)*L_GAP)/c;   /* fixed: always n equal slots, so a lone card keeps a third of the width */
  return 'grid-template-columns:repeat('+c+',minmax(0,1fr));justify-content:stretch;gap:'+L_GAP+'px;--ph:'+Math.round(Math.max(100,Math.min(cw*0.5625,240)))+'px';
}
state.sort={k:'n',d:1};state.sel={};state.vsel={};state.allowed=null;state.accessErr='';state.accessPreview=false;
function searchKey(){return state.listMode?'__list':state.activeSector;}
function tableHtml(rows){
  const L=levels(),cols=[['Dashboard Name','n',r=>r['Dashboard Name']]].concat(L.map((l,i)=>[lvLabel(l,i),'l'+i,r=>lvVal(r,l)])).concat([['Status','s',r=>r.Status]]).concat(isPro()?[['Version','v',r=>r.__vers?verLabel(r):'']]:[]);
  const cur=cols.find(c=>c[1]===state.sort.k)||cols[0],d=state.sort.d;
  const sorted=rows.slice().sort((a,b)=>String(cur[2](a)||'').localeCompare(String(cur[2](b)||''),undefined,{sensitivity:'base'})*d);
  return '<div class="table-wrap"><table class="hub-table"><thead><tr>'+cols.map(c=>`<th data-sort="${c[1]}">${c[0]}${cur[1]===c[1]?(d>0?' ▲':' ▼'):''}</th>`).join('')+'<th>Link</th></tr></thead><tbody>'
    +sorted.map(r=>`<tr><td class="nm" title="${escapeHtml(r.Description||'')}">${escapeHtml(r['Dashboard Name'])}</td>${L.map(l=>`<td>${escapeHtml(lvVal(r,l))}</td>`).join('')}<td><span class="status ${statusClass(r.Status)}" style="${statusInline(r.Status)}">${escapeHtml(r.Status)}</span></td>${isPro()?`<td>${r.__vers?`<select class="vsel" data-vsel="${escapeHtml(r.__k)}">${r.__vers.map(v=>`<option value="${escapeHtml(rid(v))}"${rid(v)===rid(r)?' selected':''}>${escapeHtml(verLabel(v))}</option>`).join('')}</select>`:'<span class="none">–</span>'}</td>`:''}<td><a class="open-link" href="${escapeHtml(safeLink(r['Dashboard Link']))}" target="_blank" rel="noopener noreferrer">Open ↗</a></td></tr>`).join('')
    +'</tbody></table></div>';
}
$('nameSearch').addEventListener('input',e=>{state.search[searchKey()]=e.target.value;render();});
let rz,lastW=0;window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{const w=$('dashboardContent').clientWidth;if(Math.abs(w-lastW)>8||colsNow()!==state.cols){lastW=w;render();}else equalizeBoard($('dashboardContent'));},120);});
$('dashboardContent').addEventListener('load',()=>{clearTimeout(window.__eqT);window.__eqT=setTimeout(()=>equalizeBoard($('dashboardContent')),60);},true);   /* card images finish loading */   /* card widths follow the dashboard width */
/* ---- detect another Navigation Hub in this workbook (shared via same-browser localStorage, authoring only) ---- */
const REG='navhub.registry';
function regRead(){try{return JSON.parse(localStorage.getItem(REG)||'null');}catch(e){return null;}}
function wbName(){try{const d=tableau.extensions.dashboardContent.dashboard;return d.workbookName||(d.workbook&&d.workbook.name)||'';}catch(e){return '';}}
function regWrite(){
  if(!isAuthoring||state.link||!state.iid)return;
  const rows=state.sheetRows.concat(state.manual);if(!rows.length)return;
  try{localStorage.setItem(REG,JSON.stringify({iid:state.iid,wb:wbName(),title:state.theme.title.text||'Navigation Hub',updated:Date.now(),
    rows:rows.map((r,i)=>{const c=Object.assign({},r,{manualId:r.manualId||'s'+i});delete c.Users;delete c.UserGroups;return c;}),statusColors:state.theme.statusColors||{}}));}catch(e){}
}
function applyReg(reg){
  state.manual=reg.rows.map(r=>Object.assign({},r));
  state.theme.statusColors=reg.statusColors||{};
  state.listMode=true;state.lastTab=null;state.link={iid:reg.iid,updated:reg.updated};
}
async function saveLink(){
  const S=tableau.extensions.settings;
  S.set('hub.manual',JSON.stringify(state.manual));S.set('hub.link',JSON.stringify(state.link));S.set('hub.mode','list');
  S.set('hub.theme',JSON.stringify(state.theme));
  await S.saveAsync();
}
async function initLink(){
  if(!isAuthoring)return;
  const S=tableau.extensions.settings;
  if(!state.iid){state.iid='i'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);S.set('hub.iid',state.iid);try{await S.saveAsync();}catch(e){}}
  const reg=regRead();
  if(reg&&reg.iid!==state.iid){
    if(state.link){   // already linked: pick up dashboards added to the first hub
      if(reg.iid===state.link.iid&&reg.updated!==state.link.updated){applyReg(reg);try{await saveLink();}catch(e){console.warn(e);}}
      return;
    }
    if(isPro()&&!state.sheetRows.concat(state.manual).length&&!state.skipDetect){
      $('detectMsg').textContent='Navigation Hub detected in this workbook (“'+reg.title+'”, '+reg.rows.length+' dashboards). Show it here as a simple list?';
      $('detectBar').hidden=false;
      $('detectUse').onclick=async()=>{applyReg(reg);$('detectBar').hidden=true;try{await saveLink();}catch(e){alert('Could not save: '+e.message);}rebuildRows();render();refresh();};
      $('detectNo').onclick=async()=>{$('detectBar').hidden=true;try{S.set('hub.skip','1');await S.saveAsync();}catch(e){}};
      return;
    }
  }
  regWrite();
}
function applyLicense(){const p=isPro();updateAccessUi();document.body.classList.toggle('free',!p);$('csvBtn').textContent='Export / Import';$('brandBadge').hidden=p;$('licenseSel').value=state.license;}
async function editAppearance(){
  if(!isAuthoring)return;
  const pro=isPro();
  const payload={size:{width:620,height:760},pro,free:FREE_PRESETS,
    themes:THEMES.map(x=>({id:x.id,name:x.name,tag:x.tag,light:x.light,dark:x.dark})),
    fonts:FONTS.map(f=>({id:f.id,name:f.name,tag:f.tag,stack:f.stack})),
    canWin:canWin(),A:{arrange:arrange(),fit:fitMode()?'fit':'fixed',groupBy:groupKey()==='Status'?'status':'section',boardCols:boardCols(),view:state.listMode?'list':'cards',dark:!!state.theme.dark,theme:preset().id,font:hubFont().id,popWin:popWin(),sortBy:sortCfg().by,sortDir:sortCfg().dir}};
  let pw=popWin();
  const apply=A=>{
    state.theme.layout=Object.assign({},state.theme.layout,{arrange:A.arrange==='board'?'board':'stacked',fit:A.fit==='fit'?'fit':'fixed',groupBy:A.groupBy==='status'?'status':'group',boardCols:A.boardCols==='wrap3'?'wrap3':'row',sort:{by:['name','count'].includes(A.sortBy)?A.sortBy:'manual',dir:A.sortDir==='desc'?'desc':'asc'}});
    if(themeList().some(x=>x.id===A.theme))state.theme.preset=A.theme;   /* Free can only pick the first FREE_PRESETS */
    if(fontList().some(f=>f.id===A.font))state.theme.font=A.font;
    if(pro){state.listMode=A.view==='list';state.theme.dark=!!A.dark;}
    if(typeof A.popWin==='boolean')pw=A.popWin;   /* kept only when the dialog is saved */
  };
  if(await dlg(payload,apply,redraw,'appearance.html')){
    if(canWin())setPopWin(pw);
    try{const S=tableau.extensions.settings;S.set('hub.theme',JSON.stringify(state.theme));S.set('hub.mode',state.listMode?'list':'cards');await S.saveAsync();}   /* one save */
    catch(e){alert('Could not save: '+e.message);}
  }
}
/* License switch - testing only. Persisted in the workbook. */
$('licenseSel').addEventListener('change',async e=>{
  if(!isAuthoring)return;
  state.license=e.target.value==='pro'?'pro':'free';if(!isPro())state.listMode=false;
  try{const S=tableau.extensions.settings;S.set('hub.license',state.license);S.set('hub.mode',state.listMode?'list':'cards');await S.saveAsync();}catch(err){alert('Could not save: '+err.message);}
  state.lastTab=null;applyTheme();applyLicense();await loadAccess();refresh();if(isPro())initLink();
});
async function hierDialog(){
  if(!isAuthoring)return;
  try{
    const pro=isPro(),opts=dlgOpts(620,pro?740:580);
    const empty=[0,1,2,3].map(s=>state.manual.filter(r=>!norm(r[LV_FIELDS[s]])).length);
    const samples=[0,1,2,3].map(s=>{const v=[...new Set(allRows().map(r=>norm(r[LV_FIELDS[s]])).filter(Boolean))];return{list:v.slice(0,3),n:v.length};});   /* example values help when reordering */
    const res=await tableau.extensions.ui.displayDialogAsync(new URL('hier.html',location.href).href,JSON.stringify({pro,levels:levels(),empty,defaults:LV_DEFAULT,names:lvNames(),samples}),opts);
    const r=JSON.parse(res||'{}');if(!r.hier&&!r.names)return;
    if(r.names&&typeof r.names==='object'){const nm={};[0,1,2,3].forEach(s=>{const v=cleanName(r.names[s]);if(v)nm[s]=v;});state.theme.lvNames=nm;}   /* names: both plans */
    if(pro&&Array.isArray(r.hier)){state.theme.hier=r.hier;
      (r.fill||[]).forEach(s=>state.manual.forEach(m=>{if(!norm(m[LV_FIELDS[s]]))m[LV_FIELDS[s]]=LV_DEFAULT[s];}));}   /* structure: Pro only */
    state.sel={};state.lastTab=null;
    await saveAll();await saveTheme();rebuildRows();render();
  }catch(e){console.warn('Hierarchy dialog closed or failed:',e);}
}
async function treeDialog(){
  try{
    const L=levels(),opts=dlgOpts(900,740);
    const items=state.rows.map(r=>({p:L.map(l=>lvVal(r,l)),name:r['Dashboard Name'],status:r.Status,color:accentFor(r.Status),link:safeLink(r['Dashboard Link']),vers:r.__vers?r.__vers.map(verLabel):null}));
    await tableau.extensions.ui.displayDialogAsync(new URL('tree.html',location.href).href,JSON.stringify({title:state.theme.title.text||'Navigation Hub',levels:L.map((l,i)=>({n:i+1,type:l.type,name:lvName(l.slot)})),items,hidden:dashCount()-state.rows.length}),opts);
  }catch(e){console.warn('Tree dialog closed or failed:',e);}
}
$('hierBtn').addEventListener('click',hierDialog);
$('accessBtn').addEventListener('click',accessDialog);
$('accessViewBtn').addEventListener('click',async()=>{if(!isAuthoring||!accessOn())return;state.accessPreview=!state.accessPreview;await loadAccess();updateAccessUi();refresh();});
$('treeBtn').addEventListener('click',treeDialog);
initTableau();

