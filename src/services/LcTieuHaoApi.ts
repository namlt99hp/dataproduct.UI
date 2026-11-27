import apiService from "./ApiService";
import type { TieuHaoRow } from "../components/LC_BCSX_XNL/TabTieuHao";

// Đọc/lưu trực tiếp bảng quan hệ LC_TP_TieuHao cho tab Tiêu hao — KHÔNG qua BmPhieu.DataJson,
// cùng nguyên tắc với LcCapLieuSiloApi / LcPhoiTronApi. Xem LC_ThanhPhamController (mục 6).

const BASE = "/api/LC_ThanhPham";

export interface DanhMucTieuHaoDto {
  id: number;
  ten: string;
  scope?: number | null;
  nhomId?: number | null;
  tenNhom?: string | null;
  donVi?: string | null;
  donViTieuHao?: string | null;
  tieuHaoTrenTanNhapTay?: boolean;
  thuTu?: number | null;
}

interface TieuHaoDto {
  hangMucId: number;
  chiSoDauCa?: number | null;
  chiSoCuoiCa?: number | null;
  trongCa?: number | null;
  tongNhaMay?: number | null;
  luyKe?: number | null;
  tieuHaoTrenTan?: number | null;
  cum12?: number | null;
  cum5?: number | null;
  cum34?: number | null;
}

const toNumberOrNull = (v: string | number | null | undefined): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export const LcTieuHaoApi = {
  /** scope: 1 = TP1, 2 = TP2 — lọc hạng mục dùng-chung + hạng mục riêng của đúng scope đó */
  getDanhMuc: async (scope: number): Promise<DanhMucTieuHaoDto[]> =>
    ((await apiService.get(`${BASE}/danh-muc-tieu-hao`, { params: { scope } })) as DanhMucTieuHaoDto[]) ?? [],

  /** scope: 1 = TP1, 2 = TP2 (xem thanhPhamToScope) */
  getByPhieu: async (phieuId: string, scope: number): Promise<TieuHaoRow[]> => {
    const list =
      ((await apiService.get(`${BASE}/tieu-hao`, { params: { phieuId, scope } })) as TieuHaoDto[]) ?? [];
    return list.map((x) => ({
      key: `hm-${x.hangMucId}`,
      hangMucId: x.hangMucId,
      chiSoDauCa: x.chiSoDauCa ?? null,
      chiSoCuoiCa: x.chiSoCuoiCa ?? null,
      trongCa: x.trongCa ?? null,
      tongNhaMay: x.tongNhaMay ?? null,
      luyKe: x.luyKe ?? null,
      tieuHaoTrenTan: x.tieuHaoTrenTan ?? null,
      cum12: x.cum12 ?? null,
      cum5: x.cum5 ?? null,
      cum34: x.cum34 ?? null,
    }));
  },

  /** Replace all consumption rows for a scope. Formula-backed values are recalculated by the backend on save. */
  save: async (phieuId: string, scope: number, rows: TieuHaoRow[]): Promise<void> => {
    const items = rows
      .map((r) => ({
        hangMucId: r.hangMucId,
        chiSoDauCa: toNumberOrNull(r.chiSoDauCa),
        chiSoCuoiCa: toNumberOrNull(r.chiSoCuoiCa),
        trongCa: toNumberOrNull(r.trongCa),
        tongNhaMay: toNumberOrNull(r.tongNhaMay),
        tieuHaoTrenTan: toNumberOrNull(r.tieuHaoTrenTan),
        cum12: toNumberOrNull(r.cum12),
        cum34: toNumberOrNull(r.cum34),
      }))
      .filter((x) => Object.entries(x).some(([k, v]) => k !== "hangMucId" && v !== null));
    await apiService.put(`${BASE}/tieu-hao`, items, { params: { phieuId, scope } });
  },
};
