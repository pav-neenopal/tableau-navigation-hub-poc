'use strict';
const $=id=>document.getElementById(id);
tableau.extensions.initializeDialogAsync().then(op=>{
  const P=JSON.parse(op),done=o=>tableau.extensions.ui.closeDialog(JSON.stringify(o));
  const btn=(t,cls,fn)=>{const b=document.createElement('button');b.textContent=t;if(cls)b.className=cls;b.onclick=fn;$('foot').appendChild(b);return b;};
  btn('Close','',()=>done({}));
  $('title').textContent=P.pro?'Export / Import':'Export';
  const opt='display:block;margin:7px 0;font-weight:400';
  const imp=P.pro
    ?`<div class="card"><h3>Import</h3><ol>
        <li>Choose a <b>.csv</b> with these headers:<code class="blk">Tab Name, Group Name, Dashboard Name, Status, Link</code></li>
        <li><b>Dashboard Name</b> and <b>Link</b> (https://…) are required. Empty Tab, Group and Status default to Dashboards, General and No status.</li>
        <li>Rows whose link already exists are updated. New links are added. Nothing is deleted.</li>
        <li>Choose a <b>.json</b> hub backup to restore cards, tabs and design. This replaces the current hub.</li></ol>
        <input type="file" id="fi" accept=".csv,.json,text/csv,application/json"><p><button class="primary" id="im">Import file</button></p><div id="msg"></div></div>`
    :`<div class="card"><h3>Import</h3><p>Importing a CSV or restoring a backup is available on the Pro plan.</p></div>`;
  $('body').innerHTML=`<div class="card"><h3>Export</h3><p>Your hub has ${P.count} dashboards. Choose a format:</p>
    <label style="${opt}"><input type="radio" name="fmt" value="csv" checked> <b>CSV</b>: the dashboard list (tab, group, name, status, link)</label>
    <label style="${opt}"><input type="radio" name="fmt" value="json"> <b>JSON</b>: full hub backup (cards, images and design)</label>
    <p><button class="primary" id="ex">Export</button></p></div>`+imp;
  $('ex').onclick=()=>done({action:'export',format:document.querySelector('input[name=fmt]:checked').value});
  if(P.pro)$('im').onclick=async()=>{const f=$('fi').files[0];if(!f){$('msg').textContent='Choose a file first.';return;}done({action:'import',name:f.name,text:await f.text()});};
});
