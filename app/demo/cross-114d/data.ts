/** 160 characters. */
export const TITLE = "Báo giá hạt tiêu đen hữu cơ xuất khẩu quý 4, lịch giao ba container tại cảng Cát Lái và yêu cầu bổ sung chứng thư kiểm dịch, hoá đơn VAT cho từng lô hàng gấp ạ.";
export const ROWS = Array.from({ length: 40 }, (_, i) => ({ id: `r-${i + 1}`, title: `Đơn hàng số ${i + 1}`, from: i % 2 ? "Gia vị Tây Nguyên" : "Công ty Đông Á", box: i % 2 ? "open" : "closed", total: 120 + i * 7 }));
export const PARAGRAPHS = Array.from({ length: 30 }, (_, i) => `Đoạn ${i + 1}: Chúng tôi đã kiểm tra tồn kho và lịch tàu dự kiến trong tuần tới. Vui lòng xác nhận số lượng cuối cùng trước 15:00.`);
