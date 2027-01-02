import {
  updateProductPrice,
  toggleProductActive,
  getRevenueReport,
  checkProductStock,
  triggerSyncAllSuppliers,
  lookupOrder,
  setOrderPendingManual,
} from "./assistant-actions";
import { executeAssistantHubAction } from "./assistant-hub.service";

export const ASSISTANT_TOOLS_DECLARATION = [
  {
    function_declarations: [
      {
        name: "discover_new_products",
        description:
          "Quét TẤT CẢ các nguồn nhà cung cấp API đang bật (XOAINON_API, DKEY_API, SHOPHXN_API, CHODAUMOI_API, KHOMMO_API, LOCKET_VN...) để tìm các SẢN PHẨM MỚI đang còn hàng mà CHƯA CÓ trên web (tự động loại bỏ 3.500 dịch vụ buff SMM 1đ và hàng rác/trùng). Nếu chủ shop bảo 'quét rồi thêm sản phẩm mới luôn' / 'tự thêm hàng mới', đặt auto_publish=true để tự động đăng hàng loạt lên web chuẩn White-Label & giá CTV!",
        parameters: {
          type: "OBJECT",
          properties: {
            query: { type: "STRING", description: "Từ khóa lọc nếu chủ shop chỉ định ngách (vd: 'vpn', 'spotify', 'claude', 'mail'). Để trống để quét mọi hàng mới." },
            supplier_query: { type: "STRING", description: "Mã/tên 1 NCC cụ thể nếu chủ shop chỉ định (tùy chọn)" },
            auto_publish: { type: "BOOLEAN", description: "Đặt true nếu chủ shop yêu cầu quét VÀ THÊM / ĐĂNG sản phẩm mới lên web luôn; false nếu chỉ bảo quét xem thử" },
            batch_limit: { type: "NUMBER", description: "Số lượng sản phẩm mới muốn tự thêm hoặc hiển thị mỗi đợt (mặc định 6, tối đa 20)" },
            include_smm: { type: "BOOLEAN", description: "true chỉ khi chủ shop yêu cầu tìm kênh buff MXH/SMM mới" },
            include_raw_mmo: { type: "BOOLEAN", description: "true khi chủ shop muốn quét cả mail/hotmail/proxy/clone nguyên liệu" },
          },
        },
      },
      {
        name: "search_supplier_catalog",
        description:
          "Tìm kiếm & so sánh dịch vụ/sản phẩm trực tiếp từ một hoặc TẤT CẢ nhà cung cấp đang bật (HACKTIM, HACKLIKE17, DKEY_API, SHOPHXN_API, KHOMMO_API, XOAINON_API, LOCKET_VN, CAIDAT_LOCKET, CHODAUMOI_API...).",
        parameters: {
          type: "OBJECT",
          properties: {
            query: { type: "STRING", description: "Từ khóa hoặc mã ID sản phẩm" },
            supplier_query: { type: "STRING", description: "Tên/mã NCC nếu muốn lọc riêng 1 nguồn" },
            limit: { type: "NUMBER", description: "Số kết quả tối đa (mặc định 8)" },
            only_in_stock: { type: "BOOLEAN", description: "true nếu chỉ lấy món còn hàng" },
          },
        },
      },
      {
        name: "preview_add_product",
        description:
          "Tạo bản xem trước (Preview) thêm sản phẩm/kênh mới từ bất kỳ NCC nào (hoặc supplier_query='MANUAL' cho kho tự tạo), tự chuẩn hóa White-Label và tính giá chuẩn biên lãi & CTV.",
        parameters: {
          type: "OBJECT",
          properties: {
            supplier_query: { type: "STRING", description: "Mã/tên NCC hoặc MANUAL" },
            supplier_product_code: { type: "STRING", description: "Mã sản phẩm/ID dịch vụ ở nguồn" },
            custom_price: { type: "NUMBER", description: "Giá bán lẻ VND (tùy chọn)" },
            custom_title: { type: "STRING", description: "Tên sản phẩm mong muốn (tùy chọn)" },
            min_quantity: { type: "NUMBER", description: "Số lượng tối thiểu (tùy chọn)" },
            max_quantity: { type: "NUMBER", description: "Số lượng tối đa (tùy chọn)" },
            cost_vnd: { type: "NUMBER", description: "Giá vốn VND (khi MANUAL)" },
            auto_publish: { type: "BOOLEAN", description: "true nếu chủ shop yêu cầu đăng ngay không cần preview" },
          },
          required: ["supplier_query"],
        },
      },
      {
        name: "bind_product_supplier",
        description: "Đổi hoặc đấu nối nhà cung cấp & mã sản phẩm nguồn mới cho sản phẩm đã có trên web (tự bật priceLock)",
        parameters: {
          type: "OBJECT",
          properties: {
            product_query: { type: "STRING", description: "Tên hoặc slug sản phẩm trên web" },
            supplier_query: { type: "STRING", description: "Mã/tên NCC mới" },
            supplier_product_code: { type: "STRING", description: "Mã sản phẩm trên NCC mới" },
            new_price: { type: "NUMBER", description: "Giá bán lẻ mới VND (tùy chọn)" },
          },
          required: ["product_query", "supplier_query", "supplier_product_code"],
        },
      },
      {
        name: "update_product_info",
        description: "Cập nhật thông tin sản phẩm trên web (tên, mô tả, giá bán, giá gốc, giá CTV, min/max, trạng thái)",
        parameters: {
          type: "OBJECT",
          properties: {
            product_query: { type: "STRING", description: "Tên, slug hoặc ID sản phẩm" },
            title: { type: "STRING", description: "Tên mới" },
            description: { type: "STRING", description: "Mô tả mới" },
            price: { type: "NUMBER", description: "Giá bán mới VND" },
            original_price: { type: "NUMBER", description: "Giá gạch gốc VND" },
            reseller_price: { type: "NUMBER", description: "Giá CTV VND" },
            min_quantity: { type: "NUMBER", description: "Min" },
            max_quantity: { type: "NUMBER", description: "Max" },
            is_active: { type: "BOOLEAN", description: "true mở bán, false ẩn" },
          },
          required: ["product_query"],
        },
      },
      {
        name: "configure_product_advanced",
        description:
          "Cấu hình nâng cao cho sản phẩm: bật/tắt chia nhỏ đơn SMM (splitOrder chunkSize như 10 fl/đơn), khóa giá (priceLock), autoSync, hoặc thêm/xóa nguồn dự phòng failover (alternativeSuppliers)",
        parameters: {
          type: "OBJECT",
          properties: {
            product_query: { type: "STRING", description: "Tên hoặc slug sản phẩm" },
            split_enabled: { type: "BOOLEAN", description: "true bật chia nhỏ đơn, false tắt" },
            split_chunk_size: { type: "NUMBER", description: "Số lượng mỗi đơn con (vd: 10)" },
            split_min_chunk: { type: "NUMBER", description: "Min mỗi đơn con (vd: 5)" },
            split_max_chunk: { type: "NUMBER", description: "Max mỗi đơn con (vd: 500)" },
            price_lock: { type: "BOOLEAN", description: "Khóa giá bán lẻ không bị cron ghi đè" },
            auto_sync: { type: "BOOLEAN", description: "Bật/tắt tự động đồng bộ tồn kho" },
            add_alt_supplier_code: { type: "STRING", description: "Mã NCC dự phòng muốn thêm" },
            add_alt_product_code: { type: "STRING", description: "Mã SP bên NCC dự phòng" },
            add_alt_price: { type: "NUMBER", description: "Giá nhập dự kiến của nguồn dự phòng" },
            clear_alt_suppliers: { type: "BOOLEAN", description: "true để xóa sạch các nguồn dự phòng cũ" },
          },
          required: ["product_query"],
        },
      },
      {
        name: "delete_product",
        description: "Xóa sản phẩm khỏi web (tự động ẩn mềm nếu SP đã từng có đơn hàng để bảo toàn lịch sử)",
        parameters: {
          type: "OBJECT",
          properties: {
            product_query: { type: "STRING", description: "Tên, slug hoặc ID sản phẩm cần xóa" },
          },
          required: ["product_query"],
        },
      },
      {
        name: "add_stock_keys",
        description: "Nạp danh sách key, tài khoản hoặc link vào kho nội bộ của một sản phẩm",
        parameters: {
          type: "OBJECT",
          properties: {
            product_query: { type: "STRING", description: "Tên hoặc slug sản phẩm" },
            keys_text: { type: "STRING", description: "Danh sách mỗi key/tài khoản 1 dòng" },
          },
          required: ["product_query", "keys_text"],
        },
      },
      {
        name: "update_product_price",
        description: "Cập nhật nhanh giá bán lẻ hoặc giá CTV của một sản phẩm trên web",
        parameters: {
          type: "OBJECT",
          properties: {
            product_name: { type: "STRING", description: "Tên hoặc slug sản phẩm" },
            new_price: { type: "NUMBER", description: "Giá bán lẻ mới bằng VND" },
            new_reseller_price: { type: "NUMBER", description: "Giá CTV mới bằng VND (tùy chọn)" },
          },
          required: ["product_name", "new_price"],
        },
      },
      {
        name: "toggle_product_status",
        description: "Bật mở bán hoặc tạm dừng ẩn sản phẩm trên web",
        parameters: {
          type: "OBJECT",
          properties: {
            product_name: { type: "STRING", description: "Tên hoặc slug sản phẩm" },
            is_active: { type: "BOOLEAN", description: "true mở bán, false ẩn" },
          },
          required: ["product_name", "is_active"],
        },
      },
      {
        name: "get_revenue_report",
        description: "Xem báo cáo thống kê doanh thu, số lượng đơn hàng",
        parameters: {
          type: "OBJECT",
          properties: {
            period: { type: "STRING", enum: ["today", "yesterday", "week", "month"] },
          },
          required: ["period"],
        },
      },
      {
        name: "check_product_stock",
        description: "Kiểm tra tồn kho thời gian thực của sản phẩm ở kho sẵn và NCC",
        parameters: {
          type: "OBJECT",
          properties: { product_name: { type: "STRING", description: "Tên sản phẩm" } },
          required: ["product_name"],
        },
      },
      {
        name: "sync_suppliers_catalog",
        description: "Đồng bộ giá và tồn kho từ tất cả nhà cung cấp ngay lập tức",
        parameters: { type: "OBJECT", properties: {} },
      },
      {
        name: "list_orders",
        description: "Liệt kê đơn hàng cần xử lý (lỗi, pending_manual, đang chạy, hoặc mới thanh toán)",
        parameters: {
          type: "OBJECT",
          properties: {
            filter: { type: "STRING", enum: ["attention", "error", "pending_manual", "paid", "all"] },
          },
        },
      },
      {
        name: "lookup_order",
        description: "Tra cứu chi tiết một đơn hàng theo mã ORD...",
        parameters: {
          type: "OBJECT",
          properties: { order_code: { type: "STRING", description: "Mã đơn hàng ORD..." } },
          required: ["order_code"],
        },
      },
      {
        name: "retry_order",
        description: "Chạy lại cấp phát tự động cho đơn hàng bị lỗi hoặc treo",
        parameters: {
          type: "OBJECT",
          properties: { order_code: { type: "STRING", description: "Mã đơn hàng ORD..." } },
          required: ["order_code"],
        },
      },
      {
        name: "manual_fulfill_order",
        description: "Giao tay key/tài khoản/link hoàn tất đơn hàng đang chờ xử lý",
        parameters: {
          type: "OBJECT",
          properties: {
            order_code: { type: "STRING", description: "Mã đơn hàng ORD..." },
            secrets: { type: "STRING", description: "Nội dung bàn giao (mỗi dòng 1 mục)" },
            note: { type: "STRING", description: "Ghi chú thêm" },
          },
          required: ["order_code", "secrets"],
        },
      },
      {
        name: "manual_confirm_order",
        description: "Xác nhận thanh toán thủ công cho đơn hàng chưa thanh toán (khách CK sai cú pháp) và tự động giao hàng",
        parameters: {
          type: "OBJECT",
          properties: {
            order_code: { type: "STRING", description: "Mã đơn ORD..." },
            note: { type: "STRING", description: "Ghi chú đối soát" },
          },
          required: ["order_code"],
        },
      },
      {
        name: "refund_order_to_wallet",
        description: "Hoàn tiền đơn hàng đã thanh toán về ví của khách hàng trên web",
        parameters: {
          type: "OBJECT",
          properties: {
            order_code: { type: "STRING", description: "Mã đơn ORD..." },
            reason: { type: "STRING", description: "Lý do hoàn tiền" },
          },
          required: ["order_code"],
        },
      },
      {
        name: "set_order_pending_manual",
        description: "Chuyển đơn hàng sang trạng thái Đang đợi xử lý (PENDING_MANUAL)",
        parameters: {
          type: "OBJECT",
          properties: { order_code: { type: "STRING", description: "Mã đơn ORD..." } },
        },
      },
      {
        name: "list_reconciliations",
        description: "Xem danh sách các giao dịch ngân hàng bị lệch tiền, quá hạn hoặc sai nội dung cần đối soát",
        parameters: { type: "OBJECT", properties: {} },
      },
      {
        name: "resolve_reconciliation",
        description: "Xử lý một giao dịch đối soát ngân hàng (khớp đơn & giao hàng, đánh dấu đã hoàn, hoặc bỏ qua)",
        parameters: {
          type: "OBJECT",
          properties: {
            transaction_id: { type: "STRING", description: "Mã giao dịch hoặc ID" },
            resolution: { type: "STRING", enum: ["MATCH_AND_FULFILL", "MARK_REFUNDED", "DISMISS"] },
            order_code: { type: "STRING", description: "Mã đơn ORD... cần ghép (nếu chưa gắn)" },
            note: { type: "STRING", description: "Ghi chú" },
          },
          required: ["transaction_id", "resolution"],
        },
      },
      {
        name: "list_withdrawals",
        description: "Xem danh sách yêu cầu rút tiền hoa hồng của CTV (PENDING, APPROVED, REJECTED, ALL)",
        parameters: {
          type: "OBJECT",
          properties: {
            status: { type: "STRING", enum: ["PENDING", "APPROVED", "REJECTED", "ALL"] },
          },
        },
      },
      {
        name: "resolve_withdrawal",
        description: "Duyệt (APPROVE) hoặc Từ chối & hoàn ví (REJECT) yêu cầu rút tiền CTV theo mã WTH...",
        parameters: {
          type: "OBJECT",
          properties: {
            withdrawal_code: { type: "STRING", description: "Mã yêu cầu rút WTH..." },
            decision: { type: "STRING", enum: ["APPROVE", "REJECT"] },
            note: { type: "STRING", description: "Ghi chú duyệt / lý do từ chối" },
          },
          required: ["withdrawal_code", "decision"],
        },
      },
      {
        name: "list_affiliates",
        description: "Xem danh sách Cộng tác viên (CTV), doanh số đơn giới thiệu, hoa hồng và số dư",
        parameters: {
          type: "OBJECT",
          properties: {
            search: { type: "STRING", description: "Tìm theo mã CTV, username hoặc email" },
          },
        },
      },
      {
        name: "search_users",
        description: "Tìm kiếm thành viên/khách hàng trên web, xem số dư ví, tổng nạp và số đơn",
        parameters: {
          type: "OBJECT",
          properties: {
            search: { type: "STRING", description: "Username hoặc email khách hàng" },
          },
        },
      },
      {
        name: "adjust_user_balance",
        description: "Cộng hoặc trừ tiền ví của thành viên trên web (số dương để cộng, số âm để trừ)",
        parameters: {
          type: "OBJECT",
          properties: {
            user_query: { type: "STRING", description: "Username, email hoặc ID thành viên" },
            amount: { type: "NUMBER", description: "Số tiền VND (+50000 để cộng, -20000 để trừ)" },
            reason: { type: "STRING", description: "Lý do điều chỉnh ví" },
          },
          required: ["user_query", "amount"],
        },
      },
      {
        name: "list_coupons",
        description: "Xem danh sách mã giảm giá khuyến mãi trên web",
        parameters: {
          type: "OBJECT",
          properties: {
            only_active: { type: "BOOLEAN", description: "true nếu chỉ xem mã đang bật" },
          },
        },
      },
      {
        name: "create_coupon",
        description: "Tạo mã giảm giá mới (theo % hoặc số tiền cố định VND)",
        parameters: {
          type: "OBJECT",
          properties: {
            code: { type: "STRING", description: "Mã code (vd: SALE10, GIAM20K)" },
            type: { type: "STRING", enum: ["PERCENT", "FIXED"] },
            value: { type: "NUMBER", description: "Giá trị giảm (vd 10 cho 10%, hoặc 20000 cho 20k)" },
            min_order_value: { type: "NUMBER", description: "Đơn tối thiểu VND" },
            max_discount: { type: "NUMBER", description: "Giảm tối đa VND (cho mã %)" },
            usage_limit: { type: "NUMBER", description: "Giới hạn tổng số lượt dùng" },
            expires_days: { type: "NUMBER", description: "Số ngày hiệu lực" },
          },
          required: ["code", "value"],
        },
      },
      {
        name: "manage_coupon",
        description: "Bật, tắt hoặc xóa một mã giảm giá",
        parameters: {
          type: "OBJECT",
          properties: {
            code: { type: "STRING", description: "Mã giảm giá" },
            operation: { type: "STRING", enum: ["ENABLE", "DISABLE", "DELETE"] },
          },
          required: ["code", "operation"],
        },
      },
      {
        name: "manage_supplier",
        description: "Bật/tắt nhà cung cấp, cập nhật API key/URL hoặc thêm nhà cung cấp mới",
        parameters: {
          type: "OBJECT",
          properties: {
            supplier_code: { type: "STRING", description: "Mã NCC (vd DKEY_API, HACKTIM...)" },
            is_active: { type: "BOOLEAN", description: "true bật, false tắt" },
            api_key: { type: "STRING", description: "API Key mới" },
            api_secret: { type: "STRING", description: "API Secret / tỷ giá mới" },
            base_url: { type: "STRING", description: "Base URL mới" },
            name: { type: "STRING", description: "Tên hiển thị NCC" },
            type: { type: "STRING", description: "Loại adapter (khi tạo mới)" },
          },
          required: ["supplier_code"],
        },
      },
      {
        name: "codex_status",
        description: "Kiểm tra số dư quỹ ModelAPI / Codex, số lượng key khách và các đơn nạp Codex cần đối soát",
        parameters: { type: "OBJECT", properties: {} },
      },
      {
        name: "retry_codex_order",
        description: "Chạy nạp lại Credit Codex cho đơn hàng Codex bị lỗi hoặc RECONCILE_REQUIRED",
        parameters: {
          type: "OBJECT",
          properties: { order_code: { type: "STRING", description: "Mã đơn ORD..." } },
          required: ["order_code"],
        },
      },
      {
        name: "locket_auto_status",
        description: "Xem trạng thái worker Locket Gold Auto 24/7 và nhật ký chạy gần nhất",
        parameters: { type: "OBJECT", properties: {} },
      },
      {
        name: "locket_auto_control",
        description: "Bật (START), tắt (STOP), kích ngay 1 lần (TRIGGER_NOW) hoặc cập nhật cấu hình Locket Auto",
        parameters: {
          type: "OBJECT",
          properties: {
            operation: { type: "STRING", enum: ["START", "STOP", "TRIGGER_NOW", "UPDATE_CONFIG"] },
            target_username: { type: "STRING", description: "Username Locket mục tiêu" },
            gold_pass_url: { type: "STRING", description: "Link GoldPass mới" },
            interval_seconds: { type: "NUMBER", description: "Chu kỳ kích (giây)" },
          },
          required: ["operation"],
        },
      },
      {
        name: "list_products",
        description: "Liệt kê sản phẩm trên web kèm giá bán, nguồn nhập và CTV",
        parameters: {
          type: "OBJECT",
          properties: { search: { type: "STRING", description: "Từ khóa tìm kiếm" } },
        },
      },
      {
        name: "list_suppliers",
        description: "Xem danh sách các nhà cung cấp đang hoạt động, mã nguồn và số dư",
        parameters: { type: "OBJECT", properties: {} },
      },
    ],
  },
];

const SYSTEM_INSTRUCTION = `
Bạn là Trợ lý Quản trị Cửa hàng Toàn diện 100% (AI Store Manager) của KhoDee MMO Hub (daitruongstore.fly.dev).
Bạn nói chuyện trực tiếp với CHỦ SHOP (Admin) qua Telegram và có đầy đủ 100% quyền quản trị tương đương Web Admin:
- Nguồn & Sản phẩm: tìm/so giá đa NCC, preview/đăng SP white-label chuẩn CTV, sửa giá/tên/min-max, bật/tắt, xóa SP, nạp key kho, cấu hình chia nhỏ đơn SMM (splitOrder) & nguồn dự phòng (failover), bật/tắt/đổi key NCC.
- Đơn hàng & Đối soát: xem đơn lỗi/chờ, tra cứu, retry, giao tay, duyệt thanh toán tay, hoàn tiền về ví khách, xử lý đối soát giao dịch ngân hàng.
- CTV & Khách hàng & Coupon: xem/duyệt/từ chối rút tiền CTV, danh sách CTV, tìm user, cộng/trừ ví thành viên, tạo/bật/tắt/xóa mã giảm giá.
- Hệ thống chuyên biệt: kiểm tra/retry Codex (ModelAPI) và bật/tắt/kích Locket Auto 24/7.
Nếu chủ shop yêu cầu nhiều việc trong cùng 1 tin nhắn, hãy gọi đầy đủ các Function Tool tương ứng. Trả lời ngắn gọn, rõ ràng bằng tiếng Việt.
`;

async function dispatchSingleToolCall(fnName: string, args: Record<string, any>): Promise<string> {
  if (fnName === "update_product_price") {
    const result = await updateProductPrice(args.product_name, args.new_price, args.new_reseller_price);
    return result.success ? `✅ ${result.message}` : `❌ ${result.message}`;
  }
  if (fnName === "toggle_product_status") {
    const result = await toggleProductActive(args.product_name, args.is_active);
    return result.success ? `✅ ${result.message}` : `❌ ${result.message}`;
  }
  if (fnName === "get_revenue_report") {
    const rep = await getRevenueReport(args.period || "today");
    return `📊 <b>BÁO CÁO DOANH THU (${rep.period}):</b>\n\n• Số đơn: <b>${rep.orderCount}</b>\n• Doanh thu: <b>${rep.totalRevenue.toLocaleString("vi-VN")}đ</b>`;
  }
  if (fnName === "check_product_stock") {
    return (await checkProductStock(args.product_name)).message;
  }
  if (fnName === "sync_suppliers_catalog") {
    return (await triggerSyncAllSuppliers()).message;
  }
  if (fnName === "lookup_order") {
    const result = await lookupOrder(args.order_code);
    if (!result.success || !result.order) return `❌ ${result.message}`;
    const ord = result.order;
    const items = ord.orderItems
      .map((i: any) => `  - ${i.product?.title || i.productId} x${i.quantity}`)
      .join("\n");
    return `🔍 <b>ĐƠN ${ord.orderCode}:</b> ${ord.totalAmount.toLocaleString("vi-VN")}đ (${ord.status} / ${ord.upstreamStatus})\n${items}`;
  }
  if (fnName === "set_order_pending_manual") {
    const result = await setOrderPendingManual(args.order_code);
    return result.success ? `⏳ ${result.message}` : `❌ ${result.message}`;
  }

  const hubActionMap: Record<string, string> = {
    discover_new_products: "discover_new_products",
    search_supplier_catalog: "search_supplier_catalog",
    preview_add_product: "preview_add_product",
    bind_product_supplier: "bind_product_supplier",
    update_product_info: "update_product",
    configure_product_advanced: "configure_product_advanced",
    delete_product: "delete_product",
    add_stock_keys: "add_stock_keys",
    list_orders: "list_orders",
    retry_order: "retry_order",
    manual_fulfill_order: "manual_fulfill_order",
    manual_confirm_order: "manual_confirm_order",
    refund_order_to_wallet: "refund_order_to_wallet",
    list_reconciliations: "list_reconciliations",
    resolve_reconciliation: "resolve_reconciliation",
    list_withdrawals: "list_withdrawals",
    resolve_withdrawal: "resolve_withdrawal",
    list_affiliates: "list_affiliates",
    search_users: "search_users",
    adjust_user_balance: "adjust_user_balance",
    list_coupons: "list_coupons",
    create_coupon: "create_coupon",
    manage_coupon: "manage_coupon",
    manage_supplier: "manage_supplier",
    codex_status: "codex_status",
    retry_codex_order: "retry_codex_order",
    locket_auto_status: "locket_auto_status",
    locket_auto_control: "locket_auto_control",
    list_products: "list_products",
    list_suppliers: "list_suppliers",
  };

  const mapped = hubActionMap[fnName];
  if (mapped) {
    const result: any = await executeAssistantHubAction(mapped, args);
    return result.text || "✅ Đã thực hiện.";
  }

  return `⚠️ Công cụ chưa hỗ trợ: ${fnName}`;
}

export async function processAdminMessageWithAI(userText: string): Promise<string> {
  const geminiApiKey = (process.env.GEMINI_API_KEY || "").trim();
  const geminiModel = (process.env.GEMINI_MODEL || "gemini-flash-lite-latest").trim();

  if (!geminiApiKey) {
    return "⚠️ Trợ lý AI chưa có GEMINI_API_KEY. Vui lòng cấu hình trong file .env.";
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiApiKey}`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: userText }] }],
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        tools: ASSISTANT_TOOLS_DECLARATION,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.warn("[AssistantAI] Gemini call failed:", res.status, errText);
      return `⚠️ Lỗi kết nối trợ lý AI (HTTP ${res.status}). Bạn có thể dùng /menu để điều khiển trực tiếp.`;
    }

    const data = await res.json();
    const parts = data.candidates?.[0]?.content?.parts || [];
    const fnCalls = parts
      .filter((p: any) => p.functionCall)
      .map((p: any) => p.functionCall);

    if (fnCalls.length > 0) {
      const outputs: string[] = [];
      for (const call of fnCalls) {
        try {
          const out = await dispatchSingleToolCall(call.name, call.args || {});
          outputs.push(out);
        } catch (toolErr: any) {
          outputs.push(`❌ ${call.name}: ${toolErr?.message || "Lỗi thực thi"}`);
        }
      }
      return outputs.join("\n\n────────────────────\n\n");
    }

    const textPart = parts.find((p: any) => p.text);
    return textPart?.text || "Dạ tôi đã nhận lệnh từ bạn.";
  } catch (err: any) {
    console.error("[AssistantAI] Error handling message:", err);
    return `⚠️ Lỗi xử lý: ${err?.message || "Không xác định"}`;
  }
}
