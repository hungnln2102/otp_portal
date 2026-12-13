# Nghiệm thu ngày 13/12/2026

## Profile Adobe và trạng thái không kiểm tra

- Bổ sung `profile_name`, `status_check_enabled` và kiểu trạng thái `unchecked`/`unknown` tại [otp.ts](../src/types/otp.ts).
- [AdobeAccountRecovery.tsx](../src/features/adobe/components/AdobeAccountRecovery.tsx) hiển thị Profile cần chọn độc lập với provider, dùng JSX text và bỏ dòng khi profile rỗng. Khi API trả `status_check_enabled=false`, hiện Không kiểm tra trạng thái và ẩn nút kiểm tra lại ở thẻ chưa xác định.
- `npm.cmd run build` đạt cả TypeScript và Vite. Có cảnh báo hiện hữu về system scripts/fonts được phân giải lúc chạy.
- Playwright local với API giả lập đạt cho profile có dấu và ký tự HTML, nhãn tắt, không có nút kiểm tra lại, chỉ một yêu cầu tra cứu và không tràn ngang tại chiều rộng 1440/390 px.
- Kiểm tra UTF-8/BOM/Mojibake và `git diff --check` trên các file sửa. Không gọi provider thật và chưa triển khai production.
- Backend lưu profile theo dịch vụ Kho Hàng, đã kiểm thử trên database local cách ly. Chi tiết chung tại [báo cáo admin_orderlist](../../admin_orderlist/report/2026-12-13-daily-review.md).
