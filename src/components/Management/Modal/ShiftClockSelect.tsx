import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { X, SlidersVertical } from 'lucide-react';
import styles from './ShiftClockSelect.module.css';
type Props = { value:string; onChange:(event:{target:{value:string}})=>void; onBlur?:()=>void; style?:CSSProperties; placeholder?:string; disabled?:boolean; readOnly?:boolean; extended?:boolean; duration?:boolean; clearable?:boolean; showIcon?:boolean; 'aria-label'?:string };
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
export default function ShiftClockSelect({value,onChange,onBlur,style,placeholder,disabled,readOnly,extended,duration=false,clearable=false,showIcon=false,'aria-label':label}:Props){
 const match=/^(\d{2,}):([0-5]\d)$/.exec(value);const hour=match?Number(match[1]):0;const minute=match?Number(match[2]):0;const count=duration?Math.max(48,hour+1):extended||hour>=24?48:24;
 const [open,setOpen]=useState(false);const [pos,setPos]=useState({left:0,top:0});const anchor=useRef<HTMLDivElement>(null);const popup=useRef<HTMLDivElement>(null);const current=useRef({hour,minute});current.current={hour,minute};const blur=useRef(onBlur);blur.current=onBlur;
 const locked=disabled||readOnly;
 const close=()=>{setOpen(false);blur.current?.();};
 useLayoutEffect(()=>{if(!open)return;const place=()=>{const r=anchor.current?.getBoundingClientRect();if(!r)return;const height=popup.current?.offsetHeight ?? 150;setPos({left:Math.max(12,Math.min(r.left,window.innerWidth-166)),top:r.bottom+height+12<=window.innerHeight?r.bottom+6:Math.max(10,r.top-height-8)});};place();window.addEventListener('resize',place);window.addEventListener('scroll',place,true);return()=>{window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true);};},[open]);
 useEffect(()=>{if(!open)return;const outside=(e:PointerEvent)=>{if(!anchor.current?.contains(e.target as Node)&&!popup.current?.contains(e.target as Node)){setOpen(false);blur.current?.();}};const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);blur.current?.();anchor.current?.querySelector('button')?.focus();}};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key);};},[open]);
 useEffect(()=>{if(locked)setOpen(false);},[locked]);
 const emit=(h:number,m:number)=>{current.current={hour:h,minute:m};onChange({target:{value:`${pad(h)}:${pad(m)}`}});};
 return <div ref={anchor} className={`${styles.field} ${locked?styles.locked:""} ${!match?styles.empty:""}`} style={{...style,display:'flex',alignItems:'center',minWidth:0,boxSizing:'border-box',padding:0}}>
 <button type="button" className={styles.trigger} disabled={locked} aria-label={label||'Select time'} aria-haspopup="dialog" aria-expanded={open} onClick={()=>open?close():setOpen(true)}>{match?`${pad(duration?hour:hour%24)}:${pad(minute)}${!duration&&hour>=24?' (+1)':''}`:placeholder||'--:--'}{showIcon&&<SlidersVertical size={15} aria-hidden="true" style={{marginLeft:'auto',flexShrink:0,color:'#64748b'}}/>}</button>
 {clearable&&value&&!locked&&<button type="button" className={styles.clear} aria-label="Clear time" onClick={()=>{onChange({target:{value:''}});setOpen(false);}}><X size={14} strokeWidth={1.6}/></button>}
 {open&&!locked&&createPortal(<div ref={popup} role="dialog" aria-label="Select time" className={styles.popup} style={{...pos,...(duration?{zIndex:10002}:{})}}><button type="button" className={styles.close} aria-label="Close time picker" onClick={close}><X size={14} strokeWidth={1.6}/></button><div className={styles.highlight}/><div className={styles.wheels}><Wheel duration={duration} count={count} value={hour} label="Hour" onChange={h=>emit(h,current.current.minute)}/><span className={styles.colon}>:</span><Wheel count={60} value={minute} label="Minute" onChange={m=>emit(current.current.hour,m)}/></div></div>,anchor.current?.closest("dialog") ?? document.body)}
 </div>;
}
