/* Navigation Hub V1 - Tableau Dashboard Extension (Free tier) */
'use strict';
const $ = (id) => document.getElementById(id);
const state = { rows: [], sectors: [], activeSector: '', status: 'All', worksheetName: '', images: {}, pendingImageLink: '' };
let isAuthoring=false;
const LV_FIELDS=['Dashboard Tab Name','Dashboard Category','Dashboard Level 3','Dashboard Level 4'];   /* data slot of each level */
const LV_DEFAULT=['Dashboards','General','General','General'];
/* Hierarchy = ordered list of levels {slot,type}. type 'tab' = one value visible at a time (buttons), 'group' = always visible containers.
   Free uses the first and last level only, as Tab -> Group. Pro uses all levels (up to 4) with any type. */
function hierCfg(){const h=state.theme.hier;return(Array.isArray(h)&&h.length>=2&&h.length<=4&&h.every(l=>l&&l.slot>=0&&l.slot<=3&&(l.type==='tab'||l.type==='group')))?h.map(l=>({slot:l.slot,type:l.type})):[{slot:0,type:'tab'},{slot:1,type:'group'}];}
function levels(){const h=hierCfg();return isPro()?h:[{slot:h[0].slot,type:'tab'},{slot:h[h.length-1].slot,type:'group'}];}
const lvVal=(r,l)=>norm(r[LV_FIELDS[l.slot]])||LV_DEFAULT[l.slot];
const FREE_LIMIT=25;const isPro=()=>state.license==='pro';
document.body.classList.add('viewer');
const DEFAULT_THEME={title:{text:'Navigation Hub',color:'',font:'',size:26,w:null,h:null},desc:{text:'',color:'',font:'',size:14,w:null,h:null},logo:{src:'',w:null,h:56},header:{radius:10,height:null,padding:16,outer:0},summary:{radius:10,height:null,padding:12,outer:0,bg:''},tile:{w:null,h:null,bg:''},tileTitle:{},tileNum:{},statusColors:{},tabs:{},headings:{},headerBg:'',pageBg:''};
state.cardStyles={};state.sheetRows=[];state.manual=[];state.session=null;state.search={};state.lastTab=null;state.listMode=false;state.link=null;state.iid='';state.skipDetect=false;state.cols=4;state.license='free';
function styleStr(s){s=s||{};const p=[];if(s.color)p.push('color:'+s.color);if(s.font&&isPro())p.push('font-family:'+s.font);if(s.size)p.push('font-size:'+s.size+'px');return escapeHtml(p.join(';'));}
state.theme=JSON.parse(JSON.stringify(DEFAULT_THEME));
function px(v){return (v||v===0)?v+'px':'';}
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
  return {light,fill:ks.map(k=>mix(light?.09+.07*k:.12+.07*k)),border:ks.map(k=>mix(light?.2+.07*k:.32+.07*k))};
}
function applyTheme(){
  const t=state.theme,r=document.documentElement.style;
  const te=$('appTitle');te.textContent=t.title.text||DEFAULT_THEME.title.text;
  te.style.color=t.title.color||'';te.style.fontFamily=isPro()?t.title.font||'':'';te.style.fontSize=px(t.title.size||26);
  $('titleBox').style.width=px(t.title.w);$('titleBox').style.height=px(t.title.h);
  const d=t.desc,de=$('appDesc'),db=$('descBox');
  de.textContent=d.text||(isAuthoring?'Add description':'');de.classList.toggle('placeholder',!d.text);
  de.style.color=d.color||'';de.style.fontFamily=isPro()?d.font||'':'';de.style.fontSize=px(d.size||14);
  db.style.width=px(d.w);db.style.height=px(d.h);db.hidden=!d.text&&!isAuthoring;
  const has=isPro()&&!!t.logo.src,lb=$('logoBox');
  if(has)$('logoImg').src=t.logo.src;$('logoImg').hidden=!has;$('logoEmpty').hidden=has;$('logoRemoveBtn').hidden=!has;
  lb.hidden=!isPro()||(!has&&!isAuthoring);lb.style.height=px(t.logo.h||56);lb.style.width=px(t.logo.w);
  const hb=$('headerBox');hb.style.borderRadius=px(t.header.radius);hb.style.height=px(t.header.height);hb.style.padding=px(t.header.padding);hb.style.margin=px(t.header.outer);
  const sb=$('summaryBox'),s=t.summary;sb.style.borderRadius=px(s.radius);sb.style.height=px(s.height);sb.style.padding=px(s.padding);sb.style.margin=px(s.outer)+' '+px(s.outer)+' '+(s.outer?px(s.outer):'15px');
  s.bg?r.setProperty('--summary-bg',s.bg):r.removeProperty('--summary-bg');
  t.headerBg?r.setProperty('--header-bg',t.headerBg):r.removeProperty('--header-bg');
  t.pageBg?r.setProperty('--page-bg',t.pageBg):r.removeProperty('--page-bg');
  t.accent?r.setProperty('--accent',t.accent):r.removeProperty('--accent');
  {const cc=containerColors(t.pageBg);cc.fill.forEach((f,k)=>{r.setProperty('--cf'+k,f);r.setProperty('--cb'+k,cc.border[k]);});
    /* default text colours follow the background so text stays readable on light and dark pages (custom text colours still win) */
    const ink=lt=>lt?['#1f2937','#566072']:['#eef2f7','#b6c0ce'],pg=ink(cc.light),hd=ink(t.headerBg?containerColors(t.headerBg).light:cc.light);
    r.setProperty('--ink',pg[0]);r.setProperty('--ink-soft',pg[1]);r.setProperty('--hdr-ink',hd[0]);r.setProperty('--hdr-ink-soft',hd[1]);}
  $('layoutSel').value=arrange();$('groupSel').value=groupKey()==='Status'?'status':'group';$('alignSel').value=fitMode()?'fit':'fixed';
}
function mergeTheme(t){const m=Object.assign({},DEFAULT_THEME,t);['title','desc','logo','header','summary','tile','tileTitle','tileNum','tabs','headings'].forEach(k=>{m[k]=Object.assign({},DEFAULT_THEME[k],t[k]||{});});return m;}
async function saveTheme(){
  if(!isAuthoring) throw new Error('Editing is only available in authoring mode.');
  tableau.extensions.settings.set('hub.theme',JSON.stringify(state.theme));
  await tableau.extensions.settings.saveAsync();
}
async function openDialog(payload){
  if(!isAuthoring) return null;
  try{
    const url=new URL('dialog.html',location.href).href;
    const opts={width:420,height:Math.min(780,payload.groups.reduce((s,g)=>s+(g.numsOnly?50:(g.colorOnly?120:(g.allowText?330:270)))+Math.ceil((g.nums||[]).length/2)*66,130))};
    if(tableau.DialogStyle) opts.dialogStyle=tableau.DialogStyle.Modeless;   /* modeless: the hub stays visible while editing */
    const res=await tableau.extensions.ui.displayDialogAsync(url,JSON.stringify(payload),opts);
    return res?JSON.parse(res):null;
  }catch(e){ console.warn('Dialog closed or failed:',e); if(e&&e.errorCode&&e.errorCode!=='dialog-closed-by-user') $('dataState').textContent='Dialog error: '+e.message; return null; }
}
/* Live preview: the dialog broadcasts its values on every change, the hub applies them at once.
   Save keeps them; Cancel / closing the dialog restores the snapshot taken before it opened. */
async function dlg(payload,mutate,after){
  const snap=JSON.stringify({t:state.theme,c:state.cardStyles}),ch=window.BroadcastChannel?new BroadcastChannel('navhub-live'):null;
  if(ch)ch.onmessage=e=>{if(e.data&&e.data.live){mutate(e.data.live);after();}};
  const r=await openDialog(payload);
  if(ch)ch.close();
  if(r){mutate(r);after();return true;}
  const s=JSON.parse(snap);state.theme=s.t;state.cardStyles=s.c;after();return false;
}
const redraw=()=>{applyTheme();render();};
async function persist(){try{await saveTheme();}catch(e){alert('Could not save: '+e.message);}}
const WH=[{key:'w',label:'Width (px)'},{key:'h',label:'Height (px)'}];
const BOX=[{key:'radius',label:'Corner rounding (px)'},{key:'height',label:'Height (px)'},{key:'padding',label:'Inner padding (px)'},{key:'outer',label:'Outer padding (px)'}];
const proNums=n=>isPro()?n:[];   /* sizes and dimensions are Pro; Free edits text, font and colours only */
async function editTitle(){
  if(await dlg({heading:'Edit title',groups:[{key:'title',label:'Title',allowText:true,nums:proNums(WH),values:state.theme.title}]},r=>{state.theme.title=Object.assign({},state.theme.title,r.title);},redraw))persist();
}
async function editDesc(){
  if(await dlg({heading:'Edit description',groups:[{key:'desc',label:'Description',allowText:true,nums:proNums(WH),values:state.theme.desc}]},r=>{state.theme.desc=Object.assign({},state.theme.desc,r.desc);if(!r.desc.text)state.theme.desc.text='';},redraw))persist();
}
async function editLogoSize(){
  if(!isPro())return;
  if(await dlg({heading:'Logo size',groups:[{key:'logo',label:'Logo container',numsOnly:true,nums:WH,values:state.theme.logo}]},r=>{state.theme.logo=Object.assign({},state.theme.logo,r.logo);},redraw))persist();
}
async function editHeader(){
  if(!isPro())return;
  if(await dlg({heading:'Header layout',groups:[{key:'header',label:'Header container',numsOnly:true,nums:BOX,values:state.theme.header}]},r=>{state.theme.header=Object.assign({},state.theme.header,r.header);},redraw))persist();
}
async function editStatusColors(){
  const all=[...new Set(state.rows.map(r=>r.Status))];
  const groups=[{key:'__all',label:'All statuses / Total',colorOnly:true,fallback:defaultAccent('__all'),values:{color:state.theme.statusColors['__all']}}]
    .concat(all.map(s=>({key:skey(s),label:s,colorOnly:true,fallback:defaultAccent(s),values:{color:state.theme.statusColors[skey(s)]}})));
  if(await dlg({heading:'Status colors',groups},r=>{const sc={};Object.keys(r).forEach(k=>{if(r[k].color)sc[k]=r[k].color;});state.theme.statusColors=sc;},redraw))persist();
}
async function editSummary(){
  if(!isPro())return;
  if(await dlg({heading:'Summary layout',groups:[{key:'summary',label:'Summary container',numsOnly:true,nums:BOX,values:state.theme.summary},{key:'sbg',label:'Background',colorOnly:true,fallback:'#ffffff',values:{color:state.theme.summary.bg}}]},r=>{state.theme.summary=Object.assign({},state.theme.summary,r.summary,{bg:r.sbg.color});},redraw))persist();
}
async function editTile(){
  if(!isPro())return;
  if(await dlg({heading:'Tile size',groups:[{key:'tile',label:'All tiles',numsOnly:true,nums:WH,values:state.theme.tile},{key:'tbg',label:'Tile background',colorOnly:true,fallback:'#ffffff',values:{color:state.theme.tile.bg}}]},r=>{state.theme.tile=Object.assign({},state.theme.tile,r.tile,{bg:r.tbg.color});},redraw))persist();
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
async function editTextStyle(key,heading){
  if(await dlg({heading,groups:[{key:'t',label:heading,values:state.theme[key]}]},r=>{state.theme[key]=r.t;},redraw))persist();
}
async function editCard(link){
  const cs=state.cardStyles[link]||{};
  const ok=await dlg({heading:'Format card',groups:[{key:'name',label:'Card name',values:cs.name},{key:'status',label:'Tag text',values:cs.status},{key:'bg',label:'Card background',colorOnly:true,fallback:'#ffffff',values:{color:cs.bg}}]},
    r=>{state.cardStyles[link]=Object.assign({},state.cardStyles[link],{name:r.name,status:r.status,bg:r.bg.color});},render);
  if(ok){try{await saveAll();}catch(e){alert('Could not save: '+e.message);}}
}
function norm(v){ return String(v ?? '').trim(); }
function safeLink(u){u=norm(u);return /^https?:\/\//i.test(u)?u:'#';}
function rebuildRows(){
  const rows=state.sheetRows.concat(state.manual),canon={};
  rows.forEach(r=>{const k=String(r.Status).toLowerCase();r.Status=canon[k]||(canon[k]=r.Status);});
  state.rows=isPro()?rows:rows.slice(0,FREE_LIMIT);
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
  let changed=false;
  path.forEach(([slot,v])=>{const f=slot==='status'?'Status':LV_FIELDS[slot];if(it[f]!==v){it[f]=v;changed=true;}});
  if(!changed)return;
  try{await saveAll();}catch(e){alert('Could not save: '+e.message);}
  rebuildRows();render();
}
async function addDashboard(editId){
  if(!isAuthoring) return;
  if(!editId&&!isPro()&&allRows().length>=FREE_LIMIT){alert('The Free plan supports up to '+FREE_LIMIT+' dashboards. Upgrade to Pro for unlimited dashboards.');return;}
  try{
    const cur=editId?state.manual.find(m=>m.manualId===editId):null;
    const L=levels(),opts={width:560,height:L.length>2?820:740};if(tableau.DialogStyle)opts.dialogStyle=tableau.DialogStyle.Modal;
    const uniq=k=>[...new Set(state.rows.map(r=>r[k]))];
    const lvs=L.map((l,i)=>({slot:l.slot,field:LV_FIELDS[l.slot],dflt:LV_DEFAULT[l.slot],label:'Level '+(i+1)+' ('+(l.type==='tab'?'Tab':'Group')+')',options:[...new Set(state.rows.map(r=>lvVal(r,l)))],def:i===0&&l.type==='tab'?state.activeSector:''}));
    const res=await tableau.extensions.ui.displayDialogAsync(new URL('add.html',location.href).href,JSON.stringify({statuses:uniq('Status'),levels:lvs,edit:cur?Object.assign({},cur):null,image:cur?(state.images[cur['Dashboard Link']]||''):''}),opts);
    const r=JSON.parse(res||'{}');
    if(!r.item) return;
    const img=r.item.image;delete r.item.image;
    if(cur){
      const oldL=cur['Dashboard Link'],newL=r.item['Dashboard Link'];
      Object.assign(cur,r.item);
      if(oldL!==newL){['images','cardStyles'].forEach(k=>{if(state[k][oldL]){state[k][newL]=state[k][oldL];delete state[k][oldL];}});}
    } else state.manual.push(Object.assign({manualId:'m'+Date.now()},r.item));
    if(img) state.images[r.item['Dashboard Link']]=img;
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
function accentFor(s){return (state.theme.statusColors||{})[skey(s)]||defaultAccent(s);}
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
  const w=t.tile.w,ts=[w?'flex:0 0 '+w+'px':'',t.tile.h?'height:'+t.tile.h+'px':'',t.tile.bg?'background:'+t.tile.bg:''].filter(Boolean).join(';');
  $('summaryTiles').innerHTML=items.map(([lab,n,ac])=>`<div class="sum-tile hdr-box" data-label="Tile" style="${escapeHtml([ts,'border-top:4px solid '+ac].filter(Boolean).join(';'))}"><div class="sum-title hdr-box" data-label="Tile title" style="${styleStr(t.tileTitle)}"><span>${escapeHtml(lab)}</span><span class="hdr-tools author-only"><button data-sum="tileTitle" title="Edit title text">✎</button></span></div><div class="sum-num hdr-box" data-label="Tile number" style="${styleStr(t.tileNum)}"><span>${n} ${n===1?'dashboard':'dashboards'}</span><span class="hdr-tools author-only"><button data-sum="tileNum" title="Edit number text">✎</button></span></div><span class="hdr-tools author-only pro-only"><button data-sum="size" title="Tile size and background">✎</button></span></div>`).join('');
}
let NARROW=false;   /* true when cards sit in a single narrow column (Board layout) */
const lineage=(r,L)=>{const g=L.filter(l=>l.type==='group');return(g.length?g:L).map(l=>lvVal(r,l)).join(' › ');};
function tabBar(key,vals,sel){return '<div class="level-tabs">'+vals.map(v=>`<button class="sector-tab lvtab ${v===sel?'active':''}" data-lvtab="${escapeHtml(key)}" data-val="${escapeHtml(v)}" style="${styleStr(state.theme.tabs)}">${escapeHtml(v)}</button>`).join('')+'</div>';}
function ctrHtml(v,count,p,dg,side,inner){return `<section class="ctr d${Math.min(dg,3)}${side?' side':''}" data-path="${escapeHtml(JSON.stringify(p))}"><div class="ctr-head category-heading" style="${styleStr(state.theme.headings)}"><span class="ctr-name">${escapeHtml(v)}</span><span class="grp-count">${count}</span><button class="edit-btn author-only" data-edit-headings title="Edit heading text">✎</button></div><div class="ctr-body">${inner}</div></section>`;}
const groupsWrap=(board,inner)=>'<div class="groups '+(board?'board':'stack')+' '+(fitMode()?'fit':'fixed')+'">'+inner+'</div>';
function leafHtml(rows,u){return `<div class="card-grid" style="${gridStyle(rows.length,u)}">${rows.map(r=>cardHtml(r,rows.length)).join('')}</div>`;}
/* one level of the hierarchy: tab levels become a button row, group levels become nested containers */
function lvHtml(rows,i,anc,path,dg,L,lastG,u){
  if(i>=L.length)return leafHtml(rows,u);
  const lv=L[i];
  if(lv.type==='tab'){
    if(i===0)return lvHtml(rows,1,[state.activeSector],[[lv.slot,state.activeSector]],dg,L,lastG,u);   /* root tabs live in the top tab bar */
    const vals=[...new Set(rows.map(r=>lvVal(r,lv)))],key=anc.join('\u0001')+'|'+i;
    let sel=state.sel[key];if(!vals.includes(sel))sel=state.sel[key]=vals[0];
    return tabBar(key,vals,sel)+lvHtml(rows.filter(r=>lvVal(r,lv)===sel),i+1,anc.concat(sel),path.concat([[lv.slot,sel]]),dg,L,lastG,u);
  }
  const m=new Map();rows.forEach(r=>{const v=lvVal(r,lv);if(!m.has(v))m.set(v,[]);m.get(v).push(r);});
  const board=arrange()==='board'&&i===lastG,side=dg>0&&!board,u2=u+(dg>0?36:0)+(side?156:0);
  return groupsWrap(board,[...m].map(([v,rs])=>{const p=path.concat([[lv.slot,v]]);return ctrHtml(v,rs.length,p,dg,side,lvHtml(rs,i+1,anc.concat(v),p,dg+1,L,lastG,u2));}).join(''));
}
/* grouped by status: containers are statuses, extra tab levels stay as button rows, group levels become the lineage tag on each card */
function statusHtml(rows,L){
  let rs=rows,bars='',anc=L[0].type==='tab'?[state.activeSector]:[];
  L.forEach((lv,i)=>{if(lv.type!=='tab'||i===0)return;
    const vals=[...new Set(rs.map(r=>lvVal(r,lv)))],key='s'+anc.join('\u0001')+'|'+i;
    let sel=state.sel[key];if(!vals.includes(sel))sel=state.sel[key]=vals[0];
    bars+=tabBar(key,vals,sel);rs=rs.filter(r=>lvVal(r,lv)===sel);anc=anc.concat(sel);});
  const m=new Map();rs.forEach(r=>{if(!m.has(r.Status))m.set(r.Status,[]);m.get(r.Status).push(r);});
  return bars+groupsWrap(arrange()==='board',[...m].map(([s,x])=>ctrHtml(s,x.length,[['status',s]],0,false,leafHtml(x,0))).join(''));
}
function render(){
  const L=levels(),byStatus=groupKey()==='Status',root=L[0],content=$('dashboardContent');
  const rootTab=root.type==='tab'&&!state.listMode,lastG=L.map(l=>l.type).lastIndexOf('group');
  NARROW=arrange()==='board'&&(byStatus||lastG>=0);
  const sectors=rootTab?[...new Set(state.rows.map(r=>lvVal(r,root)))]:[];
  state.sectors=sectors;
  if(rootTab){if(!sectors.includes(state.activeSector))state.activeSector=sectors[0]||'';}else state.activeSector='';
  if(state.lastTab!==searchKey()){state.lastTab=searchKey();$('nameSearch').value=state.search[searchKey()]||'';}
  $('sectorTabs').hidden=!rootTab;
  $('sectorTabs').innerHTML=rootTab?sectors.map(s=>`<button class="sector-tab ${s===state.activeSector?'active':''}" data-sector="${escapeHtml(s)}" style="${styleStr(state.theme.tabs)}">${escapeHtml(s)}</button>`).join('')+'<button class="edit-btn author-only" data-edit-tabs title="Edit tab text">✎</button>':'';
  $('sectorTabs').querySelectorAll('[data-sector]').forEach(b=>b.addEventListener('click',()=>{state.activeSector=b.dataset.sector;render();}));
  const et=$('sectorTabs').querySelector('[data-edit-tabs]');if(et)et.addEventListener('click',()=>editTextStyle('tabs','Tab text'));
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
  if(!rows.length){content.innerHTML='<div class="empty-state">No dashboards match this selection.</div>';return;}
  if(state.listMode){content.innerHTML=tableHtml(rows);
    content.querySelectorAll('th[data-sort]').forEach(h=>h.addEventListener('click',()=>{const k=h.dataset.sort;state.sort=state.sort.k===k?{k,d:-state.sort.d}:{k,d:1};render();}));return;}
  let html;
  if(byStatus)html=statusHtml(rows,L);
  else{html=lvHtml(rows,0,[],[],0,L,lastG,0);if(lastG<0)html='<section class="ctr d0 plain"><div class="ctr-body">'+html+'</div></section>';}
  content.innerHTML=html;
  content.querySelectorAll('[data-lvtab]').forEach(b=>b.addEventListener('click',()=>{state.sel[b.dataset.lvtab]=b.dataset.val;render();}));
  content.querySelectorAll('[data-edit-headings]').forEach(b=>b.addEventListener('click',()=>editTextStyle('headings','Group heading text')));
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
  content.querySelectorAll('[data-del]').forEach(b=>b.addEventListener('click',async()=>{const gone=state.manual.find(m=>m.manualId===b.dataset.del);if(gone){delete state.images[gone['Dashboard Link']];delete state.cardStyles[gone['Dashboard Link']];}state.manual=state.manual.filter(m=>m.manualId!==b.dataset.del);try{await saveManual();}catch(e){alert('Could not save: '+e.message);}rebuildRows();render();}));
  content.querySelectorAll('[data-span]').forEach(s=>s.addEventListener('change',async()=>{const l=s.dataset.span;state.cardStyles[l]=Object.assign({},state.cardStyles[l],{span:s.value});try{await saveAll();}catch(e){alert('Could not save: '+e.message);}render();}));
  content.querySelectorAll('[data-format]').forEach(b=>b.addEventListener('click',()=>editCard(b.dataset.format)));
  content.querySelectorAll('[data-image]').forEach(b=>b.addEventListener('click',()=>chooseImage(b.dataset.image)));
  content.querySelectorAll('[data-remove-image]').forEach(b=>b.addEventListener('click',()=>removeImage(b.dataset.removeImage)));
}
function cardHtml(r,cnt){
  const cs=state.cardStyles[r['Dashboard Link']]||{};const link=safeLink(r['Dashboard Link']); const img=imageFor(r); const title=r['Dashboard Name'];
  const L=levels(),byStatus=groupKey()==='Status',tag=byStatus?lineage(r,L):r.Status,tip=byStatus?'Lineage: '+L.map(l=>lvVal(r,l)).join(' › '):'Status';
  return `<article class="dashboard-card" data-id="${escapeHtml(r.manualId||'')}" ${isAuthoring?'draggable="true"':''} style="${cs.bg?'background:'+escapeHtml(cs.bg)+';':''}grid-column:span ${spanFor(cs,cnt)}"><a class="preview" draggable="false" title="${escapeHtml(r.Description||'')}" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${escapeHtml(title)}">${img?`<img draggable="false" src="${img}" alt="${escapeHtml(title)} preview" />`:`<span class="image-empty">${isAuthoring?'<span>No image yet. Click Edit to add one.</span>':'<span>No preview</span>'}</span>`}</a><div class="card-body"><div class="card-title" style="${styleStr(cs.name)}">${escapeHtml(title)}</div><div class="card-bottom"><span class="${byStatus?'status grouptag':'status '+statusClass(tag)}" style="${byStatus?'':statusInline(tag)+';'}${styleStr(cs.status)}" title="${escapeHtml(tip)}">${escapeHtml(tag)}</span><a class="open-link" draggable="false" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">Open dashboard ↗</a></div></div>${isAuthoring?`<div class="card-actions"><button data-edit="${escapeHtml(r.manualId||'')}">Edit</button><button data-del="${escapeHtml(r.manualId||'')}">Delete</button><button data-format="${escapeHtml(link)}">Format</button>${isPro()?'<select data-span="'+escapeHtml(link)+'" title="Card width">'+spanOpts(cs.span)+'</select>':''}</div>`:''}</article>`;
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
    await initLink();viewBtn();refresh();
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
$('editTitleBtn').addEventListener('click',editTitle);
$('addDashBtn').addEventListener('click',()=>addDashboard());
$('editDescBtn').addEventListener('click',editDesc);
$('headerLayoutBtn').addEventListener('click',editHeader);
$('logoSizeBtn').addEventListener('click',editLogoSize);
$('logoUploadBtn').addEventListener('click',()=>{if(isAuthoring){$('logoPicker').value='';$('logoPicker').click();}});
$('logoEmpty').addEventListener('click',()=>$('logoUploadBtn').click());
$('logoPicker').addEventListener('change',e=>logoFromFile(e.target.files&&e.target.files[0]));
$('logoRemoveBtn').addEventListener('click',()=>{state.theme.logo=Object.assign({},state.theme.logo,{src:''});applyTheme();persist();});
$('colorsBtn').addEventListener('click',editColors);
$('summaryBox').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='summaryLayoutBtn')return editSummary();
  const k=b.dataset.sum;if(k==='size')editTile();else if(k==='tileTitle')editTextStyle('tileTitle','Tile title text');else if(k==='tileNum')editTextStyle('tileNum','Tile number text');});
$('imagePicker').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file||!state.pendingImageLink)return;if(file.size>12*1024*1024){alert('Choose an image smaller than 12 MB.');return;}try{state.images[state.pendingImageLink]=await compressImage(file);await saveImages();render();}catch(err){alert('Image could not be saved. Try a smaller JPG or PNG. '+err.message);}});
function refresh(){
  rebuildRows();render();const n=allRows().length;
  $('dataState').textContent=!n?(isAuthoring?'Click “Add dashboard” to get started.':'No dashboards added yet. Please contact the workbook author.'):(!isPro()&&n>FREE_LIMIT?'Showing '+FREE_LIMIT+' of '+n+' dashboards (Free plan limit)':n+' dashboards');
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
const allRows=()=>state.sheetRows.concat(state.manual);
function exportCsv(){
  const L=levels();
  csvDownload('dashboards.csv',[L.map((l,i)=>'Level '+(i+1)).concat(['Dashboard Name','Status','Link'])].concat(allRows().map(r=>L.map(l=>lvVal(r,l)).concat([r['Dashboard Name'],r.Status,r['Dashboard Link']]))));
}
async function importCsv(text){
  if(!isAuthoring||!isPro()||!text)return;
  try{
    const t=csvParse(text);if(t.length<2)throw new Error('The file has no data rows.');
    const hd=t[0].map(x=>norm(x)),h=hd.map(x=>x.toLowerCase().replace(/[^a-z]/g,'')),ix=k=>h.indexOf(k);
    const I={name:ix('dashboardname'),st:ix('status'),link:ix('link')},L=levels(),colFor=[];
    hd.forEach((x,i)=>{const m=/^level\s*(\d+)/i.exec(x);if(m)colFor[+m[1]-1]=i;});
    if(colFor[0]===undefined&&ix('tabname')>=0)colFor[0]=ix('tabname');      /* older files */
    if(colFor[1]===undefined&&ix('groupname')>=0)colFor[1]=ix('groupname');
    if(I.name<0||I.link<0)throw new Error('Required columns: Level 1 … Level '+L.length+', Dashboard Name, Status, Link');
    let add=0,upd=0,skip=0;
    t.slice(1).forEach((r,n)=>{
      const g=i=>i<0?'':norm(r[i]),link=g(I.link),name=g(I.name);
      if(!name||!/^https?:\/\//i.test(link)){skip++;return;}
      const it={'Dashboard Name':name,'Dashboard Link':link,Status:g(I.st)||'No status'};
      L.forEach((l,p)=>{it[LV_FIELDS[l.slot]]=(colFor[p]===undefined?'':g(colFor[p]))||LV_DEFAULT[l.slot];});
      const cur=state.manual.find(m=>m['Dashboard Link'].toLowerCase()===link.toLowerCase());
      if(cur){Object.assign(cur,it);upd++;}else{state.manual.push(Object.assign({manualId:'m'+Date.now()+'_'+n},it));add++;}
    });
    await saveAll();await refresh();
    alert('Import done: '+add+' added, '+upd+' updated'+(skip?', '+skip+' skipped (missing name or valid https link)':'')+'.');
  }catch(e){alert('Import failed: '+e.message);}
}
function exportBackup(){
  const b=new Blob([JSON.stringify({hub:'navigation-hub',version:1,rows:state.manual,images:state.images,cards:state.cardStyles,theme:state.theme})],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='navigation-hub-backup.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
async function restoreBackup(text){
  if(!isAuthoring||!isPro()||!text)return;
  try{
    const b=JSON.parse(text);if(!b||b.hub!=='navigation-hub'||!Array.isArray(b.rows))throw new Error('This is not a Navigation Hub backup file.');
    state.manual=b.rows;state.images=b.images||{};state.cardStyles=b.cards||{};state.theme=mergeTheme(b.theme||{});
    await saveAll();await saveTheme();applyTheme();state.lastTab=null;refresh();
    alert('Backup restored: '+b.rows.length+' dashboards.');
  }catch(e){alert('Restore failed: '+e.message);}
}
async function csvDialog(){
  if(!isAuthoring)return;
  try{
    const opts={width:560,height:isPro()?600:330};if(tableau.DialogStyle)opts.dialogStyle=tableau.DialogStyle.Modal;
    const res=await tableau.extensions.ui.displayDialogAsync(new URL('csv.html',location.href).href,JSON.stringify({count:allRows().length,pro:isPro()}),opts);
    const r=JSON.parse(res||'{}');
    if(r.action==='export')(r.format==='json'?exportBackup:exportCsv)();
    else if(r.action==='import'&&isPro())await(/\.json$/i.test(r.name||'')?restoreBackup(r.text):importCsv(r.text));
  }catch(e){console.warn('CSV dialog closed or failed:',e);}
}
$('csvBtn').addEventListener('click',csvDialog);
/* ---- layout helpers ---- */
const L_GAP=15,L_MIN=245,L_FIXED=260,CONT_PAD=40;
const fitMode=()=>((state.theme.layout||{}).fit==='fit');   /* fixed = card size never changes, fit = cards stretch to the container */
function innerW(u){return Math.max(240,($('dashboardContent').clientWidth||900)-CONT_PAD-(u||0));}
const arrange=()=>((state.theme.layout||{}).arrange==='board')?'board':'stacked';   /* stacked = groups in rows, board = groups in columns */
const groupKey=()=>((state.theme.layout||{}).groupBy==='status')?'Status':'Dashboard Category';
function colsNow(u){const w=innerW(u);return fitMode()?Math.max(1,Math.floor((w+L_GAP)/(L_MIN+L_GAP))):Math.max(1,Math.floor((w+L_GAP)/(L_FIXED+L_GAP)));}
function gridStyle(count,u){
  if(NARROW){state.cols=1;return 'grid-template-columns:minmax(0,1fr);gap:12px;--ph:140px';}
  const n=colsNow(u);state.cols=n;
  if(!fitMode())return 'grid-template-columns:repeat(auto-fill,'+L_FIXED+'px);justify-content:start;gap:'+L_GAP+'px;--ph:146px';
  const c=Math.max(1,Math.min(n,count||1)),cw=(innerW(u)-(c-1)*L_GAP)/c;
  return 'grid-template-columns:repeat('+c+',minmax(0,1fr));gap:'+L_GAP+'px;--ph:'+Math.round(Math.max(100,Math.min(cw*0.5625,220)))+'px';
}
function spanFor(cs,cnt){if(!isPro()||NARROW)return 1;const n=fitMode()?Math.max(1,Math.min(colsNow(),cnt||1)):colsNow(),s=cs.span;return s==='full'?n:Math.min(Number(s)||1,n);}
function spanOpts(cur){return [['','Default width'],['1','1 col'],['2','2 cols'],['3','3 cols'],['4','4 cols'],['full','Full row']].map(o=>'<option value="'+o[0]+'"'+((cur||'')===o[0]?' selected':'')+'>'+o[1]+'</option>').join('');}
state.sort={k:'n',d:1};state.sel={};
function searchKey(){return state.listMode?'__list':state.activeSector;}
function tableHtml(rows){
  const L=levels(),cols=[['Dashboard Name','n',r=>r['Dashboard Name']]].concat(L.map((l,i)=>['Level '+(i+1)+' · '+(l.type==='tab'?'Tab':'Group'),'l'+i,r=>lvVal(r,l)])).concat([['Status','s',r=>r.Status]]);
  const cur=cols.find(c=>c[1]===state.sort.k)||cols[0],d=state.sort.d;
  const sorted=rows.slice().sort((a,b)=>String(cur[2](a)||'').localeCompare(String(cur[2](b)||''),undefined,{sensitivity:'base'})*d);
  return '<div class="table-wrap"><table class="hub-table"><thead><tr>'+cols.map(c=>`<th data-sort="${c[1]}">${c[0]}${cur[1]===c[1]?(d>0?' ▲':' ▼'):''}</th>`).join('')+'<th>Link</th></tr></thead><tbody>'
    +sorted.map(r=>`<tr><td class="nm" title="${escapeHtml(r.Description||'')}">${escapeHtml(r['Dashboard Name'])}</td>${L.map(l=>`<td>${escapeHtml(lvVal(r,l))}</td>`).join('')}<td><span class="status ${statusClass(r.Status)}" style="${statusInline(r.Status)}">${escapeHtml(r.Status)}</span></td><td><a class="open-link" href="${escapeHtml(safeLink(r['Dashboard Link']))}" target="_blank" rel="noopener noreferrer">Open ↗</a></td></tr>`).join('')
    +'</tbody></table></div>';
}
function viewBtn(){$('viewToggleBtn').textContent=state.listMode?'View: List':'View: Cards';}
$('nameSearch').addEventListener('input',e=>{state.search[searchKey()]=e.target.value;render();});
$('viewToggleBtn').addEventListener('click',async()=>{if(!isAuthoring||!isPro())return;state.listMode=!state.listMode;state.lastTab=null;viewBtn();try{const S=tableau.extensions.settings;S.set('hub.mode',state.listMode?'list':'cards');await S.saveAsync();}catch(e){alert('Could not save: '+e.message);}render();});
let rz;window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(colsNow()!==state.cols)render();},150);});
/* ---- detect another Navigation Hub in this workbook (shared via same-browser localStorage, authoring only) ---- */
const REG='navhub.registry';
function regRead(){try{return JSON.parse(localStorage.getItem(REG)||'null');}catch(e){return null;}}
function wbName(){try{const d=tableau.extensions.dashboardContent.dashboard;return d.workbookName||(d.workbook&&d.workbook.name)||'';}catch(e){return '';}}
function regWrite(){
  if(!isAuthoring||state.link||!state.iid)return;
  const rows=state.sheetRows.concat(state.manual);if(!rows.length)return;
  try{localStorage.setItem(REG,JSON.stringify({iid:state.iid,wb:wbName(),title:state.theme.title.text||'Navigation Hub',updated:Date.now(),
    rows:rows.map((r,i)=>Object.assign({},r,{manualId:r.manualId||'s'+i})),statusColors:state.theme.statusColors||{}}));}catch(e){}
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
      $('detectUse').onclick=async()=>{applyReg(reg);$('detectBar').hidden=true;try{await saveLink();}catch(e){alert('Could not save: '+e.message);}viewBtn();rebuildRows();render();refresh();};
      $('detectNo').onclick=async()=>{$('detectBar').hidden=true;try{S.set('hub.skip','1');await S.saveAsync();}catch(e){}};
      return;
    }
  }
  regWrite();
}
function applyLicense(){const p=isPro();document.body.classList.toggle('free',!p);$('csvBtn').textContent=p?'Export / Import CSV':'Export CSV';$('viewToggleBtn').hidden=!p;$('brandBadge').hidden=p;$('licenseSel').value=state.license;}
async function editColors(){
  const T=()=>state.theme,C=[
    ['Page background','#f5f7fa',()=>T().pageBg,v=>T().pageBg=v],
    ['Header background','#ffffff',()=>T().headerBg,v=>T().headerBg=v],
    ['Title text','#1f2937',()=>T().title.color,v=>T().title.color=v],
    ['Description text','#6b7280',()=>T().desc.color,v=>T().desc.color=v],
    ['Accent (links and active tab)','#344f73',()=>T().accent,v=>T().accent=v],
    ['Tab text','#596579',()=>T().tabs.color,v=>T().tabs.color=v],
    ['Group headings','#7b8492',()=>T().headings.color,v=>T().headings.color=v],
    ['Summary background','#ffffff',()=>T().summary.bg,v=>T().summary.bg=v],
    ['Summary tile background','#ffffff',()=>T().tile.bg,v=>T().tile.bg=v],
    ['Summary tile titles','#6b7280',()=>T().tileTitle.color,v=>T().tileTitle.color=v],
    ['Summary tile numbers','#27364b',()=>T().tileNum.color,v=>T().tileNum.color=v]];
  if(await dlg({heading:'Colors',groups:C.map((c,i)=>({key:'c'+i,label:c[0],colorOnly:true,fallback:c[1],values:{color:c[2]()}}))},r=>C.forEach((c,i)=>c[3](r['c'+i].color||'')),redraw))persist();
}
$('layoutSel').addEventListener('change',e=>{state.theme.layout=Object.assign({},state.theme.layout,{arrange:e.target.value});render();persist();});
$('alignSel').addEventListener('change',e=>{state.theme.layout=Object.assign({},state.theme.layout,{fit:e.target.value});render();persist();});
$('groupSel').addEventListener('change',e=>{state.theme.layout=Object.assign({},state.theme.layout,{groupBy:e.target.value});render();persist();});
/* License switch - testing only. Persisted in the workbook. */
$('licenseSel').addEventListener('change',async e=>{
  if(!isAuthoring)return;
  state.license=e.target.value==='pro'?'pro':'free';if(!isPro())state.listMode=false;
  try{const S=tableau.extensions.settings;S.set('hub.license',state.license);S.set('hub.mode',state.listMode?'list':'cards');await S.saveAsync();}catch(err){alert('Could not save: '+err.message);}
  state.lastTab=null;applyTheme();applyLicense();viewBtn();refresh();if(isPro())initLink();
});
async function hierDialog(){
  if(!isAuthoring)return;
  try{
    const pro=isPro(),opts={width:520,height:pro?660:440};if(tableau.DialogStyle)opts.dialogStyle=tableau.DialogStyle.Modal;
    const empty=[0,1,2,3].map(s=>state.manual.filter(r=>!norm(r[LV_FIELDS[s]])).length);
    const res=await tableau.extensions.ui.displayDialogAsync(new URL('hier.html',location.href).href,JSON.stringify({pro,levels:levels(),empty,defaults:LV_DEFAULT}),opts);
    const r=JSON.parse(res||'{}');if(!r.hier||!pro)return;
    state.theme.hier=r.hier;
    (r.fill||[]).forEach(s=>state.manual.forEach(m=>{if(!norm(m[LV_FIELDS[s]]))m[LV_FIELDS[s]]=LV_DEFAULT[s];}));   /* confirmed in the dialog */
    state.sel={};state.lastTab=null;
    await saveAll();await saveTheme();rebuildRows();render();
  }catch(e){console.warn('Hierarchy dialog closed or failed:',e);}
}
async function treeDialog(){
  try{
    const L=levels(),opts={width:540,height:680};if(tableau.DialogStyle)opts.dialogStyle=tableau.DialogStyle.Modal;
    const items=state.rows.map(r=>({p:L.map(l=>lvVal(r,l)),name:r['Dashboard Name'],status:r.Status,color:accentFor(r.Status),link:safeLink(r['Dashboard Link'])}));
    await tableau.extensions.ui.displayDialogAsync(new URL('tree.html',location.href).href,JSON.stringify({levels:L.map((l,i)=>({n:i+1,type:l.type})),items,hidden:allRows().length-state.rows.length}),opts);
  }catch(e){console.warn('Tree dialog closed or failed:',e);}
}
$('hierBtn').addEventListener('click',hierDialog);
$('treeBtn').addEventListener('click',treeDialog);
initTableau();

