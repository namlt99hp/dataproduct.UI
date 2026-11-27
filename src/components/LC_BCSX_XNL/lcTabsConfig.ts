/**
 * Registry các vùng (tab) của phiếu Báo cáo sản xuất Xưởng Nguyên liệu (TP1/TP2).
 * Đây là "lc-tab.json" nói ở LC_02_Prompt_Vibecoding_V5.md mục 2.2 — quyết định tab nào
 * hiện/ẩn cho TP nào, không tạo component/entity riêng theo TP (mục 2.1).
 *
 * `implemented = false` → tab render TabPlaceholder (chờ lát cắt sau, xem LC_02 mục 3).
 */
export type ThanhPham = "TP1" | "TP2";

export interface LcTabDef {
  key: string;
  label: string;
  implemented: boolean;
  /** Không khai báo = hiện cho cả TP1 và TP2 */
  appliesTo?: ThanhPham[];
  note?: string;
}

export const LC_BCSX_XNL_TABS: LcTabDef[] = [
  {
    key: "suCo",
    label: "Nhân sự / Sự cố",
    implemented: true,
    note: "Gồm Tình hình nhân sự (branch theo Scope) + Sự cố + (TP1) Vệ sinh 5S/Công việc bàn giao — xem TabSuCo.tsx. Đặt đầu tiên theo yêu cầu người dùng 2026-11-12.",
  },
  { key: "capLieuSilo", label: "Cấp liệu & Silo", implemented: true },
  { key: "phoiTron", label: "Phối trộn", implemented: true },
  { key: "thapPheu", label: "Tháp / Phễu", implemented: true, note: "Gồm cả Phân tích — xem TabThapPheu.tsx." },
  { key: "dapCoc", label: "Sản lượng cốc", implemented: true, note: "Gồm (TP1) Bụi cốc, Dập cốc và (TP1) Cốc chuyển qua X.NL,TP2 — xem TabSanLuongCoc.tsx." },
  { key: "tonCoc", label: "Tồn cốc", implemented: true },
  {
    key: "xuatCapCoc",
    label: "Xuất / Cấp cốc",
    implemented: true,
    note: "Layout cố định theo TP, nguồn BBGN gán tay — xem .claude/LuyenCoc/PhanTich_TabCapCoc.md §9.",
  },
  { key: "chatLuongCoc", label: "Cỡ hạt / Chất lượng cốc", implemented: true },
  { key: "tieuHao", label: "Tiêu hao", implemented: true }
];

export interface LcPhieuTables {
  /** 1 dòng = 1 silo, gộp cấp liệu + tồn silo (khớp 1 bảng duy nhất trong workbook —
   *  xem .claude/LuyenCoc/PhanTichLayout.md mục 2–3). */
  capLieu: import("./TabCapLieuSilo").CapLieuRow[];
  /** Cỡ hạt sau nghiền 1 — đúng 2 dòng cố định (≤1mm, ≤3mm). */
  coHatNghien1: import("./TabCapLieuSilo").CoHatNghien1Row[];
  phoiTron: import("./TabPhoiTron").PhoiTronCard[];
  pheu: import("./TabThapPheu").PheuRow[];
  thap: import("./TabThapPheu").ThapRow[];
  /** Gộp vào tab Tháp/Phễu (TP1 + TP2) — xem TabThapPheu.tsx. TabPhanTich.tsx cũ không còn dùng. */
  phanTich: import("./TabThapPheu").PhanTichRow[];
  /** Gộp vào tab "Sản lượng cốc", TP1 only — xem TabSanLuongCoc.tsx. */
  buiCoc: import("./TabThapPheu").BuiCocRow;
  buiCocXuat: import("./TabThapPheu").BuiCocXuatRow[];
  /** Tab "Sản lượng cốc" — (TP1) Bụi cốc + Dập cốc nhập tay (N vị trí/Scope) + Cốc chuyển qua
   *  X.NL,TP2 (TP1 only) + Sản lượng cốc (CALCULATED, chỉ hiển thị) — xem TabSanLuongCoc.tsx. */
  dapCoc: import("./TabSanLuongCoc").DapCocRow[];
  cocChuyenNhaSang: import("./TabSanLuongCoc").CocChuyenNhaSangRow[];
  sanLuong: import("./TabSanLuongCoc").SanLuongCocRow[];
  /** Tab "Nhân sự / Sự cố" — xem TabSuCo.tsx. */
  nhanSu: import("./TabSuCo").NhanSuRow[];
  suCo: import("./TabSuCo").SuCoRow[];
  /** TP1 only (5S + Bàn giao gộp 1 mảng, phân biệt bằng `loai`) — xem TabSuCo.tsx. */
  ghiChuCa: import("./TabSuCo").GhiChuCaRow[];
  tonCoc: import("./TabCocTonSilo").CocTonCum[];
  xuatCapCoc: import("./TabXuatCapCoc").XuatCapSlot[];
  /** Lưu ở bảng quan hệ LC_TP_TieuHao (LcTieuHaoApi), không qua DataJson. */
  tieuHao: import("./TabTieuHao").TieuHaoRow[];
  /** Lưu ở bảng quan hệ LC_TP_ChatLuongCocCa (LcChatLuongCocApi), không qua DataJson.
   *  TP2 only — xem TabChatLuongCoc.tsx. */
  chatLuongCoc: import("./TabChatLuongCoc").ChatLuongCocRow[];
  /** "Cỡ hạt cốc" — TP1 only, lưu ở bảng quan hệ LC_TP_CoHatCoc (LcCoHatCocApi), không qua
   *  DataJson. Cùng tab UI với chatLuongCoc (nhãn "Cỡ hạt / Chất lượng cốc") nhưng 2 mục loại
   *  trừ nhau theo Scope — xem TabChatLuongCoc.tsx. */
  coHatCoc: import("../../services/LcChatLuongCocApi").CoHatCocRow[];
}

export const EMPTY_LC_PHIEU_TABLES: LcPhieuTables = {
  capLieu: [],
  coHatNghien1: [],
  phoiTron: [],
  pheu: [],
  thap: [],
  buiCoc: {},
  buiCocXuat: [],
  dapCoc: [],
  cocChuyenNhaSang: [],
  sanLuong: [],
  phanTich: [],
  nhanSu: [],
  suCo: [],
  ghiChuCa: [],
  tonCoc: [],
  xuatCapCoc: [],
  tieuHao: [],
  chatLuongCoc: [],
  coHatCoc: [],
};

export function getTabsForThanhPham(thanhPham: ThanhPham | null | undefined): LcTabDef[] {
  return LC_BCSX_XNL_TABS.filter(
    (tab) => !tab.appliesTo || (thanhPham != null && tab.appliesTo.includes(thanhPham))
  );
}

/** Thành phẩm chọn trên header field "scope" (y hệt cách BOF dùng scope = số Lò thổi):
 *  scope 1 = TP1, scope 2 = TP2. Backend khi hiện thực LC_PhieuCa (ThanhPham VARCHAR(3))
 *  sẽ map lại 1↔"TP1", 2↔"TP2" — xem LC_03_Prompt_ThietKe_CSDL.md mục 1.4. */
export const THANH_PHAM_SCOPE_OPTIONS = [
  { label: "TP1", value: 1 },
  { label: "TP2", value: 2 },
];

export function scopeToThanhPham(scope: number | string | null | undefined): ThanhPham | undefined {
  const n = Number(scope);
  if (n === 1) return "TP1";
  if (n === 2) return "TP2";
  return undefined;
}

export function thanhPhamToScope(thanhPham: ThanhPham | null | undefined): number | undefined {
  if (thanhPham === "TP1") return 1;
  if (thanhPham === "TP2") return 2;
  return undefined;
}
