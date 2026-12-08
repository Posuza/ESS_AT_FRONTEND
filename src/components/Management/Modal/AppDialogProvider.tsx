import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import ConfirmActionDialog from "./ConfirmActionDialog";
import { subscribeGlobalApiNotice, getGlobalApiNotice, acknowledgeGlobalApiNotice } from "@/lib/authSession";

type Tone = "warning" | "danger" | "info" | "error";
type Options = { title?: string; tone?: Tone; appearance?: "default" | "auth"; confirmLabel?: string; cancelLabel?: string };
type Owner = { active: boolean };
type Request = { id: number; owner: Owner; kind: "alert" | "confirm"; message: string; options: Options; resolve: (accepted: boolean) => void };
type DialogApi = {
  request: (owner: Owner, kind: Request["kind"], message: string, options?: Options) => Promise<boolean>;
  cancelOwner: (owner: Owner) => void;
};
const Context = createContext<DialogApi | null>(null);

/** One application-level queue, without overriding any browser APIs. */
export function AppDialogProvider({ children }: { children: ReactNode }) {
  const queue = useRef<Request[]>([]);
  const nextId = useRef(0);
  const [current, setCurrent] = useState<Request | null>(null);
  const globalNotice = useSyncExternalStore(subscribeGlobalApiNotice, getGlobalApiNotice, getGlobalApiNotice);
  const sync = useCallback(() => setCurrent(queue.current[0] ?? null), []);
  const request = useCallback<DialogApi["request"]>((owner, kind, message, options = {}) => {
    if (!owner.active || (kind === "confirm" && queue.current.some(r => r.owner === owner && r.kind === "confirm"))) return Promise.resolve(false);
    return new Promise<boolean>(resolve => {
      queue.current.push({ id: ++nextId.current, owner, kind, message, options, resolve });
      sync();
    });
  }, [sync]);
  const cancelOwner = useCallback<DialogApi["cancelOwner"]>((owner) => {
    const removed = queue.current.filter(r => r.owner === owner);
    if (!removed.length) return;
    queue.current = queue.current.filter(r => r.owner !== owner);
    removed.forEach(r => r.resolve(false));
    sync();
  }, [sync]);
  const finish = useCallback((id: number, accepted: boolean) => {
    const first = queue.current[0];
    if (!first || first.id !== id) return;
    queue.current.shift();
    first.resolve(accepted && first.owner.active);
    sync();
  }, [sync]);
  useEffect(() => () => {
    const pending = queue.current;
    queue.current = [];
    pending.forEach(r => r.resolve(false));
  }, []);
  const api = useMemo(() => ({ request, cancelOwner }), [request, cancelOwner]);
  return <Context.Provider value={api}>
    {children}
    {globalNotice ? <ConfirmActionDialog
      key={`global-${globalNotice.id}`}
      open
      title={globalNotice.title}
      description={globalNotice.message}
      tone={globalNotice.tone}
      appearance="auth"
      acknowledgeOnly
      dismissible={!globalNotice.sessionEnded}
      confirmLabel="ตกลง"
      onCancel={() => { if (!globalNotice.sessionEnded) acknowledgeGlobalApiNotice(globalNotice.id); }}
      onConfirm={() => acknowledgeGlobalApiNotice(globalNotice.id)}
    /> : current && <ConfirmActionDialog
      key={current.id}
      open
      title={current.options.title ?? (current.kind === "confirm" ? "ยืนยันการดำเนินการ" : "แจ้งเตือน")}
      description={current.message}
      tone={current.options.tone ?? (current.kind === "confirm" ? "warning" : "error")}
      appearance={current.options.appearance}
      acknowledgeOnly={current.kind === "alert"}
      confirmLabel={current.options.confirmLabel ?? (current.kind === "confirm" ? "ยืนยัน" : "ตกลง")}
      cancelLabel={current.options.cancelLabel ?? "ยกเลิก"}
      onCancel={() => finish(current.id, false)}
      onConfirm={() => finish(current.id, true)}
    />}
  </Context.Provider>;
}

/** Outstanding requests are cancelled when a page or its scope changes. */
export function useAppDialogs(scope?: string) {
  const api = useContext(Context);
  if (!api) throw new Error("useAppDialogs requires AppDialogProvider");
  const owner = useMemo<Owner>(() => ({ active: true }), [scope]);
  useEffect(() => {
    owner.active = true;
    return () => { owner.active = false; api.cancelOwner(owner); };
  }, [api, owner]);
  const showAlert = useCallback((message: string, options?: Options) => {
    void api.request(owner, "alert", message, options);
  }, [api, owner]);
  const askConfirm = useCallback((message: string, options?: Options) => api.request(owner, "confirm", message, options), [api, owner]);
  return { showAlert, askConfirm };
}
