/* Real three-press sample. The explorer only draws the selected representation. */
(() => {
  const host = document.getElementById('model-inputs');
  let rows=window.twmPresses, object='N', base='model/';
  window.twmObjects={N:rows};
  if (!host || !rows) return;
  const $ = cls => host.querySelector('.mi-'+cls);
  const tr = (en,zh) => document.documentElement.lang.startsWith('zh') ? zh : en;
  const stages = ['#6aaeff','#ffb263','#4cd9bd'];
  const soft='#b7bcc4', white='#f6f7f8', hot='#ff7947';
  let mode=3, round=0, frame=0, grid=false, page=0, sub=0, speed=1, playing=false, raf, epoch;
  let r=rows[0], plots=[], range, counter, playButton;
  const frames=new Map();
  const closest=t=>r.ms.reduce((best,v,i)=>Math.abs(v-t)<Math.abs(r.ms[best]-t)?i:best,0);
  frame=closest(500);
  const sec=t=>(t>0?'+':'')+(t/1000).toFixed(3)+' s';
  const tag=(parent,type,cls,txt)=>{
    const node=document.createElement(type);
    if(cls) node.className='mi-'+cls;
    if(txt!==undefined) node.textContent=txt;
    parent.append(node);
    return node;
  };
  function button(parent,txt,fn,pressed,cls){
    const b=tag(parent,'button',cls,txt);
    b.type='button';
    if(pressed!==undefined)b.setAttribute('aria-pressed',pressed);
    b.addEventListener('click',fn);
    return b;
  }
  const {labels:names,inputs}=window.twmCatalog;
  const objects=Object.keys(names);
  const objectRow=tag(host,'div','object');
  $('tabs').before(objectRow);
  const thumb=tag(objectRow,'img','thumb');
  thumb.width=75;thumb.height=50;thumb.alt='';
  const controls=tag(objectRow,'div','choose');
  const prev=button(controls,'‹',()=>step(-1));
  const select=tag(controls,'select');
  const next=button(controls,'›',()=>step(1));
  const report=tag(objectRow,'span','status');
  report.setAttribute('role','status');
  const sheets=button(objectRow,'',inspect,undefined,'original');
  const pending=new Map();
  let request=0,progress='',desired=object;
  const folder=id=>id==='N'?'model/':'model/objects/'+id+'/';
  const title=id=>(id==='control'?'':id+'  ·  ')+tr(...names[id]);
  function choose(){
    prev.setAttribute('aria-label',tr('Previous object','上一个物体'));
    next.setAttribute('aria-label',tr('Next object','下一个物体'));
    select.setAttribute('aria-label',tr('Review object','选择审阅物体'));
    if(select.lang!==document.documentElement.lang || !select.length){
      select.lang=document.documentElement.lang;
      select.replaceChildren();
      for(const id of objects)select.add(new Option(title(id),id));
    }
    select.value=desired;
    const busy=progress==='loading',control=object==='control';
    thumb.hidden=control||busy;
    if(!thumb.hidden && thumb.dataset.id!==object){
      thumb.src='human/'+object+'.webp';thumb.dataset.id=object;
    }
    report.textContent=busy?tr('Loading…','加载中…'):progress==='error'?tr('Could not load. Select again.','加载失败，请重新选择'):control?tr('Control · unscored','空压对照 · 不计分'):tr('Object photo for review only','实物照片仅供审阅');
    sheets.hidden=control;
    sheets.disabled=busy;
    if(!control)sheets.textContent=tr('Model input','模型实收图片')+'  ·  '+inputs[object]['R'+mode].length+tr(' images',' 张')+'  ↗';
    for(const cls of ['screen','head','transport','explain'])$(cls).inert=busy;
    $('screen').setAttribute('aria-busy',String(busy));
    host.dataset.object=object;
  }
  function step(d){
    const i=objects.indexOf(desired);
    load(objects[(i+d+objects.length)%objects.length]);
  }
  function get(id){
    if(window.twmObjects[id])return Promise.resolve(window.twmObjects[id]);
    if(!pending.has(id)){
      const job=new Promise((resolve,reject)=>{
        const s=document.createElement('script');
        s.src=folder(id)+'presses.js';
        s.onload=()=>window.twmObjects[id]?.length===3 ? resolve(window.twmObjects[id]) : reject();
        s.onerror=reject;
        document.head.append(s);
      }).finally(()=>pending.delete(id));
      pending.set(id,job);
    }
    return pending.get(id);
  }
  async function load(id){
    const n=++request,t=r.ms[frame];
    stop();desired=id;progress='loading';choose();
    let data;
    try{data=await get(id)}catch{
      if(n===request){desired=object;progress='error';choose()}
      return;
    }
    if(n!==request)return;
    object=id;base=folder(id);rows=data;r=rows[round];
    frame=closest(t);frames.clear();previews.clear();
    progress='';render();
  }
  select.onchange=()=>load(select.value);
  function inspect(){
    if(object==='control')return;
    stop();
    const files=inputs[object]['R'+mode],n=files.length;
    const count=[0,4,1,5,1,6][mode];
    let offset=round*count+(mode===1?1:0);
    if(grid&&[1,3,5].includes(mode))offset+=page+(mode===1?0:1);
    const dialog=tag(host,'dialog','zoom');
    dialog.classList.add('mi-files');
    const head=tag(dialog,'div','headline');
    const name=tag(head,'strong');
    button(head,tr('Close ×','关闭 ×'),()=>dialog.close());
    const image=tag(dialog,'img');
    const nav=tag(dialog,'div','filebar');
    const left=button(nav,tr('‹ Previous','‹ 上一张'),()=>show(offset-1));
    const link=tag(nav,'a','',tr('Full resolution ↗','打开原图 ↗'));
    link.target='_blank';link.rel='noopener';
    const right=button(nav,tr('Next ›','下一张 ›'),()=>show(offset+1));
    const status=tag(nav,'span');
    status.setAttribute('aria-live','polite');
    function show(j){
      offset=Math.max(0,Math.min(n-1,j));
      const i=offset-(mode===1?1:0);
      const cycle=i<0?tr('Reference','参考帧'):tr('Press ','按压 ')+(1+Math.floor(i/count));
      name.textContent=object+'  /  R'+mode+'  ·  '+cycle+'  ·  '+(offset+1)+' / '+n;
      left.disabled=offset===0;right.disabled=offset===n-1;
      status.textContent=tr('Loading…','加载中…');
      image.alt=name.textContent;
      image.onload=()=>{status.textContent=image.naturalWidth+' × '+image.naturalHeight};
      image.onerror=()=>{status.textContent=tr('Unavailable','图片未载入')};
      image.src=link.href='model/input/'+files[offset]+'.jpg';
    }
    dialog.onkeydown=e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();show(offset+(e.key==='ArrowLeft'?-1:1));
      }
    };
    dialog.setAttribute('aria-label',tr('Exact model images','模型实际输入图片'));
    dialog.onclose=()=>dialog.remove();
    dialog.showModal();show(offset);
  }


  function panel(name){
    const cell=tag($('screen'),'div','cell'), line=tag(cell,'div','headline');
    tag(line,'strong','',name);
    const plane=tag(cell,'button','plane');
    plane.type='button';
    plane.setAttribute('aria-label',tr('Enlarge ','放大')+name);
    plane.onclick=()=>{
      stop();
      const media=plane.firstElementChild;
      const large=media.cloneNode();
      if(media.tagName==='CANVAS')large.getContext('2d').drawImage(media,0,0);
      const dialog=tag(host,'dialog','zoom');
      const head=tag(dialog,'div','headline');
      tag(head,'strong','',name+'  '+line.querySelector('small').textContent);
      button(head,tr('Close ×','关闭 ×'),()=>dialog.close());
      dialog.append(large);
      dialog.onclose=()=>dialog.remove();
      dialog.showModal();
      if(mode===1 && media.tagName==='CANVAS'){
        delete large.dataset.sharp;
        raw(large.getContext('2d'),+media.dataset.frame);
        raw(large.getContext('2d'),+media.dataset.frame,true);
      }
    };
    return {cell, value:tag(line,'small'), plane};
  }
  function canvas(box,w,h,alt){
    const el=tag(box,'canvas');
    el.width=w;el.height=h;
    el.setAttribute('aria-label',alt);el.setAttribute('role','img');
    return el.getContext('2d');
  }
  function text(g,s,x,y,size=19,col=soft,align='center'){
    g.fillStyle=col;g.font=size+'px DM, "Microsoft YaHei", sans-serif';
    g.textAlign=align;g.textBaseline='middle';g.fillText(s,x,y);
  }
  function line(g,x,y,u,v,col,w=1){
    g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
  }
  function dot(g,x,y,rad,col){
    g.fillStyle=col;g.beginPath();g.arc(x,y,rad,0,Math.PI*2);g.fill();
  }
  function ramp(m){
    const stops=[[32,36,42],[32,85,95],[61,187,176],[175,239,224]];
    const v=Math.min(3,m*3/10),a=Math.min(2,Math.floor(v));
    return 'rgb('+stops[a].map((x,i)=>Math.round(x+(stops[a+1][i]-x)*(v-a))).join(',')+')';
  }
  function vectors(g,points,mini=false){
    g.clearRect(0,0,640,540);
    points.forEach(([u,v],i)=>{
      const dx=u/1000,dy=v/1000,m=Math.hypot(dx,dy),x=i%4*160,y=Math.floor(i/4)*90;
      const ink=m>5.5?'#061e21':white;
      g.fillStyle=ramp(m);g.fillRect(x+2,y+2,156,86);
      const a=x+(mini?80:44),b=y+45,h=a+dx*3.5,k=b+dy*3.5;
      dot(g,a,b,mini?6:3,ink);
      line(g,a,b,h,k,ink,mini?6:3);
      if(m>.45)for(const sign of [-1,1]){
        const f=Math.min(3,(mini?15:10)/m);
        line(g,h,k,h-f*(dx+sign*.6*dy),k-f*(dy-sign*.6*dx),ink,mini?6:3);
      }
      if(!mini){
        const signed=v=>(v>=0?'+':'')+v.toFixed(2);
        text(g,m.toFixed(2),x+117,y+21,24,ink);
        text(g,signed(dx),x+117,y+47,18,ink);
        text(g,signed(dy),x+117,y+69,18,ink);
      }
    });
  }
  function field(i){
    const fixed=i!==undefined;
    const label=fixed?tr('Press ','第 ')+(i+1)+tr('',' 次'):tr('Marker displacement','标记点位移');
    const p=panel(label),g=canvas(p.plane,640,540,label);
    const legend=tag(p.cell,'div','legend');
    tag(legend,'span','', '0');tag(legend,'i','scale');tag(legend,'span','','10 px');
    tag(legend,'span','',tr('Length / dx / dy · arrows ×3.5','模长 / dx / dy · 箭头 ×3.5'));
    if(fixed){
      p.value.textContent=tr('Hold median','保持期中位数');
      vectors(g,rows[i].static);
    }else plots.push(()=>{
      vectors(g,r.d[frame]);p.value.textContent=sec(r.ms[frame]);
    });
  }
  function history(){
    const label=tr('All 24 markers','全部 24 个标记点'),p=panel(label);
    const g=canvas(p.plane,800,520,label),base=document.createElement('canvas');
    base.width=800;base.height=520;
    const b=base.getContext('2d'), X=t=>70+702*(t+6500)/13500;
    p.value.textContent=tr('Time (s)','时间 (s)');
    for(let k=0;k<2;k++){
      const y=24+k*238;
      text(b,k?'dy':'dx',28,y+102,24,white);
      for(let j=0;j<r.ms.length;j++){
        const x=j===0?70:Math.round(X((r.ms[j-1]+r.ms[j])/2));
        const to=j===r.ms.length-1?772:Math.round(X((r.ms[j]+r.ms[j+1])/2));
        r.d[j].forEach((vec,i)=>{
          const v=vec[k],mix=Math.min(1,Math.abs(v)/10000);
          b.fillStyle='rgb('+(v>0?[255,150,76]:[79,181,255]).map(a=>Math.round(33+(a-33)*mix)).join(',')+')';
          b.fillRect(x,y+i*9,to-x,i%4===3?7:9);
        });
      }
      for(const t of [0,r.end])line(b,X(t),y,X(t),y+214,'#fff8',1.5);
    }
    for(let i=-6;i<=6;i+=2)text(b,i,X(i*1000),500,22);
    const legend=tag(p.cell,'div','legend');
    tag(legend,'span','','−10 px').style.color='#4fb5ff';tag(legend,'span','','0');
    tag(legend,'span','', '+10 px').style.color='#ff964c';
    plots.push(()=>{
      g.drawImage(base,0,0);
      if(!grid)line(g,X(r.ms[frame]),14,X(r.ms[frame]),482,white,3);
    });
  }
  function force(kind){
    const pair=kind==='both',travel=kind==='travel';
    const label=pair?tr('Force and travel','力与行程'):travel?tr('Force vs. travel','力与下压行程'):tr('Force over time','力随时间的变化');
    const p=panel(label),g=canvas(p.plane,800,540,label),base=document.createElement('canvas');
    base.width=800;base.height=540;
    const b=base.getContext('2d'),axes=[];
    function plot(bottom,top,isZ){
      const X=x=>71+700*(isZ?(x+2)/80:(x+6.5)/13.5),Y=f=>bottom-(bottom-top)*(f+2)/24;
      const pos=i=>[X((isZ?r.z[i]:r.t[i])/1000),Y(r.f[i]/1000)];
      for(const f of [0,5,10,15,20]){
        line(b,71,Y(f),771,Y(f),'#37373c',1.5);text(b,f,55,Y(f),22,soft,'right');
      }
      text(b,'N',46,top-8,20,white);
      for(const tick of isZ?[0,15,30,45,60,75]:[-6,-4,-2,0,2,4,6])text(b,tick,X(tick),bottom+16,21);
      text(b,isZ?tr('Downward travel (mm)','下压行程 (mm)'):tr('Time (s)','时间 (s)'),416,bottom+46,21,white);
      b.lineJoin='round';b.lineCap='round';
      for(let i=1;i<r.f.length;i++)line(b,...pos(i-1),...pos(i),stages[r.t[i]<0?0:r.t[i]<r.end?1:2],3);
      axes.push({pos,isZ,top,bottom});
    }
    if(pair){plot(198,20,false);plot(480,302,true)}else plot(480,32,travel);
    const legend=tag(p.cell,'div','legend');
    [tr('Load','加载'),tr('Hold','保持'),tr('Unload','卸载')].forEach((s,i)=>{
      const v=tag(legend,'span');tag(v,'i').style.setProperty('--c',stages[i]);v.append(s);
    });
    plots.push(()=>{
      g.drawImage(base,0,0);if(grid)return;
      const i=r.nearest[frame];
      p.value.textContent=(r.f[i]/1000).toFixed(2)+' N   /   '+(r.z[i]/1000).toFixed(2)+' mm';
      for(const a of axes){
        const [x,y]=a.pos(i);
        if(!a.isZ)line(g,x,a.top,x,a.bottom,'#fff9',2);
        dot(g,x,y,10,'#121214');dot(g,x,y,7,white);
      }
    });
  }
  // Preview atlases contain 8 × 8 time-ordered frames. Keep the original
  // 4 × 4 atlases for inspecting a paused frame or zooming into it.
  const previews=new Map();
  let detailTimer;
  function tile(i,full=false,priority='auto'){
    const cache=full?frames:previews;
    const id=full?String(i>>4).padStart(2,'0'):String(i>>6);
    const key=(round+1)+'-'+id;
    if(!cache.has(key)){
      const im=new Image();
      im.fetchPriority=priority;
      const pending=new Promise((resolve,reject)=>{
        im.onload=()=>resolve(im);
        im.onerror=()=>{if(cache.get(key)===pending)cache.delete(key);reject(new Error(key))};
        im.src=base+(full?'frames':'preview')+'/'+key+'.webp';
      });
      cache.set(key,pending);
      if(cache.size>(full?3:8))cache.delete(cache.keys().next().value);
    }
    return cache.get(key);
  }
  function ahead(i){
    for(let j=(i>>6)+1;j<=(i>>6)+2 && j*64<r.ms.length;j++){
      tile(j*64,false,'low').catch(()=>{});
    }
  }
  function raw(g,i,detail=false){
    const el=g.canvas;
    el.dataset.frame=i;
    const current=()=>el.isConnected && +el.dataset.frame===i;
    function draw(im,full){
      if(!current() || (!full && el.dataset.sharp===String(i)))return;
      const n=full?4:8,w=full?640:192,h=full?480:144;
      g.drawImage(im,i%n*w,(Math.floor(i/n)%n)*h,w,h,0,0,640,480);
      el.dataset.painted=i;
      if(full)el.dataset.sharp=i;
      else delete el.dataset.sharp;
    }
    const sharp=()=>tile(i,true).then(im=>draw(im,true));
    if(detail){
      sharp().catch(()=>{});return;
    }
    tile(i).then(im=>draw(im,false)).catch(()=>{
      if(!current())return;
      sharp().catch(()=>{
        if(!current())return;
        stop();g.clearRect(0,0,640,480);
        text(g,tr('Frame unavailable','画面未载入'),320,240,24,hot);
      });
    });
  }
  function sharpen(){
    clearTimeout(detailTimer);
    if(mode!==1 || playing)return;
    const el=$('screen').querySelector('canvas');
    if(!el || !el.dataset.frame)return;
    const i=+el.dataset.frame;
    detailTimer=setTimeout(()=>{
      if(el.isConnected && !playing && +el.dataset.frame===i)raw(el.getContext('2d'),i,true);
    },180);
  }
  // Warm the reference and first visible instant when the model explorer loads.
  const ref=new Image();
  ref.fetchPriority='low';ref.src=base+'reference.webp';
  tile(frame,false,'low').catch(()=>{});
  tile(0,false,'low').catch(()=>{});
  function reference(){
    const label=tr('Resting reference','静止参考帧'),p=panel(label);
    const im=tag(p.plane,'img');im.alt=label;im.src=base+'reference.webp';im.width=640;im.height=480;
  }
  function camera(){
    const label=tr('Sensor camera','触觉相机'),p=panel(label),g=canvas(p.plane,640,480,label);
    text(g,tr('Loading frame…','正在载入画面…'),320,240,24,soft);
    plots.push(()=>{
      const index=grid?r.idx[page*20+10]:frame;
      p.value.textContent=sec(r.ms[index]);raw(g,index);
      if(playing)ahead(index);else sharpen();
    });
  }
  function sheet(){
    const cell=tag($('screen'),'div','cell');cell.classList.add('mi-sheet');
    const head=tag(cell,'div','headline');
    tag(head,'strong','',tr('Sampled frames','采样时刻'));
    tag(head,'small','',tr('Select a frame to replay','点击任一帧回放'));
    const tiles=tag(cell,'div','tiles');
    for(const i of r.idx.slice(20*page,20*(page+1))){
      const b=button(tiles,'',()=>{
        frame=i;grid=false;render();
        $('screen').scrollIntoView({block:'nearest',behavior:'instant'});
      });
      const g=canvas(b,640,mode===1?480:540,sec(r.ms[i]));
      if(mode===1)raw(g,i);else vectors(g,r.d[i],true);
      b.append(sec(r.ms[i]));
    }
  }
  function stop(){
    playing=false;cancelAnimationFrame(raf);sharpen();
    if(playButton) playButton.textContent=tr('Play','播放');
  }
  function paint(){
    for(const draw of plots)draw();
    if(range){
      range.value=frame;
      counter.textContent=sec(r.ms[frame]);
      range.setAttribute('aria-valuetext',counter.textContent);
    }
  }
  function setFrame(i){
    stop();frame=Math.min(r.ms.length-1,Math.max(0,i));paint();
  }
  function toggle(){
    if(playing)return stop();
    if(frame===r.ms.length-1){frame=0;paint()}
    if(mode===1)ahead(frame);
    playing=true;playButton.textContent=tr('Pause','暂停');
    epoch=performance.now()-r.ms[frame]/speed;
    function tick(now){
      if(!playing)return;
      if(mode===1){
        const el=$('screen').querySelector('canvas');
        if(el&&el.dataset.frame!==el.dataset.painted){
          epoch=now-r.ms[frame]/speed;
          raf=requestAnimationFrame(tick);return;
        }
      }
      const when=(now-epoch)*speed;
      if(when>=r.ms.at(-1)){setFrame(r.ms.length-1);return}
      const i=closest(when);
      if(frame!==i){frame=i;paint()}
      raf=requestAnimationFrame(tick);
    }
    raf=requestAnimationFrame(tick);
  }
  function transport(){
    const bar=$('transport');bar.replaceChildren();
    range=null;playButton=null;
    if(mode===2||grid&&mode===4)return;
    if(grid){
      button(bar,tr('Previous','上一页'),()=>{page--;render()}).disabled=page===0;
      tag(bar,'span','step',tr('Sheet ','拼图 ')+(page+1)+' / 4');
      button(bar,tr('Next','下一页'),()=>{page++;render()}).disabled=page===3;
      return;
    }
    const group=tag(bar,'div','controls');
    playButton=button(group,tr('Play','播放'),toggle,undefined,'play');
    for(const dir of [-1,1]){
      const b=button(group,dir<0?'‹':'›',()=>setFrame(frame+dir));
      b.setAttribute('aria-label',dir<0?tr('Previous frame','上一帧'):tr('Next frame','下一帧'));
    }
    const rate=tag(group,'select');rate.setAttribute('aria-label',tr('Playback speed','播放速度'));
    for(const v of [.25,.5,1,2]){const opt=tag(rate,'option','',v+'×');opt.value=v;opt.selected=v===speed}
    rate.onchange=()=>{speed=+rate.value;epoch=performance.now()-r.ms[frame]/speed};
    range=tag(bar,'input');range.type='range';range.min=0;range.max=r.ms.length-1;
    range.setAttribute('aria-label',tr('Frame relative to hold onset','相对保持开始的帧位置'));
    range.oninput=()=>setFrame(+range.value);
    counter=tag(bar,'span','clock');
    const jump=button(bar,tr('Hold start','保持起点'),()=>setFrame(r.ms.findIndex(t=>t>=0)));
    jump.title=tr('Jump to the start of the hold','跳到保持起点');
  }
  function render(){
    stop();plots=[];choose();
    const screen=$('screen'),tabs=$('tabs'),rounds=$('rounds'),formats=$('formats');
    const focused=document.activeElement;
    const saved=[tabs,rounds,formats,$('transport')].map(el=>[el,[...el.querySelectorAll('button,select,input')].indexOf(focused)]);
    for(const el of [screen,tabs,rounds,formats])el.replaceChildren();
    screen.dataset.mode=mode;
    screen.classList.toggle('mi-images',grid);
    const labels=tr(['Raw images','Spatial map','Motion','Force','Fusion'],['原始图像','空间位移','时空位移','力与行程','融合']);
    labels.forEach((s,i)=>{
      const b=button(tabs,'',()=>{mode=i+1;render()},mode===i+1);
      tag(b,'b','','R'+(i+1));b.append(s);
    });
    if(mode===2){
      tag(rounds,'span','',tr('One static map per press','每次按压一张静态图'));
      rows.forEach((_,i)=>field(i));
    }else{
      tag(rounds,'span','',tr('Press','按压'));
      rows.forEach((_,i)=>button(rounds,String(i+1),()=>{
        const t=r.ms[frame];round=i;r=rows[i];frame=closest(t);render();
      },round===i));
      [tr('Replay','回放'),tr('Sheets','拼图')].forEach((s,i)=>button(formats,s,()=>{
        if(!grid&&i===1)page=Math.min(3,Math.floor((r.ms[frame]+6500)/3375));
        grid=i===1;render();
      },Number(grid)===i));
      if(grid){
        if(mode===1){reference();camera()}
        if(mode===3||mode===5)history();
        if(mode===4){force('time');force('travel')}
        if(mode===5)force('both');
        if(mode!==4)sheet();
      }else{
        if(mode===1){reference();camera()}
        if(mode===3||mode===5)field();
        if(mode===3)history();
        if(mode===4){force('time');force('travel')}
        if(mode===5)force('both');
      }
    }
    transport();paint();
    host.dispatchEvent(new CustomEvent("viewchange",{detail:{object,mode,round}}));
    const info=tr([
      'Compare the camera view inside the sensor with its resting reference.',
      'Each arrow shows a marker’s median horizontal and vertical shift during the hold. Values are in pixels, with right and down positive.',
      'Each row of the time plot follows one marker. The upper half shows horizontal motion and the lower half shows vertical motion, in pixels.',
      'The force is the baseline-corrected response of the whole setup. Travel includes the approach before contact. The curves do not measure intrinsic material stiffness.',
      'Watch the same press through marker motion and force. The cursor links the two signals. Travel includes the approach before contact.'
    ],[
      '将传感器内部相机的画面与静止参考帧对照，观察按压过程。',
      '每个箭头表示该点在保持阶段的水平和竖直位移分量中位数。单位为像素，向右、向下为正。',
      '时序图每行对应一个标记点，上半图显示水平位移，下半图显示竖直位移，单位为像素。',
      '力已校正基线，反映整套系统的响应。行程包含接触前的空行程，不能据此推断材料固有刚度。',
      '位移场与力曲线对应同一次按压。移动游标可以逐帧对照。行程包含接触前的空行程。'
    ])[mode-1];
    const msg=grid&&mode===5?tr('The 24 marker traces and the force curves come from the same press.','24 个点的位移时序和力曲线来自同一次按压。'):info;
    $('explain').textContent=msg+(mode===2?'':grid&&mode!==4?tr(' Each sheet shows 20 of 80 sampled frames.',' 每次按压抽取 80 帧，每页 20 帧。'):tr(' Time zero marks the start of the hold.',' 以保持开始为时间零点。'));
    for(const [el,i] of saved)if(i>=0)el.querySelectorAll('button,select,input')[i]?.focus({preventScroll:true});
  }
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)stop()}).observe(host);
  render();
  const query=new URLSearchParams(location.search);
  if(/^R[1-5]$/.test(query.get('view'))){mode=+query.get('view')[1];render()}
  if(objects.includes(query.get('object')))load(query.get('object'));
})();
