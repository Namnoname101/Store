"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  Globe,
  PackageX,
  CheckSquare,
  Square,
} from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { formatVND } from "@/lib/product-types";
import {
  buildSlotInviteNote,
  extractInviteEmailFromNote,
  isSlotEmailInviteProduct,
} from "@/lib/slot-invite";
import { EASE_EXPO } from "@/components/motion/MotionPrimitives";

export default function CartDrawer() {
  const {
    items,
    isCartOpen,
    closeCart,
    removeFromCart,
    updateQuantity,
    updateItemLink,
    updateItemAttributes,
    toggleSelectItem,
    selectAll,
    selectedItems,
    selectedCount,
    selectedSubtotal,
    isAllSelected,
  } = useCart();

  const router = useRouter();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isCartOpen) {
        closeCart();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isCartOpen, closeCart]);

  const handleCheckoutSelected = () => {
    if (selectedItems.length === 0) return;
    closeCart();
    router.push("/cart#checkout");
  };

  return (
    <AnimatePresence>
      {isCartOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[60] flex justify-end bg-black/70 backdrop-blur-md"
          onClick={closeCart}
        >
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.32, ease: EASE_EXPO }}
            className="relative flex h-full w-[min(420px,92vw)] flex-col border-l border-border bg-background shadow-2xl text-foreground"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg border border-border bg-secondary flex items-center justify-center text-foreground">
                  <ShoppingBag className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-foreground leading-tight">
                    Giỏ hàng ({items.length})
                  </h2>
                  <p className="text-[11px] font-mono text-muted-foreground">
                    Thanh toán VietQR / Ví tức thì
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeCart}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                aria-label="Đóng giỏ hàng"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Selection Bar */}
            {items.length > 0 && (
              <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-5 py-2 text-xs text-muted-foreground">
                <button
                  type="button"
                  onClick={() => selectAll(!isAllSelected)}
                  className="min-h-[44px] flex items-center gap-2 font-medium text-foreground transition-colors focus-visible:ring-2 focus-visible:ring-ring rounded-lg px-1 cursor-pointer"
                >
                  {isAllSelected ? (
                    <CheckSquare className="h-4 w-4 text-foreground" />
                  ) : (
                    <Square className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span>Chọn tất cả ({items.length})</span>
                </button>
                <span className="font-mono text-[11px]">
                  Đã chọn: <strong className="text-foreground">{selectedItems.length}</strong>
                </span>
              </div>
            )}

            {/* Item List */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {items.length > 0 ? (
                items.map((item) => (
                  <motion.div
                    layout
                    key={item.productId}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 24 }}
                    transition={{ duration: 0.2, ease: EASE_EXPO }}
                    className={`flex flex-col gap-2.5 rounded-xl border p-3.5 transition-colors ${
                      item.selected
                        ? "border-foreground/30 bg-card"
                        : "border-border bg-card/40 opacity-65"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => toggleSelectItem(item.productId)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center -ml-2 text-muted-foreground hover:text-foreground shrink-0 focus-visible:ring-2 focus-visible:ring-ring rounded-lg cursor-pointer"
                        aria-label={item.selected ? "Bỏ chọn" : "Chọn sản phẩm"}
                      >
                        {item.selected ? (
                          <CheckSquare className="h-4 w-4 text-foreground" />
                        ) : (
                          <Square className="h-4 w-4 text-muted-foreground" />
                        )}
                      </button>

                      <div className="relative aspect-[4/3] w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-secondary flex items-center justify-center">
                        {item.thumbnailUrl ? (
                          <img
                            src={item.thumbnailUrl}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ShoppingBag className="h-5 w-5 text-muted-foreground" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <Link
                          href={`/products/${item.slug}`}
                          onClick={closeCart}
                          className="block text-xs font-semibold text-foreground line-clamp-2 hover:opacity-80 leading-snug transition-opacity"
                        >
                          {item.title}
                        </Link>

                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="text-sm font-bold text-foreground font-mono tabular-nums">
                            {formatVND(item.price)}
                          </span>
                          {item.originalPrice && item.originalPrice > item.price && (
                            <span className="text-[10.5px] text-muted-foreground line-through font-mono">
                              {formatVND(item.originalPrice)}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors focus-visible:ring-2 focus-visible:ring-ring shrink-0 cursor-pointer"
                        title="Xóa khỏi giỏ"
                        aria-label="Xóa sản phẩm"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {item.requiresLink && (
                      <div className="pt-2 border-t border-border">
                        <label className="text-[10.5px] font-mono text-muted-foreground uppercase tracking-wider block mb-1">
                          Link kênh / bài viết
                        </label>
                        <div className="relative">
                          <input
                            type="url"
                            placeholder="https://tiktok.com/@... hoặc link bài viết"
                            value={item.targetLink || ""}
                            onChange={(e) => updateItemLink(item.productId, e.target.value)}
                            className="w-full min-h-[44px] rounded-lg border border-border bg-secondary/40 py-2.5 pl-9 pr-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none transition-colors"
                          />
                          <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                        </div>
                      </div>
                    )}

                    {isSlotEmailInviteProduct(item) && (
                      <div className="pt-2 border-t border-border">
                        <label className="text-[10.5px] font-mono text-muted-foreground uppercase tracking-wider block mb-1">
                          Email / Gmail nhận nâng cấp Slot
                        </label>
                        <input
                          type="email"
                          placeholder="Nhập Email / Gmail cần nâng cấp..."
                          value={extractInviteEmailFromNote(item.customerNote, null) || ""}
                          onChange={(e) => {
                            const nextVal = e.target.value.trim();
                            updateItemAttributes(item.productId, {
                              customerNote: nextVal ? buildSlotInviteNote(nextVal) : "",
                              quantity: 1,
                            });
                          }}
                          className="w-full min-h-[44px] rounded-lg border border-border bg-secondary/40 py-2 px-3 text-xs font-mono text-foreground placeholder:text-muted-foreground focus:border-foreground focus:outline-none transition-colors"
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1 text-xs">
                      <span className="text-muted-foreground text-[11px]">
                        Thành tiền:{" "}
                        <strong className="text-foreground font-mono tabular-nums">
                          {formatVND(item.price * item.quantity)}
                        </strong>
                      </span>

                      <div className="flex items-center rounded-lg border border-border bg-secondary/40 p-0.5">
                        <button
                          type="button"
                          disabled={item.quantity <= (item.minQuantity || 1)}
                          onClick={() => updateQuantity(item.productId, -1)}
                          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-foreground hover:bg-background disabled:opacity-30 transition-colors focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                          aria-label="Giảm số lượng"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-10 text-center font-mono font-bold text-foreground text-xs tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={
                            isSlotEmailInviteProduct(item) ||
                            (item.maxQuantity ? item.quantity >= item.maxQuantity : false)
                          }
                          onClick={() => updateQuantity(item.productId, 1)}
                          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-foreground hover:bg-background disabled:opacity-30 transition-colors focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                          aria-label="Tăng số lượng"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-secondary border border-border text-muted-foreground mb-4">
                    <PackageX className="h-6 w-6" />
                  </div>
                  <h3 className="font-display text-sm font-bold text-foreground">
                    Giỏ hàng đang trống
                  </h3>
                  <p className="mt-1.5 text-xs text-muted-foreground max-w-xs leading-relaxed">
                    Chọn gói API AI, bản quyền ứng dụng hoặc Buff MXH bạn cần để thanh toán tự động trong 30 giây.
                  </p>
                  <button
                    type="button"
                    onClick={closeCart}
                    className="mt-5 min-h-[44px] rounded-lg bg-foreground px-5 py-2.5 text-xs font-semibold text-background hover:opacity-85 transition-opacity cursor-pointer"
                  >
                    Khám phá kho hàng
                  </button>
                </div>
              )}
            </div>

            {/* Footer / Total & Checkout CTA */}
            {items.length > 0 && (
              <div className="border-t border-border bg-card p-5 space-y-3 shrink-0">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">
                    Tạm tính ({selectedCount} mục)
                  </span>
                  <span className="text-lg font-extrabold text-foreground font-mono tabular-nums">
                    {formatVND(selectedSubtotal)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    href="/cart"
                    onClick={closeCart}
                    className="flex h-11 min-h-[44px] items-center justify-center rounded-lg border border-border bg-transparent text-xs font-semibold text-foreground hover:bg-secondary transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Xem giỏ hàng
                  </Link>

                  <button
                    type="button"
                    onClick={handleCheckoutSelected}
                    disabled={selectedItems.length === 0}
                    className="flex h-11 min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-foreground px-3 text-xs font-semibold text-background hover:opacity-85 disabled:opacity-40 transition-opacity focus-visible:ring-2 focus-visible:ring-ring cursor-pointer active:scale-[0.98]"
                  >
                    <span>Thanh toán</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="text-[11px] font-mono text-muted-foreground text-center">
                  Đơn hàng được giữ kho trong 15 phút sau khi tạo đơn
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
