'use strict';
/* Tableau REST helper (PAT auth, optional CORS proxy) */
/* >>> Set this once to your deployed Worker URL. Leave as-is to call Tableau via the public CORS proxy (testing). */
const PROXY_URL='https://navigation-worker-0007.pavankumarpulipaka224.workers.dev';
const DIRECT_PROXY='https://cors-anywhere.herokuapp.com/';
const TAPI=(()=>{
  const viaProxy=c=>!c.direct&&PROXY_URL&&!/YOUR-WORKER/.test(PROXY_URL);
  let sess=null;const perms=new Map();
  const base=c=>(c.direct?'':DIRECT_PROXY)+c.server.replace(/\/+$/,'')+'/api/'+(c.version||'3.22');
  async function call(c,path,body){
    const h={Accept:'application/json','X-Requested-With':'XMLHttpRequest'};
    if(body)h['Content-Type']='application/json';
    if(sess&&sess.token)h['X-Tableau-Auth']=sess.token;
    const r=await fetch(base(c)+path,{method:body?'POST':'GET',headers:h,body:body?JSON.stringify(body):undefined});
    const t=await r.text();let j={};try{j=JSON.parse(t);}catch(e){}
    if(!r.ok){const er=new Error((j.error&&(j.error.detail||j.error.summary))||('HTTP '+r.status+' '+t.slice(0,150)));er.status=r.status;throw er;}
    return j;
  }
  async function signIn(c){
    sess=null;perms.clear();
    const j=await call(c,'/auth/signin',{credentials:{personalAccessTokenName:c.patName,personalAccessTokenSecret:c.patSecret,site:{contentUrl:c.site||''}}});
    const k=j.credentials;sess={token:k.token,siteId:k.site.id,siteUrl:k.site.contentUrl,userId:k.user.id,views:null};
    return sess;
  }
  async function req(c,path){
    if(!sess)await signIn(c);
    try{return await call(c,path);}catch(e){if(e.status===401){await signIn(c);return call(c,path);}throw e;}
  }
  async function pages(c,path,get){
    let p=1,out=[],tot=0;
    do{const j=await req(c,'/sites/'+sess.siteId+path+'?pageSize=1000&pageNumber='+p);const a=get(j)||[];out=out.concat(a);tot=+(j.pagination&&j.pagination.totalAvailable)||0;p++;if(!a.length)break;}while(out.length<tot);
    return out;
  }
  /* project > (sub-projects) > workbook > view tree */
  async function tree(c){
    if(viaProxy(c))return remote(c,'/tree');
    const views=await listViews(c);
    const [pr,wb]=await Promise.all([pages(c,'/projects',j=>j.projects&&j.projects.project),pages(c,'/workbooks',j=>j.workbooks&&j.workbooks.workbook)]);
    const P=new Map(pr.map(p=>[p.id,{id:p.id,name:p.name,parent:p.parentProjectId,kids:[],wbs:[]}])),W=new Map(wb.map(w=>[w.id,{name:w.name,project:w.project&&w.project.id,views:[]}]));
    views.forEach(v=>{const w=W.get(v.wb);if(w)w.views.push(v);});
    const roots=[],nm=(a,b)=>a.name.localeCompare(b.name);
    P.forEach(p=>(P.get(p.parent)?P.get(p.parent).kids:roots).push(p));
    W.forEach(w=>{const p=P.get(w.project);if(p)p.wbs.push(w);});
    const sort=a=>{a.sort(nm);a.forEach(p=>{sort(p.kids);p.wbs.sort(nm);p.wbs.forEach(w=>w.views.sort(nm));});};sort(roots);
    return {roots,views};
  }
  async function remote(c,path,body){c=c||{};
    const r=await fetch(PROXY_URL.replace(/\/+$/,'')+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({id:c.connId},body||{}))});
    const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||('HTTP '+r.status));return j;
  }
  /* store PAT on the proxy (never in the workbook); returns a connection id */
  async function register(c){return (await remote({},'/register',{server:c.server,site:c.site||'',patName:c.patName,patSecret:c.patSecret,version:c.version})).id;}
  async function listViews(c){
    if(viaProxy(c))return (await remote(c,'/tree')).views;
    if(!sess)await signIn(c);
    if(sess.views)return sess.views;
    const out=await pages(c,'/views',j=>j.views&&j.views.view);
    const root=c.server.replace(/\/+$/,'');
    sess.views=out.map(v=>({id:v.id,name:v.name,contentUrl:v.contentUrl,owner:v.owner&&v.owner.id,wb:v.workbook&&v.workbook.id,label:v.contentUrl.replace('/sheets/',' › '),
      link:root+'/#/'+(sess.siteUrl?'site/'+sess.siteUrl+'/':'')+'views/'+v.contentUrl.replace('/sheets/','/')})).sort((a,b)=>a.label.localeCompare(b.label));
    return sess.views;
  }
  const dec=s=>{try{return decodeURIComponent(s);}catch(e){return s;}};
  /* returns Map(link -> true/false). Non-Tableau links => true; Tableau links not found on site => false */
  async function check(c,username,links){
    if(viaProxy(c))return new Map(Object.entries((await remote(c,'/check',{username,links})).allowed));
    const views=await listViews(c),by=new Map(views.map(v=>[v.contentUrl.toLowerCase(),v]));
    const sid='/sites/'+sess.siteId;
    const u=(((await req(c,sid+'/users?filter=name:eq:'+encodeURIComponent(username))).users||{}).user||[])[0];
    if(!u)throw new Error('User "'+username+'" not found on site');
    const admin=/SiteAdministrator/.test(u.siteRole||'');
    const gids=admin?[]:(((await req(c,sid+'/users/'+u.id+'/groups')).groups||{}).group||[]).map(g=>g.id);
    const out=new Map(),todo=[];
    links.forEach(l=>{const m=String(l).match(/views\/([^\/?#]+)\/([^\/?#]+)/);
      if(!m){out.set(l,true);return;}
      const v=by.get((dec(m[1])+'/sheets/'+dec(m[2])).toLowerCase());
      if(!v)out.set(l,false);else if(admin||v.owner===u.id)out.set(l,true);else todo.push([l,v]);});
    for(let i=0;i<todo.length;i+=5)await Promise.all(todo.slice(i,i+5).map(async([l,v])=>{
      let rules=perms.get(v.id);
      if(!rules){rules=(((await req(c,sid+'/views/'+v.id+'/permissions')).permissions||{}).granteeCapabilities)||[];perms.set(v.id,rules);}
      let uA=null,gA=false,gD=false;
      rules.forEach(r=>{const cap=((r.capabilities||{}).capability||[]).find(x=>x.name==='Read');if(!cap)return;const al=cap.mode==='Allow';
        if(r.user&&r.user.id===u.id)uA=al;else if(r.group&&gids.includes(r.group.id)){if(al)gA=true;else gD=true;}});
      out.set(l,uA!==null?uA:(gA&&!gD));}));
    return out;
  }
  return {register,viaProxy,signIn,listViews,tree,check,reset:()=>{sess=null;perms.clear();}};
})();
