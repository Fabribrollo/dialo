import { useLayoutEffect, useRef, useState } from 'react';
import './segmented.css';

export default function Segmented({options,value,onChange,label,dark=false,className=''}){
 const ref=useRef(null),[lens,setLens]=useState(null);
 useLayoutEffect(()=>{
  const box=ref.current;if(!box)return;
  const place=()=>{const el=box.querySelector('[aria-selected=true]');setLens(el?{x:el.offsetLeft,w:el.offsetWidth}:null);};
  place();
  if(typeof ResizeObserver!=='function')return;
  const observer=new ResizeObserver(place);observer.observe(box);return()=>observer.disconnect();
 },[value,options]);
 return <div ref={ref} className={`lg segm ${dark?'segm-dk':''} ${lens?'has-lens':''} ${className}`} role="tablist" aria-label={label}>
  {lens&&<span className={`lens lg ${dark?'dk':''} segm-lens`} aria-hidden="true" style={{transform:`translateX(${lens.x}px)`,width:lens.w}}/>}
  {options.map(o=><button key={o.value} type="button" role="tab" aria-selected={o.value===value} tabIndex={o.value===value?0:-1} onKeyDown={e=>{const keys=['ArrowLeft','ArrowRight','Home','End'];if(!keys.includes(e.key))return;e.preventDefault();const index=options.findIndex(item=>item.value===o.value),next=e.key==='Home'?0:e.key==='End'?options.length-1:(index+(e.key==='ArrowRight'?1:-1)+options.length)%options.length;onChange(options[next].value);e.currentTarget.parentElement.querySelectorAll('[role=tab]')[next]?.focus();}} className="seg" style={{flexGrow:o.weight??1}} onClick={()=>onChange(o.value)}>{o.label}</button>)}
 </div>;
}
