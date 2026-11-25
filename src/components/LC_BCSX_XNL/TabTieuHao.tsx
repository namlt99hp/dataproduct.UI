import { useEffect, useMemo, useState } from "react";
import { Empty, Spin, Typography, message } from "antd";
import { LcTieuHaoApi, type DanhMucTieuHaoDto } from "../../services/LcTieuHaoApi";
import { NumberCell } from "./LcExcelGridCells";
import { thanhPhamToScope, type ThanhPham } from "./lcTabsConfig";

/**
 * Vùng "Tiêu hao" — mỗi hạng mục trong danh mục (LC_TP_DanhMucTieuHao) là 1 dòng cố định,
 * gom thành từng bảng theo "Nhóm". Dữ liệu lưu vào bảng quan hệ riêng (LcTieuHaoApi), không qua
 * DataJson của phiếu.
 *
 * TP1.xlsx (dòng 364-372) và TP2.xlsx (dòng 251-259) có cột KHÁC NHAU (xem PhanTichLayout.md
 * dòng 53/77) nên tách dispatcher theo Scope, giống pattern TabChatLuongCoc/TabSuCo:
 * - TP1: Chỉ số đầu ca | Tổng nhà máy (nhập tay, lấy trên MES) | Đơn vị (nhãn .../tấn) | Lũy kế
 *   (CALCULATED). KHÔNG có Chỉ số cuối ca/Trong ca/cột số Tiêu hao-trên-tấn. Công thức gốc phân
 *   bổ theo 3 cụm (Cụm 1-2/Cụm 5/Cụm 3-4) tham chiếu ô trống trong file mẫu thật — bỏ, theo
 *   quyết định người dùng 2026-11-19 (xem SECTION 35 migration).
 * - TP2: Chỉ số đầu ca | Chỉ số cuối ca | Trong ca (nhập tay) | Lũy kế (CALCULATED) | Tiêu hao/
 *   tấn sản phẩm (CALCULATED = LuyKe ÷ LuyKe sản lượng cốc 10-80mm cùng kỳ).
 * Lũy kế/Tiêu hao-trên-tấn chỉ có giá trị SAU khi Lưu phiếu (backend tính, không tính live ở FE).
 */

export interface TieuHaoRow {
  key?: string | number;
  hangMucId: number;
  chiSoDauCa?: string | number | null;
  chiSoCuoiCa?: string | number | null;
  trongCa?: string | number | null;
  tongNhaMay?: string | number | null;
  luyKe?: string | number | null;
  tieuHaoTrenTan?: string | number | null;
}

interface TabTieuHaoProps {
  thanhPham: ThanhPham | null | undefined;
  editable: boolean;
  rows: TieuHaoRow[];
  onChange: (rows: TieuHaoRow[]) => void;
}

const NHOM_KHAC = "Khác";

const fmt = (v: string | number | null | undefined) => {
  if (v === null || v === undefined || v === "") return "";
  const n = Number(v);
  return Number.isFinite(n) ? n.toLocaleString("en-US", { maximumFractionDigits: 4 }) : String(v);
};

const toNumOrNull = (v: string | number | null | undefined): number | null =>
  v === null || v === undefined || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null;

const th = "border border-gray-300 px-2 py-1.5 text-center font-medium leading-tight text-gray-700";

const TabTieuHao = ({ thanhPham, editable, rows, onChange }: TabTieuHaoProps) => {
  const scope = thanhPhamToScope(thanhPham);
  const { danhMuc, loading, nhomList, rowByHangMuc } = useTieuHaoDanhMuc(scope, rows, onChange);

  const patchRow = (hangMucId: number, patch: Partial<TieuHaoRow>) =>
    onChange(rows.map((r) => (r.hangMucId === hangMucId ? { ...r, ...patch } : r)));

  if (loading && !danhMuc.length) return <Spin />;
  if (!danhMuc.length) {
    return <Empty description="Chưa có danh mục hạng mục tiêu hao" image={Empty.PRESENTED_IMAGE_SIMPLE} />;
  }

  return (
    <>
      {nhomList.map(([nhomKey, nhom, items], index) => (
        <div key={nhomKey} style={{ marginBottom: 20 }}>
          <Typography.Text strong style={{ display: "block", padding: "4px 0" }}>
            {index + 1}. {nhom}
          </Typography.Text>
          {scope === 1 ? (
            <TieuHaoTp1Table items={items} editable={editable} rowByHangMuc={rowByHangMuc} patchRow={patchRow} />
          ) : (
            <TieuHaoTp2Table items={items} editable={editable} rowByHangMuc={rowByHangMuc} patchRow={patchRow} />
          )}
        </div>
      ))}
    </>
  );
};

// Tải danh mục theo scope + tự bổ sung dòng còn thiếu cho mỗi hạng mục (khi danh mục tải xong
// hoặc khi phiếu nạp lại dữ liệu đã lưu — chỉ có các hạng mục đã nhập số liệu).
function useTieuHaoDanhMuc(
  scope: number | undefined,
  rows: TieuHaoRow[],
  onChange: (rows: TieuHaoRow[]) => void
) {
  const [danhMuc, setDanhMuc] = useState<DanhMucTieuHaoDto[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!scope) return;
    let cancelled = false;
    setLoading(true);
    LcTieuHaoApi.getDanhMuc(scope)
      .then((list) => !cancelled && setDanhMuc(list))
      .catch(() => message.error("Không tải được danh mục hạng mục tiêu hao"))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [scope]);

  useEffect(() => {
    if (!danhMuc.length) return;
    const missing = danhMuc.filter((d) => !rows.some((r) => r.hangMucId === d.id));
    if (missing.length) {
      onChange([...rows, ...missing.map((d) => ({ key: `hm-${d.id}`, hangMucId: d.id }))]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [danhMuc, rows]);

  const nhomList = useMemo(() => {
    // Gom theo NhomId (thứ tự nhóm theo Id, nhóm "Khác" cuối cùng); tên nhóm lấy từ LC_TP_NhomTieuHao
    const groups = new Map<number | null, { ten: string; items: DanhMucTieuHaoDto[] }>();
    danhMuc.forEach((d) => {
      const id = d.nhomId ?? null;
      const g = groups.get(id) ?? { ten: d.tenNhom?.trim() || NHOM_KHAC, items: [] };
      g.items.push(d);
      groups.set(id, g);
    });
    return Array.from(groups.entries())
      .sort(([a], [b]) => (a ?? Infinity) - (b ?? Infinity))
      .map(([id, g]) => [String(id ?? "none"), g.ten, g.items] as const);
  }, [danhMuc]);

  const rowByHangMuc = useMemo(() => new Map(rows.map((r) => [r.hangMucId, r])), [rows]);

  return { danhMuc, loading, nhomList, rowByHangMuc };
}

interface TieuHaoTableProps {
  items: DanhMucTieuHaoDto[];
  editable: boolean;
  rowByHangMuc: Map<number, TieuHaoRow>;
  patchRow: (hangMucId: number, patch: Partial<TieuHaoRow>) => void;
}

type NumField = "chiSoDauCa" | "chiSoCuoiCa" | "trongCa" | "tongNhaMay";

function useNumberCell(editable: boolean, rowByHangMuc: Map<number, TieuHaoRow>, patchRow: TieuHaoTableProps["patchRow"]) {
  return (hm: DanhMucTieuHaoDto, field: NumField, onValue?: (row: TieuHaoRow, value: number | null) => void) => {
    const row = rowByHangMuc.get(hm.id);
    if (!row) return null;
    if (!editable) return fmt(row[field]);

    return (
      <NumberCell
        value={toNumOrNull(row[field])}
        step={0.01}
        onCommit={(value) => (onValue ? onValue(row, value) : patchRow(hm.id, { [field]: value }))}
      />
    );
  };
}

// TP1.xlsx dòng 364-372: Hạng mục | Chỉ số đầu ca | Tổng nhà máy (nhập tay) | Đơn vị (nhãn) |
// Lũy kế (đọc, CALCULATED).
function TieuHaoTp1Table({ items, editable, rowByHangMuc, patchRow }: TieuHaoTableProps) {
  const renderNumberCell = useNumberCell(editable, rowByHangMuc, patchRow);

  return (
    <div className="w-full overflow-hidden">
      <table className="w-full table-fixed border-collapse text-xs">
        <colgroup>
          <col style={{ width: "30%" }} />
          <col style={{ width: "17%" }} />
          <col style={{ width: "17%" }} />
          <col style={{ width: "18%" }} />
          <col style={{ width: "18%" }} />
        </colgroup>
        <thead>
          <tr className="bg-gray-50">
            <th className={th}>Hạng mục</th>
            <th className={th}>Chỉ số đầu ca</th>
            <th className={th}>Tổng nhà máy</th>
            <th className={th}>Đơn vị</th>
            <th className={th}>Lũy kế</th>
          </tr>
        </thead>
        <tbody>
          {items.map((hm) => (
            <tr key={hm.id} className="hover:bg-blue-50/50">
              <td className="border border-gray-300 px-2 py-1">
                {hm.ten}
                {hm.donVi ? <span className="text-gray-500"> ({hm.donVi})</span> : null}
              </td>
              <td className="border border-gray-300 p-0 text-right">{renderNumberCell(hm, "chiSoDauCa")}</td>
              <td className="border border-gray-300 p-0 text-right">{renderNumberCell(hm, "tongNhaMay")}</td>
              <td className="border border-gray-300 px-2 py-1 text-center text-gray-500">
                {hm.donViTieuHao || ""}
              </td>
              <td className="border border-gray-300 px-2 py-1 text-right">
                {fmt(rowByHangMuc.get(hm.id)?.luyKe)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// TP2.xlsx dòng 251-259: Hạng mục | Chỉ số đầu ca | Chỉ số cuối ca | Trong ca (nhập tay) | Lũy kế
// (đọc, CALCULATED) | Tiêu hao/tấn sản phẩm (đọc, CALCULATED) + Đơn vị.
function TieuHaoTp2Table({ items, editable, rowByHangMuc, patchRow }: TieuHaoTableProps) {
  const renderNumberCell = useNumberCell(editable, rowByHangMuc, patchRow);

  // Sửa đầu ca / cuối ca thì gợi ý luôn "Trong ca" = cuối - đầu (vẫn sửa tay được).
  const onChiSoChange = (row: TieuHaoRow, field: "chiSoDauCa" | "chiSoCuoiCa", val: number | null) => {
    const next = { ...row, [field]: val };
    const dau = toNumOrNull(next.chiSoDauCa);
    const cuoi = toNumOrNull(next.chiSoCuoiCa);
    const patch: Partial<TieuHaoRow> = { [field]: val };
    if (dau !== null && cuoi !== null) patch.trongCa = Number((cuoi - dau).toFixed(2));
    patchRow(row.hangMucId, patch);
  };

  return (
    <div className="w-full overflow-hidden">
      <table className="w-full table-fixed border-collapse text-xs">
        <colgroup>
          <col style={{ width: "24%" }} />
          <col style={{ width: "14%" }} />
          <col style={{ width: "14%" }} />
          <col style={{ width: "14%" }} />
          <col style={{ width: "14%" }} />
          <col style={{ width: "20%" }} />
        </colgroup>
        <thead>
          <tr className="bg-gray-50">
            <th className={th}>Hạng mục</th>
            <th className={th}>Chỉ số đầu ca</th>
            <th className={th}>Chỉ số cuối ca</th>
            <th className={th}>Trong ca</th>
            <th className={th}>Lũy kế</th>
            <th className={th}>Tiêu hao / tấn sản phẩm</th>
          </tr>
        </thead>
        <tbody>
          {items.map((hm) => (
            <tr key={hm.id} className="hover:bg-blue-50/50">
              <td className="border border-gray-300 px-2 py-1">
                {hm.ten}
                {hm.donVi ? <span className="text-gray-500"> ({hm.donVi})</span> : null}
              </td>
              <td className="border border-gray-300 p-0 text-right">
                {renderNumberCell(hm, "chiSoDauCa", (row, value) => onChiSoChange(row, "chiSoDauCa", value))}
              </td>
              <td className="border border-gray-300 p-0 text-right">
                {renderNumberCell(hm, "chiSoCuoiCa", (row, value) => onChiSoChange(row, "chiSoCuoiCa", value))}
              </td>
              <td className="border border-gray-300 p-0 text-right">{renderNumberCell(hm, "trongCa")}</td>
              <td className="border border-gray-300 px-2 py-1 text-right">
                {fmt(rowByHangMuc.get(hm.id)?.luyKe)}
              </td>
              <td className="border border-gray-300 px-2 py-1 text-right">
                {fmt(rowByHangMuc.get(hm.id)?.tieuHaoTrenTan)}
                {hm.donViTieuHao ? <span className="px-1 text-gray-500">{hm.donViTieuHao}</span> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default TabTieuHao;
