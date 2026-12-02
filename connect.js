'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
tableau.extensions.initializeDialogAsync().then(op=>{
  const P=JSON.parse(op),a=P.api||{},p=P.perm||{};
  $('server').value=a.server||'';$('site').value=a.site||'';$('pat').value=a.patName||'';$('secret').value=a.patSecret||'';
  $('proxy').value=a.proxy==null?'https://cors-anywhere.herokuapp.com/':a.proxy;$('ver').value=a.version||'3.22';
  $('pen').checked=!!p.enabled;
  $('psheet').innerHTML=(P.sheets.length?P.sheets:['(no worksheets found)']).map(s=>'<option value="'+esc(s)+'"'+(s===p.sheet?' selected':'')+'>'+esc(s)+'</option>').join('');
  const cfg=()=>({server:$('server').value.trim(),site:$('site').value.trim(),patName:$('pat').value.trim(),patSecret:$('secret').value,proxy:$('proxy').value.trim(),version:$('ver').value.trim()||'3.22'});
  const say=(m,ok)=>{$('msg').textContent=m;$('msg').className=ok?'ok':'bad';};
  $('test').onclick=async()=>{const c=cfg();say('Signing in…',true);TAPI.reset();
    try{const s=await TAPI.signIn(c);const v=await TAPI.listViews(c);say('Connected. '+v.length+' views visible to this PAT.',true);}catch(e){say(e.message+(c.proxy?' (cors-anywhere: open its demo page and click "Request temporary access" first)':''),false);}};
  $('cancel').onclick=()=>tableau.extensions.ui.closeDialog('');
  $('save').onclick=()=>{const c=cfg();const has=c.server&&c.patName&&c.patSecret;
    if($('pen').checked&&!has)return say('Fill in the API settings to enable the permission filter.',false);
    const ps=$('psheet').value;if($('pen').checked&&!P.sheets.includes(ps))return say('Pick the worksheet that holds USERNAME().',false);
    tableau.extensions.ui.closeDialog(JSON.stringify({api:has?c:null,perm:{enabled:$('pen').checked,sheet:ps}}));};
});
