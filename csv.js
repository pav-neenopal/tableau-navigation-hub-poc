'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const kb=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
const BIG=1048576;   /* above this, warn that the workbook may get slow or the save may fail */
const LVF=['Dashboard Tab Name','Dashboard Category','Dashboard Level 3','Dashboard Level 4','Dashboard Name'];
function csvRows(t){   /* same parsing rules as the hub's importer */
  t=String(t||'').replace(/^\uFEFF/,'');const out=[];let row=[],f='',q=false;
  for(let i=0;i<t.length;i++){const c=t[i];
    if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++;}else q=false;}else f+=c;}
    else if(c==='"')q=true;else if(c===','){row.push(f);f='';}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;row.push(f);f='';out.push(row);row=[];}
    else f+=c;}
  if(f!==''||row.length){row.push(f);out.push(row);}
  return out.filter(r=>r.some(x=>String(x).trim()));
}
tableau.extensions.initializeDialogAsync().then(op=>{
  const P=JSON.parse(op),C=P.current||{},pro=!!P.pro,done=o=>tableau.extensions.ui.closeDialog(JSON.stringify(o));
  const nLv=Math.min(4,Math.max(2,Number(P.levels)||2));
  const cols=Array.from({length:nLv},(_,i)=>'Level '+(i+1)+((P.lvNames||[])[i]?' ('+P.lvNames[i]+')':'')).join(', ')+', Dashboard Name, Status, Link'+(pro?', Version':'');
  let mode=P.focus==='import'?'import':'export',fmt='csv',opt={images:true,access:true},sel=null,text='',err='',ok=false;
  const PRO='<span class="pro">PRO</span>';
  const stat=(v,l)=>`<div class="k"><b>${esc(v)}</b><span>${esc(l)}</span></div>`;
  const mk=(t,cls,fn,dis)=>{const b=document.createElement('button');b.textContent=t;if(cls)b.className=cls;b.onclick=fn;b.disabled=!!dis;return b;};
  const foot=bs=>{$('foot').innerHTML='';bs.forEach(b=>$('foot').appendChild(b));};
  function draw(){$('tE').className='seg'+(mode==='export'?' on':'');$('tI').className='seg'+(mode==='import'?' on':'');(mode==='export'?drawExport:drawImport)();}
  $('tE').onclick=()=>{mode='export';draw();};$('tI').onclick=()=>{mode='import';draw();};

  /* ---------- export ---------- */
  function drawExport(){
    let h=`<div class="card"><h3>What to export</h3><div class="fmts">
      <button class="fmt${fmt==='csv'?' on':''}" data-f="csv"><b>Dashboard list (CSV)</b><span class="s">Every dashboard with its levels, status and link${pro?' and version':''}. Opens in Excel, and can be edited and imported back.</span></button>
      <button class="fmt${fmt==='package'?' on':''}" data-f="package" ${pro?'':'disabled'}><b>Hub package (JSON)</b><span class="s">The whole hub in one file: dashboards, theme, font, images and layout. Use it to start the same hub in a new workbook.</span>${pro?'':PRO}</button></div></div>`;
    if(fmt==='csv'||!pro){
      h+=`<div class="card"><h3>CSV columns</h3><code class="blk">${esc(cols)}</code><p class="hint">${Number(P.count)||0} rows. Images, theme and layout are not part of a CSV${pro?'. Use a hub package for those':''}.</p></div>`;
    }else{
      const bytes=opt.images?C.bytes.all:C.bytes.noImages,imgBytes=Math.max(0,C.bytes.all-C.bytes.noImages);
      h+=`<div class="card"><h3>Hub package</h3><div class="sum">${stat(C.dashboards,'dashboards')}${stat(C.images,'card images')}${stat(C.logo?'Yes':'No','logo')}${stat(C.levels,'hierarchy levels')}${stat(kb(bytes),'package size')}</div><ul class="inc">
        <li><b>Dashboards</b>: every card with its levels, status, description, link and versions (${esc(C.rows)} rows)</li>
        <li><b>Design</b>: ${esc(C.theme)} theme${C.dark?' in dark mode':''}, ${esc(C.font)} font and layout</li>
        <li><b>Header</b>: the title \u201c${esc(C.title)}\u201d, description and ${C.logo?'logo':'logo (none added yet)'}</li>
        <li><b>Structure</b>: ${esc(C.levels)} hierarchy levels, the ${C.view==='list'?'list':'card'} view and status colours</li></ul>
        <label class="chk"><input type="checkbox" id="oi" ${opt.images?'checked':''}><span>Card images <span class="hint">(${kb(imgBytes)})</span></span></label>
        <label class="chk"><input type="checkbox" id="oa" ${opt.access?'checked':''}><span>Access control lists <span class="hint">(${esc(C.access)} dashboards have user names or groups)</span></span></label>
        <p class="hint">Not included: the license, this hub's own ID and links to other hubs, so the package can start a hub in any workbook.</p>
        ${bytes>BIG?`<div class="warn">This package is large (${kb(bytes)}). It is stored inside the workbook it is loaded into, so very large packages can fail to load or make the workbook slow. Leaving out card images makes it much smaller. The logo is always included.</div>`:''}</div>`;
    }
    $('body').innerHTML=h;
    $('body').querySelectorAll('.fmt').forEach(b=>b.onclick=()=>{fmt=b.dataset.f;drawExport();});
    if($('oi'))$('oi').onchange=()=>{opt.images=$('oi').checked;drawExport();};
    if($('oa'))$('oa').onchange=()=>{opt.access=$('oa').checked;};
    foot([mk('Cancel','',()=>done({})),fmt==='package'&&pro
      ?mk('Download package','primary',()=>done({action:'export-package',images:opt.images,access:opt.access}))
      :mk('Download CSV','primary',()=>done({action:'export-csv'}))]);
  }

  /* ---------- import ---------- */
  function readCsv(name,txt){
    const t=csvRows(txt);if(t.length<2)return{err:'This CSV has no data rows.'};
    const hd=t[0].map(x=>String(x).trim()),h=hd.map(x=>x.toLowerCase().replace(/[^a-z]/g,'')),has=k=>h.includes(k);
    if(!has('dashboardname')||!has('link'))return{err:'This CSV is missing required columns. It needs at least Dashboard Name and Link.'};
    let lv=0;hd.forEach(x=>{const m=/^level\s*(\d+)/i.exec(x);if(m)lv=Math.max(lv,+m[1]);});if(!lv&&has('tabname'))lv=has('groupname')?2:1;
    const il=h.indexOf('link'),inm=h.indexOf('dashboardname'),rows=t.slice(1);
    const good=rows.filter(r=>String(r[inm]||'').trim()&&/^https?:\/\//i.test(String(r[il]||'').trim())).length,notes=[];
    if(rows.length>good)notes.push((rows.length-good)+' row'+(rows.length-good===1?'':'s')+' without a dashboard name or https link will be skipped.');
    if(lv>nLv)notes.push(`The file has ${lv} level columns but this hub has ${nLv} levels, so Level ${nLv+1}${lv>nLv+1?'\u2013'+lv:''} will be ignored. To keep them, add levels in Hierarchy levels first, then import.`);
    else if(lv<nLv)notes.push(`The file has ${lv||'no'} level columns and this hub has ${nLv}. Missing levels are filled with defaults (Dashboards, General).`);
    return{sel:{kind:'csv',file:name,bytes:new Blob([txt]).size,good,levels:lv,version:has('version'),notes,block:!good}};
  }
  function readPkg(name,txt){
    let b;try{b=JSON.parse(txt);}catch(e){return{err:'This file is not a hub package (it is not valid JSON).'};}
    if(!b||b.hub!=='navigation-hub'||!Array.isArray(b.rows))return{err:'This file is not a Navigation Hub package.'};
    if((Number(b.version)||1)>P.version)return{err:'This package was made by a newer version of Navigation Hub. Update the extension and try again.'};
    const t=b.theme&&typeof b.theme==='object'?b.theme:{},notes=[],rows=b.rows.filter(r=>r&&typeof r==='object');
    const th=P.themes.find(x=>x.id===t.preset),fo=P.fonts.find(x=>x.id===t.font);
    if(t.preset&&!th)notes.push('Its colour theme is not available any more, so Executive Slate will be used.');
    if(t.font&&!fo)notes.push('Its font is not available any more, so Modern Sans will be used.');
    const bad=b.rows.length-rows.filter(r=>String(r['Dashboard Name']||'').trim()&&/^https?:\/\//i.test(String(r['Dashboard Link']||'').trim())).length;
    if(bad)notes.push(bad+' row'+(bad===1?'':'s')+' without a dashboard name or https link will be skipped.');
    if(!(Number(b.version)>=2))notes.push('This is an older hub backup. It will load, but some settings may be missing.');
    const bytes=new Blob([txt]).size;if(bytes>BIG)notes.push('This package is large ('+kb(bytes)+'). If loading fails, export a new package without card images.');
    return{sel:{kind:'package',file:name,bytes,title:String((t.title&&t.title.text)||(b.source&&b.source.title)||'Navigation Hub'),
      when:b.exportedAt&&!isNaN(Date.parse(b.exportedAt))?new Date(b.exportedAt).toLocaleString():'',wb:b.source&&b.source.workbook?String(b.source.workbook):'',
      dash:new Set(rows.map(r=>LVF.map(k=>String(r[k]||'').trim().toLowerCase()).join('|'))).size,
      images:Object.keys(b.images&&typeof b.images==='object'?b.images:{}).length,logo:!!(t.logo&&t.logo.src),
      levels:Array.isArray(t.hier)&&t.hier.length>=2&&t.hier.length<=4?t.hier.length:2,access:rows.filter(r=>r.Users||r.UserGroups).length,
      theme:th?th.name:'Executive Slate',font:fo?fo.name:'Modern Sans',dark:!!t.dark,view:((b.view&&b.view.mode==='list')||b.mode==='list')?'List':'Cards',notes}};
  }
  function drawImport(){
    if(!pro){
      $('body').innerHTML='<div class="card"><h3>Import <span class="pro inl">PRO</span></h3><p>Importing a CSV dashboard list or loading a hub package is available on the Pro plan.</p></div>';
      foot([mk('Close','',()=>done({}))]);return;
    }
    let h=`<div class="card"><h3>Choose a file</h3><div class="two">
      <div><b>CSV (.csv)</b><p class="hint">Adds new dashboards and updates ones whose link already exists. Nothing is deleted, and the theme and layout stay as they are.</p></div>
      <div><b>Hub package (.json)</b><p class="hint">Replaces the whole hub with the package: dashboards, theme, font, images and layout.</p></div></div>
      <input type="file" id="fi" accept=".csv,.json,text/csv,application/json">${err?`<div class="err">${esc(err)}</div>`:''}</div>`;
    const s=sel;
    if(s&&s.kind==='csv')h+=`<div class="card"><h3>CSV dashboard list</h3><div class="pk-t">${esc(s.file)}</div><div class="hint">${kb(s.bytes)}</div>
      <div class="sum">${stat(s.good,'dashboards to add or update')}${stat(s.levels||'\u2013','level columns')}${stat(s.version?'Yes':'No','version column')}</div>
      ${s.notes.map(n=>`<div class="warn">${esc(n)}</div>`).join('')}</div>`;
    if(s&&s.kind==='package'){
      h+=`<div class="card"><h3>Hub package</h3><div class="pk-t">${esc(s.title)}</div>
        <div class="hint">${esc(s.file)} \u00b7 ${kb(s.bytes)}${s.when?' \u00b7 saved '+esc(s.when):''}${s.wb?' from \u201c'+esc(s.wb)+'\u201d':''}</div>
        <div class="sum">${stat(s.dash,'dashboards')}${stat(s.images,'card images')}${stat(s.logo?'Yes':'No','logo')}${stat(s.levels,'levels')}${stat(s.access,'with access lists')}</div>
        <p>Theme: <b>${esc(s.theme)}</b>${s.dark?' (dark mode)':''} \u00b7 Font: <b>${esc(s.font)}</b> \u00b7 View: <b>${esc(s.view)}</b></p>
        ${s.notes.map(n=>`<div class="warn">${esc(n)}</div>`).join('')}</div>`;
      if(C.dashboards)h+=`<div class="warn"><label class="chk"><input type="checkbox" id="cf" ${ok?'checked':''}><span><b>Replace this hub.</b> Its ${esc(C.dashboards)} dashboards, images and design are replaced by the package. This can't be undone, so export a package of this hub first if you may need it.</span></label></div>`;
    }
    $('body').innerHTML=h;
    $('fi').onchange=async()=>{const f=$('fi').files[0];if(!f)return;
      try{text=await f.text();}catch(e){text='';}
      const json=/\.json$/i.test(f.name)||/^\s*\{/.test(text),csv=/\.csv$/i.test(f.name);
      const r=!text?{err:'The file could not be read.'}:json?readPkg(f.name,text):csv?readCsv(f.name,text):{err:'Choose a .csv dashboard list or a .json hub package.'};
      sel=r.sel||null;err=r.err||'';ok=false;if(!sel)text='';drawImport();};
    if($('cf'))$('cf').onchange=()=>{ok=$('cf').checked;drawImport();};
    const isPkg=s&&s.kind==='package';
    foot([mk('Cancel','',()=>done({})),mk(isPkg?'Load package':s?'Import CSV':'Import','primary',
      ()=>done({action:isPkg?'import-package':'import-csv',text}),!s||s.block||(isPkg&&C.dashboards&&!ok))]);
  }
  draw();
});
