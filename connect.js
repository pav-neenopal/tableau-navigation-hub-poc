'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
tableau.extensions.initializeDialogAsync().then(op=>{
  const P=JSON.parse(op),a=P.api||{},p=P.perm||{};
  $('server').value=a.server||'';$('site').value=a.site||'';$('pat').value=a.patName||'';$('secret').value=a.patSecret||'';$('ver').value=a.version||'3.22';
  const hint=()=>{$('secret').placeholder=a.connId?'Saved on proxy - leave blank to keep':'';};hint();
  ['server','site','pat'].forEach(i=>$(i).addEventListener('input',()=>{a.connId='';hint();}));
  $('pen').checked=!!p.enabled;
  $('psheet').innerHTML=(P.sheets.length?P.sheets:['(no worksheets found)']).map(s=>'<option value="'+esc(s)+'"'+(s===p.sheet?' selected':'')+'>'+esc(s)+'</option>').join('');
  const say=(m,ok)=>{$('msg').textContent=m;$('msg').className=ok?'ok':'bad';};
  const cfg=()=>({server:$('server').value.trim(),site:$('site').value.trim(),patName:$('pat').value.trim(),patSecret:$('secret').value,version:$('ver').value.trim()||'3.22'});
  /* with the proxy: PAT is sent once to be stored there; the workbook keeps only a connection id */
  async function conn(){
    const c=cfg();
    if(TAPI.viaProxy(c)){
      if(c.patSecret){a.connId=await TAPI.register(c);$('secret').value='';hint();}
      if(!a.connId)throw new Error('Enter the PAT secret');
      return {server:c.server,site:c.site,patName:c.patName,version:c.version,connId:a.connId};
    }
    return c;
  }
  $('test').onclick=async()=>{say('Connecting…',true);TAPI.reset();
    try{const c=await conn(),v=await TAPI.listViews(c);say('Connected. '+v.length+' views visible to this PAT.'+(TAPI.viaProxy(c)?' PAT stored on your proxy.':''),true);}
    catch(e){say(e.message+(!TAPI.viaProxy(cfg())?' (cors-anywhere: open its demo page and click "Request temporary access" first)':''),false);}};
  $('cancel').onclick=()=>tableau.extensions.ui.closeDialog('');
  $('save').onclick=async()=>{
    const c0=cfg(),blank=!c0.server&&!c0.patName&&!c0.patSecret&&!a.connId;
    try{
      const c=blank?null:await conn();
      if(c&&(!c.server||!c.patName))return say('Enter the server URL, PAT name and PAT secret',false);
      if($('pen').checked&&!c)return say('Fill in the Tableau connection to enable the permission filter.',false);
      const ps=$('psheet').value;if($('pen').checked&&!P.sheets.includes(ps))return say('Pick the worksheet that holds USERNAME().',false);
      tableau.extensions.ui.closeDialog(JSON.stringify({api:c,perm:{enabled:$('pen').checked,sheet:ps}}));
    }catch(e){say(e.message,false);}};
});
