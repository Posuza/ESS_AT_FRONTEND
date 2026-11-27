import { useAppDialogs } from "@/components/Management/Modal/AppDialogProvider";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Search, X } from "lucide-react";
import Header from "@/layout/Header";
import ShiftFormModal, {
  type ShiftFormValues,
} from "@/components/Management/Modal/ShiftFormModal";
import styles from "./AdminShifts.module.css";
import { shiftService } from "@/services/shift.service";
import TablePagination from "@/components/TablePagination";
import { loadAllPages } from "./loadAllPages";
import RowActionsMenu from "@/components/Management/RowActionsMenu";


type Props = {
  onBack: () => void;
  currentUserCode: string;
  displayName: string;
};

type StatusFilter = "all" | "active" | "inactive";

type ShiftItem = Omit<ShiftFormValues, "effective_from" | "effective_to"> & {
  shift_id: number;
  effective_from: string;
  effective_to: string | null;
  mark_flag: boolean | number;
};

type ShiftPayload = Omit<ShiftFormValues, "effective_from" | "effective_to"> & {
  effective_from: string;
  effective_to: string | null;
  created_by?: string;
  updated_by?: string;
};

function getTodayDateString() {
  const today = new Date();
  const timezoneOffset = today.getTimezoneOffset() * 60000;
  return new Date(today.getTime() - timezoneOffset).toISOString().slice(0, 10);
}

function normalizeShiftValues(values: ShiftFormValues): ShiftPayload {
  return {
    ...values,
    effective_from: values.effective_from || getTodayDateString(),
    effective_to: values.effective_to || null,
  };
}

function getCurrentUserCode(currentUserCode: string) {
  const userCode = currentUserCode.trim();

  if (!/^[A-Za-z0-9]{6}$/.test(userCode)) {
    throw new Error("ไม่พบรหัสพนักงานผู้ใช้งาน กรุณาเข้าสู่ระบบใหม่");
  }

  return userCode;
}

function formatThaiDate(value?: string | null) {
  if (!value) return "-";

  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;

  return `${day}/${month}/${year}`;
}

function formatDurationThai(minutes: number) {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hrs} ชั่วโมง ${mins} นาที`;
}

function isMarkedDeleted(item: ShiftItem) {
  return item.mark_flag === true || item.mark_flag === 1;
}

function getStatusLabel(item: ShiftItem) {
  if (isMarkedDeleted(item)) return "ลบแล้ว";
  return item.is_active ? "ON" : "OFF";
}

function getStatusClass(item: ShiftItem) {
  if (isMarkedDeleted(item)) return "deleted";
  return item.is_active ? "active" : "inactive";
}

export default function AdminShifts({ onBack, currentUserCode, displayName }: Props) {
  const { showAlert, askConfirm } = useAppDialogs();
  const [shifts, setShifts] = useState<ShiftItem[]>([]);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [showDeleted, setShowDeleted] = useState(false);

  const [loading, setLoading] = useState(false);
  const [pageError, setPageError] = useState("");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<ShiftItem | null>(null);

  const loadShifts = useCallback(async (
    options?: {
      statusFilter?: StatusFilter;
      showDeleted?: boolean;
    },
  ) => {
    try {
      setLoading(true);
      setPageError("");

      const nextStatusFilter = options?.statusFilter ?? statusFilter;
      const nextShowDeleted = options?.showDeleted ?? showDeleted;

      const data = await loadAllPages((skip, limit) => shiftService.getShifts({
        is_active: nextStatusFilter === "all" ? undefined : nextStatusFilter === "active",
        include_deleted: nextShowDeleted,
        skip,
        limit,
      }));

      setShifts(data as ShiftItem[]);
    } catch (error) {
      setPageError(
        error instanceof Error ? error.message : "โหลดข้อมูลกะงานไม่สำเร็จ",
      );
      setShifts([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, showDeleted]);

  useEffect(() => {
    void loadShifts();
  }, [loadShifts]);

  const filteredShifts = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return shifts;

    return shifts.filter((item) => {
      return (
        item.shift_name.toLowerCase().includes(keyword) ||
        item.shift_code.toLowerCase().includes(keyword)
      );
    });
  }, [search, shifts]);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filteredShifts.length / pageSize)));
  const visibleShifts = filteredShifts.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const openCreateModal = () => {
    try {
      getCurrentUserCode(currentUserCode);
      setEditingShift(null);
      setIsModalOpen(true);
    } catch (error) {
      showAlert(error instanceof Error ? error.message : "ไม่พบรหัสพนักงานผู้ใช้งาน");
    }
  };

  const openEditModal = (shift: ShiftItem) => {
    if (isMarkedDeleted(shift)) return;

    try {
      getCurrentUserCode(currentUserCode);
      setEditingShift(shift);
      setIsModalOpen(true);
    } catch (error) {
      showAlert(error instanceof Error ? error.message : "ไม่พบรหัสพนักงานผู้ใช้งาน");
    }
  };

  const closeModal = () => {
    setEditingShift(null);
    setIsModalOpen(false);
  };

  const handleSubmitShift = async (values: ShiftFormValues) => {
    try {
      const userCode = getCurrentUserCode(currentUserCode);
      const payload = normalizeShiftValues(values);

      if (editingShift) {
        const updatePayload: ShiftPayload = {
          ...payload,
          updated_by: userCode,
        };

        await shiftService.updateShift(
          editingShift.shift_id,
          updatePayload as unknown as ShiftFormValues,
        );
      } else {
        const createPayload: ShiftPayload = {
          ...payload,
          created_by: userCode,
        };

        await shiftService.createShift(
          createPayload as unknown as ShiftFormValues,
        );
      }

      await loadShifts();
      closeModal();
    } catch (error) {
      showAlert(error instanceof Error ? error.message : "บันทึกกะงานไม่สำเร็จ");
    }
  };

  const handleSoftDelete = async (shiftId: number) => {
    const confirmed = await askConfirm("ยืนยันการลบกะงานนี้หรือไม่", { title: "ลบกะงาน", tone: "danger", confirmLabel: "ลบกะงาน" });
    if (!confirmed) return;

    try {
      const userCode = getCurrentUserCode(currentUserCode);

      await shiftService.deleteShift(shiftId, userCode);
      await loadShifts();
    } catch (error) {
      showAlert(error instanceof Error ? error.message : "ลบข้อมูลไม่สำเร็จ");
    }
  };

  const handleView = (shift: ShiftItem) => {
    showAlert(
      [
        `Shift ID: ${shift.shift_id}`,
        `รหัสกะ: ${shift.shift_code}`,
        `ชื่อกะ: ${shift.shift_name}`,
        `เวลา: ${shift.start_time} - ${shift.end_time}`,
        `ข้ามวัน: ${shift.crosses_midnight ? "ใช่" : "ไม่ใช่"}`,
        `เวลางานรวม: ${formatDurationThai(shift.work_minutes)}`,
        `OT: ${shift.overtime_mode === "FIXED" ? `${shift.overtime_start_time} - ${shift.overtime_end_time}` : shift.overtime_mode === "ADDITIONAL" ? "หลังเลิกกะตามเวลาออกจริง" : "ไม่มี"}`,
        `สถานะ: ${getStatusLabel(shift)}`,
        `วันที่เริ่มใช้: ${formatThaiDate(shift.effective_from)}`,
        `วันที่สิ้นสุด: ${formatThaiDate(shift.effective_to)}`,
      ].join("\n"),
      { title: "รายละเอียดกะงาน", tone: "info", confirmLabel: "ปิด" },
    );
  };

  const handleRefresh = async () => {
    const defaultStatusFilter: StatusFilter = "all";
    const defaultShowDeleted = false;

    setSearchDraft("");
    setSearch("");
    setPage(1);
    setStatusFilter(defaultStatusFilter);
    setShowDeleted(defaultShowDeleted);

    await loadShifts({
      statusFilter: defaultStatusFilter,
      showDeleted: defaultShowDeleted,
    });
  };

  return (
    <div className={styles.page}>
      <Header empCode={currentUserCode} displayName={displayName} centerUserCard />
      <div className={styles.headerRow}>
        <div className={styles.titleWrap}>
          <h1 className={styles.title}>จัดการข้อมูลกะงาน</h1>
          <p className={styles.subtitle}>ใช้เพิ่ม แก้ไข และจัดการกะงานพนักงาน</p>
        </div>

        <div className={styles.actions}>
          <button className={styles.primaryButton} onClick={openCreateModal}>
            <Plus className={styles.buttonIcon} size={18} aria-hidden="true" focusable="false" />
            เพิ่มกะงาน
          </button>

          <button
            className={styles.secondaryButton}
            onClick={() => void handleRefresh()}
          >
            รีเฟรช
          </button>
        </div>
      </div>

      <div className={styles.toolbar}>
          <div className={styles.toolbarLeft}>
            <form className={styles.searchWrap} onSubmit={(event) => { event.preventDefault(); setSearch(searchDraft.trim()); setPage(1); }}>
              <input
                className={styles.searchInput}
                type="search"
                placeholder="ค้นหารหัสหรือชื่อกะงาน..."
                aria-label="ค้นหารหัสหรือชื่อกะงาน"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
              />
              {searchDraft && <button className={styles.clearSearch} type="button" onClick={() => { setSearchDraft(""); setSearch(""); setPage(1); }} aria-label="ล้างการค้นหา">
                <X size={18} aria-hidden="true" />
              </button>}
              <button className={styles.submitSearch} type="submit" aria-label="ค้นหา"><Search size={20} aria-hidden="true" /><span>ค้นหา</span></button>
            </form>

            <div className={styles.statusFilters} role="group" aria-label="กรองสถานะกะงาน">
              {(["all", "active", "inactive"] as const).map((status) => (
                <button key={status} type="button" className={statusFilter === status ? styles.selectedFilter : ""}
                  onClick={() => { setStatusFilter(status); setPage(1); }}>
                  {status === "all" ? "ทั้งหมด" : status === "active" ? "ใช้งาน" : "ไม่ใช้งาน"}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.toggleWrap}>
            <span className={styles.toggleText}>แสดงรายการที่ลบแล้ว</span>
            <label className={styles.switch}>
              <input
                className={styles.switchInput}
                type="checkbox"
                checked={showDeleted}
                onChange={(e) => { setShowDeleted(e.target.checked); setPage(1); }}
              />
              <span className={styles.switchSlider} />
            </label>
          </div>
        </div>

      <div className={styles.listCard}>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Shift ID</th>
                <th>รหัสกะ</th>
                <th>ชื่อกะ</th>
                <th>เวลาเข้างาน–ออกงาน</th>
                <th>ข้ามวัน</th>
                <th>เวลางานรวม</th>
                <th>สถานะ</th>
                <th>วันที่เริ่มใช้</th>
                <th>วันที่สิ้นสุด</th>
                <th>จัดการ</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td className={styles.emptyCell} colSpan={10}>
                    กำลังโหลดข้อมูลกะงาน...
                  </td>
                </tr>
              ) : pageError ? (
                <tr>
                  <td className={styles.emptyCell} colSpan={10}>
                    {pageError}
                  </td>
                </tr>
              ) : filteredShifts.length === 0 ? (
                <tr>
                  <td className={styles.emptyCell} colSpan={10}>
                    ไม่พบข้อมูลกะงาน
                  </td>
                </tr>
              ) : (
                visibleShifts.map((item) => (
                  <tr key={item.shift_id}>
                    <td>{item.shift_id}</td>
                    <td>{item.shift_code}</td>
                    <td>{item.shift_name}</td>
                    <td>
                      {item.start_time} - {item.end_time}
                    </td>
                    <td>
                      <span
                        className={`${styles.crossBadge} ${
                          item.crosses_midnight
                            ? styles.crossYes
                            : styles.crossNo
                        }`}
                      >
                        {item.crosses_midnight ? "ข้ามวัน" : "ปกติ"}
                      </span>
                    </td>
                    <td>{formatDurationThai(item.work_minutes)}</td>
                    <td>
                      <span
                        className={`${styles.statusChip} ${
                          getStatusClass(item) === "active"
                            ? styles.statusActive
                            : getStatusClass(item) === "inactive"
                              ? styles.statusInactive
                              : styles.statusDeleted
                        }`}
                      >
                        {getStatusLabel(item)}
                      </span>
                    </td>
                    <td>{formatThaiDate(item.effective_from)}</td>
                    <td>{formatThaiDate(item.effective_to)}</td>
                    <td>
                      <RowActionsMenu label={`กะงาน ${item.shift_name}`}>
                        <button type="button" onClick={() => handleView(item)}>ดูรายละเอียด</button>
                        <button type="button" onClick={() => openEditModal(item)} disabled={isMarkedDeleted(item)}>แก้ไข</button>
                        <button type="button" onClick={() => void handleSoftDelete(item.shift_id)} disabled={isMarkedDeleted(item)}>ลบ</button>
                      </RowActionsMenu>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className={styles.paginationWrap}>
        <TablePagination page={currentPage} pageSize={pageSize} total={filteredShifts.length} onPageChange={setPage} onPageSizeChange={size => { setPageSize(size); setPage(1); }} />
      </div>
      <button className={styles.backHome} type="button" onClick={onBack}>กลับหน้าหลัก</button>

      <ShiftFormModal
        isOpen={isModalOpen}
        mode={editingShift ? "edit" : "create"}
        initialValues={editingShift ?? undefined}
        onClose={closeModal}
        onSubmit={(values) => void handleSubmitShift(values)}
      />
    </div>
  );
}
