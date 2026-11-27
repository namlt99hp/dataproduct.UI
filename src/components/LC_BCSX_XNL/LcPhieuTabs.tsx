import { useMemo } from "react";
import { Tabs } from "antd";
import { getTabsForThanhPham, type ThanhPham, type LcPhieuTables } from "./lcTabsConfig";
import TabPlaceholder from "./TabPlaceholder";
import TabCapLieuSilo from "./TabCapLieuSilo";
import TabPhoiTron from "./TabPhoiTron";
import TabThapPheu from "./TabThapPheu";
import TabSanLuongCoc from "./TabSanLuongCoc";
import TabSuCo from "./TabSuCo";
import TabCocTonSilo from "./TabCocTonSilo";
import TabXuatCapCoc from "./TabXuatCapCoc";
import TabTieuHao from "./TabTieuHao";
import TabChatLuongCoc from "./TabChatLuongCoc";

export type { LcPhieuTables };

/**
 * Khung tab dùng chung cho TP1 và TP2 (LC_02_Prompt_Vibecoding_V5.md mục 2.1: "Mỗi vùng
 * = 1 tab UI... dùng chung TP1/TP2"). Dùng lại ở cả trang Tạo phiếu (editable=true) và
 * trang Chi tiết (editable=false).
 *
 * Mỗi bảng con của mọi vùng gộp vào 1 object `LcPhieuTables` (định nghĩa ở lcTabsConfig.ts)
 * để trang cha chỉ cần giữ 1 state, tránh tăng số lượng props mỗi khi thêm 1 vùng mới
 * (xem LC_02 mục 3 lộ trình từng lát cắt — còn 9 vùng nữa sẽ bổ sung dần).
 */
export interface LcPhieuTabsProps {
  thanhPham: ThanhPham | null | undefined;
  editable: boolean;
  tables: LcPhieuTables;
  onTablesChange: (patch: Partial<LcPhieuTables>) => void;
  idPhieu?: string;
  ngaySX?: string | null;
  caPhieu?: number | null;
}

const LcPhieuTabs = ({ thanhPham, editable, tables, onTablesChange, idPhieu, ngaySX, caPhieu }: LcPhieuTabsProps) => {
  const tabs = useMemo(() => getTabsForThanhPham(thanhPham), [thanhPham]);

  const items = tabs.map((tab) => {
    let children;
    switch (tab.key) {
      case "capLieuSilo":
        children = (
          <TabCapLieuSilo
            thanhPham={thanhPham}
            editable={editable}
            capLieuRows={tables.capLieu}
            onCapLieuChange={(rows) => onTablesChange({ capLieu: rows })}
            coHatNghien1Rows={tables.coHatNghien1}
            onCoHatNghien1Change={(rows) => onTablesChange({ coHatNghien1: rows })}
            idPhieu={idPhieu}
          />
        );
        break;
      case "phoiTron":
        children = (
          <TabPhoiTron
            thanhPham={thanhPham}
            editable={editable}
            cards={tables.phoiTron}
            onChange={(cards) => onTablesChange({ phoiTron: cards })}
            capLieuRows={tables.capLieu}
          />
        );
        break;
      case "thapPheu":
        children = (
          <TabThapPheu
            thanhPham={thanhPham}
            editable={editable}
            pheuRows={tables.pheu}
            onPheuChange={(rows) => onTablesChange({ pheu: rows })}
            thapRows={tables.thap}
            onThapChange={(rows) => onTablesChange({ thap: rows })}
            phanTich={tables.phanTich}
            onPhanTichChange={(rows) => onTablesChange({ phanTich: rows })}
          />
        );
        break;
      case "dapCoc":
        children = (
          <TabSanLuongCoc
            thanhPham={thanhPham}
            editable={editable}
            dapCoc={tables.dapCoc}
            onDapCocChange={(rows) => onTablesChange({ dapCoc: rows })}
            cocChuyenNhaSang={tables.cocChuyenNhaSang}
            onCocChuyenNhaSangChange={(rows) => onTablesChange({ cocChuyenNhaSang: rows })}
            sanLuong={tables.sanLuong}
            buiCoc={tables.buiCoc}
            onBuiCocChange={(row) => onTablesChange({ buiCoc: row })}
            buiCocXuat={tables.buiCocXuat}
            onBuiCocXuatChange={(rows) => onTablesChange({ buiCocXuat: rows })}
          />
        );
        break;
      case "suCo":
        children = (
          <TabSuCo
            thanhPham={thanhPham}
            editable={editable}
            nhanSu={tables.nhanSu}
            onNhanSuChange={(rows) => onTablesChange({ nhanSu: rows })}
            suCo={tables.suCo}
            onSuCoChange={(rows) => onTablesChange({ suCo: rows })}
            ghiChuCa={tables.ghiChuCa}
            onGhiChuCaChange={(rows) => onTablesChange({ ghiChuCa: rows })}
          />
        );
        break;
      case "tonCoc":
        children = (
          <TabCocTonSilo
            editable={editable}
            thanhPham={thanhPham}
            cums={tables.tonCoc}
            onChange={(cums) => onTablesChange({ tonCoc: cums })}
          />
        );
        break;
      case "xuatCapCoc":
        children = (
          <TabXuatCapCoc
            editable={editable}
            thanhPham={thanhPham}
            idPhieu={idPhieu}
            ngaySX={ngaySX}
            caPhieu={caPhieu}
            slots={tables.xuatCapCoc}
            onChange={(slots) => onTablesChange({ xuatCapCoc: slots })}
          />
        );
        break;
      case "chatLuongCoc":
        children = (
          <TabChatLuongCoc
            thanhPham={thanhPham}
            editable={editable}
            rows={tables.chatLuongCoc}
            onChange={(rows) => onTablesChange({ chatLuongCoc: rows })}
            coHatCocRows={tables.coHatCoc}
            onCoHatCocChange={(rows) => onTablesChange({ coHatCoc: rows })}
          />
        );
        break;
      case "tieuHao":
        children = (
          <TabTieuHao
            thanhPham={thanhPham}
            editable={editable}
            rows={tables.tieuHao}
            onChange={(rows) => onTablesChange({ tieuHao: rows })}
          />
        );
        break;
      default:
        children = <TabPlaceholder tab={tab} />;
    }
    return { key: tab.key, label: tab.label, children };
  });

  return <Tabs items={items} />;
};

export default LcPhieuTabs;
