'use strict';
const $=id=>document.getElementById(id);
tableau.extensions.initializeDialogAsync().then(op=>{
  const P=JSON.parse(op),done=o=>tableau.extensions.ui.closeDialog(JSON.stringify(o));
  const btn=(t,cls,fn)=>{const b=document.createElement('button');b.textContent=t;if(cls)b.className=cls;b.onclick=fn;$('foot').appendChild(b);return b;};
  btn('Close','',()=>done({}));
  $('title').textContent='Backup & CSV';
  const imp=P.pro
    ?`<div class="card"><h3>Import and restore</h3><ol>
        <li>A <b>.csv</b> file needs these headers:<code class="blk">Tab Name, Group Name, Dashboard Name, Status, Link</code></li>
        <li><b>Dashboard Name</b> and <b>Link</b> (https://…) are required. Empty Tab, Group and Status default to Dashboards, General and No status.</li>
        <li>Rows whose link already exists are updated. New links are added. Nothing is deleted.</li>
        <li>A <b>.json</b> hub backup restores cards, tabs and design, and replaces the current hub.</li></ol>
        <input type="file" id="fi" accept=".csv,.json,text/csv,application/json"><div id="msg"></div></div>`
    :`<div class="card"><h3>Import and restore</h3><p>Importing a CSV and restoring a hub backup are available on the Pro plan.</p></div>`;
  $('body').innerHTML=`<div class="card"><h3>Download</h3><p>Your hub has ${P.count} dashboards. The CSV lists every dashboard. The hub backup also keeps card images and design.</p>
    <button class="primary" id="ex">Download CSV</button> <button id="bk">Download hub backup</button></div>`+imp;
  $('ex').onclick=()=>done({action:'export'});$('bk').onclick=()=>done({action:'backup'});
  if(P.pro)btn('Import selected file','primary',async()=>{const f=$('fi').files[0];if(!f){$('msg').textContent='Choose a file first.';return;}done({action:'import',name:f.name,text:await f.text()});});
});
