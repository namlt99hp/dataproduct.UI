import apiService from "./ApiService";
import type {
  LcSilo,
  LcSiloPayload,
  LcCumThap,
  LcCumThapPayload,
  LcSiloTon,
  LcSiloTonPayload,
  TestCongThucResult,
  LcPagedResult,
} from "../models/LcDanhMucModel";

// Backend trả PascalCase hoặc camelCase tùy serializer — map linh hoạt cả hai.
interface BackendLcSilo {
  id?: number; Id?: number;
  scope?: number; Scope?: number;
  siloSo?: number; SiloSo?: number;
  tenSilo?: string | null; TenSilo?: string | null;
  loaiSilo?: string; LoaiSilo?: string;
  thuTu?: number | null; ThuTu?: number | null;
  ngayTao?: string | null; NgayTao?: string | null;
}

interface BackendLcCumThap {
  id?: number; Id?: number;
  scope?: number; Scope?: number;
  ma?: string; Ma?: string;
  ten?: string | null; Ten?: string | null;
  thuTu?: number | null; ThuTu?: number | null;
  ngayTao?: string | null; NgayTao?: string | null;
}

const toSiloModel = (x: BackendLcSilo): LcSilo => ({
  id: x.id ?? x.Id ?? 0,
  scope: x.scope ?? x.Scope ?? 0,
  siloSo: x.siloSo ?? x.SiloSo ?? 0,
  tenSilo: x.tenSilo ?? x.TenSilo ?? null,
  loaiSilo: x.loaiSilo ?? x.LoaiSilo ?? "THAN",
  thuTu: x.thuTu ?? x.ThuTu ?? null,
  ngayTao: x.ngayTao ?? x.NgayTao ?? null,
});

const toCumThapModel = (x: BackendLcCumThap): LcCumThap => ({
  id: x.id ?? x.Id ?? 0,
  scope: x.scope ?? x.Scope ?? 0,
  ma: x.ma ?? x.Ma ?? "",
  ten: x.ten ?? x.Ten ?? null,
  thuTu: x.thuTu ?? x.ThuTu ?? null,
  ngayTao: x.ngayTao ?? x.NgayTao ?? null,
});

interface BackendLcSiloTon {
  id?: number; Id?: number;
  scope?: number; Scope?: number;
  tenSilo?: string; TenSilo?: string;
  loaiLieu?: string; LoaiLieu?: string;
  tenNhapLieu?: string; TenNhapLieu?: string;
  congThuc?: string; CongThuc?: string;
  idCumSanXuat?: number | null; ID_CumSanXuat?: number | null;
  cheDoSanLuong?: LcSiloTon["cheDoSanLuong"]; CheDoSanLuong?: LcSiloTon["cheDoSanLuong"];
  ngayTao?: string | null; NgayTao?: string | null;
}

interface BackendTestCongThucResult {
  ketQua?: number | null; KetQua?: number | null;
  loi?: string | null; Loi?: string | null;
}

const toSiloTonModel = (x: BackendLcSiloTon): LcSiloTon => ({
  id: x.id ?? x.Id ?? 0,
  scope: x.scope ?? x.Scope ?? 0,
  tenSilo: x.tenSilo ?? x.TenSilo ?? "",
  loaiLieu: (x.loaiLieu ?? x.LoaiLieu ?? "MM_10_80") as LcSiloTon["loaiLieu"],
  tenNhapLieu: x.tenNhapLieu ?? x.TenNhapLieu ?? "Chiều cao",
  congThuc: x.congThuc ?? x.CongThuc ?? "",
  idCumSanXuat: x.idCumSanXuat ?? x.ID_CumSanXuat ?? null,
  cheDoSanLuong: x.cheDoSanLuong ?? x.CheDoSanLuong ?? "CHUA_CAU_HINH",
  ngayTao: x.ngayTao ?? x.NgayTao ?? null,
});

interface BackendPagedResult<T> {
  data?: T[]; Data?: T[];
  totalRecords?: number; TotalRecords?: number;
  page?: number; Page?: number;
  pageSize?: number; PageSize?: number;
  totalPages?: number; TotalPages?: number;
}

const toPagedResult = <T, U>(res: BackendPagedResult<T>, mapper: (item: T) => U, page: number, pageSize: number): LcPagedResult<U> => {
  const data = res.data ?? res.Data ?? [];
  return {
    data: data.map(mapper),
    totalRecords: res.totalRecords ?? res.TotalRecords ?? data.length,
    page: res.page ?? res.Page ?? page,
    pageSize: res.pageSize ?? res.PageSize ?? pageSize,
    totalPages: res.totalPages ?? res.TotalPages ?? Math.ceil((res.totalRecords ?? res.TotalRecords ?? data.length) / pageSize),
  };
};

export const LcSiloApi = {
  search: async (scope?: number | null): Promise<LcSilo[]> => {
    const params = scope != null ? { scope } : undefined;
    const response = (await apiService.get("/api/LC_Silo", { params })) as BackendLcSilo[];
    return Array.isArray(response) ? response.map(toSiloModel) : [];
  },
  searchPaged: async (params: { scope?: number | null; searchText?: string; loaiSilo?: string; page: number; pageSize: number }): Promise<LcPagedResult<LcSilo>> => {
    const response = (await apiService.get("/api/LC_Silo/search", { params })) as BackendPagedResult<BackendLcSilo>;
    return toPagedResult(response, toSiloModel, params.page, params.pageSize);
  },
  create: async (payload: LcSiloPayload): Promise<LcSilo> => {
    const response = (await apiService.post("/api/LC_Silo", payload)) as BackendLcSilo;
    return toSiloModel(response);
  },
  update: async (id: number, payload: LcSiloPayload): Promise<void> => {
    await apiService.put(`/api/LC_Silo/${id}`, payload);
  },
  delete: async (id: number): Promise<void> => {
    await apiService.delete(`/api/LC_Silo/${id}`);
  },
};

export const LcCumThapApi = {
  search: async (scope?: number | null): Promise<LcCumThap[]> => {
    const params = scope != null ? { scope } : undefined;
    const response = (await apiService.get("/api/LC_CumThap", { params })) as BackendLcCumThap[];
    return Array.isArray(response) ? response.map(toCumThapModel) : [];
  },
  searchPaged: async (params: { scope?: number | null; searchText?: string; page: number; pageSize: number }): Promise<LcPagedResult<LcCumThap>> => {
    const response = (await apiService.get("/api/LC_CumThap/search", { params })) as BackendPagedResult<BackendLcCumThap>;
    return toPagedResult(response, toCumThapModel, params.page, params.pageSize);
  },
  create: async (payload: LcCumThapPayload): Promise<LcCumThap> => {
    const response = (await apiService.post("/api/LC_CumThap", payload)) as BackendLcCumThap;
    return toCumThapModel(response);
  },
  update: async (id: number, payload: LcCumThapPayload): Promise<void> => {
    await apiService.put(`/api/LC_CumThap/${id}`, payload);
  },
  delete: async (id: number): Promise<void> => {
    await apiService.delete(`/api/LC_CumThap/${id}`);
  },
};

export const LcSiloTonApi = {
  search: async (scope?: number | null): Promise<LcSiloTon[]> => {
    const params = scope != null ? { scope } : undefined;
    const response = (await apiService.get("/api/LC_SiloTon", { params })) as BackendLcSiloTon[];
    return Array.isArray(response) ? response.map(toSiloTonModel) : [];
  },
  searchPaged: async (params: { scope?: number | null; searchText?: string; loaiLieu?: string; cheDoSanLuong?: string; page: number; pageSize: number }): Promise<LcPagedResult<LcSiloTon>> => {
    const response = (await apiService.get("/api/LC_SiloTon/search", { params })) as BackendPagedResult<BackendLcSiloTon>;
    return toPagedResult(response, toSiloTonModel, params.page, params.pageSize);
  },
  create: async (payload: LcSiloTonPayload): Promise<LcSiloTon> => {
    const response = (await apiService.post("/api/LC_SiloTon", payload)) as BackendLcSiloTon;
    return toSiloTonModel(response);
  },
  update: async (id: number, payload: LcSiloTonPayload): Promise<void> => {
    await apiService.put(`/api/LC_SiloTon/${id}`, payload);
  },
  delete: async (id: number): Promise<void> => {
    await apiService.delete(`/api/LC_SiloTon/${id}`);
  },
  testCongThuc: async (congThuc: string, giaTriNhap: number): Promise<TestCongThucResult> => {
    const res = (await apiService.post("/api/LC_SiloTon/test-cong-thuc", {
      congThuc,
      giaTriNhap,
    })) as BackendTestCongThucResult;
    return {
      ketQua: res.ketQua ?? res.KetQua ?? null,
      loi: res.loi ?? res.Loi ?? null,
    };
  },
};
