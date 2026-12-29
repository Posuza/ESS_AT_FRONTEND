import {useEffect,useState} from "react";
import {businessNow} from "../../../lib/clock";
import {bangkokMinute} from "./adjustmentTime";

export function useBusinessMinute(): string {
  const [minute,setMinute]=useState(()=>bangkokMinute(businessNow()));
  useEffect(()=>{
    const refresh=()=>setMinute(bangkokMinute(businessNow()));
    refresh();
    const timer=window.setInterval(refresh,1000);
    window.addEventListener("focus",refresh);
    return()=>{window.clearInterval(timer);window.removeEventListener("focus",refresh);};
  },[]);
  return minute;
}
