'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const V='3.27';
let P={},S=null,sel=null;
const done=item=>tableau.extensions.ui.closeDialog(JSON.stringify({session:S,item:item||null}));
const err=m=>{$('err').textContent=m||'';$('err').hidden=!m;};
tableau.extensions.initializeDialogAsync().then(op=>{
  P=JSON.parse(op);S=P.session||null;
  $('statusList').innerHTML=(P.statuses||[]).map(s=>'<option value="'+esc(s)+'">').join('');
  $('cancel').onclick=()=>done();
  $('signinBtn').onclick=signIn;
  $('signout').onclick=()=>{S=null;showSignin();};
  $('add').onclick=addItem;
  S?showBrowse():showSignin();
});
function showSignin(msg){
  $('signin').hidden=false;$('browse').hidden=true;$('add').hidden=true;$('signout').hidden=true;err(msg);
  if(P.last){$('server').value=P.last.origin||'';$('site').value=P.last.site||'';}
}
async function signIn(){
  err('');
  let origin;const raw=$('server').value.trim();
  try{origin=new URL(/^https?:/i.test(raw)?raw:'https://'+raw).origin;}catch(e){return err('Enter a valid Tableau Cloud URL.');}
  const site=$('site').value.trim(),name=$('patName').value.trim(),secret=$('patSecret').value;
  if(!site||!name||!secret) return err('Enter the site name, token name and token secret.');
  $('signinBtn').disabled=true;
  try{
    const r=await fetch(origin+'/api/'+V+'/auth/signin',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({credentials:{personalAccessTokenName:name,personalAccessTokenSecret:secret,site:{contentUrl:site}}})});
    if(!r.ok) throw new Error(r.status===401?'Sign-in failed. Check the token name, secret and site name.':'Tableau returned status '+r.status+'.');
    const c=(await r.json()).credentials;
    S={origin,site:c.site.contentUrl,siteId:c.site.id,token:c.token};P.last={origin,site:S.site};
    $('patSecret').value='';showBrowse();
  }catch(e){err(e instanceof TypeError?'The browser could not reach Tableau. The URL may be wrong, or Tableau blocked the cross-origin request (CORS). Check the browser console for details.':e.message);}
  $('signinBtn').disabled=false;
}
async function api(path){
  const r=await fetch(S.origin+'/api/'+V+path,{headers:{'X-Tableau-Auth':S.token,'Accept':'application/json'}});
  if(r.status===401){P.last={origin:S.origin,site:S.site};S=null;showSignin('Session expired. Please sign in again.');throw new Error('expired');}
  if(!r.ok) throw new Error('Tableau returned status '+r.status+'.');
  return r.json();
}
async function pages(path,key,sub){
  let out=[],n=1,total=1;
  do{const j=await api('/sites/'+S.siteId+path+'?pageSize=1000&pageNumber='+n);const arr=(j[key]&&j[key][sub])||[];out=out.concat(arr);total=Number(j.pagination&&j.pagination.totalAvailable)||arr.length;n++;}while(out.length<total&&n<50);
  return out;
}
async function showBrowse(){
  $('signin').hidden=true;$('browse').hidden=false;$('add').hidden=false;$('signout').hidden=false;err('');
  $('tree').textContent='Loading projects and workbooks…';
  try{
    const [projects,wbs]=await Promise.all([pages('/projects','projects','project'),pages('/workbooks','workbooks','workbook')]);
    const ids=new Set(projects.map(p=>p.id)),kids={},wbBy={};
    projects.forEach(p=>{const k=(p.parentProjectId&&ids.has(p.parentProjectId))?p.parentProjectId:'root';(kids[k]=kids[k]||[]).push(p);});
    wbs.forEach(w=>{const k=w.project&&w.project.id;(wbBy[k]=wbBy[k]||[]).push(w);});
    const node=p=>'<details><summary>📁 '+esc(p.name)+'</summary>'+(kids[p.id]||[]).map(node).join('')+(wbBy[p.id]||[]).map(w=>'<details class="w" data-wb="'+esc(w.id)+'" data-proj="'+esc(p.name)+'"><summary>📘 '+esc(w.name)+'</summary><div class="vs">Loading…</div></details>').join('')+'</details>';
    $('tree').innerHTML=(kids.root||[]).map(node).join('')||'No projects found for this account.';
  }catch(e){if(e.message!=='expired')$('tree').textContent='Could not load content: '+e.message;}
}
document.addEventListener('toggle',async e=>{
  const d=e.target;if(!d.classList||!d.classList.contains('w')||!d.open||d.dataset.loaded)return;
  d.dataset.loaded='1';const box=d.querySelector('.vs');
  try{
    const j=await api('/sites/'+S.siteId+'/workbooks/'+d.dataset.wb+'/views');const vs=(j.views&&j.views.view)||[];
    box.innerHTML=vs.length?vs.map(v=>'<label class="v"><input type="radio" name="v" data-url="'+esc(v.contentUrl)+'" data-name="'+esc(v.name)+'" data-proj="'+esc(d.dataset.proj)+'"> '+esc(v.name)+'</label>').join(''):'No views.';
  }catch(x){box.textContent='Could not load views.';d.dataset.loaded='';}
},true);
document.addEventListener('change',e=>{
  const t=e.target;if(t.name!=='v')return;
  sel={url:t.dataset.url};$('fName').value=t.dataset.name;$('fTab').value=t.dataset.proj;$('add').disabled=false;
});
function addItem(){
  if(!sel||!S)return;
  const name=$('fName').value.trim();if(!name)return err('Enter a dashboard name.');
  done({'Dashboard Tab Name':$('fTab').value.trim()||'Dashboards','Dashboard Category':$('fCat').value.trim()||'General','Dashboard Name':name,
    'Dashboard Link':S.origin+'/#/site/'+S.site+'/views/'+sel.url,Status:$('fStatus').value.trim()||'No status',Description:$('fDesc').value.trim()});
}
