import type {CSSProperties} from "react";

const flakes=Array.from({length:36},(_,index)=>{
  const random=(seed:number)=>{
    const value=Math.sin((index+1)*(seed+1)*12.9898)*43758.5453;
    return value-Math.floor(value);
  };
  return {
    left:`${(random(1)*100).toFixed(2)}%`,
    size:`${(2+random(2)*4.5).toFixed(1)}px`,
    duration:`${(9+random(3)*13).toFixed(1)}s`,
    delay:`-${(random(4)*22).toFixed(1)}s`,
    drift:`${((random(5)-.5)*72).toFixed(0)}px`,
    opacity:(.35+random(6)*.5).toFixed(2)
  };
});

export function ChristmasDecor(){
  return <div className="christmas-decor" aria-hidden="true">
    {flakes.map((flake,index)=><span key={index} className="christmas-flake" style={{
      "--flake-left":flake.left,
      "--flake-size":flake.size,
      "--flake-duration":flake.duration,
      "--flake-delay":flake.delay,
      "--flake-drift":flake.drift,
      "--flake-opacity":flake.opacity
    } as CSSProperties}/>)}
    <div className="christmas-ground"/>
    <svg className="christmas-snowman" viewBox="0 0 72 64" focusable="false">
      <g className="snow-pile">
        <path d="M47 63Q52 54 59 56Q66 56 71 63Z" fill="#eef7ff" stroke="#b7d4e6" strokeWidth="1"/>
      </g>
      <g className="snowman-body">
        <circle cx="27" cy="53" r="10" fill="#f7fcff" stroke="#b8d4e4" strokeWidth="1.2"/>
        <circle cx="27" cy="41" r="7.4" fill="#f7fcff" stroke="#b8d4e4" strokeWidth="1.2"/>
        <circle cx="27" cy="29" r="5.8" fill="#f7fcff" stroke="#b8d4e4" strokeWidth="1.2"/>
        <path d="M20.5 34Q27 37 33.5 34" fill="none" stroke="#d63b3b" strokeWidth="2.2" strokeLinecap="round"/>
        <path d="M22 35L20 42" fill="none" stroke="#d63b3b" strokeWidth="1.8" strokeLinecap="round"/>
        <rect x="22.5" y="13.5" width="9" height="10" rx="1" fill="#26323c"/>
        <rect x="22.5" y="20" width="9" height="2.4" fill="#d63b3b"/>
        <path d="M19.5 24H34.5" stroke="#26323c" strokeWidth="2.2" strokeLinecap="round"/>
        <circle cx="24.8" cy="27.4" r=".8" fill="#26323c"/>
        <circle cx="29.2" cy="27.4" r=".8" fill="#26323c"/>
        <path d="M30.6 28.6L36 29.6L30.7 30.6Z" fill="#f08a3c"/>
        <circle cx="27" cy="39.5" r=".8" fill="#4b6474"/>
        <circle cx="27" cy="43.5" r=".8" fill="#4b6474"/>
        <circle cx="27" cy="47.5" r=".8" fill="#4b6474"/>
        <path d="M34 40L42 43" stroke="#6f4b33" strokeWidth="1.4" strokeLinecap="round"/>
        <path d="M20 40L15 36" stroke="#6f4b33" strokeWidth="1.4" strokeLinecap="round"/>
      </g>
      <g className="snowman-shovel">
        <path d="M38 39L53 49" stroke="#8a5a34" strokeWidth="1.8" strokeLinecap="round"/>
        <path d="M50 47L59 50L57 58L49 54Z" fill="#9fb7c5" stroke="#5f7a8a" strokeWidth="1" strokeLinejoin="round"/>
      </g>
    </svg>
  </div>;
}
