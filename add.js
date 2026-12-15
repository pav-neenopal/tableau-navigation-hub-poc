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
  const P=JSON.parse(op),E=P.edit,T=P.tpl,S=E||T,LV=P.levels||[];
  $('verField').hidden=!P.pro;$('verList').innerHTML=(P.versions||[]).map(v=>'<option value="'+esc(v)+'">').join('');
  $('lvls').innerHTML=LV.map(l=>'<div class="field"><label>'+esc(l.label)+'</label><select id="sL'+l.slot+'"></select><input id="nL'+l.slot+'" placeholder="New value" hidden></div>').join('');
  LV.forEach(l=>combo('L'+l.slot,l.options,S?(S[l.field]||l.dflt):l.def,[l.dflt]));
  combo('Status',P.statuses,S?S.Status:'',['Live','Development','Review']);
  if(E){
    $('title').textContent='Edit dashboard';$('add').textContent='Save changes';
    $('fLink').value=E['Dashboard Link'];$('fName').value=E['Dashboard Name'];$('fDesc').value=E.Description||'';
    $('fVer').value=E.Version||'';
  }else if(T){
    $('title').textContent='Add version';$('add').textContent='Add version';
    $('fName').value=T['Dashboard Name'];$('fDesc').value=T.Description||'';
    $('fLink').placeholder='Link of the new version';
    setTimeout(()=>$('fVer').focus(),50);
  }
  $('cancel').onclick=()=>tableau.extensions.ui.closeDialog('');
  $('fLink').addEventListener('input',()=>{
    if($('fName').value.trim())return;
    const m=$('fLink').value.match(/views\/([^\/?#]+)\/([^\/?#]+)/);
    if(m)try{$('fName').value=decodeURIComponent(m[2]);}catch(e){$('fName').value=m[2];}
  });
  /* image: the card's current image, a new one chosen here, or removed (editing only) */
  const cur=P.image||'',canRemove=!!E;let removed=false;
  function showImg(){const src=image||(removed?'':cur);
    $('prev').hidden=!src;if(src)$('prev').src=src;else $('prev').removeAttribute('src');$('noImg').hidden=!!src;
    $('pickImg').textContent=src?'Replace image':'\uff0b Add image';
    $('rmImg').hidden=!(image||(canRemove&&cur&&!removed));
    $('imgNote').textContent=image?'New image. It is saved when you save this dashboard.':removed?'The image will be removed when you save.':(T&&cur?'Uses this dashboard\u2019s image.':'');}
  $('pickImg').onclick=()=>{$('fImg').value='';$('fImg').click();};
  $('noImg').onclick=()=>$('pickImg').click();
  $('rmImg').onclick=()=>{if(image)image='';else removed=true;showImg();};
  $('fImg').onchange=async e=>{
    const f=e.target.files&&e.target.files[0];if(!f)return;
    if(f.size>12*1024*1024){err('Choose an image smaller than 12 MB.');return;}
    try{
      const data=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f);});
      const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=data;});
      const cv=document.createElement('canvas');cv.width=640;cv.height=360;
      let sx=0,sw=img.width,sh=Math.round(img.width*9/16);
      if(sh>img.height){sh=img.height;sw=Math.round(sh*16/9);sx=Math.round((img.width-sw)/2);}
      cv.getContext('2d').drawImage(img,sx,0,sw,sh,0,0,640,360);
      image=cv.toDataURL('image/jpeg',0.78);removed=false;err('');showImg();
    }catch(x){err('The image could not be read. Try a JPG or PNG.');}
  };
  showImg();
  $('add').onclick=()=>{
    err('');const link=$('fLink').value.trim(),name=$('fName').value.trim();
    if(!/^https?:\/\//i.test(link))return err('Enter the dashboard link, starting with https://');
    if(!name)return err('Enter a dashboard name.');
    const item={'Dashboard Name':name,'Dashboard Link':link,Status:val('Status')||'No status',Description:$('fDesc').value.trim(),image,removeImage:canRemove&&removed&&!image};
    if(P.pro)item.Version=$('fVer').value.trim();
    LV.forEach(l=>{item[l.field]=val('L'+l.slot)||l.dflt;});
    tableau.extensions.ui.closeDialog(JSON.stringify({item}));
  };
});
