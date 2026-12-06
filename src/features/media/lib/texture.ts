import type { Artwork } from '../../../shared/document';

const W=384, H=192;
export function paintArtwork(artwork: Artwork, time: number, target: HTMLCanvasElement) {
  if (target.width!==W||target.height!==H) {
    target.width=W;
    target.height=H;
  }
  const ctx=target.getContext('2d');
  if (!ctx) return;
  const gradient=ctx.createLinearGradient(0,0,W,H);
  gradient.addColorStop(0,artwork.ground);
  gradient.addColorStop(1,artwork.mode==='grid'?'#232857':'#1e1323');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,W,H);
  ctx.strokeStyle=artwork.ink;
  ctx.fillStyle=artwork.ink;
  ctx.lineWidth=1.4;
  if (artwork.mode==='image'&&artwork.image) {
    const scale=Math.max(W/artwork.image.naturalWidth,H/artwork.image.naturalHeight);
    const w=artwork.image.naturalWidth*scale, h=artwork.image.naturalHeight*scale;
    ctx.drawImage(artwork.image,(W-w)/2,(H-h)/2,w,h);
  } else if (artwork.mode==='wave') {
    for (let row=0;row<27;row++) {
      ctx.globalAlpha=.28+row/45;
      ctx.beginPath();
      for (let x=0;x<=W;x+=3) {
        const y=-20+row*8+20*Math.sin(x/48+time*.8+row*.19)+10*Math.cos(x/38-row*.1-time*.4);
        if (x===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha=1;
  } else if (artwork.mode==='grid') {
    const shift=(time*21)%20;
    for (let x=-H;x<W+H;x+=20) {
      ctx.beginPath();ctx.moveTo(x+shift,0);ctx.lineTo(x+H*.65+shift,H);ctx.stroke();
    }
    for (let y=12;y<H;y+=22) {
      ctx.globalAlpha=.64;
      ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();
    }
    ctx.globalAlpha=1;
  } else if (artwork.mode==='rings') {
    const shift=(time*16)%14;
    for(let i=0;i<20;i++){
      ctx.globalAlpha=i%4===0?.88:.48;
      ctx.beginPath();
      ctx.ellipse(W*.5+Math.sin(time)*28,H*.48,2+i*14+shift,2+i*8+shift*.6,.18,0,Math.PI*2);
      ctx.stroke();
    }
    ctx.globalAlpha=1;
  }
}
