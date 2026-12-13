// Pure timing logic. A suggestion is a LIST of placements, so multi-clip suggestions can be added later.
const TOL=0.07;
function matchClip(clip,targets,types){
  const pts=types?clip.points.filter(p=>types.includes(p.type)):clip.points;
  let best=null; const a0=targets[0];
  for(const p of pts) for(let s=85;s<=115;s++){
    const speed=s/100, used=new Set(), diffs=[], hit=[];
    for(const a of targets){
      const want=p.t+(a-a0)*speed;
      const q=pts.filter(q=>!used.has(q)&&q.t>=clip.in&&q.t<=clip.out&&Math.abs(q.t-want)/speed<=TOL).sort((x,y)=>Math.abs(x.t-want)-Math.abs(y.t-want))[0];
      if(q){used.add(q);diffs.push(q.t-want);hit.push(a)}
    }
    if(!hit.length)continue;
    const shift=diffs.reduce((x,y)=>x+y,0)/diffs.length, anchor=p.t+shift;
    const end=anchor+(targets.at(-1)-a0)*speed;
    const missed=pts.filter(q=>q.must&&!used.has(q)&&q.t>=anchor&&q.t<=end).length;
    const error=diffs.reduce((x,d)=>x+Math.abs(d-shift),0)/diffs.length/speed;
    const c={clipId:clip.id,speed,anchorSrc:anchor,anchorSong:a0,accents:hit,missed,error:Math.round(error*1000)/1000};
    const d=best&&(c.accents.length-best.accents.length||best.missed-c.missed||best.error-c.error||Math.abs(best.speed-1)-Math.abs(speed-1));
    if(!best||d>1e-6)best=c;
  }
  return best;
}
function suggest(clips,targets,usedIds,types){
  return clips.map(c=>matchClip(c,targets,types)).filter(Boolean).sort((a,b)=>b.accents.length-a.accents.length||a.missed-b.missed||usedIds.has(a.clipId)-usedIds.has(b.clipId)||a.error-b.error||Math.abs(a.speed-1)-Math.abs(b.speed-1)).map(p=>[p]);
}
// Back-to-back slots, trimmed to the footage that really exists.
function layout(placements,phrase,clips,accents=[]){
  const list=[...placements].sort((a,b)=>a.accents[0]-b.accents[0]);
  const covered=new Set(list.flatMap(p=>p.accents));
  const cuts=list.map((p,i)=>i?(list[i-1].accents.at(-1)+p.accents[0])/2+(p.nudge||0):phrase.from);
  const lastHit=list.at(-1)?.accents.at(-1), next=accents.find(a=>a>lastHit&&a<=phrase.to&&!covered.has(a));
  cuts.push(next===undefined?phrase.to:(lastHit+next)/2);
  return list.map((p,i)=>{
    const c=clips.find(c=>c.id===p.clipId), src=t=>p.anchorSrc+(t-p.anchorSong)*p.speed, at=s=>p.anchorSong+(s-p.anchorSrc)/p.speed;
    let start=cuts[i], end=cuts[i+1]; const warn=[];
    if(!c)warn.push('clip removed from library');
    else{
      if(at(c.in)>start+0.01){start=at(c.in);warn.push('not enough footage before')}
      if(at(c.out)<end-0.01){end=at(c.out);warn.push('not enough footage after')}
    }
    if(i&&list[i-1].accents.at(-1)>=p.accents[0])warn.push('overlaps previous clip');
    if(p.accents[0]<start-0.001||p.accents.at(-1)>end+0.001)warn.push('a hit falls outside the cut');
    return {p,clip:c,start,end,srcIn:src(start),srcOut:src(end),warn:warn.join(', ')};
  });
}
function gaps(slots,phrase){
  const out=[];let t=phrase.from;
  for(const s of slots){if(s.start>t+0.01)out.push([t,s.start]);t=Math.max(t,s.end)}
  if(phrase.to>t+0.01)out.push([t,phrase.to]);
  return out;
}
function cueSheet(slots){
  const q=v=>`"${String(v).replace(/"/g,'""')}"`;
  return ['clip,file,place_at,end,trim_from,trim_to,speed_percent,warning',...slots.map(s=>[q(s.clip?.name??'missing'),q(s.clip?.path??''),s.start.toFixed(3),s.end.toFixed(3),s.srcIn.toFixed(3),s.srcOut.toFixed(3),Math.round(s.p.speed*100),q(s.warn)].join(','))].join('\r\n');
}
if(typeof module!=='undefined')module.exports={matchClip,suggest,layout,gaps,cueSheet};
