import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { paginationNumbers } from "@/utils/paginationNumbers";
import styles from "./TablePagination.module.css";

type Props = {
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  pageSizeOptions?: readonly number[];
  label?: string;
  showSinglePageControls?: boolean;
};

/** Matches the attendance report's left page-size / right numbered-page pattern. */
export default function TablePagination({ total, page, pageSize, onPageChange, onPageSizeChange, pageSizeOptions = [20, 50, 100], showSinglePageControls = false }: Props) {
  const [compact, setCompact] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches
  );
  useEffect(() => {
    const media = window.matchMedia("(max-width: 639px)");
    const update = () => setCompact(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  if (total <= 0) return null;
  const count = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(page, 1), count);
  const numbers = paginationNumbers(current, count, compact ? 2 : 7);
  return (
    <nav className={styles.pagination} aria-label="การแบ่งหน้าตาราง">
      <label className={styles.pageSize}>
  
        <select aria-label="จำนวนรายการต่อหน้า" value={pageSize} onChange={e => onPageSizeChange(Number(e.target.value))}>
          {pageSizeOptions.map(size => <option key={size} value={size}>{size}</option>)}
        </select>
        <span className={styles.totalCount} aria-label={`ทั้งหมด ${total} รายการ`} title={`ทั้งหมด ${total} รายการ`}>
        <span aria-hidden="true">:</span>
        <span>{total.toLocaleString("en-US")}</span>
      </span>
      </label>
      {(count > 1 || showSinglePageControls) && <div className={styles.pageControls}>
        {(current > 1 || showSinglePageControls) && <button type="button" aria-label="หน้าก่อนหน้า" disabled={current <= 1} onClick={() => onPageChange(current - 1)}><ChevronLeft size={16} /></button>}
        <div className={styles.pageNumbers}>
          {numbers.map((number, index) => number === "..."
            ? <span className={styles.ellipsis} key={`ellipsis-${index}`}>...</span>
            : <button type="button" key={number} aria-label={`หน้า ${number}`} aria-current={number === current ? "page" : undefined}
                className={number === current ? styles.active : undefined} onClick={() => onPageChange(number)}>{number}</button>
          )}
        </div>
        {(current < count || showSinglePageControls) && <button type="button" aria-label="หน้าถัดไป" disabled={current >= count} onClick={() => onPageChange(current + 1)}><ChevronRight size={16} /></button>}
      </div>}
    </nav>
  );
}
