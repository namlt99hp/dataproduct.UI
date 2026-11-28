import { Button, Tag } from "antd";
import { CheckCircleOutlined, CloseCircleOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { FilterFieldConfig } from "../../../components/PhieuFilterCard";
import ThongKePhieuCommon, {
  type ChotResult,
  type ExtraActionsCtx,
  type TableRecord,
} from "../../../components/ThongKePhieuCommon";
import { DEFAULT_TINH_TRANG_OPTIONS } from "../../../utils/ConfigDefault/thongKePhieuDefaults";
import type { SearchPhieuRequest } from "../../../models/Phieu";
import type { PhieuFilterValues } from "../../../components/PhieuFilterCard";
import { PhieuApi } from "../../../services/PhieuApi";
import { PHIEU_STATUS_CONFIG } from "../../../utils/constants/TrangThaiPhieuDisplay";
import { BM_CONFIG } from "../../../utils/configs/BieuMauConst";
import { TrangThaiPhieuConst } from "../../../utils/constants/TrangThaiPhieuConstant";

const MABM_LIST: string[] = [
  BM_CONFIG.TKVV.TKVV_BB_SanLuong,
  BM_CONFIG.TKVV.TKVV_BC_SanLuongChiPhi,
  BM_CONFIG.TKVV.TKVV_TonSilo,
];

const LOAI_BM_TO_MABM: Record<string, string> = {
  BBSanLuong: BM_CONFIG.TKVV.TKVV_BB_SanLuong,
  BCSanLuongChiPhi: BM_CONFIG.TKVV.TKVV_BC_SanLuongChiPhi,
  TonSilo: BM_CONFIG.TKVV.TKVV_TonSilo,
};

const getDetailPath = (maBm: string, idphieu: string): string => {
  switch (maBm) {
    case BM_CONFIG.TKVV.TKVV_BB_SanLuong:
      return `/chitietsanluongtkvv/${idphieu}`;
    case BM_CONFIG.TKVV.TKVV_BC_SanLuongChiPhi:
      return `/chitietbaocaoslcptkvv/${idphieu}`;
    case BM_CONFIG.TKVV.TKVV_TonSilo:
      return `/chitiettonsilotkvv/${idphieu}`;
    default:
      return `/`;
  }
};

const normalizeNum = (v: unknown): number | null => {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
};

interface ThongKePhieuTKVVProps {
  type?: string;
}

const ThongKePhieuTKVV = ({ type }: ThongKePhieuTKVVProps) => {
  const navigate = useNavigate();
  const [checkLoading, setCheckLoading] = useState(false);

  const transformFilters = useCallback(
    (filters: PhieuFilterValues): Partial<SearchPhieuRequest> => {
      const loaiBMList =
        (filters.loaiBM as (string | number)[] | undefined) ?? [];
      const maBmList =
        loaiBMList.length > 0
          ? loaiBMList.map((k) => LOAI_BM_TO_MABM[String(k)]).filter(Boolean)
          : null;
      return {
        tuNgay: (filters.ngaySXFrom || filters.fromDate || null) as
          | string
          | null,
        denNgay: (filters.ngaySXTo || filters.toDate || null) as string | null,
        searchText: (filters.soPhieu || null) as string | null,
        tinhTrang: normalizeNum(filters.tinhTrang),
        ...(maBmList ? { maBmList, maBm: null } : {}),
      };
    },
    [],
  );

  const filterFieldsConfig = useMemo<FilterFieldConfig[]>(
    () => [
      {
        key: "loaiBM",
        label: "Loại biểu mẫu",
        type: "multiselect",
        options: [
          { label: "Biên bản sản lượng", value: "BBSanLuong" },
          { label: "Báo cáo sản lượng & chi phí", value: "BCSanLuongChiPhi" },
          { label: "Sổ theo dõi XNT Silo", value: "TonSilo" },
        ],
      },
      {
        key: "ngaySX",
        label: "Ngày lập phiếu",
        type: "dateRange",
        placeholder: "Khoảng ngày",
      },
      {
        key: "soPhieu",
        label: "Số phiếu",
        type: "text",
        placeholder: "Số phiếu...",
      },
      {
        key: "tinhTrang",
        label: "Tình trạng",
        type: "select",
        options: DEFAULT_TINH_TRANG_OPTIONS,
      },
    ],
    [],
  );

  const columns = useMemo(
    () => [
      {
        title: <b>Số Phiếu</b>,
        dataIndex: "soPhieu",
        key: "soPhieu",
        width: 300,
        render: (text: string, record: TableRecord) => (
          <b
            style={{ color: "#1976d2", cursor: "pointer" }}
            onClick={(e: React.MouseEvent) => {
              e.stopPropagation();
              const maBm = record.maBm as string;
              const path = getDetailPath(maBm, record.idphieu);
              if (path === "/") return;
              navigate(path, { state: { idphieu: record.idphieu } });
            }}
          >
            {text}
          </b>
        ),
      },
      {
        title: "Quy trình",
        dataIndex: "maBm",
        key: "maBm",
        width: 250,
        ellipsis: true,
      },
      {
        title: "Ngày lập phiếu",
        dataIndex: "ngaySX",
        key: "ngaySX",
        width: 200,
        render: (value: string) =>
          value ? dayjs(value).format("DD/MM/YYYY") : "-",
      },
      {
        title: "Người tạo",
        dataIndex: "nguoiTaoId",
        key: "nguoiTaoId",
        width: 200,
        ellipsis: true,
      },
      {
        title: "Trạng thái",
        dataIndex: "tinhTrang",
        key: "tinhTrang",
        width: 180,
        render: (status: number) => (
          <Tag color={PHIEU_STATUS_CONFIG[status]?.color || "default"}>
            {PHIEU_STATUS_CONFIG[status]?.text || status}
          </Tag>
        ),
      },
    ],
    [navigate],
  );

  const handleChotBatch = useCallback(
    async (ids: string[]): Promise<ChotResult> => {
      await PhieuApi.chotNhieuPhieu(ids, TrangThaiPhieuConst.DaChot);
      return { successCount: ids.length, failures: [] };
    },
    [],
  );

  const handleHuyChotBatch = useCallback(
    async (ids: string[]): Promise<ChotResult> => {
      await PhieuApi.chotNhieuPhieu(ids, TrangThaiPhieuConst.HoanThanh);
      return { successCount: ids.length, failures: [] };
    },
    [],
  );

  const handleCheckPhieu = useCallback(
    async (isCheck: number, ctx: ExtraActionsCtx) => {
      if (ctx.selectedKeys.length === 0) return;
      try {
        setCheckLoading(true);
        await PhieuApi.checkNhieuPhieu(ctx.selectedKeys, isCheck);
        ctx.refetch();
      } finally {
        setCheckLoading(false);
      }
    },
    [],
  );

  const renderExtraActions = useCallback(
    (ctx: ExtraActionsCtx) => (
      <>
        <Button
          icon={<CheckCircleOutlined />}
          disabled={ctx.selectedKeys.length === 0}
          loading={checkLoading}
          onClick={() => handleCheckPhieu(1, ctx)}
        >
          Check ({ctx.selectedKeys.length})
        </Button>
        <Button
          icon={<CloseCircleOutlined />}
          danger
          disabled={ctx.selectedKeys.length === 0}
          loading={checkLoading}
          onClick={() => handleCheckPhieu(0, ctx)}
        >
          Bỏ check ({ctx.selectedKeys.length})
        </Button>
      </>
    ),
    [checkLoading, handleCheckPhieu],
  );

  return (
    <ThongKePhieuCommon
      maBmList={MABM_LIST}
      title="Tổng hợp phiếu TKVV"
      type={type}
      columns={columns}
      filterFields={filterFieldsConfig}
      transformFilters={transformFilters}
      onChotPhieu={handleChotBatch}
      onHuyChotPhieu={handleHuyChotBatch}
      renderExtraActions={renderExtraActions}
      rowClickToggleSelect
    />
  );
};

export default ThongKePhieuTKVV;
