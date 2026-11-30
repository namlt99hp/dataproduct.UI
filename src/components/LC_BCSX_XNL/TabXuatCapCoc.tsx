import { useEffect, useMemo, useState } from "react";
import { Button, Card, DatePicker, Dropdown, Empty, Form, Input, InputNumber, Modal, Select, Space, Table, Tag, Tooltip, Typography, message } from "antd";
import type { MenuProps } from "antd";
import { EyeInvisibleOutlined, EyeOutlined, ReloadOutlined } from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import { LcXuatCapApi } from "../../services/LcXuatCapApi";
import { LcXuatCapDanhMucApi } from "../../services/LcXuatCapDanhMucApi";
import { LcSanLuongCocApi, type LcCumSanXuat } from "../../services/LcSanLuongCocApi";
import {
  CHE_DO_SAN_LUONG_OPTIONS,
  NHOM_BAO_CAO_OPTIONS,
  type LcXuatCapCumOption,
  type LcXuatCapLoaiOption,
  type LcXuatCapDanhMucCum,
  type LcXuatCapDanhMucChiTiet,
  type LcXuatCapNhomTongHop,
} from "../../models/LcXuatCapDanhMucModel";
import { CheDoSanLuongEnum } from "../../models/LcDanhMucModel";
import { thanhPhamToScope, type ThanhPham } from "./lcTabsConfig";
import { NumberCell, TextCell } from "./LcExcelGridCells";
import { round3 } from "./lcExcelFormat";

/**
 * Vùng "Xuất / Cấp cốc" (tab `xuatCapCoc`) — TP1 "C. Cốc xuất đi" / TP2 "3. Cấp cốc", xem
 * .claude/LuyenCoc/PhanTich_TabCapCoc.md §9-§11. Layout (Cụm/NoiNhan/ChiTietLo/LoaiCoc) là CỐ
 * ĐỊNH theo Scope, quản lý qua trang /lc-xuatcapdanhmuc — FE KHÔNG cho thêm/xoá dòng ở đây, chỉ
 * nhập giá trị/gán nguồn.
 *
 * SỬA 2026-10-26 (2 thay đổi lớn, xem §10/§11):
 * 1. "Cụm" là tầng THẬT trong Excel (Cụm 1,2,3,4/5 cho TP1, Cụm 6-7 cho TP2) — render ngoài cùng
 *    theo Cụm → Loại cốc → Nơi nhận (kèm caption Tên cân) → Chi tiết, KHÔNG còn nhóm theo "Cân"
 *    (TenCan) như trước — 1 Cân có thể xuất hiện ở NHIỀU Cụm khác nhau nên nhóm theo Cân là sai.
 * 2. KHÔNG còn Initializer sinh sẵn slot lúc tạo phiếu — BE trả FULL layout (ghép danh mục + dữ
 *    liệu đã có), slot chưa ai nhập/gán có `id=0` (ảo). Khoá để Lưu/Gán là `idDanhMucChiTiet`
 *    (ổn định), KHÔNG dùng `id` (có thể trùng 0 giữa nhiều slot ảo).
 *
 * SỬA 2026-10-27: bảng hiển thị CHỈ render các slot ĐÃ CÓ DỮ LIỆU THẬT (`id>0` — đã gán nguồn
 * hoặc đã lưu tay) hoặc đã bấm "+ Thêm dòng" để nhập tay — KHÔNG còn hiện toàn bộ ~95 dòng rỗng
 * của layout (quá rối mắt). rowSpan merge cột Loại cốc/Nơi nhận/Trong ca-Lũy kế, đúng kiểu merge
 * cell của template Excel gốc (xem `activeRows`).
 *
 * SỬA 2026-11-02: Cụm tách RA KHỎI bảng, render thành 1 Card/section riêng PHÍA TRÊN mỗi bảng con
 * (khớp đúng layout Excel thật — "C1. Cụm 1,2,3,4"/"C.2 Cụm 5" (TP1), "1. Cụm 6-7" (TP2) là dòng
 * merge A:R/A:W NẰM TRÊN bảng dữ liệu, không phải 1 cột lặp lại trong bảng). Gom `activeRows`
 * (đã sort theo ThuTu, cùng Cụm luôn liền kề — xem phân tích NhomTongHop) thành từng khối liên
 * tiếp theo `idCum` (xem `cumGroups`); cột "Cụm" KHÔNG còn trong `columns` của bảng con.
 *
 * SỬA 2026-11-02 (tiếp — bỏ decision 2026-10-27): hiện LẠI TOÀN BỘ layout (mọi Nơi nhận×Chi tiết
 * của Scope, kể cả slot ảo `id===0` chưa ai gán/nhập) — KHÔNG còn ẩn chờ gán xong mới hiện, vì cần
 * theo dõi Lũy kế liên tục theo từng ca cho MỌI nhóm, không chỉ nhóm đã có dữ liệu. BE
 * (`LC_XuatCapRepository.GetByPhieuAsync`) đã bổ sung: nhóm chưa có dòng nào trong phiếu vẫn trả
 * Lũy kế KẾ THỪA từ ca/phiếu liền trước (Trong ca để `null` vì đúng là chưa có số của ca này). Bỏ
 * hẳn `manualPicks`/"+ Thêm dòng" (dư thừa — mọi Chi tiết đã luôn hiện sẵn để nhập tay).
 *
 * KHÔNG auto-map nguồn BBGN vào ô — panel tự liệt kê các dòng "chấm chuyến"
 * (Tbl_ChiTiet_BienBanGiaoNhan) trong ngày/ca/kíp ngay khi đủ điều kiện (Thành phẩm/Ngày/Ca, xem
 * SỬA 2026-11-14 cuối file — nút "Làm mới" vẫn còn để tải lại tay, có thêm nút Ẩn/Hiện panel), rồi
 * chọn Cụm (bắt buộc — không suy được từ BBGN) + Phòng ban/Loại nhận (gợi ý sẵn, có thể đổi) + Chi
 * tiết rồi "Gán". Gán/bỏ gán ghi DB NGAY (không đợi "Lưu phiếu") vì cần kiểm tra trùng lặp và tính
 * lại Trong ca/Lũy kế.
 *
 * SỬA 2026-11-02 (tiếp — preview Quy khô/Trong ca): trước đây gõ KL ẩm/Độ ẩm xong KHÔNG thấy Quy
 * khô/Trong ca đổi số ngay — 2 cột này chỉ được BE tính lại (`RecomputeDerivedAsync`) lúc bấm "Lưu
 * & tính lại"/Gán. Nay `activeRows` tính thêm `klQuyKhoPreview` (công thức `computeKlQuyKhoPreview`
 * — KHỚP HỆT `ComputeKlQuyKho` ở BE) và `trongCaPreview` (SUM theo NhomTongHop, khớp
 * `RecomputeDerivedAsync`) ngay ở FE từ `s.khoiLuongAm`/`s.doAm` hiện tại — nhảy số ngay khi blur ô
 * nhập (KHÔNG cần đợi gọi API). CHỈ preview 2 cột này — Lũy kế KHÔNG preview vì công thức thật cần
 * dữ liệu liên-ca từ BE (kế thừa ca trước + mốc reset ngày 1/ca 1), vẫn hiển thị `s.luyKe` nguyên
 * như BE trả, chỉ cập nhật đúng sau khi "Lưu & tính lại"/Gán.
 *
 * SỬA 2026-11-02 (tiếp — bỏ AntD Table/InputNumber cho LƯỚI dữ liệu, theo yêu cầu người dùng "trải
 * ra quá, nhập bị đơ"): bảng Cụm→Loại cốc→Nơi nhận→Chi tiết giờ render bằng `<table>`/`<input>`
 * HTML thường + Tailwind (đã có sẵn trong project, xem tailwind.config.js) thay vì AntD `Table`/
 * `InputNumber` — cho layout sát Excel hơn (border/padding tự quyết, không bị AntD cộng thêm
 * spacing). Vẫn giữ AntD cho Select/DatePicker/Button/Card/Table ở panel "Nguồn BBGN" phía trên
 * (không phải nơi gây đơ — không có ô nhập liệu theo từng keystroke).
 *
 * Nguyên nhân thật của độ "đơ" khi nhập KHÔNG phải do AntD mà do kiến trúc state: mỗi keystroke cũ
 * gọi `updateSlotField` → `onChange(slots.map(...))` NGAY, bắn ngược lên cha → re-render lại TOÀN
 * BỘ bảng (nhiều dòng/nhiều Cụm). Nay `NumberCell`/`TextCell` (định nghĩa ở module-level, KHÔNG
 * lồng trong component — nếu lồng sẽ bị định nghĩa lại mỗi render, làm input mất focus) giữ state
 * cục bộ bằng `useState`, CHỈ gọi `onCommit` (→ `updateSlotField`) khi blur — gõ nhanh không còn
 * làm re-render cả bảng mỗi ký tự.
 *
 * SỬA 2026-11-14: panel "Nguồn BBGN" tự gọi `handleLamMoiNguon` ngay khi đủ Thành phẩm/Ngày/Ca
 * (không cần bấm "Làm mới" lần đầu nữa), và thêm nút Ẩn/Hiện (`showNguon`) ở góc panel vì bảng
 * chấm chuyến có thể dài, muốn gọn lại sau khi đã gán xong.
 */

export interface XuatCapNguon {
  id: number;
  idBbgn: number;
  idCtBbgn: number;
  khoiLuongGan: number | null;
  doAmGan: number | null;
}

export interface XuatCapSlot {
  id: number; // 0 = slot ẢO (chưa ai nhập/gán gì cho phiếu này)
  idDanhMucChiTiet: number; // khoá slot ổn định — dùng để Lưu/Gán
  thuTu: number;
  tenCan: string;
  noiNhan: string;
  chiTietLo: string | null;
  loaiCoc: string;
  nhomTongHop: string;
  nhomBaoCao: string;
  nhomBaoCaoTrongCa: number | null;
  nhomBaoCaoLuyKe: number | null;
  idPhongBan: number | null;
  tenPhongBan: string | null;
  idDanhMucCum: number | null;
  idCum: number | null;
  maCum: string | null;
  tenCum: string | null;
  idLoaiCoc: number | null;
  idLoaiNhan: number | null;
  tenLoaiNhan: string | null;
  khoiLuongAm: number | null;
  doAm: number | null;
  tyKhoi: number | null;
  klQuyKho: number | null;
  trongCa: number | null;
  luyKe: number | null;
  ghiChu: string | null;
  nguon: XuatCapNguon[];
}

export interface XuatCapNguonBbgn {
  idBbgn: number;
  idCtBbgn: number;
  soPhieu: string | null;
  ngay: string | null;
  ca: string | null;
  kip: string | null;
  idXuongBn: number | null;
  idPhongBanBn: number | null;
  tenXuongBn: string | null;
  tenPhongBanBn: string | null;
  idVatTu: number | null;
  tenVatTu: string | null;
  maLo: string | null;
  khoiLuongBg: number | null;
  doAmW: number | null;
  klQuyKhoBg: number | null;
  idTrangThaiBbgn: number | null;
  ghiChu: string | null;
}

interface TabXuatCapCocProps {
  editable: boolean;
  thanhPham: ThanhPham | null | undefined;
  idPhieu: string | undefined;
  ngaySX?: string | null;
  /** Ca của phiếu (1 = ngày, 2 = đêm) — cùng quy ước với Tbl_BienBanGiaoNhan.Ca, dùng làm mặc định
   *  cho bộ lọc Nguồn BBGN, người dùng không cần nhập lại. */
  caPhieu?: number | null;
  slots: XuatCapSlot[];
  onChange: (slots: XuatCapSlot[]) => void;
}

const CA_LABELS: Record<number, string> = { 1: "Ca ngày", 2: "Ca đêm" };

const slotLabel = (s: XuatCapSlot) => `${s.noiNhan}${s.chiTietLo ? " – " + s.chiTietLo : ""} (${s.tenCan})`;

// So sánh số liệu BBGN hiện tại (sau "Làm mới") với số liệu đã chụp lúc gán (KhoiLuongGan/
// DoAmGan) — null khác có giá trị cũng tính là đã đổi.
const ganSoLieuDaDoi = (a: number | null, b: number | null): boolean => {
  if (a == null && b == null) return false;
  if (a == null || b == null) return true;
  return Math.abs(a - b) > 0.0005;
};

const getErrMsg = (err: unknown, fallback: string): string =>
  (typeof err === "object" && err != null && "message" in err && typeof (err as { message?: unknown }).message === "string"
    ? (err as { message: string }).message
    : fallback);

// F16 "Quy khô" = KL ẩm - KL ẩm × Độ ẩm/100 — KHỚP HỆT `ComputeKlQuyKho` ở
// LC_XuatCapRepository.cs (BE) để preview FE không bao giờ lệch số với giá trị BE trả về sau khi
// "Lưu & tính lại"/Gán (xem SỬA 2026-11-02 cuối file).
const computeKlQuyKhoPreview = (khoiLuongAm: number | null, doAm: number | null): number | null => {
  if (khoiLuongAm == null || doAm == null) return null;
  return round3(khoiLuongAm - (khoiLuongAm * doAm) / 100);
};

const TabXuatCapCoc = ({ editable, thanhPham, idPhieu, ngaySX, caPhieu, slots, onChange }: TabXuatCapCocProps) => {
  const scope = thanhPhamToScope(thanhPham);
  const [ngay, setNgay] = useState<Dayjs | null>(ngaySX ? dayjs(ngaySX) : null);
  useEffect(() => {
    if (ngaySX) setNgay((prev) => prev ?? dayjs(ngaySX));
  }, [ngaySX]);
  const [nguonBbgn, setNguonBbgn] = useState<XuatCapNguonBbgn[]>([]);
  const [loadingNguon, setLoadingNguon] = useState(false);
  const [showNguon, setShowNguon] = useState(true);
  const [savingTab, setSavingTab] = useState(false);
  const [ganKey, setGanKey] = useState<number | null>(null);
  const [layoutBusy, setLayoutBusy] = useState(false);
  const [themConForNoiNhan, setThemConForNoiNhan] = useState<number | null>(null);
  const [themConAvailable, setThemConAvailable] = useState<LcXuatCapDanhMucChiTiet[]>([]);
  const [themConLoadingList, setThemConLoadingList] = useState(false);
  const [themConShowCreateForm, setThemConShowCreateForm] = useState(false);
  const [themConForm] = Form.useForm();

  // "Thêm Nơi nhận" (right-click ô Loại cốc) — form đầy đủ như trang quản lý /lc-xuatcapdanhmuc,
  // khoá sẵn Cụm + Loại cốc theo đúng khối đang right-click.
  const [themNoiNhanCtx, setThemNoiNhanCtx] = useState<{ idCum: number; maCum: string; tenCum: string; idLoaiCoc: number; tenLoaiCoc: string } | null>(null);
  const [themNoiNhanAvailable, setThemNoiNhanAvailable] = useState<LcXuatCapDanhMucCum[]>([]);
  const [themNoiNhanLoadingList, setThemNoiNhanLoadingList] = useState(false);
  const [themNoiNhanShowCreateForm, setThemNoiNhanShowCreateForm] = useState(false);
  const [themNoiNhanForm] = Form.useForm();
  const [nhomTongHopOptions, setNhomTongHopOptions] = useState<LcXuatCapNhomTongHop[]>([]);
  const [cumSanXuatOptions, setCumSanXuatOptions] = useState<LcCumSanXuat[]>([]);
  const themNoiNhanCheDoSanLuong = Form.useWatch("cheDoSanLuong", themNoiNhanForm);

  const [cumOptions, setCumOptions] = useState<LcXuatCapCumOption[]>([]);
  const [phongBanOptions, setPhongBanOptions] = useState<{ value: number; label: string }[]>([]);
  const [loaiNhanOptions, setLoaiNhanOptions] = useState<LcXuatCapLoaiOption[]>([]);

  const [pickCumByCtBbgn, setPickCumByCtBbgn] = useState<Record<number, number>>({});
  const [pickPhongBanByCtBbgn, setPickPhongBanByCtBbgn] = useState<Record<number, number>>({});
  const [pickLoaiNhanByCtBbgn, setPickLoaiNhanByCtBbgn] = useState<Record<number, number>>({});
  const [pickChiTietByCtBbgn, setPickChiTietByCtBbgn] = useState<Record<number, number>>({});

  useEffect(() => {
    if (!scope) return;
    LcXuatCapDanhMucApi.getCumOptions(scope)
      .then(setCumOptions)
      .catch((err) => console.error("Không thể tải danh sách Cụm:", err));
    LcXuatCapDanhMucApi.getPhongBanOptions()
      .then((opts) => setPhongBanOptions(opts.map((p) => ({ value: p.idPhongBan, label: p.tenNgan || p.tenPhongBan || `#${p.idPhongBan}` }))))
      .catch((err) => console.error("Không thể tải danh sách Phòng ban:", err));
    LcXuatCapDanhMucApi.getLoaiNhanOptions()
      .then(setLoaiNhanOptions)
      .catch((err) => console.error("Không thể tải danh sách Loại nhận:", err));
    LcXuatCapDanhMucApi.getNhomTongHopOptions(scope)
      .then(setNhomTongHopOptions)
      .catch((err) => console.error("Không thể tải danh sách Nhóm chi tiết:", err));
    LcSanLuongCocApi.getCumSanXuat(scope)
      .then(setCumSanXuatOptions)
      .catch((err) => console.error("Không thể tải danh sách Cụm sản xuất:", err));
  }, [scope]);

  const cumSelectOptions = useMemo(() => cumOptions.map((c) => ({ value: c.id, label: `${c.ten} (${c.ma})` })), [cumOptions]);
  const loaiNhanSelectOptions = useMemo(() => loaiNhanOptions.map((l) => ({ value: l.id, label: l.ten })), [loaiNhanOptions]);
  const nhomTongHopSelectOptions = useMemo(() => nhomTongHopOptions.map((n) => ({ value: n.ma, label: `${n.ten} (${n.ma})` })), [nhomTongHopOptions]);
  const cumSanXuatSelectOptions = useMemo(() => cumSanXuatOptions.map((c) => ({ value: c.id, label: c.ten })), [cumSanXuatOptions]);

  const assignedCtBbgnIds = useMemo(() => new Set(slots.flatMap((s) => s.nguon.map((n) => n.idCtBbgn))), [slots]);

  // CHỈ hiển thị Phòng ban thực tế có trong nguồn BBGN vừa tải (handleLamMoiNguon), không phải
  // toàn bộ danh mục Phòng ban (phongBanOptions) — tránh dư thừa lựa chọn không khớp dữ liệu.
  const phongBanOptionsFromNguon = useMemo(() => {
    const map = new Map<number, string>();
    nguonBbgn.forEach((r) => {
      if (r.idPhongBanBn != null) map.set(r.idPhongBanBn, r.tenPhongBanBn || `#${r.idPhongBanBn}`);
    });
    return Array.from(map, ([value, label]) => ({ value, label }));
  }, [nguonBbgn]);

  // Bảng hiển thị TOÀN BỘ layout (mọi Nơi nhận×Chi tiết của Scope, kể cả slot ảo `id===0` chưa ai
  // nhập/gán) để theo dõi Lũy kế liên tục theo ca (xem SỬA 2026-11-02 tiếp, đầu file — BE đã trả
  // Lũy kế kế thừa cho nhóm chưa có dữ liệu). `slots` đã được BE sắp đúng thứ tự Cụm→Loại cốc→Nơi
  // nhận→Chi tiết (ThuTu danh mục) nên giữ nguyên thứ tự này — tính luôn rowSpan để RENDER MERGE
  // CELL giống template Excel (cột A "Loại cốc" merge dọc cả khối, cột B "Nơi nhận" merge theo
  // nhóm, cột Trong ca/Lũy kế merge theo NhomTongHop — xem PhanTich_TabCapCoc.md §10/§11).
  const activeRows = useMemo(() => {
    const withSpan = slots.map((s) => ({
      ...s,
      loaiCocSpan: 0,
      noiNhanSpan: 0,
      nhomSpan: 0,
      klQuyKhoPreview: computeKlQuyKhoPreview(s.khoiLuongAm, s.doAm),
      trongCaPreview: null as number | null,
    }));

    for (let i = 0; i < withSpan.length; i++) {
      const cur = withSpan[i];
      const prev = i > 0 ? withSpan[i - 1] : null;

      // Cụm không còn là cột/span hiển thị (xem cumGroups) nhưng ranh giới Cụm vẫn phải mở span
      // mới cho Loại cốc — không được gộp 2 Cụm khác nhau vào cùng 1 ô Loại cốc.
      const newCum = !prev || prev.idCum !== cur.idCum;
      const newLoaiCoc = newCum || prev!.loaiCoc !== cur.loaiCoc;
      const newNoiNhan = newLoaiCoc || prev!.idDanhMucCum !== cur.idDanhMucCum;
      const newNhom = !prev || prev.nhomTongHop !== cur.nhomTongHop;

      if (newLoaiCoc) {
        let span = 1;
        while (i + span < withSpan.length && withSpan[i + span].idCum === cur.idCum && withSpan[i + span].loaiCoc === cur.loaiCoc) span++;
        cur.loaiCocSpan = span;
      }
      if (newNoiNhan) {
        let span = 1;
        while (
          i + span < withSpan.length &&
          withSpan[i + span].idCum === cur.idCum &&
          withSpan[i + span].loaiCoc === cur.loaiCoc &&
          withSpan[i + span].idDanhMucCum === cur.idDanhMucCum
        )
          span++;
        cur.noiNhanSpan = span;
      }
      if (newNhom) {
        let span = 1;
        while (i + span < withSpan.length && withSpan[i + span].nhomTongHop === cur.nhomTongHop) span++;
        cur.nhomSpan = span;

        // Preview "Trong ca" = SUM Quy khô (preview) của cả nhóm NhomTongHop — KHỚP logic
        // RecomputeDerivedAsync ở BE (SUM nếu có ít nhất 1 dòng có KLQuyKho, ngược lại null). Tính
        // NGAY ở FE để cột nhảy số liền khi blur, không cần đợi "Lưu & tính lại"/Gán (số thật vẫn
        // do BE trả về sau khi gọi API — xem SỬA 2026-11-02 cuối file).
        const block = withSpan.slice(i, i + span);
        const anyData = block.some((r) => r.klQuyKhoPreview != null);
        const sum = anyData ? round3(block.reduce((acc, r) => acc + (r.klQuyKhoPreview ?? 0), 0)) : null;
        for (const r of block) r.trongCaPreview = sum;
      }
    }
    return withSpan;
  }, [slots]);
  type MergedRow = (typeof activeRows)[number];

  // Cụm tách RA KHỎI bảng, render thành 1 Card/section riêng PHÍA TRÊN mỗi bảng con — đúng layout
  // Excel thật (xem comment đầu file). activeRows đã sort theo ThuTu nên các dòng cùng Cụm luôn
  // liền kề nhau — chỉ cần gom thành từng khối liên tiếp theo idCum, KHÔNG cần group-by rồi sort lại.
  const cumGroups = useMemo(() => {
    const groups: { idCum: number | null; maCum: string | null; tenCum: string | null; rows: MergedRow[] }[] = [];
    for (const r of activeRows) {
      const last = groups[groups.length - 1];
      if (last && last.idCum === r.idCum) last.rows.push(r);
      else groups.push({ idCum: r.idCum, maCum: r.maCum, tenCum: r.tenCum, rows: [r] });
    }
    return groups;
  }, [activeRows]);

  // TP1 Excel has derived summary rows for 10-80mm in M296:M299 and M348:M351.
  // Keep these as a view over detail slots: they are not persisted as independent data,
  // and therefore must never be included again in the production calculation.
  const summaryForCum = (rows: MergedRow[], maCum: string | null) => {
    if (scope !== 1 || (maCum !== "1234" && maCum !== "5")) return null;
    const defs = maCum === "1234"
      ? [{ key: "NMLG1", label: "Cấp cho NMLG1" }, { key: "KHO", label: "Cốc nhập kho cốc CDQ + cốc tháp dập" }, { key: "NMLG2", label: "Cấp cho NMLG2" }, { key: "XUAT_BAN", label: "Xuất bán" }]
      : [{ key: "NMLG1", label: "Cấp cho NMLG1" }, { key: "KHO", label: "Xả bãi" }, { key: "NMLG2", label: "Cấp cho NMLG2" }, { key: "XUAT_BAN", label: "Xuất bán" }];
    const details = rows.filter((r) => r.loaiCoc === "10-80mm");
    const totals = defs.map((def) => {
      const match = details.find((r) => r.nhomBaoCao === def.key);
      return { key: def.key, label: def.label, trongCa: match?.nhomBaoCaoTrongCa ?? 0, luyKe: match?.nhomBaoCaoLuyKe ?? 0 };
    });
    return [...totals, {
      key: "TONG_XUAT_CAP",
      label: "Tổng xuất/cấp trong ca (đưa vào Sản lượng cốc)",
      trongCa: round3(totals.reduce((sum, row) => sum + row.trongCa, 0)),
      luyKe: round3(totals.reduce((sum, row) => sum + row.luyKe, 0)),
    }];
  };

  // Options "Chi tiết" cuối cùng cho panel Gán — lọc theo Cụm (bắt buộc) + Phòng ban/Loại nhận
  // (GỢI Ý MỀM: chỉ áp dụng nếu gợi ý đó thực sự khớp ít nhất 1 Chi tiết trong Cụm đã chọn, nếu
  // không thì TỰ BỎ QUA bộ lọc đó — tránh rỗng hết lựa chọn vì phần lớn Nơi nhận hiện CHƯA được
  // gán ID_PhongBan trong danh mục, xem PhanTich_TabCapCoc.md §9.7/§11.3: chỉ LG1-*/LG2-* có sẵn
  // 87/88, các Nơi nhận khác (NM.HRC1, NM.NL, Xuất bán, TKVV...) còn NULL cho tới khi khai báo tay
  // ở trang /lc-xuatcapdanhmuc).
  const chiTietOptionsFor = (idCum: number | undefined, idPhongBan: number | undefined, idLoaiNhan: number | undefined) => {
    if (idCum == null) return [];
    const byCum = slots.filter((s) => s.idCum === idCum);

    const phongBanApplicable = idPhongBan != null && byCum.some((s) => s.idPhongBan === idPhongBan);
    const byPhongBan = phongBanApplicable ? byCum.filter((s) => s.idPhongBan === idPhongBan) : byCum;

    const loaiNhanApplicable = idLoaiNhan != null && byPhongBan.some((s) => s.idLoaiNhan === idLoaiNhan);
    const final = loaiNhanApplicable ? byPhongBan.filter((s) => s.idLoaiNhan === idLoaiNhan) : byPhongBan;

    return final.map((s) => ({ value: s.idDanhMucChiTiet, label: `${s.noiNhan}${s.chiTietLo ? " – " + s.chiTietLo : ""}` }));
  };

  const updateSlotField = (idDanhMucChiTiet: number, patch: Partial<XuatCapSlot>) => {
    onChange(slots.map((s) => (s.idDanhMucChiTiet === idDanhMucChiTiet ? { ...s, ...patch } : s)));
  };

  const handleLamMoiNguon = async () => {
    if (!scope) {
      message.warning("Vui lòng chọn Thành phẩm (TP1/TP2) ở phần đầu phiếu trước.");
      return;
    }
    if (!ngay) {
      message.warning("Vui lòng chọn Ngày.");
      return;
    }
    if (!caPhieu) {
      message.warning("Phiếu chưa chọn Ca — vui lòng chọn Ca ở phần đầu phiếu trước.");
      return;
    }
    setLoadingNguon(true);
    try {
      const res = await LcXuatCapApi.getNguonBbgn(ngay.format("YYYY-MM-DD"), String(caPhieu), scope);
      setNguonBbgn(res);
    } catch (err) {
      console.error("Không thể tải danh sách chấm chuyến BBGN:", err);
      message.error("Không thể tải danh sách chấm chuyến BBGN.");
    } finally {
      setLoadingNguon(false);
    }
  };

  // Tự tải danh sách chấm chuyến ngay khi đủ điều kiện (Thành phẩm/Ngày/Ca), không chờ người dùng
  // bấm "Làm mới" nữa — nút "Làm mới" vẫn giữ để tải lại tay khi đổi Ngày/Ca sau đó.
  useEffect(() => {
    if (!scope || !ngay || !caPhieu) return; 
    handleLamMoiNguon();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, ngay?.format("YYYY-MM-DD"), caPhieu]);

  const handleGan = async (row: XuatCapNguonBbgn) => {
    const idDanhMucChiTiet = pickChiTietByCtBbgn[row.idCtBbgn];
    if (!idPhieu || !idDanhMucChiTiet) return;
    setGanKey(row.idCtBbgn);
    try {
      await LcXuatCapApi.gan({
        idPhieu,
        idDanhMucChiTiet,
        idBbgn: row.idBbgn,
        idCtBbgn: row.idCtBbgn,
        khoiLuongGan: row.khoiLuongBg,
        doAmGan: row.doAmW,
      });
      const fresh = await LcXuatCapApi.getByPhieu(idPhieu);
      onChange(fresh);
      message.success("Đã gán chấm chuyến vào ô.");
    } catch (err: unknown) {
      console.error("Gán nguồn thất bại:", err);
      message.error(getErrMsg(err, "Không thể gán chấm chuyến này."));
    } finally {
      setGanKey(null);
    }
  };

  const handleBoGan = async (nguon: XuatCapNguon) => {
    if (!idPhieu) return;
    setGanKey(nguon.idCtBbgn);
    try {
      await LcXuatCapApi.boGan(nguon.id);
      const fresh = await LcXuatCapApi.getByPhieu(idPhieu);
      onChange(fresh);
      message.success("Đã bỏ gán.");
    } catch (err: unknown) {
      console.error("Bỏ gán thất bại:", err);
      message.error(getErrMsg(err, "Không thể bỏ gán."));
    } finally {
      setGanKey(null);
    }
  };

  // "Đồng bộ" — cập nhật KhoiLuongGan/DoAmGan của dòng đã gán theo số liệu BBGN mới nhất (vừa
  // "Làm mới"), thay cho thao tác Bỏ gán rồi gán lại tay.
  const handleDongBoGan = async (nguon: XuatCapNguon, row: XuatCapNguonBbgn) => {
    if (!idPhieu) return;
    setGanKey(nguon.idCtBbgn);
    try {
      await LcXuatCapApi.dongBoGan(nguon.id, row.khoiLuongBg, row.doAmW);
      const fresh = await LcXuatCapApi.getByPhieu(idPhieu);
      onChange(fresh);
      message.success("Đã đồng bộ số liệu đã gán theo BBGN mới nhất.");
    } catch (err: unknown) {
      console.error("Đồng bộ nguồn đã gán thất bại:", err);
      message.error(getErrMsg(err, "Không thể đồng bộ."));
    } finally {
      setGanKey(null);
    }
  };

  const handleLuuTab = async () => {
    if (!idPhieu) {
      message.warning("Vui lòng lưu phiếu trước khi lưu dữ liệu Cấp cốc.");
      return;
    }
    setSavingTab(true);
    try {
      const body = slots.map((s) => ({
        idDanhMucChiTiet: s.idDanhMucChiTiet,
        khoiLuongAm: s.khoiLuongAm,
        doAm: s.doAm,
        tyKhoi: s.tyKhoi,
        ghiChu: s.ghiChu,
      }));
      const fresh = await LcXuatCapApi.save(idPhieu, body);
      onChange(fresh);
      message.success("Đã lưu và tính lại Khối lượng quy khô / Trong ca / Lũy kế.");
    } catch (err: unknown) {
      console.error("Lưu tab Cấp cốc thất bại:", err);
      message.error(getErrMsg(err, "Không thể lưu dữ liệu Cấp cốc."));
    } finally {
      setSavingTab(false);
    }
  };

  // Right-click "Xóa" (Chi tiết/Nơi nhận/Loại cốc) — chỉ sửa layout của RIÊNG phiếu hiện tại,
  // không ảnh hưởng phiếu khác; phiếu tạo SAU mới kế thừa layout đã rút gọn (xem BE
  // LC_XuatCapRepository.EnsurePhieuLayoutAsync). Chặn nếu ô đã có dữ liệu thật — BE trả lỗi,
  // hiện message.
  const runLayoutAction = async (action: () => Promise<XuatCapSlot[]>, successMsg: string) => {
    if (!idPhieu) return;
    setLayoutBusy(true);
    try {
      const fresh = await action();
      onChange(fresh);
      message.success(successMsg);
    } catch (err: unknown) {
      console.error("Sửa layout Cấp cốc thất bại:", err);
      message.error(getErrMsg(err, "Không thể sửa layout."));
    } finally {
      setLayoutBusy(false);
    }
  };

  const confirmRemove = (title: string, onOk: () => void) => {
    Modal.confirm({
      title,
      content: "Chỉ ẩn khỏi phiếu hiện tại — không ảnh hưởng các phiếu đã tạo trước đó.",
      okText: "Xóa",
      okButtonProps: { danger: true },
      cancelText: "Hủy",
      onOk,
    });
  };

  const handleRemoveChiTiet = (s: XuatCapSlot) =>
    confirmRemove(`Xóa "${s.chiTietLo ?? s.noiNhan}" khỏi phiếu này?`, () =>
      runLayoutAction(() => LcXuatCapApi.removeChiTietFromLayout(idPhieu!, s.idDanhMucChiTiet), "Đã xóa khỏi phiếu hiện tại.")
    );

  const handleRemoveNoiNhan = (s: XuatCapSlot) => {
    if (s.idDanhMucCum == null) return;
    confirmRemove(`Xóa cả Nơi nhận "${s.noiNhan}" (mọi Chi tiết con còn trống) khỏi phiếu này?`, () =>
      runLayoutAction(() => LcXuatCapApi.removeNoiNhanFromLayout(idPhieu!, s.idDanhMucCum!), "Đã xóa Nơi nhận khỏi phiếu hiện tại.")
    );
  };

  const handleRemoveLoaiCoc = (s: XuatCapSlot) => {
    if (s.idCum == null || s.idLoaiCoc == null) return;
    confirmRemove(`Xóa cả khối Loại cốc "${s.loaiCoc}" (mọi Nơi nhận còn trống) khỏi phiếu này?`, () =>
      runLayoutAction(() => LcXuatCapApi.removeLoaiCocFromLayout(idPhieu!, s.idCum!, s.idLoaiCoc!), "Đã xóa khối Loại cốc khỏi phiếu hiện tại.")
    );
  };

  // Mở modal "Thêm Chi tiết" cho 1 Nơi nhận — Nơi nhận có thể đã có N Chi tiết trong danh mục
  // nhưng phiếu hiện tại chỉ đang hiển thị 1 phần (vd đã right-click "Xóa" một số, hoặc layout
  // copy từ phiếu trước chưa có đủ) — liệt kê các Chi tiết ĐÃ CÓ trong danh mục nhưng CHƯA hiển
  // thị trên phiếu này để cho chọn thêm lại, bên cạnh tùy chọn tạo Chi tiết hoàn toàn mới.
  const openThemCon = async (idNoiNhan: number) => {
    themConForm.resetFields();
    setThemConForNoiNhan(idNoiNhan);
    setThemConAvailable([]);
    setThemConShowCreateForm(false);
    setThemConLoadingList(true);
    try {
      const allCum = await LcXuatCapDanhMucApi.searchCum(scope ?? undefined);
      const noiNhan = allCum.find((c) => c.id === idNoiNhan);
      const shownIds = new Set(slots.filter((s) => s.idDanhMucCum === idNoiNhan).map((s) => s.idDanhMucChiTiet));
      const available = (noiNhan?.chiTiet ?? []).filter((ct) => !shownIds.has(ct.id));
      setThemConAvailable(available);
      if (available.length === 0) setThemConShowCreateForm(true); // không còn gì để chọn — vào thẳng form tạo mới
    } catch (err) {
      console.error("Không thể tải danh sách Chi tiết có sẵn:", err);
    } finally {
      setThemConLoadingList(false);
    }
  };

  const handleAddExistingChiTiet = async (idDanhMucChiTiet: number) => {
    if (!idPhieu) return;
    setLayoutBusy(true);
    try {
      const fresh = await LcXuatCapApi.addChiTietToLayout(idPhieu, idDanhMucChiTiet);
      onChange(fresh);
      setThemConAvailable((prev) => prev.filter((c) => c.id !== idDanhMucChiTiet));
      message.success("Đã thêm vào phiếu hiện tại.");
    } catch (err: unknown) {
      console.error("Thêm Chi tiết có sẵn thất bại:", err);
      message.error(getErrMsg(err, "Không thể thêm."));
    } finally {
      setLayoutBusy(false);
    }
  };

  const handleSaveThemCon = async (values: { chiTietLo?: string; idLoaiNhan?: number }) => {
    if (!idPhieu || themConForNoiNhan == null) return;
    setLayoutBusy(true);
    try {
      const thuTu = slots.filter((s) => s.idDanhMucCum === themConForNoiNhan).length + themConAvailable.length + 1;
      const chiTiet = await LcXuatCapDanhMucApi.createChiTiet({
        idNoiNhan: themConForNoiNhan,
        thuTu,
        chiTietLo: values.chiTietLo || null,
        idLoaiNhan: values.idLoaiNhan ?? null,
      });
      const fresh = await LcXuatCapApi.addChiTietToLayout(idPhieu, chiTiet.id);
      onChange(fresh);
      message.success("Đã tạo Chi tiết mới và thêm vào phiếu hiện tại.");
      themConForm.resetFields();
    } catch (err: unknown) {
      console.error("Tạo Chi tiết mới thất bại:", err);
      message.error(getErrMsg(err, "Không thể tạo Chi tiết mới."));
    } finally {
      setLayoutBusy(false);
    }
  };

  // Mở modal "Thêm Nơi nhận" — form đầy đủ như trang quản lý /lc-xuatcapdanhmuc, khoá sẵn Cụm +
  // Loại cốc theo đúng khối đang right-click (đơn vị đang thêm vào nằm trong khối đó).
  const openThemNoiNhan = async (s: XuatCapSlot) => {
    if (s.idCum == null || s.idLoaiCoc == null) return;
    themNoiNhanForm.resetFields();
    themNoiNhanForm.setFieldsValue({ thuTu: 999, cheDoSanLuong: CheDoSanLuongEnum.CHUA_CAU_HINH, nhomBaoCao: "KHONG_TONG_HOP" });
    setThemNoiNhanCtx({ idCum: s.idCum, maCum: s.maCum ?? "", tenCum: s.tenCum ?? "", idLoaiCoc: s.idLoaiCoc, tenLoaiCoc: s.loaiCoc });
    setThemNoiNhanAvailable([]);
    setThemNoiNhanShowCreateForm(false);
    setThemNoiNhanLoadingList(true);
    try {
      const allCum = await LcXuatCapDanhMucApi.searchCum(scope ?? undefined);
      const shownNoiNhanIds = new Set(slots.map((sl) => sl.idDanhMucCum));
      const available = allCum.filter((c) => c.idCum === s.idCum && c.idLoaiCoc === s.idLoaiCoc && !shownNoiNhanIds.has(c.id));
      setThemNoiNhanAvailable(available);
      if (available.length === 0) setThemNoiNhanShowCreateForm(true); // không còn gì để chọn — vào thẳng form tạo mới
    } catch (err) {
      console.error("Không thể tải danh sách Nơi nhận có sẵn:", err);
    } finally {
      setThemNoiNhanLoadingList(false);
    }
  };

  const handleAddExistingNoiNhan = async (idNoiNhan: number) => {
    if (!idPhieu) return;
    setLayoutBusy(true);
    try {
      const fresh = await LcXuatCapApi.addNoiNhanToLayout(idPhieu, idNoiNhan);
      onChange(fresh);
      setThemNoiNhanAvailable((prev) => prev.filter((c) => c.id !== idNoiNhan));
      message.success("Đã thêm Nơi nhận vào phiếu hiện tại.");
    } catch (err: unknown) {
      console.error("Thêm Nơi nhận có sẵn thất bại:", err);
      message.error(getErrMsg(err, "Không thể thêm."));
    } finally {
      setLayoutBusy(false);
    }
  };

  const handleSaveThemNoiNhan = async () => {
    if (!idPhieu || !scope || themNoiNhanCtx == null) return;
    try {
      const values = await themNoiNhanForm.validateFields();
      setLayoutBusy(true);
      const noiNhan = await LcXuatCapDanhMucApi.createCum({
        scope,
        idCum: themNoiNhanCtx.idCum,
        thuTu: values.thuTu,
        tenCan: values.tenCan.trim(),
        noiNhan: values.noiNhan.trim(),
        idLoaiCoc: themNoiNhanCtx.idLoaiCoc,
        nhomTongHop: values.nhomTongHop,
        nhomBaoCao: values.nhomBaoCao ?? "KHONG_TONG_HOP",
        idPhongBan: values.idPhongBan ?? null,
        cheDoSanLuong: values.cheDoSanLuong,
        idCumSanXuat: values.cheDoSanLuong === CheDoSanLuongEnum.THEO_CUM ? values.idCumSanXuat : null,
      });
      message.success('Đã tạo Nơi nhận mới — tiếp tục thêm ít nhất 1 Chi tiết để nó hiện trên phiếu.');
      setThemNoiNhanCtx(null);
      await openThemCon(noiNhan.id);
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) return;
      console.error("Tạo Nơi nhận mới thất bại:", err);
      message.error(getErrMsg(err, "Không thể tạo Nơi nhận mới."));
    } finally {
      setLayoutBusy(false);
    }
  };

  const chiTietMenu = (s: XuatCapSlot): MenuProps["items"] => [
    { key: "xoa", label: "Xóa khỏi phiếu này", danger: true, onClick: () => handleRemoveChiTiet(s) },
  ];

  const noiNhanMenu = (s: XuatCapSlot): MenuProps["items"] => [
    { key: "them", label: "Thêm Chi tiết...", onClick: () => s.idDanhMucCum != null && openThemCon(s.idDanhMucCum) },
    { key: "xoa", label: "Xóa Nơi nhận khỏi phiếu này", danger: true, onClick: () => handleRemoveNoiNhan(s) },
  ];

  const loaiCocMenu = (s: XuatCapSlot): MenuProps["items"] => [
    { key: "them", label: "Thêm Nơi nhận...", onClick: () => openThemNoiNhan(s) },
    { key: "xoa", label: "Xóa cả khối Loại cốc khỏi phiếu này", danger: true, onClick: () => handleRemoveLoaiCoc(s) },
  ];

  // Dòng Nguồn đã gán (trong LC_XuatCapNguon của slot) ứng với 1 dòng BBGN — dùng để so sánh số
  // liệu hiện tại (sau "Làm mới") với số liệu đã chụp lúc gán.
  const findGanNguonRow = (idCtBbgn: number): XuatCapNguon | undefined =>
    slots.flatMap((s) => s.nguon).find((n) => n.idCtBbgn === idCtBbgn);

  const nguonColumns = [
    // { title: "Số phiếu BBGN", dataIndex: "soPhieu", key: "soPhieu", width: 130 },
    { title: "Xưởng/Phòng ban nhận", key: "noiNhan", width: 300, render: (_: unknown, r: XuatCapNguonBbgn) => [r.tenXuongBn, r.tenPhongBanBn].filter(Boolean).join(" / ") || "-" },
    { title: "Vật tư", dataIndex: "tenVatTu", key: "tenVatTu" },
    { title: "Mã lô", dataIndex: "maLo", key: "maLo", width: 100 },
    {
      title: "Khối lượng ẩm (BG)",
      dataIndex: "khoiLuongBg",
      key: "khoiLuongBg",
      width: 80,
      render: (v: number | null, row: XuatCapNguonBbgn) => {
        const nguonRow = findGanNguonRow(row.idCtBbgn);
        const daDoi = !!nguonRow && ganSoLieuDaDoi(v, nguonRow.khoiLuongGan);
        return daDoi ? (
          <Tooltip title={`Lúc gán: ${nguonRow!.khoiLuongGan ?? "-"}`}>
            <Typography.Text type="warning" strong>{v ?? "-"}</Typography.Text>
          </Tooltip>
        ) : (
          v ?? "-"
        );
      },
    },
    {
      title: "Độ ẩm",
      dataIndex: "doAmW",
      key: "doAmW",
      width: 70,
      render: (v: number | null, row: XuatCapNguonBbgn) => {
        const nguonRow = findGanNguonRow(row.idCtBbgn);
        const daDoi = !!nguonRow && ganSoLieuDaDoi(v, nguonRow.doAmGan);
        return daDoi ? (
          <Tooltip title={`Lúc gán: ${nguonRow!.doAmGan ?? "-"}`}>
            <Typography.Text type="warning" strong>{v ?? "-"}</Typography.Text>
          </Tooltip>
        ) : (
          v ?? "-"
        );
      },
    },
    { title: "Quy khô (BG)", dataIndex: "klQuyKhoBg", key: "klQuyKhoBg", width: 80 },
    {
      title: "Ghi chú (BBGN)",
      dataIndex: "ghiChu",
      key: "ghiChu",
      width: 200,
      render: (v: string | null) =>
        v ? (
          <Tooltip title={v}>
            <span>{v}</span>
          </Tooltip>
        ) : (
          "-"
        ),
    },
    {
      title: "Gán vào ô",
      key: "gan",
      width: 450,
      render: (_: unknown, row: XuatCapNguonBbgn) => {
        const da = assignedCtBbgnIds.has(row.idCtBbgn);
        if (da) {
          const slot = slots.find((s) => s.nguon.some((n) => n.idCtBbgn === row.idCtBbgn));
          const nguonRow = slot?.nguon.find((n) => n.idCtBbgn === row.idCtBbgn);
          const daDoi = !!nguonRow && (ganSoLieuDaDoi(row.khoiLuongBg, nguonRow.khoiLuongGan) || ganSoLieuDaDoi(row.doAmW, nguonRow.doAmGan));
          return (
            <Space>
              <Tag color="green">{slot ? slotLabel(slot) : "Đã gán"}</Tag>
              {daDoi && nguonRow && (
                <Tooltip
                  title={`Lúc gán: ${nguonRow.khoiLuongGan ?? "-"} kg, ẩm ${nguonRow.doAmGan ?? "-"}%. Hiện tại (làm mới): ${row.khoiLuongBg ?? "-"} kg, ẩm ${row.doAmW ?? "-"}%.`}
                >
                  <Tag color="warning">Số liệu đã đổi</Tag>
                </Tooltip>
              )}
              {editable && nguonRow && (
                <Button size="small" danger loading={ganKey === row.idCtBbgn} onClick={() => handleBoGan(nguonRow)}>
                  Bỏ gán
                </Button>
              )}
              {editable && daDoi && nguonRow && (
                <Button size="small" loading={ganKey === row.idCtBbgn} onClick={() => handleDongBoGan(nguonRow, row)}>
                  Đồng bộ
                </Button>
              )}
            </Space>
          );
        }

        const chosenCum = pickCumByCtBbgn[row.idCtBbgn] ?? (cumSelectOptions.length === 1 ? cumSelectOptions[0].value : undefined);
        const chosenPhongBan = pickPhongBanByCtBbgn[row.idCtBbgn] ?? row.idPhongBanBn ?? undefined;
        const chosenLoaiNhan = pickLoaiNhanByCtBbgn[row.idCtBbgn];
        const chiTietOpts = chiTietOptionsFor(chosenCum, chosenPhongBan, chosenLoaiNhan);

        return (
          <Space wrap>
            <Select
              size="small"
              style={{ width: 120 }}
              placeholder="Cụm..."
              options={cumSelectOptions}
              disabled={!editable}
              value={chosenCum}
              onChange={(v) => {
                setPickCumByCtBbgn((prev) => ({ ...prev, [row.idCtBbgn]: v }));
                setPickChiTietByCtBbgn((prev) => ({ ...prev, [row.idCtBbgn]: 0 }));
              }}
            />
            <Select
              size="small"
              showSearch
              allowClear
              style={{ width: 160 }}
              placeholder="Phòng ban (gợi ý)"
              options={phongBanOptionsFromNguon}
              disabled={!editable}
              filterOption={(input, option) => (option?.label as string)?.toLowerCase().includes(input.toLowerCase())}
              value={chosenPhongBan}
              onChange={(v) => {
                setPickPhongBanByCtBbgn((prev) => ({ ...prev, [row.idCtBbgn]: v }));
                setPickChiTietByCtBbgn((prev) => ({ ...prev, [row.idCtBbgn]: 0 }));
              }}
            />
            <Select
              size="small"
              allowClear
              style={{ width: 100 }}
              placeholder="Loại nhận"
              options={loaiNhanSelectOptions}
              disabled={!editable}
              value={chosenLoaiNhan}
              onChange={(v) => {
                setPickLoaiNhanByCtBbgn((prev) => ({ ...prev, [row.idCtBbgn]: v }));
                setPickChiTietByCtBbgn((prev) => ({ ...prev, [row.idCtBbgn]: 0 }));
              }}
            />
            <Select
              size="small"
              showSearch
              style={{ width: 150 }}
              placeholder="Chi tiết..."
              options={chiTietOpts}
              disabled={!editable || chosenCum == null}
              filterOption={(input, option) => (option?.label as string)?.toLowerCase().includes(input.toLowerCase())}
              value={pickChiTietByCtBbgn[row.idCtBbgn] || undefined}
              onChange={(v) => setPickChiTietByCtBbgn((prev) => ({ ...prev, [row.idCtBbgn]: v }))}
            />
            <Button
              size="small"
              type="primary"
              disabled={!editable || !pickChiTietByCtBbgn[row.idCtBbgn]}
              loading={ganKey === row.idCtBbgn}
              onClick={() => handleGan(row)}
            >
              Gán
            </Button>
          </Space>
        );
      },
    },
  ];

  return (
    <div>
      <Card
        size="small"
        title="Nguồn BBGN (chấm chuyến) — liệt kê để tự gán tay"
        style={{ marginBottom: 16 }}
        extra={
          <Button size="small" icon={showNguon ? <EyeInvisibleOutlined /> : <EyeOutlined />} onClick={() => setShowNguon((v) => !v)}>
            {showNguon ? "Ẩn" : "Hiện"}
          </Button>
        }
      >
        {showNguon && (
          <>
            <Space wrap style={{ marginBottom: 12 }}>
              <DatePicker value={ngay} onChange={setNgay} placeholder="Ngày" format="DD/MM/YYYY" />
              <Tag>{caPhieu ? CA_LABELS[caPhieu] ?? `Ca ${caPhieu}` : "Chưa chọn Ca"}</Tag>
              <Button icon={<ReloadOutlined />} onClick={handleLamMoiNguon} loading={loadingNguon}>
                Làm mới
              </Button>
              <Typography.Text type="secondary">Ca lấy mặc định theo Ca của phiếu. Phòng ban đã gợi ý sẵn theo nơi nhận BBGN.</Typography.Text>
            </Space>
            {nguonBbgn.length === 0 ? (
              <Empty description={loadingNguon ? "Đang tải..." : "Chưa có dòng chấm chuyến nào trong ngày/ca này"} />
            ) : (
              <Table
                rowKey="idCtBbgn"
                size="small"
                bordered
                pagination={false}
                scroll={{ x: true }}
                columns={nguonColumns}
                dataSource={nguonBbgn}
              />
            )}
          </>
        )}
      </Card>

      {editable && (
        <Button type="primary" onClick={handleLuuTab} loading={savingTab} style={{ marginBottom: 16 }} disabled={!idPhieu}>
          Lưu & tính lại (Khối lượng quy khô / Trong ca / Lũy kế)
        </Button>
      )}

      {cumGroups.length === 0 ? (
        <Empty description="Thành phẩm này chưa khai báo danh mục Nơi nhận — vào trang Danh mục Cấp cốc (/lc-xuatcapdanhmuc) để khai báo trước." />
      ) : (
        cumGroups.map((group) => (
          <Card
            key={group.idCum ?? "none"}
            size="small"
            style={{ marginBottom: 16 }}
            styles={{ header: { background: "#eaf7e5" } }}
            title={`${group.maCum ? group.maCum + " · " : ""}${group.tenCum ?? "Chưa gán Cụm"}`}
          >
            <div className="w-full overflow-hidden">
              <table className="w-full table-fixed border-collapse text-xs">
                <colgroup>
                  <col style={{ width: "10%" }} />
                  <col style={{ width: "12%" }} />
                  <col style={{ width: "10%" }} />
                  <col style={{ width: "13%" }} />
                  <col style={{ width: "9%" }} />
                  <col style={{ width: "8%" }} />
                  <col style={{ width: "8%" }} />
                  <col style={{ width: "8%" }} />
                  <col style={{ width: "8%" }} />
                  <col style={{ width: "14%" }} />
                </colgroup>
                <thead>
                  <tr className="bg-gray-50">
                    <th className="border border-gray-300 px-2 py-1.5 text-center font-medium leading-tight text-gray-700">Loại cốc</th>
                    <th className="border border-gray-300 px-2 py-1.5 text-center font-medium leading-tight text-gray-700">Nơi nhận</th>
                    <th className="border border-gray-300 px-2 py-1.5 text-center font-medium leading-tight text-gray-700">Chi tiết</th>
                    <th className="border border-gray-300 px-2 py-1.5 text-center font-medium leading-tight text-gray-700">Khối lượng ẩm</th>
                    <th className="border border-gray-300 px-2 py-1.5 text-center font-medium leading-tight text-gray-700">Độ ẩm (%)</th>
                    <th className="border border-gray-300 px-2 py-1.5 text-center font-medium leading-tight text-gray-700">Tỷ khối</th>
                    <th className="border border-gray-300 px-2 py-1.5 text-center font-medium leading-tight text-gray-700">Quy khô</th>
                    <th className="border border-gray-300 px-2 py-1.5 text-center font-medium leading-tight text-gray-700">Trong ca</th>
                    <th className="border border-gray-300 px-2 py-1.5 text-center font-medium leading-tight text-gray-700">Lũy kế</th>
                    <th className="border border-gray-300 px-2 py-1.5 text-center font-medium leading-tight text-gray-700">Ghi chú</th>
                  </tr>
                </thead>
                <tbody>
                  {group.rows.map((s) => (
                    <tr key={s.idDanhMucChiTiet} className="hover:bg-blue-50/50">
                      {s.loaiCocSpan > 0 && (
                        <td rowSpan={s.loaiCocSpan} className="border border-gray-300 p-0 text-center align-middle">
                          {editable ? (
                            <Dropdown menu={{ items: loaiCocMenu(s) }} trigger={["contextMenu"]} disabled={layoutBusy}>
                              <div className="flex h-full min-h-full w-full cursor-pointer items-center justify-center px-2 py-1">{s.loaiCoc}</div>
                            </Dropdown>
                          ) : (
                            <div className="px-2 py-1">{s.loaiCoc}</div>
                          )}
                        </td>
                      )}
                      {s.noiNhanSpan > 0 && (
                        <td rowSpan={s.noiNhanSpan} className="border border-gray-300 p-0 text-center align-middle">
                          {editable ? (
                            <Dropdown menu={{ items: noiNhanMenu(s) }} trigger={["contextMenu"]} disabled={layoutBusy}>
                              <div className="flex h-full min-h-full w-full cursor-pointer items-center justify-center px-2 py-1">{s.noiNhan}</div>
                            </Dropdown>
                          ) : (
                            <div className="px-2 py-1">{s.noiNhan}</div>
                          )}
                        </td>
                      )}
                      <td className="border border-gray-300 p-0 text-center">
                        {editable ? (
                          <Dropdown menu={{ items: chiTietMenu(s) }} trigger={["contextMenu"]} disabled={layoutBusy}>
                            <div className="flex h-full min-h-full w-full cursor-pointer items-center justify-center px-2 py-1">{s.chiTietLo ?? "-"}</div>
                          </Dropdown>
                        ) : (
                          <div className="px-2 py-1">{s.chiTietLo ?? "-"}</div>
                        )}
                      </td>
                      <td className="border border-gray-300 p-0">
                        {s.nguon.length > 0 ? (
                          <span
                            className="block px-1 py-0.5 text-right text-blue-700 bg-blue-50"
                            title={`Tổng từ ${s.nguon.length} chấm chuyến đã gán`}
                          >
                            {s.khoiLuongAm ?? 0}
                          </span>
                        ) : (
                          <NumberCell
                            value={s.khoiLuongAm}
                            disabled={!editable}
                            onCommit={(v) => updateSlotField(s.idDanhMucChiTiet, { khoiLuongAm: v })}
                          />
                        )}
                      </td>
                      <td className="border border-gray-300 p-0">
                        {s.nguon.length > 0 ? (
                          <span className="block px-1 py-0.5 text-right">{s.doAm ?? "-"}</span>
                        ) : (
                          <NumberCell
                            value={s.doAm}
                            disabled={!editable}
                            onCommit={(v) => updateSlotField(s.idDanhMucChiTiet, { doAm: v })}
                          />
                        )}
                      </td>
                      <td className="border border-gray-300 p-0">
                        <NumberCell
                          value={s.tyKhoi}
                          disabled={!editable}
                          onCommit={(v) => updateSlotField(s.idDanhMucChiTiet, { tyKhoi: v })}
                        />
                      </td>
                      <td className="border border-gray-300 px-2 py-1 text-right bg-gray-50">{s.klQuyKhoPreview ?? "-"}</td>
                      {s.nhomSpan > 0 && (
                        <td rowSpan={s.nhomSpan} className="border border-gray-300 px-2 py-1 text-right align-middle bg-gray-50">
                          {s.trongCaPreview ?? "-"}
                        </td>
                      )}
                      {s.nhomSpan > 0 && (
                        <td rowSpan={s.nhomSpan} className="border border-gray-300 px-2 py-1 text-right align-middle bg-gray-50">
                          {s.luyKe ?? "-"}
                        </td>
                      )}
                      <td className="border border-gray-300 p-0">
                        <TextCell
                          value={s.ghiChu}
                          disabled={!editable}
                          onCommit={(v) => updateSlotField(s.idDanhMucChiTiet, { ghiChu: v })}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {summaryForCum(group.rows, group.maCum) && (
              <div className="mt-3 overflow-hidden rounded border border-gray-300">
                <div className="bg-gray-100 px-2 py-1 text-xs font-semibold text-gray-700">Tổng hợp cốc 10–80 mm (từ các dòng chi tiết)</div>
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="border border-gray-300 px-2 py-1 text-left">Hạng mục</th>
                      <th className="border border-gray-300 px-2 py-1 text-right">Trong ca</th>
                      <th className="border border-gray-300 px-2 py-1 text-right">Lũy kế</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summaryForCum(group.rows, group.maCum)!.map((r) => (
                      <tr key={r.key}>
                        <td className="border border-gray-300 px-2 py-1 bg-gray-50">{r.label}</td>
                        <td className="border border-gray-300 px-2 py-1 text-right bg-gray-50">{r.trongCa || "-"}</td>
                        <td className="border border-gray-300 px-2 py-1 text-right bg-gray-50">{r.luyKe || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        ))
      )}

      <Modal
        title="Thêm Chi tiết vào phiếu hiện tại"
        open={themConForNoiNhan != null}
        onCancel={() => setThemConForNoiNhan(null)}
        footer={<Button onClick={() => setThemConForNoiNhan(null)}>Đóng</Button>}
        destroyOnClose
      >
        {themConLoadingList ? (
          <Typography.Text type="secondary">Đang tải...</Typography.Text>
        ) : !themConShowCreateForm ? (
          <>
            {themConAvailable.length > 0 ? (
              <Space direction="vertical" style={{ width: "100%", marginBottom: 16 }}>
                {themConAvailable.map((ct) => (
                  <div key={ct.id} className="flex w-full items-center justify-between">
                    <span>
                      {ct.chiTietLo ?? <span style={{ color: "#bbb" }}>(không có)</span>}
                      {ct.tenLoaiNhan ? ` — ${ct.tenLoaiNhan}` : ""}
                    </span>
                    <Button size="small" type="link" loading={layoutBusy} onClick={() => handleAddExistingChiTiet(ct.id)}>
                      Thêm vào phiếu
                    </Button>
                  </div>
                ))}
              </Space>
            ) : (
              <Typography.Text type="secondary">Không còn Chi tiết nào khác trong danh mục.</Typography.Text>
            )}
            <Button block onClick={() => setThemConShowCreateForm(true)} style={{ marginTop: 8 }}>
              + Thêm Chi tiết mới
            </Button>
          </>
        ) : (
          <Form layout="vertical" form={themConForm} onFinish={handleSaveThemCon}>
            <Form.Item name="chiTietLo" label="Chi tiết (tuỳ chọn — để trống nếu Nơi nhận không tách con)">
              <Input placeholder="VD: LC1, ca trước, CSR62%" />
            </Form.Item>
            <Form.Item name="idLoaiNhan" label="Loại nhận (tuỳ chọn)">
              <Select allowClear options={loaiNhanSelectOptions} placeholder="Không áp dụng" />
            </Form.Item>
            <Space>
              <Button type="primary" htmlType="submit" loading={layoutBusy}>
                Tạo & thêm vào phiếu
              </Button>
              {themConAvailable.length > 0 && <Button onClick={() => setThemConShowCreateForm(false)}>Quay lại danh sách</Button>}
            </Space>
          </Form>
        )}
      </Modal>

      <Modal
        title="Thêm Nơi nhận"
        open={themNoiNhanCtx != null}
        onCancel={() => setThemNoiNhanCtx(null)}
        footer={
          themNoiNhanShowCreateForm ? (
            <>
              {themNoiNhanAvailable.length > 0 && <Button onClick={() => setThemNoiNhanShowCreateForm(false)}>Quay lại danh sách</Button>}
              <Button onClick={() => setThemNoiNhanCtx(null)}>Hủy</Button>
              <Button type="primary" loading={layoutBusy} onClick={handleSaveThemNoiNhan}>
                Tạo & thêm vào phiếu
              </Button>
            </>
          ) : (
            <Button onClick={() => setThemNoiNhanCtx(null)}>Đóng</Button>
          )
        }
        destroyOnClose
      >
        <Space style={{ marginBottom: 16 }}>
          <Tag color="purple">{themNoiNhanCtx?.tenCum}</Tag>
          <Tag>{themNoiNhanCtx?.tenLoaiCoc}</Tag>
        </Space>

        {themNoiNhanLoadingList ? (
          <Typography.Text type="secondary">Đang tải...</Typography.Text>
        ) : !themNoiNhanShowCreateForm ? (
          <>
            {themNoiNhanAvailable.length > 0 ? (
              <Space direction="vertical" style={{ width: "100%", marginBottom: 16 }}>
                {themNoiNhanAvailable.map((nn) => (
                  <div key={nn.id} className="flex w-full items-center justify-between">
                    <span>
                      {nn.noiNhan} <Typography.Text type="secondary">({nn.tenCan})</Typography.Text>
                    </span>
                    <Button size="small" type="link" loading={layoutBusy} onClick={() => handleAddExistingNoiNhan(nn.id)}>
                      Thêm vào phiếu
                    </Button>
                  </div>
                ))}
              </Space>
            ) : (
              <Typography.Text type="secondary">Không còn Nơi nhận nào khác trong danh mục cho khối Loại cốc này.</Typography.Text>
            )}
            <Button block onClick={() => setThemNoiNhanShowCreateForm(true)} style={{ marginTop: 8 }}>
              + Thêm Nơi nhận mới
            </Button>
          </>
        ) : (
        <Form layout="vertical" form={themNoiNhanForm}>
          <Form.Item name="thuTu" label="Thứ tự hiển thị" rules={[{ required: true, message: "Vui lòng nhập thứ tự" }]}>
            <InputNumber min={1} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="tenCan" label="Tên cân (tham khảo hiển thị)" rules={[{ required: true, message: "Vui lòng nhập tên cân" }]}>
            <Input placeholder="VD: Cân BTC8,17 – NM.LC" />
          </Form.Item>
          <Form.Item name="noiNhan" label="Nơi nhận" rules={[{ required: true, message: "Vui lòng nhập tên Nơi nhận" }]}>
            <Input placeholder="VD: LG1-CDQ, LG1-Ướt" />
          </Form.Item>
          <Form.Item name="idPhongBan" label="Phòng ban nhận (tham khảo, không bắt buộc)">
            <Select allowClear showSearch placeholder="Chưa gán" options={phongBanOptions} optionFilterProp="label" />
          </Form.Item>
          <Form.Item name="cheDoSanLuong" label="Tính vào Sản lượng cốc" rules={[{ required: true, message: "Vui lòng chọn chế độ" }]}>
            <Select options={CHE_DO_SAN_LUONG_OPTIONS} />
          </Form.Item>
          {themNoiNhanCheDoSanLuong === CheDoSanLuongEnum.THEO_CUM && (
            <Form.Item name="idCumSanXuat" label="Cụm sản xuất" rules={[{ required: true, message: "Vui lòng chọn cụm" }]}>
              <Select options={cumSanXuatSelectOptions} placeholder="Chọn cụm" />
            </Form.Item>
          )}
          <Form.Item
            name="nhomTongHop"
            label="Nhóm chi tiết (ô gộp Trong ca/Lũy kế)"
            rules={[{ required: true, message: "Vui lòng chọn nhóm chi tiết" }]}
            extra={
              nhomTongHopSelectOptions.length === 0
                ? "Chưa có nhóm nào — vào trang /lc-xuatcapdanhmuc để tạo nhóm trước."
                : "Các dòng cùng nhóm dùng chung Trong ca/Lũy kế theo ô gộp Excel."
            }
          >
            <Select options={nhomTongHopSelectOptions} placeholder="Chọn nhóm chi tiết" />
          </Form.Item>
          <Form.Item name="nhomBaoCao" label="Nhóm tổng hợp báo cáo" extra="Dùng để tính các dòng tổng hợp TP1 (NMLG1, kho/xả bãi, NMLG2, xuất bán). Không ảnh hưởng nhóm ô gộp chi tiết.">
            <Select options={NHOM_BAO_CAO_OPTIONS} />
          </Form.Item>
        </Form>
        )}
      </Modal>
    </div>
  );
};

export default TabXuatCapCoc;
