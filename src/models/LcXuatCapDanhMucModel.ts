// Danh mục "Nơi nhận" (CHA) + "Chi tiết" (CON) vùng Cấp cốc (LcTabXuatCap) — trang quản lý
// /lc-xuatcapdanhmuc. Xem .claude/LuyenCoc/PhanTich_TabCapCoc.md §10/§11,
// Models/NMLC/LC_XuatCapDanhMucCum.cs + LC_XuatCapDanhMucChiTiet.cs.
//
// SỬA 2026-10-26: "Cụm nhận" cũ thực chất là "Nơi nhận" (vd 'LG1-CDQ') — "Cụm" THẬT (Cụm
// 1,2,3,4/5/6-7, header thật trong Excel) nằm ở LcXuatCapCum riêng. 1 Nơi nhận thuộc đúng 1 Cụm
// + 1 Loại cốc (FK, không còn text tự do), có N Chi tiết con (vd 'LC1'..'LC4'); Loại nhận
// (CDQ/ƯỚT/TN/Xả bãi/Cốc ướt/Xả ôtô) đặt ở cấp CHI TIẾT (không phải Nơi nhận cha).

import { CheDoSanLuongEnum } from "./LcDanhMucModel";

export interface LcXuatCapDanhMucChiTiet {
  id: number;
  idNoiNhan: number;
  thuTu: number;
  chiTietLo?: string | null;
  idLoaiNhan?: number | null;
  tenLoaiNhan?: string | null;
}

export interface LcXuatCapDanhMucCum {
  id: number;
  scope: number; // 1 = TP1, 2 = TP2
  idCum: number;
  maCum: string;
  tenCumThat: string; // vd 'Cụm 1,2,3,4'
  thuTu: number;
  tenCan: string;
  noiNhan: string;
  idLoaiCoc: number;
  tenLoaiCoc: string;
  nhomTongHop: string;
  nhomBaoCao: "KHONG_TONG_HOP" | "NMLG1" | "KHO" | "NMLG2" | "XUAT_BAN";
  idPhongBan?: number | null;
  tenPhongBan?: string | null; // resolved từ PRODUCTDATA.Tbl_PhongBan, chỉ hiển thị
  /** Chế độ đưa nơi nhận vào phép tính Sản lượng cốc. KHÁC `idCum` (cụm nhận). */
  cheDoSanLuong: "CHUA_CAU_HINH" | "KHONG_TINH" | "PHAN_BO" | "THEO_CUM";
  idCumSanXuat?: number | null;
  ngayTao?: string | null;
  chiTiet: LcXuatCapDanhMucChiTiet[];
}

export interface LcXuatCapDanhMucCumPayload {
  scope: number;
  idCum: number;
  thuTu: number;
  tenCan: string;
  noiNhan: string;
  idLoaiCoc: number;
  nhomTongHop: string;
  nhomBaoCao: "KHONG_TONG_HOP" | "NMLG1" | "KHO" | "NMLG2" | "XUAT_BAN";
  idPhongBan?: number | null;
  cheDoSanLuong: "CHUA_CAU_HINH" | "KHONG_TINH" | "PHAN_BO" | "THEO_CUM";
  idCumSanXuat?: number | null;
}

export interface LcXuatCapDanhMucChiTietCreatePayload {
  idNoiNhan: number;
  thuTu: number;
  chiTietLo?: string | null;
  idLoaiNhan?: number | null;
}

export interface LcXuatCapDanhMucChiTietUpdatePayload {
  thuTu: number;
  chiTietLo?: string | null;
  idLoaiNhan?: number | null;
}

export interface LcPhongBanOption {
  idPhongBan: number;
  tenPhongBan?: string | null;
  tenNgan?: string | null;
}

// Cụm THẬT (vd 'Cụm 1,2,3,4') — danh mục riêng theo Scope, mở rộng được.
export interface LcXuatCapCumOption {
  id: number;
  scope: number;
  ma: string;
  ten: string;
  thuTu: number;
}

// Loại cốc / Loại nhận — danh mục dùng chung 2 Scope.
export interface LcXuatCapLoaiOption {
  id: number;
  ten: string;
  thuTu: number;
}

export interface LcXuatCapNhomTongHop {
  id: number;
  scope: number;
  ma: string;
  ten: string;
}

// Dùng chung giữa trang quản lý (XuatCapDanhMuc.tsx) và modal "Thêm Nơi nhận" ngay trên
// TabXuatCapCoc.tsx — tránh lệch danh sách giữa 2 nơi.
export const CHE_DO_SAN_LUONG_OPTIONS = [
  { value: CheDoSanLuongEnum.CHUA_CAU_HINH, label: "Chưa cấu hình" },
  { value: CheDoSanLuongEnum.KHONG_TINH, label: "Không tính vào sản lượng" },
  { value: CheDoSanLuongEnum.PHAN_BO, label: "Phân bổ cho cả hai cụm" },
  { value: CheDoSanLuongEnum.THEO_CUM, label: "Chỉ tính cho một cụm" },
];

export const NHOM_BAO_CAO_OPTIONS: { value: LcXuatCapDanhMucCum["nhomBaoCao"]; label: string }[] = [
  { value: "KHONG_TONG_HOP", label: "Không thuộc dòng tổng hợp" },
  { value: "NMLG1", label: "Cấp cho NMLG1" },
  { value: "KHO", label: "Nhập kho / xả bãi" },
  { value: "NMLG2", label: "Cấp cho NMLG2" },
  { value: "XUAT_BAN", label: "Xuất bán" },
];
