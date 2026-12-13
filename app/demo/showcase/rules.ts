// What each numbered region of the showcase exercises (docs/DESIGN_SYSTEM.md). The numbers match the `Region n` on each
// page by hand: keep them in step.
/** A legend row is a button only while its region `n` is on the page; other rules are seen by trying them. */
export type Rule = { n: number; title: string; text: string; section: string; here?: false };

export const SHELL_RULES: Rule[] = [
  { n: 1, title: "Khung và điều hướng", text: "AppShell trong layout; mục nav có href; đúng một mainAction tô màu brand; avatar giữ giao diện sáng/tối.", section: "§4, §0 Brand colour" },
  { n: 2, title: "Bảng lệnh ⌘K", text: "Một CommandPalette cho cả app: đi tới mọi màn hình, tạo đơn, mở bảng luật này.", section: "§4, §17" },
  { n: 3, title: "Trợ lý cửa sổ nổi", text: "Trợ lý của cả app gắn ở khung: không che trang, thu nhỏ được, đi trang nào cũng còn. Trợ lý riêng của một trang (Đơn hàng) đóng khi rời trang.", section: "§14b", here: false },
];

export const PAGE_RULES: Record<string, Rule[]> = {
  "/demo/showcase/": [
    { n: 3, title: "Một khối chính", text: "Một KpiCard featured, không phải bốn thẻ ngang hàng; xu hướng ghi bằng chữ, không chỉ bằng màu.", section: "§19" },
    { n: 4, title: "Biểu đồ thay chữ", text: "Chart dùng màu chart-1…8, có bảng số liệu kèm theo; thẻ tách nhau bằng tông, không viền, không bóng.", section: "§0, §2, §5" },
    { n: 5, title: "Danh sách chỉ đủ dùng", text: "Dòng chỉ có mã, khách, tiền, trạng thái; số điện thoại nằm trong hồ sơ. Trạng thái là Badge: màu ở icon đặc và chữ ngắn của badge, không tô cả dòng.", section: "§0 Core 3, §3, §15" },
    { n: 6, title: "Đủ trạng thái", text: "Menu ⋯ ở tiêu đề đổi trạng thái: đang tải (skeleton nhịp mờ, không lấp lánh), trống, lỗi (giữ dữ liệu, có Thử lại), không có quyền.", section: "§13, §13b, §13c" },
  ],
  "/demo/showcase/orders/": [
    { n: 3, title: "Thanh tìm và lọc dính", text: "Một lớp dính duy nhất; bộ lọc nằm trên URL; điện thoại có hàng PhoneFilterBar (chế độ xem, Bộ lọc, sắp xếp, Chọn) dưới ô tìm.", section: "§4d, §4e" },
    { n: 4, title: "Bảng và chọn hàng", text: "Cột phụ tự gập khi hẹp; bấm một dòng mở hồ sơ; không có cột checkbox khi chưa chọn.", section: "§4d" },
    { n: 5, title: "Hồ sơ chồng lên danh sách", text: "DetailOverlay mở bằng ?open=, Back đóng, ‹ › chuyển; chi tiết nhạy cảm chỉ ở đây.", section: "§4, §9" },
    { n: 6, title: "Bảo vệ theo rủi ro", text: "Xoá đơn (tiền) hỏi trước rồi vẫn cho Hoàn tác; hoàn tất đơn chạy ngay và cho Hoàn tác.", section: "§0 Core 4, §14c" },
    { n: 7, title: "Biểu mẫu", text: "Nút “Tạo đơn” ở menu: lỗi nằm dưới ô, hỏi khi bỏ dở, Huỷ rồi nút chính; Enter gửi form. Không lặp nút tạo ở tiêu đề trang.", section: "§9b, §14" },
  ],
  "/demo/showcase/inbox/": [
    { n: 3, title: "Danh sách và đọc", text: "ListReaderLayout trong Page fixed: mỗi khung cuộn riêng; điện thoại mở thư toàn màn.", section: "§4a" },
    { n: 4, title: "Thu tiêu đề khi đọc", text: "collapseHeader: cuộn xuống thì tiêu đề thu lại, cuộn lên mở ra.", section: "§4a" },
    { n: 5, title: "Đầu trang đọc", text: "Một hành động chính, phần còn lại trong ⋯; lưu trữ cho Hoàn tác; tên thư lên breadcrumb.", section: "§9, §14c" },
  ],
  "/demo/showcase/settings/": [
    { n: 3, title: "Trang đọc", text: "layout=reading, PillTabs có icon, tab nằm trên URL.", section: "§4a, §4h" },
    { n: 4, title: "Biểu mẫu trang", text: "Field đặt tên cho ô, gợi ý và lỗi dưới ô; rời trang khi chưa lưu sẽ hỏi.", section: "§9b" },
    { n: 5, title: "Vùng nguy hiểm", text: "Hành động phá huỷ đứng riêng, hỏi và nói rõ không hoàn tác được.", section: "§14c" },
  ],
};

/** The routes are compared without the Pages base path and with a trailing slash. */
export const routeOf = (pathname: string | null) => `${(pathname ?? "/demo/showcase").replace(/\/$/, "")}/`;
