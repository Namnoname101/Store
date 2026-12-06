import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limiter";
import { callGeminiCustomStream, GeminiApiError, getGeminiErrorMessage } from "@/lib/gemini-client";

export const dynamic = "force-dynamic";

// The shared limiter's periodic cleanup retains only ten minutes of history.
// Preserve this endpoint's one-hour window alongside it until that cleanup is fixed.
const hourlyRequests = new Map<string, number[]>();
function checkHour(ip: string) {
  const now = Date.now();
  for (const [key, times] of hourlyRequests) {
    const recent = times.filter(time => now - time < 3_600_000);
    if (recent.length) hourlyRequests.set(key, recent); else hourlyRequests.delete(key);
  }
  const times = hourlyRequests.get(ip) ?? [];
  if (times.length >= 15) return { success: false, remaining: 0, reset: Math.ceil((times[0] + 3_600_000) / 1000) };
  times.push(now); hourlyRequests.set(ip, times);
  return { success: true, remaining: 15 - times.length, reset: Math.ceil((times[0] + 3_600_000) / 1000) };
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const sharedRate = checkRateLimit(`deadline-ai:${ip}`, { limit: 15, windowMs: 60 * 60 * 1000 });
  const hourlyRate = process.env.DISABLE_RATE_LIMIT === "true" ? sharedRate : checkHour(ip);
  const rate = { success: sharedRate.success && hourlyRate.success, remaining: Math.min(sharedRate.remaining, hourlyRate.remaining), reset: Math.max(sharedRate.reset, hourlyRate.reset) };
  if (!rate.success) return NextResponse.json({ error: "Bạn đã hết 15 lượt trong giờ này. Vui lòng thử lại sau.", reset: rate.reset }, { status: 429, headers: { "Retry-After": String(Math.max(1, rate.reset - Math.floor(Date.now() / 1000))) } });
  const body = await req.json().catch(() => null);
  if (!body || !["breakdown", "defense", "humanize"].includes(body.mode)) return NextResponse.json({ error: "Chế độ không hợp lệ." }, { status: 400 });
  const input = typeof body.input === "string" ? body.input.trim() : "";
  if (!input) return NextResponse.json({ error: "Vui lòng nhập nội dung." }, { status: 400 });
  if (input.length > 6000) return NextResponse.json({ error: "Nội dung không được vượt quá 6000 ký tự." }, { status: 400 });
  const options = body.options && typeof body.options === "object" ? body.options : {};
  const granularity = [1, 2, 3].includes(options.granularity) ? options.granularity : 2;
  const timeframe = typeof options.timeframe === "string" ? options.timeframe.slice(0, 100) : "chưa xác định";
  const strictness = ["friendly", "standard", "strict"].includes(options.strictness) ? options.strictness : "standard";
  const tone = ["natural", "academic", "deep"].includes(options.tone) ? options.tone : "natural";
  const language = options.language === "en" ? "tiếng Anh" : "tiếng Việt";
  const instructions: Record<string, string> = {
    breakdown: `Bạn là trợ lý lập kế hoạch học tập. Chia đề bài thành 6 đến 14 việc nhỏ cụ thể, theo trình tự, phù hợp hạn nộp ${timeframe}. Độ chia nhỏ ${granularity}/3 (1: gọn, 2: chi tiết, 3: mỗi bước khoảng 15 phút). Chỉ xuất các dòng đúng định dạng [STEP|<số phút>|<tên việc>|<mẹo hành động ngắn>], không dùng dấu | trong nội dung, không giải thích hay đánh dấu Markdown.`,
    defense: `Bạn là giảng viên phản biện. Dựa vào nội dung, tạo đúng 5 câu hỏi và gợi ý trả lời để người học tự luyện tập. Mức độ: ${strictness} (friendly: thân thiện; standard: chuẩn hội đồng; strict: gắt gao). Mỗi phần theo mẫu: ### Câu N: [câu hỏi]\n**Bẫy giảng viên kiểm tra:** [điểm cần lưu ý]\n**Khung trả lời 30 giây:** [dàn ý trả lời ngắn]. Không bịa dữ kiện; chỉ ra điều cần kiểm chứng.`,
    humanize: `Biên tập lại văn bản bằng ${language}, giọng ${tone} (natural: tự nhiên; academic: học thuật; deep: chỉnh sửa sâu). Loại cách diễn đạt máy móc nhưng giữ nguyên 100% thông tin, số liệu, ý nghĩa và trích dẫn; không thêm sự kiện hay nguồn. Chỉ xuất văn bản đã biên tập, không bình luận.`,
  };
  try {
    const raw = await callGeminiCustomStream(instructions[body.mode], input);
    const reader = raw.getReader();
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const abort = () => { void reader.cancel("client_aborted").catch(() => {}); };
    req.signal.addEventListener("abort", abort, { once: true });
    const stream = new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          const { value, done } = await reader.read();
          const text = decoder.decode(value, { stream: !done });
          if (text) controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text })}\n\n`));
          if (done) { req.signal.removeEventListener("abort", abort); controller.enqueue(encoder.encode("data: [DONE]\n\n")); controller.close(); }
        } catch (error) {
          req.signal.removeEventListener("abort", abort);
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: getGeminiErrorMessage(error), retryable: error instanceof GeminiApiError && error.retryable })}\n\n`));
          controller.close();
        }
      },
      cancel(reason) { req.signal.removeEventListener("abort", abort); return reader.cancel(reason); },
    });
    return new Response(stream, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no", "X-RateLimit-Remaining": String(rate.remaining), "X-RateLimit-Limit": "15" } });
  } catch (error) {
    return NextResponse.json({ error: getGeminiErrorMessage(error) }, { status: error instanceof GeminiApiError && error.retryable ? 503 : 500 });
  }
}
