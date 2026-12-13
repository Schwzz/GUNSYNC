const $=id=>document.getElementById(id);
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
const btn=(t,f,c='')=>el('button',{textContent:t,onclick:e=>{e.currentTarget.blur();f(e)},className:c});
const mmss=t=>`${Math.floor(t/60)}:${(t%60).toFixed(1).padStart(4,'0')}`, sec=t=>t.toFixed(1)+'s';
const ACT={shot:'Shot',kill:'Kill',reload:'Reload',inspect:'Weapon inspect',ability:'Ability'}, KEYS={s:'shot',k:'kill',r:'reload',i:'inspect',a:'ability'};
const MATCH={shots:['Shots and kills',['shot','kill']],kills:['Kills only',['kill']],reloads:['Reloads',['reload']],inspects:['Weapon inspects',['inspect']],abilities:['Abilities',['ability']],any:['Any marked action',null]};
const NAMES=['Add footage','Mark moments','Add music','Choose a section','Find matching footage','Arrange','Export'];
let clips=[],proj={song:null,accents:[],phrase:null,placements:[]},buf=null,step=1,vid=null,selAcc=-1,selPl=null,sugs=[],matchKey='shots',msg='',drag=null,pvs=null,cur=null,audioCtx,nBeats=4;
const song=$('song'),pv=el('video',{muted:true}),mv=el('video'),wave=el('canvas',{width:1600,height:150}),g=wave.getContext('2d');
const thumbs={},durs={},zoom=el('input',{type:'range',min:2,max:60,value:15,oninput:()=>draw()}),scroll=el('input',{type:'range',min:0,max:0,step:0.1,value:0,oninput:()=>draw()});
const saveLib=()=>api.libSave(clips), say=t=>{msg=t;for(const id of ['msg','amsg']){const m=$(id);if(m)m.textContent=t}};
window.onunhandledrejection=e=>say('Something went wrong: '+(e.reason?.message||e.reason));
const videos=()=>[...new Set(clips.map(c=>c.path))], moments=p=>clips.filter(c=>c.path===p&&c.points.length), usable=()=>clips.filter(c=>c.points.length);
const label=c=>`${c.name} at ${mmss(c.points[0]?.t??c.in)}`, covered=()=>new Set(proj.placements.flatMap(p=>p.accents));
const slots=()=>proj.phrase?layout(proj.placements,proj.phrase,clips,proj.accents):[], inPh=()=>proj.phrase?proj.accents.filter(a=>a>=proj.phrase.from&&a<=proj.phrase.to):[];
const needs=n=>{const m=[];
  if(n===2&&!videos().length)m.push('add at least one video (step 1)');
  if(n>=4&&!buf)m.push('add a song (step 3)');
  if(n===5&&buf&&!inPh().length)m.push('select a section of the song that contains markers (step 4)');
  if(n===5&&!usable().length)m.push('mark at least one action in your footage (step 2)');
  if(n>=6&&!proj.placements.length)m.push('add at least one clip to your arrangement (step 5)');
  return m};
const tryGo=n=>{const m=needs(n);m.length?say(`To open "${NAMES[n-1]}", first ${m.join(' and ')}.`):go(n)};
const go=n=>{if(n!==step){pvs=null;song.pause();pv.pause();mv.pause()}step=n;msg='';render()};
const note=(h,...t)=>el('div',{},el('h2',{textContent:h}),el('div',{className:'note'},...t));

function thumb(path){if(path in thumbs)return thumbs[path];thumbs[path]=null;
  api.url(path).then(u=>{const v=document.createElement('video');v.muted=true;v.preload='auto';v.src=u;v.onloadeddata=()=>v.currentTime=Math.min(1,v.duration/2);
    v.onseeked=()=>{const c=el('canvas',{width:160,height:90});c.getContext('2d').drawImage(v,0,0,160,90);thumbs[path]=c.toDataURL('image/jpeg',.6);durs[path]=v.duration;v.onerror=null;v.removeAttribute('src');document.querySelectorAll('img.th').forEach(i=>i.dataset.p===path&&(i.src=thumbs[path]))};v.onerror=()=>thumbs[path]=''});return null}
const th=path=>{const i=el('img',{className:'th',alt:''});const u=thumb(path);if(u)i.src=u;i.dataset.p=path;return i};
const nextBar=()=>{const m=step<7?needs(step+1):[];return el('div',{className:'foot'},step>1?btn('Back',()=>go(step-1)):'',step<7?btn(`Next: ${NAMES[step]}`,()=>tryGo(step+1),m.length?'':'main'):'',el('span',{className:'dim',textContent:m.length?`Before the next step: ${m.join(' and ')}.`:''}))};

function render(){
  $('nav').replaceChildren(el('h1',{textContent:'GUNSYNC'}),...NAMES.map((n,i)=>{const b=btn(`${i+1}. ${n}`,()=>tryGo(i+1),'step'+(step===i+1?' on':''));if(needs(i+1).length)b.className+=' blocked';return b}),el('div',{style:'flex:1'}),
    btn('Save project',async()=>{if(await api.save('edit.json',JSON.stringify(proj)))say('Project saved.')}),btn('Open project',openProject));
  const page=$('page');page.replaceChildren(...[p1,p2,p3,p4,p5,p6,p7][step-1](),el('div',{id:'msg',className:'msg',textContent:step===2?'':msg}),nextBar());
  if(step===2)drawEditor();draw();
}
async function importPaths(list){if(!list)return;if(!list.length)return say('No MP4, MOV or WebM videos found there.');
  for(const f of list)if(!clips.some(c=>c.path===f.path))clips.push({...f,id:crypto.randomUUID(),weapon:'',tags:'',in:0,out:9999,points:[]});await saveLib();if(!vid)vid=videos()[0];render()}
function p1(){return [note('Add your gameplay footage',el('b',{textContent:'Add the videos you want to build a montage from. '}),'Long recordings are fine: you do not need to cut them up first, because in the next step you just point out the good moments. Short clips work too. MP4 (H.264) is safest.'),
  el('div',{},btn('Add video files',async()=>importPaths(await api.files()),'main'),btn('Add a whole folder',async()=>importPaths(await api.folder()))),
  el('div',{className:'grid'},...(videos().length?videos().map(p=>{const c=clips.find(c=>c.path===p),n=moments(p).length;return el('div',{className:'card',title:p,onclick:()=>{vid=p;go(2)}},th(p),c.name,el('div',{className:'dim',textContent:n?`${n} moment${n>1?'s':''} marked`:'No moments marked yet'}),btn('Remove',async e=>{e.stopPropagation();if(!await api.confirm(`Remove ${c.name} and its marked moments from GUNSYNC? The video file is not deleted.`))return;clips=clips.filter(x=>x.path!==p);proj.placements=proj.placements.filter(x=>clips.some(c=>c.id===x.clipId));vid=null;saveLib();render()}))}):[el('p',{className:'dim',textContent:'No videos yet. Click "Add video files" to start.'})]))]}

let mvPath,selM=null,undo=[],view={from:0,span:30},tlDrag=null,fpsOf={};
const ORDER=['shot','kill','reload','inspect','ability'],COL={shot:'#e0a24a',kill:'#e5534b',reload:'#4f8fcf',inspect:'#a98be0',ability:'#4cc2b0'},JOIN=1.5;
const GUT=112,RULER=26,MROW=22,LANE=32,TLH=RULER+MROW+LANE*5+2;
const tl=el('canvas',{width:1200,height:TLH,id:'tl'}),tg=tl.getContext('2d');tl.style.cssText=`width:100%;max-width:none;height:${TLH}px`;
const vscroll=el('input',{type:'range',min:0,max:0,step:0.1,value:0,oninput:()=>{view.from=+vscroll.value}});
const dur=()=>durs[vid]||mv.duration||0, fps=()=>fpsOf[vid]||60, vidClips=()=>clips.filter(c=>c.path===vid);
const allPts=()=>moments(vid).flatMap(m=>m.points.map(p=>({p,m})));
const snap=()=>{undo.push(JSON.stringify(vidClips()));if(undo.length>50)undo.shift()};
const commit=()=>{saveLib();drawEditor()}, seek=t=>{mv.currentTime=Math.max(0,Math.min(dur(),t))}, togglePlay=()=>mv.paused?mv.play():mv.pause();
async function showVideo(p){vid=p;mvPath=p;undo=[];selM=null;mv.src=await api.url(p);mv.onloadedmetadata=()=>{durs[p]=mv.duration;view={from:0,span:Math.min(mv.duration,60)};drawEditor()};render()}
mv.onclick=togglePlay;mv.onplay=()=>{if(fpsOf[vid]||!mv.requestVideoFrameCallback)return;const ts=[],f=(n,m)=>{ts.push(m.mediaTime);if(ts.length<14&&!mv.paused)mv.requestVideoFrameCallback(f);else{const d=ts.slice(1).map((t,i)=>t-ts[i]).filter(x=>x>0).sort((a,b)=>a-b);if(d.length>4)fpsOf[vid]=Math.round(1/d[d.length>>1])}};mv.requestVideoFrameCallback(f)};
function doUndo(){if(!undo.length)return say('Nothing to undo in this video.');clips=clips.filter(c=>c.path!==vid).concat(JSON.parse(undo.pop()));selM=null;commit();say('Undone.')}
function addPoint(type){if(!vid)return;snap();const t=mv.currentTime,d=dur(),recs=vidClips();
  let m=moments(vid).find(c=>t>=c.in-JOIN&&t<=Math.min(c.out,d)+JOIN);
  if(!m){m=recs.find(c=>!c.points.length)||(clips.push({...recs[0],id:crypto.randomUUID(),points:[]}),clips.at(-1));Object.assign(m,d<=20?{in:0,out:d}:{in:Math.max(0,t-JOIN),out:Math.min(d,t+2)})}
  const p={t,type,must:type==='kill'};m.points.push(p);m.points.sort((a,b)=>a.t-b.t);m.in=Math.max(0,Math.min(m.in,t));m.out=Math.min(d,Math.max(Math.min(m.out,d),t));
  clips=clips.filter(c=>c.path!==vid||c.points.length);selM=p;commit();say(`${ACT[type]} marked at ${mmss(t)}.`)}
const ownerOf=p=>moments(vid).find(m=>m.points.includes(p));
function delMarker(p=selM){if(!p)return say('Click a marker on the timeline first.');const m=ownerOf(p);if(!m)return;snap();m.points.splice(m.points.indexOf(p),1);
  if(!m.points.length){if(vidClips().length>1)clips=clips.filter(c=>c!==m);else Object.assign(m,{in:0,out:9999})}selM=null;commit()}
const setType=(p,t)=>{snap();p.type=t;p.must=t==='kill';commit()};
function moveMarker(p,t){const m=ownerOf(p);if(!m)return;p.t=Math.max(0,Math.min(dur(),t));m.points.sort((a,b)=>a.t-b.t);m.in=Math.min(m.in,p.t);m.out=Math.max(Math.min(m.out,dur()),p.t)}
const moveTo=(p,t)=>{snap();moveMarker(p,t);commit()};
function setEdge(m,edge,t){snap();const d=dur();if(edge==='in'){const v=Math.max(0,Math.min(t,m.points[0].t));if(v!==t)say('A moment cannot start after its first marked action.');m.in=v}
  else{const v=Math.min(d,Math.max(t,m.points.at(-1).t));if(v!==t)say('A moment cannot end before its last marked action.');m.out=v}commit()}
function zoomBy(f){const c=mv.currentTime,span=Math.max(2,Math.min(dur(),view.span*f));view.from=Math.max(0,Math.min(dur()-span,c-(c-view.from)/view.span*span));view.span=span}
const chip=(t,f,on)=>btn(t,f,'chip'+(on?' on':''));
function drawPanel(){const box=$('mpanel');if(!box)return;const s=selM&&allPts().find(x=>x.p===selM),F=1/fps();
  box.replaceChildren(el('h3',{textContent:'Selected action'}),...(s?[el('div',{className:'big',textContent:`${ACT[s.p.type]}  ${mmss(s.p.t)}`}),
    el('div',{className:'dim',textContent:'Action type'}),el('div',{},...ORDER.map(t=>{const b=chip(ACT[t],()=>setType(s.p,t),s.p.type===t);b.style.borderTop='3px solid '+COL[t];return b})),
    el('div',{className:'dim',textContent:'Time (seconds)'}),el('div',{},el('input',{type:'number',step:0.01,min:0,value:s.p.t.toFixed(2),style:'width:90px',onchange:e=>{const v=parseFloat(e.target.value);if(isFinite(v))moveTo(s.p,v)}}),chip('-1 frame',()=>moveTo(s.p,s.p.t-F)),chip('+1 frame',()=>moveTo(s.p,s.p.t+F))),
    el('div',{},chip('-0.1s',()=>moveTo(s.p,s.p.t-0.1)),chip('+0.1s',()=>moveTo(s.p,s.p.t+0.1)),chip('Move to playhead',()=>moveTo(s.p,mv.currentTime)),chip('Go to it',()=>seek(s.p.t))),
    btn('Delete action (Del)',()=>delMarker(s.p),'danger')]:[el('p',{className:'dim',textContent:'Click a marker on the timeline to edit it. Drag it sideways to move it, change its action type, or delete it.'})]))}
function drawMoments(){const box=$('momlist');if(!box)return;const ms=moments(vid);
  box.replaceChildren(el('h3',{textContent:'Moments of footage'}),el('div',{className:'dim',textContent:'Actions within 1.5 seconds of each other share one moment (blue bar on the timeline). Moments are the clips GUNSYNC can use.'}),
    ...(ms.length?ms.map((m,i)=>{const own=m.points.includes(selM);return el('div',{className:'row'+(own?' selm':'')},el('b',{textContent:`Moment ${i+1}: ${mmss(m.in)} to ${mmss(m.out)} (${sec(m.out-m.in)})`}),
      chip('Go to',()=>seek(m.in)),el('details',{style:'width:100%'},el('summary',{textContent:'Adjust start and end'}),chip('Start -0.5s',()=>setEdge(m,'in',m.in-0.5)),chip('Start +0.5s',()=>setEdge(m,'in',m.in+0.5)),chip('Start = playhead',()=>setEdge(m,'in',mv.currentTime)),
      chip('End -0.5s',()=>setEdge(m,'out',m.out-0.5)),chip('End +0.5s',()=>setEdge(m,'out',m.out+0.5)),chip('End = playhead',()=>setEdge(m,'out',mv.currentTime))),
      el('div',{style:'width:100%'},'Actions: ',...m.points.map(p=>{const b=chip(`${ACT[p.type]} ${mmss(p.t)}`,()=>{selM=p;seek(p.t);drawEditor()},p===selM);b.style.borderLeft='4px solid '+COL[p.type];return b})))}):[el('p',{className:'dim',textContent:'No actions marked in this video yet.'})]))}
function drawTl(){const d=dur();if(!d)return;const W=tl.clientWidth||1200;if(tl.width!==W)tl.width=W;const TW=W-GUT,x=t=>GUT+(t-view.from)/view.span*TW;
  tg.fillStyle='#15171a';tg.fillRect(0,0,W,TLH);tg.font='13px "Segoe UI",sans-serif';
  ORDER.forEach((t,i)=>{const y=RULER+MROW+i*LANE;tg.fillStyle=i%2?'#1a1d21':'#1e2126';tg.fillRect(0,y,W,LANE);tg.fillStyle=COL[t];tg.fillRect(0,y+5,5,LANE-10);tg.fillStyle='#e4e6ea';tg.fillText(`${i+1}   ${ACT[t]}`,16,y+LANE/2+5);tg.fillStyle='#8a93a0';tg.fillText('+',GUT-18,y+LANE/2+5)});
  tg.fillStyle='#99a0ab';tg.fillText('Moments',16,RULER+MROW/2+4);tg.fillStyle='#1b1e23';tg.fillRect(0,0,GUT,RULER);
  tg.save();tg.beginPath();tg.rect(GUT,0,TW,TLH);tg.clip();tg.fillStyle='#1b1e23';tg.fillRect(GUT,0,TW,RULER);
  const steps=[0.1,0.25,0.5,1,2,5,10,15,30,60,120,300,600],st=steps.find(q=>q/view.span*TW>=80)||600;
  for(let t=Math.ceil(view.from/st)*st;t<view.from+view.span;t+=st){tg.fillStyle='#2a2e35';tg.fillRect(x(t),RULER,1,TLH-RULER);tg.fillStyle='#6a717d';tg.fillRect(x(t),RULER-8,1,8);tg.fillStyle='#b4bac4';tg.fillText(mmss(t),x(t)+4,RULER-10)}
  const sel=selM&&ownerOf(selM);for(const m of moments(vid)){tg.fillStyle=m===sel?'#4f8fcf':'#2f5075';tg.fillRect(x(m.in),RULER+3,Math.max(2,x(m.out)-x(m.in)),MROW-6)}
  for(const {p} of allPts()){const px=x(p.t);if(px<GUT-12||px>W+12)continue;const y=RULER+MROW+ORDER.indexOf(p.type)*LANE;tg.fillStyle=COL[p.type];tg.beginPath();tg.roundRect(px-8,y+5,16,LANE-10,4);tg.fill();
    if(p===selM){tg.fillStyle='rgba(255,255,255,.35)';tg.fillRect(px-1,RULER,2,TLH-RULER);tg.strokeStyle='#fff';tg.lineWidth=2.5;tg.beginPath();tg.roundRect(px-11,y+2,22,LANE-4,6);tg.stroke()}}
  if(!allPts().length){tg.fillStyle='#8a93a0';tg.fillText('No actions marked yet. Press 1 to 5 while watching, or click the action buttons above the timeline.',GUT+24,RULER+MROW+LANE*2.5+5)}
  tg.restore();const hx=x(mv.currentTime);if(hx>=GUT-1){tg.fillStyle='#ff5a5a';tg.fillRect(hx-1,0,2,TLH);tg.beginPath();tg.moveTo(hx-7,0);tg.lineTo(hx+7,0);tg.lineTo(hx,11);tg.fill()}}
function drawEditor(){drawPanel();drawMoments();vscroll.max=Math.max(0,dur()-view.span);vscroll.value=view.from;drawTl()}
const tAt=e=>{const r=tl.getBoundingClientRect();return view.from+(e.clientX-r.left-GUT)/(r.width-GUT)*view.span};
tl.onmousedown=e=>{if(e.button||!dur())return;const r=tl.getBoundingClientRect(),X=e.clientX-r.left,Y=e.clientY-r.top,lane=Y>=RULER+MROW?Math.floor((Y-RULER-MROW)/LANE):-1;
  if(X<GUT){if(lane>=0&&lane<5)addPoint(ORDER[lane]);return}
  const t=tAt(e),hit=lane>=0&&lane<5?allPts().filter(o=>o.p.type===ORDER[lane]).map(o=>({...o,px:Math.abs(o.p.t-t)/view.span*(r.width-GUT)})).filter(o=>o.px<=11).sort((a,b)=>a.px-b.px)[0]:null;
  if(hit){selM=hit.p;seek(hit.p.t);tlDrag={kind:'marker',p:hit.p,moved:false}}else{tlDrag={kind:'head'};seek(t)}drawEditor()};
window.addEventListener('mousemove',e=>{if(!tlDrag)return;const t=tAt(e);if(tlDrag.kind==='head')seek(t);else{if(!tlDrag.moved){snap();tlDrag.moved=true}moveMarker(tlDrag.p,t);drawTl()}});
window.addEventListener('mouseup',()=>{if(tlDrag?.kind==='marker'&&tlDrag.moved)commit();tlDrag=null});
tl.onwheel=e=>{e.preventDefault();if(e.ctrlKey||e.metaKey)zoomBy(e.deltaY>0?1.25:0.8);else view.from=Math.max(0,Math.min(dur()-view.span,view.from+e.deltaY/500*view.span))};
function p2(){if(vid&&mvPath!==vid)showVideo(vid);
  const head=[el('div',{className:'head'},el('h2',{textContent:'Mark Moments'}),el('div',{className:'dim',textContent:'Watch your footage and press an action button (or keys 1 to 5) whenever that action happens.'}))];
  if(!vid)return [...head,el('p',{className:'dim',textContent:'No footage yet. Go back to step 1 and add a video.'})];
  const foot=el('div',{className:'foot2'},el('h3',{textContent:'Footage'}),...videos().map(p=>{const n=moments(p).reduce((a,m)=>a+m.points.length,0);
    return el('div',{className:'fcard'+(p===vid?' on':''),title:p,onclick:()=>p===vid||showVideo(p)},th(p),el('div',{className:'fname',textContent:clips.find(c=>c.path===p).name}),el('small',{className:'dim',textContent:n?`${n} action${n>1?'s':''} marked`:'Nothing marked yet'}))}),
    btn('+ Add videos',async()=>importPaths(await api.files())));
  const pp=btn('Play (Space)',togglePlay,'main tb');pp.id='pp';
  const bar=el('div',{className:'bar'},btn('< Frame',()=>{mv.pause();seek(mv.currentTime-1/fps())},'tb'),pp,btn('Frame >',()=>{mv.pause();seek(mv.currentTime+1/fps())},'tb'),el('span',{id:'tcur',className:'tcur'}),el('span',{style:'flex:1'}),el('span',{className:'dim',textContent:'Speed'}),...[0.25,0.5,1,2].map(r=>chip(r+'x',()=>{mv.playbackRate=r;drawEditor()},mv.playbackRate===r)));
  const acts=el('div',{className:'acts'},...ORDER.map((t,i)=>{const b=el('button',{className:'abtn',title:`Mark ${ACT[t]} at the playhead`,onclick:e=>{e.currentTarget.blur();addPoint(t)}},ACT[t],el('kbd',{textContent:i+1}));b.style.borderTopColor=COL[t];return b}),btn('Undo (Ctrl+Z)',doUndo,'abtn undo'));
  const tlbar=el('div',{className:'bar'},btn('-',()=>zoomBy(1.6),'tb'),btn('+',()=>zoomBy(0.6),'tb'),btn('Fit',()=>{view={from:0,span:dur()};drawEditor()},'tb'),vscroll,el('span',{id:'amsg',className:'msg',textContent:msg}),el('span',{className:'dim',textContent:'Click the timeline to move the playhead. Ctrl+wheel zooms.'}));
  tlbar.children[0].title='Zoom out';tlbar.children[1].title='Zoom in';
  return [...head,el('div',{id:'ws'},foot,el('div',{className:'stage'},el('div',{className:'vwrap'},mv),bar,acts),el('div',{className:'side'},el('div',{id:'mpanel'}),el('div',{id:'momlist'})),el('div',{className:'tlbox'},tl,tlbar))]}
document.addEventListener('keydown',e=>{if(e.target.matches('input,select,textarea,[contenteditable]')||e.altKey)return;const k=e.key;
  if(step===3){if(k==='Delete'||k==='Backspace')delAcc();return}
  if(step!==2||!vid)return;
  if((e.ctrlKey||e.metaKey)&&k.toLowerCase()==='z')doUndo();else if(e.ctrlKey||e.metaKey)return;
  else if(k>='1'&&k<='5')addPoint(ORDER[k-1]);else if(k===' ')togglePlay();
  else if(k==='ArrowLeft'||k==='ArrowRight'){const d=k==='ArrowLeft'?-1:1;if(mv.paused)seek(mv.currentTime+d/fps());else seek(mv.currentTime+d*2)}
  else if(k==='Delete'||k==='Backspace')delMarker();else return;e.preventDefault()});

function waveBox(){return el('div',{},wave,el('div',{},btn('Play / pause song',()=>{if(!buf)return say('Add a song first.');pvs=null;pv.pause();song.paused?song.play():song.pause()}),' Zoom in ',zoom,' Move along the song ',scroll))}
function delAcc(){if(selAcc<0)return say('Click a marker first.');dropUsing(proj.accents[selAcc]);proj.accents.splice(selAcc,1);selAcc=-1;render()}
function p3(){return [note('Add your music',el('b',{textContent:'Choose the song you want to edit to. '}),'GUNSYNC listens for strong beats and hits and shows them as orange lines. These are the moments your footage will be matched to. Press play and check they feel right.'),
  el('div',{},btn(buf?'Choose a different song':'Choose a song',pickSong,'main'),buf?el('span',{className:'dim',textContent:` ${proj.accents.length} markers found. `}):''),
  buf?waveBox():el('p',{className:'dim',textContent:'No song yet. Click "Choose a song" (MP3, WAV, M4A, OGG or FLAC).'}),
  buf?el('div',{className:'note'},el('b',{textContent:'Fix the markers: '}),'click empty space to add one, drag one to move it, or click one and press Delete (right-click also works). ',btn('Delete selected marker',delAcc)):'',
  el('details',{},el('summary',{textContent:'Advanced: detection sensitivity'}),'Lower finds more markers ',el('input',{id:'sens',type:'range',min:0.5,max:3,step:0.1,value:1.5}),btn('Find markers again',async()=>{if(!buf)return;if(proj.placements.length&&!await api.confirm('This clears your arrangement. Continue?'))return;proj.accents=detectAccents(buf,+$('sens').value);proj.placements=[];render()}))]}
async function pickSong(){if(proj.placements.length&&!await api.confirm('A new song clears your arrangement. Continue?'))return;const p=await api.song();if(!p)return;await loadSong(p);Object.assign(proj,{accents:detectAccents(buf,1.5),phrase:null,placements:[]});sugs=[];render()}
async function loadSong(path){say('Loading song...');buf=await (audioCtx??=new AudioContext()).decodeAudioData(new Uint8Array(await api.read(path)).buffer);song.src=await api.url(path);proj.song=path;scroll.max=buf.duration;say('')}
function p4(){const ph=proj.phrase;return [note('Choose a section of the song',el('b',{textContent:'Drag across the waveform to select the part of the song you are building your montage around. '}),'About 2 to 8 seconds works best. You can match footage to a longer song one section at a time.'),
  waveBox(),el('h2',{textContent:ph?`Selected: ${sec(ph.to-ph.from)} (${mmss(ph.from)} to ${mmss(ph.to)}), ${inPh().length} markers inside`:'No section selected yet'}),ph?el('div',{className:'dim',textContent:ph.to-ph.from>8||ph.to-ph.from<2?'Tip: 2 to 8 seconds gives the best matches.':'Good length.'}):'']}

const timeAt=e=>+scroll.value+e.offsetX/wave.clientWidth*+zoom.value, near=t=>proj.accents.findIndex(a=>Math.abs(a-t)<+zoom.value*0.006);
function dropUsing(a){const n=proj.placements.length;proj.placements=proj.placements.filter(p=>!p.accents.includes(a));if(proj.placements.length<n)say('A clip that was matched to that marker was removed from your arrangement.')}
wave.oncontextmenu=e=>{e.preventDefault();if(step!==3)return;selAcc=near(timeAt(e));delAcc()};
wave.onmousedown=e=>{if(e.button||!buf)return;const t=timeAt(e),i=near(t);drag={t,i,old:proj.accents[i],moved:false}};
wave.onmousemove=e=>{if(!drag)return;const t=timeAt(e);if(Math.abs(t-drag.t)>+zoom.value*0.005)drag.moved=true;if(!drag.moved)return;
  if(step===3&&drag.i>=0)proj.accents[drag.i]=t;else if(step===4)proj.phrase={from:Math.max(0,Math.min(t,drag.t)),to:Math.min(buf.duration,Math.max(t,drag.t))};draw()};
window.onmouseup=()=>{if(!drag)return;const d=drag;drag=null;
  if(!d.moved){if(step===3){if(d.i>=0)selAcc=d.i;else{proj.accents.push(d.t);selAcc=-1}}song.currentTime=d.t}
  else if(step===3&&d.i>=0)dropUsing(d.old);
  else if(step===4){const {from,to}=proj.phrase;proj.placements=proj.placements.filter(p=>p.accents.every(a=>a>=from&&a<=to));sugs=[]}
  if(step===3||step===4){const a=proj.accents[selAcc];proj.accents.sort((x,y)=>x-y);selAcc=a===undefined?-1:proj.accents.indexOf(a);render()}};
function draw(){
  if(!buf||![3,4,5,6].includes(step))return;const W=1600,span=+zoom.value,from=+scroll.value,x=t=>(t-from)/span*W,ph=proj.phrase;
  g.clearRect(0,0,W,150);if(ph){g.fillStyle='#26364a';g.fillRect(x(ph.from),0,x(ph.to)-x(ph.from),150)}
  const d=buf.getChannelData(0),per=span/W*buf.sampleRate;g.fillStyle='#8a93a6';
  for(let i=0;i<W;i++){let m=0;const a=Math.floor(from*buf.sampleRate+i*per);for(let j=a;j<a+per;j+=16)m=Math.max(m,Math.abs(d[j]||0));g.fillRect(i,75-m*70,1,m*140+1)}
  const cov=covered();proj.accents.forEach((a,i)=>{g.fillStyle=cov.has(a)?'#68b684':step===3||ph&&a>=ph.from&&a<=ph.to?'#e0a24a':'#666d78';g.fillRect(x(a)-1,0,3,150);if(cov.has(a))g.fillRect(x(a)-5,140,11,10);if(i===selAcc&&step===3){g.fillStyle='#fff';g.fillRect(x(a)-4,0,2,150);g.fillRect(x(a)+3,0,2,150)}});
  g.fillStyle='#fff';g.fillRect(x(song.currentTime),0,2,150);g.font='16px sans-serif';g.fillText(sec(from),4,16);g.fillText(sec(from+span),W-60,16)}

function p5(){const ph=proj.phrase,cov=covered(),left=inPh().filter(a=>!cov.has(a)),stop=()=>{};
  return [note('Find matching footage',el('b',{textContent:'GUNSYNC looks through your marked moments for gameplay whose actions line up with the next beats of your section. '}),'It may play a clip slightly faster or slower so the hits land on the beats. Preview a suggestion, then add it. Repeat for the remaining beats to chain several clips.'),
  el('div',{textContent:`${left.length} beat${left.length===1?'':'s'} in your section still need footage.`}),
  el('div',{},'What should land on the beats? ',el('select',{onchange:e=>{matchKey=e.target.value;sugs=[]}},...Object.entries(MATCH).map(([k,[n]])=>el('option',{value:k,textContent:n,selected:k===matchKey}))),btn('Find matching footage',findMatches,'main')),
  el('details',{},el('summary',{textContent:'Advanced: how many beats to match at once'}),'Beats: ',el('input',{type:'number',min:1,value:nBeats,style:'width:60px',onchange:e=>nBeats=+e.target.value||1})),
  el('div',{},...sugs.map(set=>{const p=set[0],c=clips.find(c=>c.id===p.clipId),n=p.accents.length,pct=Math.round(p.speed*100),used=proj.placements.some(x=>x.clipId===p.clipId);
    return el('div',{className:'row'},th(c.path),el('div',{style:'flex:1'},el('b',{textContent:label(c)}),el('div',{className:'dim',textContent:`${n} of ${sugTargets} beats get a ${MATCH[matchKey][0].toLowerCase()} hit, within ${Math.round(p.error*1000)} ms. ${pct===100?'Plays at normal speed.':`Plays ${pct<100?'slowed':'sped up'} to ${pct}% to fit.`}${p.missed?` ${p.missed} must-hit action(s) fall between beats.`:''}${used?' Already used in your arrangement.':''}`})),
      btn('Preview',()=>{const a=p.accents,from=Math.max(0,a[0]-0.7),to=a.at(-1)+0.7;play(layout([p],{from,to},clips,[]),from,to)}),btn('Add to arrangement',()=>{proj.placements.push(...set);selPl=p;sugs=[];say('Added. Find footage for the remaining beats, or continue to arrange.');render()},'main'))})),
  sugs.length?'':el('p',{className:'dim',textContent:'Suggestions will appear here.'}),pv]}
let sugTargets=0;
function findMatches(){const cov=covered(),t=inPh().filter(a=>!cov.has(a)).slice(0,nBeats);
  if(!t.length)return say('Every beat in this section already has footage. Continue, or remove a clip in the next step.');
  sugTargets=t.length;sugs=suggest(usable(),t,new Set(proj.placements.map(p=>p.clipId)),MATCH[matchKey][1]).slice(0,8);
  say(sugs.length?'':`Nothing lines up with ${MATCH[matchKey][0].toLowerCase()}. Try another action type, fewer beats, or mark more moments.`);render()}
const WHY={'not enough footage before':'the footage starts too late: the clip has nothing before its first hit, so the start of its slot is empty','not enough footage after':'the footage ends too early: the clip has nothing after its last hit, so the end of its slot is empty','overlaps previous clip':'it overlaps the previous clip','a hit falls outside the cut':'a cut was moved past one of its hits','clip removed from library':'its video was removed from GUNSYNC'};
function p6(){const sl=slots(),ph=proj.phrase,probs=[];
  sl.forEach(x=>x.warn&&probs.push(`${x.clip?label(x.clip):'A clip'}: ${x.warn.split(', ').map(w=>WHY[w]||w).join('; ')}.`));gaps(sl,ph).forEach(([a,b])=>probs.push(`Gap from ${mmss(a)} to ${mmss(b)} (${sec(b-a)}): no footage here. Go back to "Find matching footage", or mark more footage.`));
  const track=el('div',{id:'track'}),pc=t=>(t-ph.from)/(ph.to-ph.from)*100+'%',box=(a,b,cls,text)=>{const d=el('div',{className:cls,textContent:text});d.style.left=pc(a);if(b>a)d.style.width=(b-a)/(ph.to-ph.from)*100+'%';track.append(d);return d};
  sl.forEach(x=>box(x.start,x.end,`slot${x.warn?' warn':''}${x.p===selPl?' sel':''}`,`${sec(x.start)} ${x.clip?label(x.clip):'missing'}${x.warn?' (!)':''}`).onclick=()=>{selPl=x.p;render()});
  gaps(sl,ph).forEach(([a,b])=>box(a,b,'gap','gap'));const cov=covered();inPh().forEach(a=>box(a,a,cov.has(a)?'tick':'tick un',''));track.append(el('div',{id:'head'}));
  const s=sl.find(x=>x.p===selPl);
  return [note('Arrange your montage',el('b',{textContent:'This is your section of the song, left to right, with the clips placed against it. '}),'Blue blocks are clips, dashed red areas are gaps, green lines are beats with footage and orange lines are beats without. Click a clip to adjust or remove it.'),
  waveBox(),track,el('div',{},btn('Preview this arrangement',()=>sl.length?play(sl,ph.from,ph.to):say('Add a clip first.'),'main'),pv),
  s?el('div',{className:'row'},el('b',{textContent:s.clip?label(s.clip):'Missing clip'}),el('span',{className:'dim',textContent:`Song ${sec(s.start)} to ${sec(s.end)}, use video ${sec(s.srcIn)} to ${sec(s.srcOut)}, speed ${Math.round(s.p.speed*100)}%`}),
    ...(sl.indexOf(s)?[-0.05,0.05].map(n=>btn(n<0?'Cut earlier':'Cut later',()=>{s.p.nudge=(s.p.nudge||0)+n;render()})):[]),btn('Remove from arrangement',()=>{proj.placements.splice(proj.placements.indexOf(s.p),1);selPl=null;render()})):el('p',{className:'dim',textContent:sl.length?'Click a clip block to edit it.':'Your arrangement is empty. Go back and add clips.'}),
  el('h3',{textContent:probs.length?'Things to fix (optional, the cue sheet still exports)':'No problems found'}),...probs.map(t=>el('div',{className:'dim',textContent:'- '+t}))]}
function p7(){const sl=slots();return [note('Export your cue sheet',el('b',{textContent:'The cue sheet is a spreadsheet (CSV) that lists what to do in CapCut for each clip. '}),'In CapCut: import your song and your videos. For each row below, trim the video from "Use video from" to "Use video to", set the speed, and place the clip at the song time in "Place at". All times are in seconds.'),
  el('table',{},el('tr',{},...['#','Clip','Place at (song)','Use video from','Use video to','Speed','Warning'].map(h=>el('th',{textContent:h}))),...sl.map((x,i)=>el('tr',{},...[i+1,x.clip?label(x.clip):'missing',x.start.toFixed(2),x.srcIn.toFixed(2),x.srcOut.toFixed(2),Math.round(x.p.speed*100)+'%',x.warn].map(v=>el('td',{textContent:v}))))),
  el('p',{},btn('Save cue sheet (CSV)',async()=>{if(await api.save('cuesheet.csv',cueSheet(sl)))say(sl.some(x=>x.warn)?'Saved. Some rows have warnings.':'Saved.')},'main'))]}

function play(list,from,to){pvs={slots:list,from,to};cur=null;pv.pause();song.currentTime=from;song.play()}
async function tick(){const t=song.currentTime;
  if(pvs){const s=pvs.slots.find(s=>t>=s.start&&t<s.end);pv.style.visibility=s?.clip?'visible':'hidden';
    if(t>=pvs.to||song.ended){pvs=null;song.pause();pv.pause()}
    else if(s?.clip){const want=s.p.anchorSrc+(t-s.p.anchorSong)*s.p.speed;
      if(cur!==s.p){cur=s.p;const url=await api.url(s.clip.path);pv.defaultPlaybackRate=s.p.speed;pv.src=url;pv.currentTime=want;pv.play().catch(()=>say('Cannot play '+s.clip.name))}
      else if(!pv.seeking&&Math.abs(pv.currentTime-want)>0.08)pv.currentTime=want}else{pv.pause();cur=null}}
  const h=$('head'),ph=proj.phrase;if(h&&ph)h.style.left=Math.min(100,Math.max(0,(t-ph.from)/(ph.to-ph.from)*100))+'%';
  if(step===2&&vid){if(!mv.paused&&(mv.currentTime<view.from||mv.currentTime>view.from+view.span))view.from=Math.max(0,Math.min(dur()-view.span,mv.currentTime-view.span*0.1));drawTl();const c=$('tcur');if(c)c.textContent=`${mmss(mv.currentTime)} / ${mmss(dur())}  ${fps()} fps`;const b=$('pp');if(b)b.textContent=mv.paused?'Play (Space)':'Pause (Space)'}
  if(!song.paused)draw();requestAnimationFrame(tick)}
async function openProject(){const p=await api.open();if(!p)return;if(!Array.isArray(p.accents)||!Array.isArray(p.placements))return say('That file is not a GUNSYNC project.');
  pvs=null;song.pause();buf=null;song.removeAttribute('src');proj=p;selPl=null;sugs=[];
  if(p.song)try{await loadSong(p.song)}catch{say('Project opened, but the song was not found at '+p.song)}
  step=p.placements.length&&buf?6:p.phrase&&buf?5:buf?4:3;render()}
api.libLoad().then(c=>clips=c).catch(e=>say(e.message)).finally(()=>{vid=videos()[0]||null;step=1;render();tick()});
