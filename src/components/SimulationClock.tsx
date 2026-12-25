// DEV_SIMULATION: REMOVE BEFORE PRODUCTION
import { useEffect, useState } from "react";
import api from "../lib/api";
import { setBusinessTime } from "../lib/clock";
export default function SimulationClock() {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { api.get<{now:string}>("/dev/clock").then(r=>setValue(r.now)).catch(()=>setError("Development clock unavailable")); }, []);
  async function apply(reset: boolean) {
    setBusy(true); setError("");
    try {
      const r = reset ? await api.delete<{now:string}>("/dev/clock") : await api.put<{now:string}>("/dev/clock",{simulated_datetime:value});
      setBusinessTime(reset ? null : r.now);
      window.location.reload();
    } catch (e) { setError(String(e)); } finally { setBusy(false); }
  }
  return <section style={{padding:8,display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}><strong>DEV · Bangkok clock</strong><input aria-label="Simulation date and time" type="datetime-local" value={value} onChange={e=>setValue(e.target.value)}/><button disabled={busy||!value} onClick={()=>void apply(false)}>Apply</button><button disabled={busy} onClick={()=>void apply(true)}>Reset</button>{error && <span role="alert">{error}</span>}</section>;
}
