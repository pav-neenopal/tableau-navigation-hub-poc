'use strict';
const $=id=>document.getElementById(id);
const F="(IFNULL([User],'')='' AND IFNULL([User Group],'')='') OR IFNULL([User],'')=USERNAME() OR ISMEMBER(IFNULL([User Group],''))";
tableau.extensions.initializeDialogAsync().then(op=>{
  const P=JSON.parse(op),done=o=>tableau.extensions.ui.closeDialog(JSON.stringify(o));
  const btn=(t,cls,fn)=>{const b=document.createElement('button');b.textContent=t;if(cls)b.className=cls;b.onclick=fn;$('foot').appendChild(b);return b;};
  btn('Cancel','',()=>done({}));
  if(P.mode==='csv'){
    $('title').textContent='Import / Export dashboards (CSV)';
    $('body').innerHTML=`<div class="card"><h3>Export</h3><p>Download all current dashboards (${P.count}) as a CSV file. Use it as a backup or edit it and import it again.</p>
      <button class="primary" id="ex">Download dashboards.csv</button></div>
     <div class="card"><h3>Import</h3><ol><li>Use the exported file (or any CSV) with exactly these headers:<code class="blk">Tab Name, Group Name, Dashboard Name, Status, Link</code></li>
      <li><b>Dashboard Name</b> and <b>Link</b> (https://…) are required. Empty Tab/Group/Status default to Dashboards / General / No status.</li>
      <li>Rows whose Link already exists are <b>updated</b>; new links are <b>added</b>. Nothing is deleted.</li>
      <li>Descriptions and images already set are kept.</li></ol>
      <input type="file" id="fi" accept=".csv,text/csv"><div id="msg"></div></div>`;
    $('ex').onclick=()=>done({action:'export'});
    const imp=btn('Import selected file','primary',async()=>{const f=$('fi').files[0];if(!f){$('msg').textContent='Choose a CSV file first.';return;}done({action:'import',text:await f.text()});});
  }else{
    $('title').textContent='Access control (visibility) CSV';
    $('body').innerHTML=`<div class="card"><h3>Instructions</h3>${P.count?'':'<p id="msg">Add dashboards first (manually or via CSV import). The access file is built from your dashboards.</p>'}
      <ol><li>Download the access file (${P.count} dashboards listed).</li>
      <li>For each dashboard fill <b>User</b> (Tableau username) <u>or</u> <b>User Group</b>. To give several users/groups access, duplicate the dashboard's row.</li>
      <li>Leave both empty = visible to <b>everyone</b>.</li>
      <li>Add the saved CSV as a <b>data source</b> in this workbook.</li>
      <li>Create a calculated field named <b>Allowed</b>:<code class="blk">${F}</code></li>
      <li>Build a worksheet with <b>Tab Name, Group Name, Dashboard Name, Allowed</b> as dimensions and place it on this dashboard (it can be tiny/floating).</li>
      <li>The extension detects that worksheet and shows each viewer only the dashboards they are allowed to see.</li></ol>
      <p>Please fill the users / user group for each dashboard and add the file as a data source for this dashboard.</p></div>`;
    const d=btn('Download access CSV','primary',()=>done({action:'access'}));d.disabled=!P.count;
  }
});
