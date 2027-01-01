import type { PlanParams } from './types'

/**
 * Giả định để dựng hình — không phải tiêu chuẩn.
 * Bộ tham số mặc định được chọn sao cho bố cục vừa khít khu 1.524 m²
 * (ranh chữ nhật vát góc trên–phải bằng cạnh 5,784 m) với kích thước ô đỗ xếp sát.
 */
export const DEFAULT_PARAMS: PlanParams = {
  lotArea: 1524,
  bayW: 0.56,
  bayL: 1.85,
  bikeW: 0.5,
  bikeL: 1.7,
  planter: 1,
  aisleSide: 1.4,
  aisleRight: 1.5,
  aisleTop: 1.3,
  aisleBottom: 1.3,
  aisleInter: 1.4,
  aisleEntrance: 1.5,
  aisleCanopy: 1.2,
  minAccess: 1.2,
  gateLane: 1.5,
  gateRearW: 1.2,
  canopyRows: 3,
  midColumns: 1,
  midPerRow: 30,
  // Phương án 850 xe: khu giữa giữ 480; 370 xe còn lại rải đều trong từng hàng
  // và căn giữa đoạn để chừa khoảng trống cân đối ở hai đầu hàng (gần cổng,
  // góc rẽ và lối lấy xe) thay vì khoét lỗ giữa hàng.
  // Viền trên 48 + viền trái 98 + viền phải 92 + mái che 132 = 370.
  // Mọi hàng đều có số cụ thể (không dựa vào sức chứa tối đa) để tải lại trang
  // vẫn đúng 850 xe: 16 hàng khu giữa × 30 = 480; 13 hàng viền + mái che = 370.
  counts: {
    T1A: 30, T1B: 30, T2A: 30, T2B: 30, T3A: 30, T3B: 30, T4A: 30, T4B: 30,
    D1A: 30, D1B: 30, D2A: 30, D2B: 30, D3A: 30, D3B: 30, D4A: 30, D4B: 30,
    VTA: 24,
    VTB: 24,
    TL1A: 25,
    TL1B: 25,
    TL2A: 24,
    TL2B: 24,
    PR1A: 20,
    PR1B: 20,
    PR2A: 26,
    PR2B: 26,
    MC1: 44,
    MC2: 44,
    MC3: 44,
  },
  verified: {},
}

export const ASSUMPTIONS: { label: string; value: string; note: string }[] = [
  { label: 'Ô đỗ xe máy', value: '0,56 × 1,85 m', note: 'xếp sát, giả định để vừa khu 1.524 m²' },
  { label: 'Hình chiếu xe', value: '0,50 × 1,70 m', note: 'xe máy cỡ nhỏ, có khe hở 3 cm mỗi bên' },
  { label: 'Lối tiếp cận tối thiểu', value: '1,20 m', note: 'ngưỡng để đánh giá có lối kề' },
  { label: 'Ranh khu', value: 'vát 5,784 m', note: 'chữ nhật vát góc trên–phải; chiều sâu suy ra để diện tích đúng 1.524 m²' },
  { label: 'Bồn hoa', value: 'rộng 1,00 m', note: '2 đoạn trái + 2 đoạn phải; đoạn phải trên bắt đầu tại chân cạnh vát' },
  { label: 'Cổng chính · cạnh vát', value: '2 làn × 1,50 m', note: 'khoảng mở 3,00 m; khung xoay theo cạnh vát; không đặt trụ kiểm soát' },
  { label: 'Lối bao phải', value: '1,50 m', note: 'nối làn VÀO xuống bãi (mặc định nới từ 1,40 m)' },
  { label: 'Cổng sau (cạnh trái)', value: 'tạm tính', note: 'bề rộng chưa xác nhận — chỉnh trong bảng Bố cục' },
  { label: 'Mái che', value: 'toàn dải dưới, 3 hàng', note: 'nét đứt, cao độ và độ vươn chưa có' },
]

export const PROVISIONAL_NOTES: { item: string; note: string }[] = [
  { item: 'Ranh khu 1.524 m²', note: 'Bản vẽ ghi cạnh vát 5,784 m ở góc trên–phải nối cạnh trên với cạnh phải. Các cạnh còn lại và chiều sâu suy ra từ diện tích 1.524 m² → vẫn cần đối chiếu toạ độ gốc.' },
  { item: 'Phạm vi 4 đoạn bồn hoa', note: 'Hai đoạn trái và hai đoạn phải lấy theo mô tả phác thảo; điểm đầu/cuối chưa đo. Bồn hoa phải trên bắt đầu tại điểm kết thúc cạnh vát.' },
  { item: 'Cổng sau (cạnh trái)', note: 'Khoảng mở thật trên cạnh trái, ngang lối lưu thông cuối khu giữa, ngay trên mái che, thông ra nhà thi đấu. Bề rộng chưa được xác nhận — số đang dùng là tạm tính, không lấy từ khung chữ trên ảnh phác thảo.' },
  { item: 'Cổng chính trên cạnh vát', note: 'Cạnh vát 5,784 m là chiều dài đoạn cạnh trên bản vẽ, không phải bề rộng thông thủy cửa. Cửa mở 3,00 m = 2 làn × 1,50 m (RA ở phía góc trên, VÀO ở phía bồn hoa phải); phần còn lại của cạnh vát là hàng rào và trụ khung. Vị trí khoảng mở dọc cạnh vát đặt đối xứng theo phác thảo.' },
  { item: 'Dải mái che', note: 'Phủ hết chiều ngang phía dưới; diện tích 844 m² ghi trên bản gốc chưa đối chiếu được.' },
  { item: 'Cách xếp 4 cụm trên / 4 cụm dưới', note: 'Mặc định 1 cột × 4 lớp; có thể đổi sang 2 cột × 2 lớp trong bảng Bố cục.' },
]
