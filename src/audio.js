// Onset detection: peaks in the rise of loudness.
function detectAccents(buf,sens){
  const d=buf.getChannelData(0),hop=512,rate=buf.sampleRate/hop,env=[];
  for(let i=0;i+hop<=d.length;i+=hop){let s=0;for(let j=i;j<i+hop;j++)s+=d[j]*d[j];env.push(Math.sqrt(s/hop))}
  const flux=env.map((v,i)=>Math.max(0,v-(env[i-1]||0))),w=Math.round(rate/2),out=[];
  for(let i=1;i<flux.length-1;i++){
    const seg=flux.slice(Math.max(0,i-w),i+w),mean=seg.reduce((a,b)=>a+b,0)/seg.length;
    const std=Math.sqrt(seg.reduce((a,b)=>a+(b-mean)**2,0)/seg.length);
    if(flux[i]>mean+sens*std&&flux[i]>0.01&&flux[i]>=flux[i-1]&&flux[i]>flux[i+1]&&i/rate-(out.at(-1)??-1)>0.15)out.push(i/rate);
  }
  return out;
}
