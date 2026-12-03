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

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";

const TOOLS_DECLARATION = [
  {
    function_declarations: [
      {
        name: "search_supplier_catalog",
        description:
          "Tìm kiếm & so sánh dịch vụ/sản phẩm trực tiếp từ một hoặc TẤT CẢ nhà cung cấp đang bật (HACKTIM, HACKLIKE17, DKEY_API, KHOMMO_API, XOAINON_API, LOCKET_VN, CAIDAT_LOCKET, GENZSHOP...).",
        parameters: {
          type: "OBJECT",
          properties: {
            query: {
              type: "STRING",
              description: "Từ khóa hoặc mã ID sản phẩm (vd: 'follow tiktok', '6943', 'capcut 30 ngay', 'tim viet nam')",
            },
            supplier_query: {
              type: "STRING",
              description: "Tên/mã NCC nếu muốn lọc riêng 1 nguồn (tùy chọn, bỏ trống để tìm trên TẤT CẢ NCC)",
            },
            limit: { type: "NUMBER", description: "Số kết quả tối đa (mặc định 8)" },
          },
        },
      },
      {
        name: "preview_add_product",
        description:
          "Tạo bản xem trước (Preview) thêm sản phẩm/kênh mới từ bất kỳ NCC nào (hoặc supplier_query='MANUAL' cho kho tự tạo), tự chuẩn hóa White-Label và tính giá tối ưu đạt chuẩn biên lãi & CTV.",
        parameters: {
          type: "OBJECT",
          properties: {
            supplier_query: { type: "STRING", description: "Mã/tên NCC (HACKTIM, HACKLIKE17, DKEY_API, KHOMMO_API, XOAINON_API, LOCKET_VN, CAIDAT_LOCKET, MANUAL...)" },
            supplier_product_code: { type: "STRING", description: "Mã sản phẩm/ID dịch vụ ở nguồn (vd '6943', '213', '35')" },
            custom_price: { type: "NUMBER", description: "Giá bán lẻ mong muốn VND (tùy chọn)" },
            custom_title: { type: "STRING", description: "Tên sản phẩm mong muốn (tùy chọn)" },
            min_quantity: { type: "NUMBER", description: "Số lượng tối thiểu (tùy chọn)" },
            max_quantity: { type: "NUMBER", description: "Số lượng tối đa (tùy chọn)" },
            auto_publish: { type: "BOOLEAN", description: "true nếu chủ shop yêu cầu đăng ngay không cần bấm xác nhận" },
          },
          required: ["supplier_query"],
        },
      },
      {
        name: "bind_product_supplier",
        description: "Đổi hoặc đấu nối nhà cung cấp & mã sản phẩm nguồn mới cho sản phẩm đã có trên web",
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
            title: { type: "STRING", description: "Tên mới (tùy chọn)" },
            price: { type: "NUMBER", description: "Giá bán mới VND (tùy chọn)" },
            original_price: { type: "NUMBER", description: "Giá gạch gốc VND (tùy chọn)" },
            reseller_price: { type: "NUMBER", description: "Giá CTV VND (tùy chọn)" },
            min_quantity: { type: "NUMBER", description: "Min (tùy chọn)" },
            max_quantity: { type: "NUMBER", description: "Max (tùy chọn)" },
            is_active: { type: "BOOLEAN", description: "true mở bán, false ẩn (tùy chọn)" },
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
            period: {
              type: "STRING",
              enum: ["today", "yesterday", "week", "month"],
              description: "'today', 'yesterday', 'week', 'month'",
            },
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
            note: { type: "STRING", description: "Ghi chú thêm (tùy chọn)" },
          },
          required: ["order_code", "secrets"],
        },
      },
      {
        name: "set_order_pending_manual",
        description: "Chuyển đơn hàng sang trạng thái Đang đợi xử lý (PENDING_MANUAL)",
        parameters: {
          type: "OBJECT",
          properties: { order_code: { type: "STRING", description: "Mã đơn ORD... hoặc để trống chọn đơn gần nhất" } },
        },
      },
      {
        name: "list_products",
        description: "Liệt kê sản phẩm trên web kèm giá bán, nguồn nhập và CTV",
        parameters: {
          type: "OBJECT",
          properties: { search: { type: "STRING", description: "Từ khóa tìm kiếm (tùy chọn)" } },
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
Bạn là Trợ lý Quản trị Cửa hàng Đa năng (AI Store Manager) của KhoDee MMO Hub (daitruongstore.fly.dev).
Bạn đang nói chuyện trực tiếp với CHỦ SHOP (Admin) qua Telegram.
Bạn có toàn quyền tìm nguồn trên TẤT CẢ nhà cung cấp, thêm/preview kênh SMM hoặc sản phẩm số chuẩn White-label & biên lãi an toàn CTV, đổi nguồn NCC, sửa thông tin sản phẩm, nạp kho key, tra/retry/giao tay đơn hàng và đồng bộ tồn kho.
Hãy chọn đúng Function Tool khi chủ shop yêu cầu và trả lời ngắn gọn, rõ ràng bằng tiếng Việt.
`;

export async function processAdminMessageWithAI(userText: string): Promise<string> {
  if (!GEMINI_API_KEY) {
    return "⚠️ Trợ lý AI chưa có GEMINI_API_KEY. Vui lòng cấu hình trong file .env.";
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: userText }] }],
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        tools: TOOLS_DECLARATION,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.warn("[AssistantAI] Gemini call failed:", res.status, errText);
      return `⚠️ Lỗi kết nối trợ lý AI (HTTP ${res.status}). Bạn có thể dùng /menu để điều khiển trực tiếp.`;
    }

    const data = await res.json();
    const parts = data.candidates?.[0]?.content?.parts || [];
    const fnCall = parts.find((p: any) => p.functionCall)?.functionCall;

    if (fnCall) {
      const { name: fnName, args = {} } = fnCall;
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
        const items = ord.orderItems.map((i: any) => `  - ${i.product?.title || i.productId} x${i.quantity}`).join("\n");
        return `🔍 <b>ĐƠN ${ord.orderCode}:</b> ${ord.totalAmount.toLocaleString("vi-VN")}đ (${ord.status} / ${ord.upstreamStatus})\n${items}`;
      }
      if (fnName === "set_order_pending_manual") {
        const result = await setOrderPendingManual(args.order_code);
        return result.success ? `⏳ ${result.message}` : `❌ ${result.message}`;
      }

      const hubActionMap: Record<string, string> = {
        search_supplier_catalog: "search_supplier_catalog",
        preview_add_product: "preview_add_product",
        bind_product_supplier: "bind_product_supplier",
        update_product_info: "update_product",
        add_stock_keys: "add_stock_keys",
        list_orders: "list_orders",
        retry_order: "retry_order",
        manual_fulfill_order: "manual_fulfill_order",
        list_products: "list_products",
        list_suppliers: "list_suppliers",
      };
      const mapped = hubActionMap[fnName];
      if (mapped) {
        const result: any = await executeAssistantHubAction(mapped, args);
        return result.text || "✅ Đã thực hiện.";
      }
    }

    const textPart = parts.find((p: any) => p.text);
    return textPart?.text || "Dạ tôi đã nhận lệnh từ bạn.";
  } catch (err: any) {
    console.error("[AssistantAI] Error handling message:", err);
    return `⚠️ Lỗi xử lý: ${err?.message || "Không xác định"}`;
  }
}
