import {memo, useEffect, useRef, type CSSProperties} from "react";

// Schneefall: wenige, weiche Flocken als eigene Compositor-Ebenen (nur transform-Animation, kein Blur-Schatten).
const flakes=Array.from({length:24},(_,index)=>{
  const random=(seed:number)=>{
    const value=Math.sin((index+1)*(seed+1)*12.9898)*43758.5453;
    return value-Math.floor(value);
  };
  return {
    left:`${(random(1)*100).toFixed(2)}%`,
    size:`${(2+random(2)*4.2).toFixed(1)}px`,
    duration:`${(10+random(3)*14).toFixed(1)}s`,
    delay:`-${(random(4)*24).toFixed(1)}s`,
    drift:`${((random(5)-.5)*64).toFixed(0)}px`,
    opacity:(.3+random(6)*.5).toFixed(2)
  };
});
const flakeStyles:CSSProperties[]=flakes.map(flake=>({
  "--flake-left":flake.left,
  "--flake-size":flake.size,
  "--flake-duration":flake.duration,
  "--flake-delay":flake.delay,
  "--flake-drift":flake.drift,
  "--flake-opacity":flake.opacity
} as CSSProperties));

// Lichterkette oben: statisches, durchhängendes Kabel mit 12 Glühbirnen – keine Animation, keine laufenden Kosten.
const BULB_COLORS=["#ffd166","#ff5b52","#4fd67a","#fff1c1","#5cb8ff","#ffb347","#ff5b52","#4fd67a","#ffd166","#5cb8ff","#ffb347","#fff1c1"];
const WIRE_PATH=`M0 4 ${BULB_COLORS.map((_,index)=>`Q${index*100+50} 30 ${index*100+100} 4`).join(" ")}`;

// Schneemann: drei kleine, einmalig gerasterte Canvas-Teile (nur die Bereiche, die sie wirklich brauchen).
// Bewegt werden danach nur die fertigen Bitmaps per CSS-Transform auf dem Compositor – keine Repaints pro Frame.
const UNIT=2,RESOLUTION=2;
type SnowPart={x:number;y:number;w:number;h:number;draw:(ctx:CanvasRenderingContext2D)=>void};
function disc(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,fill:string,line?:string,width=1.2){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
  if(line){ctx.strokeStyle=line;ctx.lineWidth=width;ctx.lineCap="round";ctx.lineJoin="round";ctx.stroke();}
}
function segment(ctx:CanvasRenderingContext2D,x1:number,y1:number,x2:number,y2:number,color:string,width:number){
  ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap="round";ctx.stroke();
}
function drawPile(ctx:CanvasRenderingContext2D){
  ctx.beginPath();ctx.moveTo(47,63);ctx.quadraticCurveTo(52,54,59,56);ctx.quadraticCurveTo(66,56,71,63);ctx.closePath();
  ctx.fillStyle="#eef7ff";ctx.fill();ctx.strokeStyle="#b7d4e6";ctx.lineWidth=1;ctx.lineJoin="round";ctx.stroke();
}
function drawBody(ctx:CanvasRenderingContext2D){
  disc(ctx,27,53,10,"#f7fcff","#b8d4e4",1.2);
  disc(ctx,27,41,7.4,"#f7fcff","#b8d4e4",1.2);
  disc(ctx,27,29,5.8,"#f7fcff","#b8d4e4",1.2);
  ctx.beginPath();ctx.moveTo(20.5,34);ctx.quadraticCurveTo(27,37,33.5,34);ctx.strokeStyle="#d63b3b";ctx.lineWidth=2.2;ctx.lineCap="round";ctx.stroke();
  segment(ctx,22,35,20,42,"#d63b3b",1.8);
  ctx.fillStyle="#26323c";ctx.fillRect(22.5,13.5,9,10);
  ctx.fillStyle="#d63b3b";ctx.fillRect(22.5,20,9,2.4);
  segment(ctx,19.5,24,34.5,24,"#26323c",2.2);
  disc(ctx,24.8,27.4,.8,"#26323c");
  disc(ctx,29.2,27.4,.8,"#26323c");
  ctx.beginPath();ctx.moveTo(30.6,28.6);ctx.lineTo(36,29.6);ctx.lineTo(30.7,30.6);ctx.closePath();ctx.fillStyle="#f08a3c";ctx.fill();
  disc(ctx,27,39.5,.8,"#4b6474");
  disc(ctx,27,43.5,.8,"#4b6474");
  disc(ctx,27,47.5,.8,"#4b6474");
  segment(ctx,34,40,42,43,"#6f4b33",1.4);
  segment(ctx,20,40,15,36,"#6f4b33",1.4);
}
function drawShovel(ctx:CanvasRenderingContext2D){
  segment(ctx,38,39,53,49,"#8a5a34",1.8);
  ctx.beginPath();ctx.moveTo(50,47);ctx.lineTo(59,50);ctx.lineTo(57,58);ctx.lineTo(49,54);ctx.closePath();
  ctx.fillStyle="#9fb7c5";ctx.fill();ctx.strokeStyle="#5f7a8a";ctx.lineWidth=1;ctx.lineJoin="round";ctx.stroke();
}
const PILE_PART:SnowPart={x:46,y:53,w:26,h:11,draw:drawPile};
const BODY_PART:SnowPart={x:13,y:12,w:31,h:52,draw:drawBody};
const SHOVEL_PART:SnowPart={x:36,y:37,w:25,h:23,draw:drawShovel};
function SnowmanPart({part,className}:{part:SnowPart;className:string}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current;
    if(!canvas)return;
    const ctx=canvas.getContext("2d");
    if(!ctx)return;
    const scale=UNIT*RESOLUTION;
    // In SVG-Koordinaten (72×64) zeichnen; Canvas deckt nur den Teilbereich [x…x+w]×[y…y+h] ab.
    ctx.setTransform(scale,0,0,scale,-part.x*scale,-part.y*scale);
    part.draw(ctx);
  },[part]);
  return <canvas ref={ref} className={className} width={part.w*UNIT*RESOLUTION} height={part.h*UNIT*RESOLUTION}
    style={{left:part.x*UNIT,top:part.y*UNIT,width:part.w*UNIT,height:part.h*UNIT}}/>;
}

export const ChristmasDecor=memo(function ChristmasDecor(){
  return <div className="christmas-decor" aria-hidden="true">
    {flakeStyles.map((style,index)=><span key={index} className="christmas-flake" style={style}/>)}
    <div className="christmas-lights">
      <svg className="christmas-wire" viewBox="0 0 1200 40" preserveAspectRatio="none" focusable="false">
        <path d={WIRE_PATH} fill="none" stroke="#6b5048" strokeWidth="1.5" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
      </svg>
      {BULB_COLORS.map((color,index)=><i key={index} className="christmas-bulb"
        style={{left:`${((index+.5)/BULB_COLORS.length*100).toFixed(3)}%`,"--bulb":color} as CSSProperties}/>)}
    </div>
    <div className="christmas-ground"/>
    <div className="christmas-snowman">
      <SnowmanPart part={PILE_PART} className="snow-pile"/>
      <SnowmanPart part={BODY_PART} className="snowman-body"/>
      <SnowmanPart part={SHOVEL_PART} className="snowman-shovel"/>
    </div>
  </div>;
});
