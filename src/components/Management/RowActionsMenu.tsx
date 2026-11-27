import {
  Children,
  cloneElement,
  isValidElement,
  Fragment,
  type ReactElement
} from "react";

import {
  CircleAlert,
  Pencil,
  Copy,
  RefreshCw,
  CalendarX,
  CircleMinus,
  Trash2,
  Plus,
  Check,
  X
} from "lucide-react";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { MoreHorizontal } from "lucide-react";
import styles from "./RowActionsMenu.module.css";

type Props = {
  label: string;
  children: ReactNode;
  compact?: boolean;
};


const actionIcons = {
  "ดูรายละเอียด": CircleAlert,
  "ดู": CircleAlert,
  "แก้ไข": Pencil,
  "แก้ไขสถานะ": Pencil,
  "คัดลอก": Copy,
  "เปลี่ยนสถานะ": RefreshCw,
  "สิ้นสุด": CalendarX,
  "นำออก": CircleMinus,
  "ลบ": Trash2,
  "เพิ่ม": Plus,
  "อนุมัติ": Check,
  "ยกเลิก": X,
};

function renderActionItems(children: ReactNode): ReactNode {
  return Children.map(children, child => {
    if (!isValidElement(child)) return child;

    const element = child as ReactElement<{
      children?: ReactNode;
    }>;

    if (element.type === Fragment) {
      return cloneElement(
        element,
        {},
        renderActionItems(element.props.children)
      );
    }

    if (element.type !== "button") return child;

    const items = Children.toArray(element.props.children);

    const label = items
      .filter(item =>
        typeof item === "string" ||
        typeof item === "number"
      )
      .join("")
      .trim();

    const Icon = actionIcons[
      label as keyof typeof actionIcons
    ];

    const hasExistingIcon = items.some(
      item => isValidElement(item)
    );

    if (!Icon || hasExistingIcon) return child;

    return cloneElement(
      element,
      {},
      <>
        <Icon size={15} strokeWidth={1.8}
          aria-hidden="true" />
        <span>
          {label === "ดู" ? "ดูรายละเอียด" : label}
        </span>
      </>
    );
  });
}

type Position = { top: number; left: number };

export default function RowActionsMenu({ label, children, compact = false }: Props) {
  const [position, setPosition] = useState<Position | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const open = position !== null;

  function placeMenu() {
    const bounds = triggerRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const width = 176;
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, bounds.right - width));
    const estimatedHeight = Math.max(48, (menuRef.current?.offsetHeight ?? 0) || 160);
    const top = bounds.bottom + estimatedHeight + 8 > window.innerHeight && bounds.top > estimatedHeight
      ? bounds.top - estimatedHeight - 4
      : bounds.bottom + 4;
    setPosition({ top, left });
  }

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!triggerRef.current?.contains(event.target as Node) && !menuRef.current?.contains(event.target as Node)) {
        setPosition(null);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPosition(null);
        triggerRef.current?.focus();
      }
    };
    const closeOnScroll = () => setPosition(null);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    window.addEventListener("scroll", closeOnScroll, true);
    window.addEventListener("resize", closeOnScroll);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("scroll", closeOnScroll, true);
      window.removeEventListener("resize", closeOnScroll);
    };
  }, [open]);

  return <>
    <button ref={triggerRef} type="button" className={`${styles.trigger} ${compact ? styles.compact : ""}`}
      aria-label={label} aria-haspopup="menu" aria-expanded={open}
      onClick={() => open ? setPosition(null) : placeMenu()}>
      <MoreHorizontal size={17} aria-hidden="true" />
    </button>
    {position && createPortal(
      <div ref={menuRef} className={styles.menu} role="menu" aria-label={label}
        style={{ top: position.top, left: position.left }}
        onClick={event => {
          if ((event.target as HTMLElement).closest("button:not(:disabled)")) setPosition(null);
        }}>
        {renderActionItems(children)}
      </div>, document.body,
    )}
  </>;
}
