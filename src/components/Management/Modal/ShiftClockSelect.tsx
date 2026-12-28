import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X, Clock } from 'lucide-react';
import styles from './ShiftClockSelect.module.css';
type Props = { value:string; onChange:(event:{target:{value:string}})=>void; onBlur?:()=>void; style?:CSSProperties; placeholder?:string; disabled?:boolean; readOnly?:boolean; extended?:boolean; duration?:boolean; clearable?:boolean; showIcon?:boolean; invalid?:boolean; allowedTimes?:readonly string[]; 'aria-describedby'?:string; 'aria-label'?:string };
const pad=(n:number)=>String(n).padStart(2,'0');
const ROW=28;
function Wheel({value,count,onChange,label,duration=false}:{value:number;count:number;onChange:(n:number)=>void;label:string;duration?:boolean}) {
 const ref=useRef<HTMLDivElement>(null); const last=useRef(value); const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useLayoutEffect(()=>{if(ref.current) ref.current.scrollTop=(count*3+value)*ROW;},[count]);
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);},[]);
 const select=(n:number)=>{last.current=n;onChange(n);};
 return <div ref={ref} className={styles.wheel} role="spinbutton" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={count-1} aria-valuenow={value} onKeyDown={e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();const el=ref.current;if(el)el.scrollTop+=(e.key==='ArrowUp'?-1:1)*ROW;}}} onScroll={()=>{const el=ref.current;if(!el)return;const i=Math.round(el.scrollTop/ROW);const n=((i%count)+count)%count;if(n!==last.current)select(n);if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>{if(i<count||i>=count*6)el.scrollTop=(count*3+n)*ROW;},100);}}>
 {Array.from({length:count*7},(_,i)=><div key={i} className={styles.option} onClick={()=>{if(ref.current)ref.current.scrollTop=i*ROW;select(i%count);}}>{pad((i%count)% (count===48&&!duration?24:count))}{count===48&&!duration&&i%count>=24?<small>+1</small>:null}</div>)}
 </div>;
}
// A bounded wheel uses only allowed values and never wraps across the shift cutoff.
function BoundedWheel({values,value,onChange,label,format}:{values:number[];value:number;onChange:(n:number)=>void;label:string;format:(n:number)=>ReactNode}) {
 const ref=useRef<HTMLDivElement>(null);
 const index=Math.max(0,values.indexOf(value));
 const last=useRef(index);
 const signature=values.join(",");
 useLayoutEffect(()=>{
  last.current=index;
  if(ref.current&&Math.round(ref.current.scrollTop/ROW)!==index)ref.current.scrollTop=index*ROW;
 },[signature,index]);
 const select=(i:number)=>{
  const n=values[i];if(n===undefined)return;
  last.current=i;onChange(n);
 };
 return <div ref={ref} className={styles.wheel} role="spinbutton" tabIndex={0} aria-label={label} aria-valuemin={values[0]} aria-valuemax={values[values.length-1]} aria-valuenow={values[index]} onKeyDown={e=>{
  if(e.key==="ArrowUp"||e.key==="ArrowDown"){e.preventDefault();const next=Math.max(0,Math.min(values.length-1,index+(e.key==="ArrowUp"?-1:1)));select(next);}
 }} onScroll={()=>{const el=ref.current;if(!el)return;const i=Math.max(0,Math.min(values.length-1,Math.round(el.scrollTop/ROW)));if(i!==last.current)select(i);}}>
  {values.map((n,i)=><div key={n} className={styles.option} onClick={()=>select(i)}>{format(n)}</div>)}
 </div>;
}
export default function ShiftClockSelect({value,onChange,onBlur,style,placeholder,disabled,readOnly,extended,duration=false,clearable=false,showIcon=false,invalid=false,allowedTimes,'aria-describedby':describedBy,'aria-label':label}:Props){
 const match=/^(\d{2,}):([0-5]\d)$/.exec(value);const hour=match?Number(match[1]):0;const minute=match?Number(match[2]):0;const count=duration?Math.max(48,hour+1):extended||hour>=24?48:24;
 const [open,setOpen]=useState(false);const [pos,setPos]=useState({left:0,top:0,width:150});const anchor=useRef<HTMLDivElement>(null);const popup=useRef<HTMLDivElement>(null);const current=useRef({hour,minute});current.current={hour,minute};const blur=useRef(onBlur);blur.current=onBlur;
 const constrained=allowedTimes!==undefined;
 const allowed=new Map<number,number[]>();
 for(const time of allowedTimes??[]){
  const parts=/^(\d{2,}):([0-5]\d)$/.exec(time);if(!parts)continue;
  const h=Number(parts[1]),m=Number(parts[2]),values=allowed.get(h)??[];
  if(!values.includes(m))values.push(m);allowed.set(h,values);
 }
 const hours=[...allowed.keys()].sort((a,b)=>a-b);
 const selectionAllowed=!!match&&!!allowed.get(hour)?.includes(minute);
 const selectedHour=selectionAllowed?hour:hours[0];
 const minutes=(allowed.get(selectedHour)??[]).sort((a,b)=>a-b);
 const nearest=(values:number[],n:number)=>values.reduce((best,v)=>Math.abs(v-n)<Math.abs(best-n)?v:best,values[0]);
 const selectedMinute=selectionAllowed?minute:minutes[0];
 const locked=disabled||readOnly||(constrained&&!hours.length);
 const close=()=>{setOpen(false);blur.current?.();};
 useLayoutEffect(()=>{if(!open)return;const place=()=>{const r=anchor.current?.getBoundingClientRect();if(!r)return;const height=popup.current?.offsetHeight ?? 150;const width=Math.min(r.width,window.innerWidth-24);setPos({width,left:Math.max(12,Math.min(r.left,window.innerWidth-width-12)),top:r.bottom+height+12<=window.innerHeight?r.bottom+6:Math.max(10,r.top-height-6)});};place();window.addEventListener('resize',place);window.addEventListener('scroll',place,true);return()=>{window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true);};},[open]);
 useEffect(()=>{if(!open)return;const outside=(e:PointerEvent)=>{if(!anchor.current?.contains(e.target as Node)&&!popup.current?.contains(e.target as Node)){setOpen(false);blur.current?.();}};const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setOpen(false);blur.current?.();anchor.current?.querySelector('button')?.focus();}};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key,true);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key,true);};},[open]);
 useEffect(()=>{if(locked)setOpen(false);},[locked]);
 const emit=(h:number,m:number)=>{if(constrained&&!allowed.get(h)?.includes(m))return;current.current={hour:h,minute:m};onChange({target:{value:`${pad(h)}:${pad(m)}`}});};
 return <div ref={anchor} className={`${styles.field} ${locked?styles.locked:""} ${!match?styles.empty:""} ${invalid?styles.invalid:""}`} style={{...style,display:'flex',alignItems:'center',minWidth:0,boxSizing:'border-box',padding:0}}>
 <button type="button" className={styles.trigger} disabled={locked} aria-label={label||'Select time'} aria-haspopup="dialog" aria-expanded={open} aria-invalid={invalid||undefined} aria-describedby={describedBy} onClick={()=>open?close():setOpen(true)}>{match?`${pad(duration?hour:hour%24)}:${pad(minute)}${!duration&&hour>=24?` (+${Math.floor(hour/24)})`:''}`:placeholder||'--:--'}{showIcon&&!value&&!locked&&<Clock size={15} aria-hidden="true" style={{marginLeft:'auto',flexShrink:0,color:'#64748b'}}/>}</button>
 {clearable&&value&&!locked&&<button type="button" className={styles.clear} aria-label="Clear time" onClick={()=>{onChange({target:{value:''}});setOpen(false);}}><X size={14} strokeWidth={1.6}/></button>}
 {open&&!locked&&createPortal(<div ref={popup} role="dialog" aria-label="Select time" className={styles.popup} style={{...pos,...(duration?{zIndex:10002}:{})}}><div className={styles.highlight}/><div className={styles.wheels}>{constrained?<><BoundedWheel values={hours} value={selectedHour} label="Hour" format={h=><>{pad(duration?h:h%24)}{!duration&&h>=24&&<small>+{Math.floor(h/24)}</small>}</>} onChange={h=>emit(h,nearest(allowed.get(h)??[],selectionAllowed?current.current.minute:selectedMinute))}/><span className={styles.colon}>:</span><BoundedWheel values={minutes} value={selectedMinute} label="Minute" format={pad} onChange={m=>emit(selectedHour,m)}/></>:<><Wheel duration={duration} count={count} value={hour} label="Hour" onChange={h=>emit(h,current.current.minute)}/><span className={styles.colon}>:</span><Wheel count={60} value={minute} label="Minute" onChange={m=>emit(current.current.hour,m)}/></>}</div></div>,anchor.current?.closest("dialog") ?? document.body)}
 </div>;
}
