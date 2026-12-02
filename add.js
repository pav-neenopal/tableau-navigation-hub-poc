'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
let image='';
const err=m=>{$('err').textContent=m||'';$('err').hidden=!m;};
function combo(key,list,current,seed){
  const s=$('s'+key),n=$('n'+key);
  let opts=[...new Set((list||[]).filter(Boolean))];
  if(current&&!opts.includes(current))opts.push(current);
  if(!opts.length&&seed)opts=seed;
  s.innerHTML=opts.map(o=>'<option value="'+esc(o)+'">'+esc(o)+'</option>').join('')+'<option value="__new__">＋ New…</option>';
  s.value=current&&opts.includes(current)?current:(opts[0]||'__new__');
  const sync=()=>{n.hidden=s.value!=='__new__';};
  s.onchange=()=>{sync();if(!n.hidden)n.focus();};sync();
}
const val=key=>{const s=$('s'+key);return s.value==='__new__'?$('n'+key).value.trim():s.value;};
tableau.extensions.initializeDialogAsync().then(op=>{
  const P=JSON.parse(op),E=P.edit;
  combo('Tab',P.tabs,E?E['Dashboard Tab Name']:P.activeTab);
  combo('Cat',P.categories,E?E['Dashboard Category']:'');
  combo('Status',P.statuses,E?E.Status:'',['Live','Development','Review']);
  if(E){
    $('title').textContent='Edit dashboard';$('add').textContent='Save changes';
    $('fLink').value=E['Dashboard Link'];$('fName').value=E['Dashboard Name'];$('fDesc').value=E.Description||'';
    if(P.image){$('prev').src=P.image;$('prev').hidden=false;}
  }
  if(P.api){
    $('tbl').hidden=false;let T=null,sel='';const by={};
    const node=(p,q)=>{
      const kids=p.kids.map(k=>node(k,q)).join('');
      const wbs=p.wbs.map(w=>{const vs=w.views.filter(v=>!q||(p.name+' '+w.name+' '+v.name).toLowerCase().includes(q));
        return vs.length?'<details'+(q?' open':'')+'><summary>📘 '+esc(w.name)+'</summary>'+vs.map(v=>'<div class="v'+(v.id===sel?' sel':'')+'" data-id="'+v.id+'">📊 '+esc(v.name)+'</div>').join('')+'</details>':'';}).join('');
      return kids||wbs?'<details'+(q?' open':'')+'><summary>📁 '+esc(p.name)+'</summary><div class="ind">'+kids+wbs+'</div></details>':'';
    };
    const fill=()=>{if(!T)return;const q=$('q').value.trim().toLowerCase();$('tree').innerHTML=T.roots.map(p=>node(p,q)).join('')||'<div class="hint">No matches</div>';};
    $('q').oninput=fill;
    $('tree').onclick=e=>{const d=e.target.closest('.v');if(!d)return;const v=by[d.dataset.id];sel=v.id;$('fLink').value=v.link;$('fName').value=v.name;
      $('tree').querySelectorAll('.v.sel').forEach(x=>x.classList.remove('sel'));d.classList.add('sel');};
    TAPI.tree(P.api).then(t=>{T=t;t.views.forEach(v=>by[v.id]=v);fill();$('tmsg').textContent=t.views.length+' views found';}).catch(e=>{$('tmsg').textContent='Could not load views: '+e.message;});
  }
  $('cancel').onclick=()=>tableau.extensions.ui.closeDialog('');
  $('fLink').addEventListener('input',()=>{
    if($('fName').value.trim())return;
    const m=$('fLink').value.match(/views\/([^\/?#]+)\/([^\/?#]+)/);
    if(m)try{$('fName').value=decodeURIComponent(m[2]);}catch(e){$('fName').value=m[2];}
  });
  $('fImg').onchange=async e=>{
    const f=e.target.files&&e.target.files[0];if(!f)return;
    try{
      const data=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f);});
      const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=data;});
      const cv=document.createElement('canvas');cv.width=640;cv.height=360;
      let sx=0,sw=img.width,sh=Math.round(img.width*9/16);
      if(sh>img.height){sh=img.height;sw=Math.round(sh*16/9);sx=Math.round((img.width-sw)/2);}
      cv.getContext('2d').drawImage(img,sx,0,sw,sh,0,0,640,360);
      image=cv.toDataURL('image/jpeg',0.78);$('prev').src=image;$('prev').hidden=false;
    }catch(x){err('The image could not be read. Try a JPG or PNG.');}
  };
  $('add').onclick=()=>{
    err('');const link=$('fLink').value.trim(),name=$('fName').value.trim();
    if(!/^https?:\/\//i.test(link))return err('Enter the dashboard link, starting with https://');
    if(!name)return err('Enter a dashboard name.');
    tableau.extensions.ui.closeDialog(JSON.stringify({item:{'Dashboard Tab Name':val('Tab')||'Dashboards','Dashboard Category':val('Cat')||'General','Dashboard Name':name,'Dashboard Link':link,Status:val('Status')||'No status',Description:$('fDesc').value.trim(),image}}));
  };
});
