// Verifica la casella a sinistra del codice: true=flaggata, false=vuota, null=non visibile
function casella(img,p){
  const {width:W,height:H,data:d}=img, tl=p.topLeft,tr=p.topRight,bl=p.bottomLeft,br=p.bottomRight;
  const ux=tr.x-tl.x, uy=tr.y-tl.y, L=Math.hypot(ux,uy), vx=-uy, vy=ux;
  const cx=(tl.x+tr.x+bl.x+br.x)/4, cy=(tl.y+tr.y+bl.y+br.y)/4;
  const ox=cx-ux/2, oy=cy-uy/2;
  const lum=(a,b)=>{const x=Math.round(ox+ux*a+vx*b),y=Math.round(oy+uy*a+vy*b);
    if(x<0||y<0||x>=W||y>=H)return null;const i=(y*W+x)*4;return .3*d[i]+.6*d[i+1]+.1*d[i+2]};
  let paper=0;for(let k=0;k<40;k++)paper=Math.max(paper,lum(-.06-k*.008,.03)||0);
  const th=paper*.68, dark=(a,b)=>{const l=lum(a,b);return l!==null&&l<th};
  const px=1/L, near=(a,b,h)=>{for(let j=-1;j<=1;j++)if(h?dark(a,b+j*px):dark(a+j*px,b))return true;return false};
  let best={s:0};
  for(let s=.058;s<=.076;s+=.003)for(let a=-.265;a<=-.2;a+=px)for(let b=-.1;b<=.03;b+=px){
    const h=s/2; if(!dark(a-h,b)&&!dark(a-h+px,b))continue;
    let e=[0,0,0,0];for(let k=0;k<10;k++){const t=-h*.85+k*h*1.7/9;
      e[0]+=near(a+t,b-h,true);e[1]+=near(a+t,b+h,true);e[2]+=near(a-h,b+t);e[3]+=near(a+h,b+t)}
    const sc=Math.min(...e)*100+e[0]+e[1]+e[2]+e[3];
    if(sc>best.s)best={s:sc,a,b,side:s,min:Math.min(...e)};
  }
  if(!best.s||best.min<7)return null;
  let n=0,t=0,h=best.side*.3;
  for(let i=0;i<=14;i++)for(let j=0;j<=14;j++){t++;if(dark(best.a-h+i*h/7,best.b-h+j*h/7))n++}
  return n/t>.05;
}
