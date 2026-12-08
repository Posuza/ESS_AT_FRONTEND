import { useState, type CSSProperties, type ReactNode } from "react";
import { X } from "lucide-react";

type Props = { children: ReactNode; message: string; className?: string; style?: CSSProperties; role?: "alert" | "status"; as?: "p" | "div"; onDismiss?: () => void };

/** Dismissing a notice never clears the underlying validation or request state. */
export default function DismissibleNotice({children,message,className,style,role="alert",as:Tag="p",onDismiss}: Props) {
  const [dismissed,setDismissed] = useState<string|null>(null);
  if (!message || dismissed===message) return null;
  return <Tag className={className} role={role} style={{...style,position:"relative",paddingRight:42,minHeight:32}}>
    {children}
    <button type="button" aria-label="ปิดข้อความแจ้งเตือน" title="ปิด" onClick={()=>{setDismissed(message);onDismiss?.();}} style={{position:"absolute",right:6,top:4,width:28,height:28,display:"grid",placeItems:"center",border:0,borderRadius:6,background:"transparent",color:"inherit",cursor:"pointer",padding:0}}><X size={16} aria-hidden="true"/></button>
  </Tag>;
}
