'use strict';
const circle=2*Math.PI;
const ink='#081a44';
const colors=['#83d4ff','#ffed8e','#9bf5c7','#ffb6bd','#83d4ff','#ffed8e','#9bf5c7','#d5baff'];
function color(i,n){
  const fill=colors[i%colors.length];
  if(i===n-1&&n>1&&fill===colors[0]){
    return i%colors.length===0?colors[3]:colors[7];
  }
  return fill;
}
const wrap=a=>(a%circle+circle)%circle;
function randomInt(n){
  const range=2**32,limit=range-range%n,buf=new Uint32Array(1);
  do{crypto.getRandomValues(buf)}while(buf[0]>=limit);
  return buf[0]%n;
}
function pointed(angle,n){
  return Math.floor(wrap(Math.PI/2-angle+Math.PI/n)*n/circle)%n;
}
function travel(angle,n,winner,seconds){
  // Stop inside the selected wedge with a margin from both boundaries.
  const offset=(randomInt(10001)/10000-.5)*.67;
  const target=Math.PI/2-(winner+offset)*circle/n;
  return circle*(Math.ceil(seconds*.7)+1)+wrap(target-angle);
}
function easing(t){
  // Match angular velocity at the transition from spin-up to coast.
  const a=.09, v=1/(a/2+(1-a)/3);
  return t<a?v*t*t/(2*a):1-v*(1-a)/3*((1-t)/(1-a))**3;
}
function disc(canvas,entries,selected=-1){
  const g=canvas.getContext('2d');
  const pixels=Math.min(2800,Math.max(1200,Math.ceil(canvas.clientWidth*(window.devicePixelRatio||1)*1.35)));
  if(canvas.width!==pixels)canvas.width=canvas.height=pixels;
  g.setTransform(pixels/1000,0,0,pixels/1000,pixels/2,pixels/2);
  g.clearRect(-500,-500,1000,1000);
  function ring(r,fill){
    g.beginPath();g.arc(0,0,r,0,circle);g.fillStyle=fill;g.fill();
  }
  ring(500,ink);ring(491,'white');ring(479,'#eff6fe');
  const n=entries.length;
  if(!n)return;
  const arc=circle/n;
  g.textAlign='center';g.textBaseline='middle';
  for(let i=0;i<n;i++){
    g.save();
    g.rotate(i*arc-Math.PI/2);
    g.beginPath();g.moveTo(0,0);g.arc(0,0,479,-arc/2,arc/2);g.closePath();
    g.fillStyle=color(i,n);g.fill();
    if(selected>=0&&i!==selected){g.fillStyle='#ffffff99';g.fill()}
    if(n>1){
      g.lineWidth=Math.min(7,155/n);g.strokeStyle='#fff';g.stroke();
    }
    g.clip();
    const max=Math.min(84,1410/n);
    const min=Math.min(31,max);
    const font=s=>'900 '+s+'px Nunito, sans-serif';
    let label=entries[i];
    g.font=font(max);
    const size=Math.max(min,Math.min(max,277*max/Math.max(1,g.measureText(label).width)));
    g.font=font(size);
    if(g.measureText(label).width>282){
      const letters=Array.from(label);
      let a=0,b=letters.length;
      while(b-a>1){
        const mid=(a+b)>>1;
        if(g.measureText(letters.slice(0,mid).join('')+'…').width>277)b=mid;
        else a=mid;
      }
      label=letters.slice(0,a).join('')+'…';
    }
    g.fillStyle=ink;g.fillText(label,309,size*.03,282);
    g.restore();
  }
}
