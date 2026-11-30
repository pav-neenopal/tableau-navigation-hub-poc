'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
let image='';
const err=m=>{$('err').textContent=m||'';$('err').hidden=!m;};
const fill=(id,arr)=>{$(id).innerHTML=(arr||[]).filter(Boolean).map(s=>'<option value="'+esc(s)+'">').join('');};
tableau.extensions.initializeDialogAsync().then(op=>{
  const P=JSON.parse(op);fill('statusList',P.statuses);fill('catList',P.categories);fill('tabList',P.tabs);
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
    tableau.extensions.ui.closeDialog(JSON.stringify({item:{'Dashboard Tab Name':$('fTab').value.trim()||'Dashboards','Dashboard Category':$('fCat').value.trim()||'General','Dashboard Name':name,'Dashboard Link':link,Status:$('fStatus').value.trim()||'No status',Description:$('fDesc').value.trim(),image}}));
  };
});
