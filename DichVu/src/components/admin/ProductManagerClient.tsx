"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Package,
  Plus,
  Search,
  KeyRound,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  X,
  Layers,
  Sparkles,
  Truck,
  Edit,
  Trash2,
} from "lucide-react";
import type { AdminProductItem } from "@/services/admin.service";
import AdminProductMobileCards from "@/components/admin/AdminProductMobileCards";
import type { Category } from "@prisma/client";

export type ProductStatusFilter = "all" | "active" | "low_stock" | "inactive";

interface ProductManagerClientProps {
  initialProducts: AdminProductItem[];
  categories: Category[];
  initialFilter?: ProductStatusFilter;
  embedded?: boolean;
}

export default function ProductManagerClient({
  initialProducts,
  categories: initialCategories,
  initialFilter = "all",
  embedded = false,
}: ProductManagerClientProps) {
  const [products, setProducts] = useState<AdminProductItem[]>(initialProducts);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<ProductStatusFilter>(initialFilter);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isCleaning, setIsCleaning] = useState(false);

  // Inline Quick Key Import Modal
  const [quickImportProduct, setQuickImportProduct] = useState<AdminProductItem | null>(null);
  const [quickImportText, setQuickImportText] = useState("");
  const [isImportingKeys, setIsImportingKeys] = useState(false);

  const quickImportCount = quickImportText.trim()
    ? quickImportText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).length
    : 0;

  const handleQuickImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickImportProduct || quickImportCount === 0) return;
    setIsImportingKeys(true);
    setAlert(null);
    try {
      const res = await fetch("/api/admin/inventory/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: quickImportProduct.id,
          rawText: quickImportText,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Nhập kho thất bại");
      }
      setProducts((prev) =>
        prev.map((p) =>
          p.id === quickImportProduct.id
            ? {
                ...p,
                availableStock: p.availableStock + data.count,
                totalStock: p.totalStock + data.count,
              }
            : p
        )
      );
      setAlert({
        type: "success",
        message: `Đã nạp nhanh ${data.count} key/tài khoản cho "${quickImportProduct.title}"!`,
      });
      setQuickImportText("");
      setQuickImportProduct(null);
    } catch (err: any) {
      setAlert({ type: "error", message: err?.message || "Lỗi khi nạp key." });
    } finally {
      setIsImportingKeys(false);
    }
  };

  const handleCleanupInactive = async () => {
    if (!confirm("Hệ thống sẽ giữ lại toàn bộ các sản phẩm đang mở bán trên web chính và xóa sạch tất cả sản phẩm rác / không bán còn lại. Bạn có chắc chắn muốn dọn dẹp?")) {
      return;
    }
    setIsCleaning(true);
    try {
      const res = await fetch("/api/admin/products/cleanup-inactive", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.success) {
        setAlert({ type: "success", message: data.message });
        setTimeout(() => window.location.reload(), 1200);
      } else {
        setAlert({ type: "error", message: data.error || "Không thể dọn dẹp sản phẩm." });
      }
    } catch (e: any) {
      setAlert({ type: "error", message: e?.message || "Lỗi kết nối khi dọn dẹp." });
    } finally {
      setIsCleaning(false);
    }
  };

  // Form State
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [price, setPrice] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [type, setType] = useState("LICENSE_KEY");
  const [categoryId, setCategoryId] = useState(categories[0]?.id || "");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [isCreatingNewCategory, setIsCreatingNewCategory] = useState(false);
  const [description, setDescription] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");

  const formatVND = (amount: number) => {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
    }).format(amount);
  };

  const handleTitleChange = (val: string) => {
    setTitle(val);
    const autoSlug = val
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "");
    setSlug(autoSlug);
  };

  const handleOpenCreate = () => {
    setTitle("");
    setSlug("");
    setPrice("");
    setOriginalPrice("");
    setType("LICENSE_KEY");
    setCategoryId(categories[0]?.id || "");
    setDescription("");
    setThumbnailUrl("");
    setIsCreatingNewCategory(false);
    setIsModalOpen(true);
  };

  const handleDeleteProduct = async (productId: string, productTitle: string) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa/ẩn sản phẩm "${productTitle}"?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/products/${productId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Không thể xóa sản phẩm");
      }

      // DELETE may soft-disable products that have order history: do not remove them from the admin list.
      if (data.product) {
        setProducts((prev) => prev.map((p) =>
          p.id === productId ? { ...p, isActive: false } : p
        ));
      } else {
        setProducts((prev) => prev.filter((p) => p.id !== productId));
      }
      setAlert({
        type: "success",
        message: data.message || `Đã xóa sản phẩm "${productTitle}" thành công!`,
      });
    } catch (err: any) {
      setAlert({ type: "error", message: err.message });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setAlert(null);

    try {
      // Create new product
      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          slug,
          price: Number(price),
          originalPrice: originalPrice ? Number(originalPrice) : null,
          type,
          categoryId: isCreatingNewCategory ? undefined : categoryId,
          categoryName: isCreatingNewCategory ? newCategoryName : undefined,
          description,
          thumbnailUrl,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Không thể tạo sản phẩm");
      }

      // Add to list
      const newProduct: AdminProductItem = {
        ...data.product,
        availableStock: 0,
        reservedStock: 0,
        soldStock: 0,
        totalStock: 0,
      };

      setProducts([newProduct, ...products]);
      if (newProduct.category && !categories.some((c) => c.id === newProduct.category.id)) {
        setCategories([...categories, newProduct.category]);
      }

      setAlert({
        type: "success",
        message: `Đã tạo thành công sản phẩm "${data.product.title}"!`,
      });

      setIsModalOpen(false);
    } catch (err: any) {
      setAlert({ type: "error", message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const lowStockCount = products.filter((p) => p.isActive && p.availableStock <= 5).length;
  const activeCount = products.filter((p) => p.isActive).length;
  const inactiveCount = products.filter((p) => !p.isActive).length;

  const filteredProducts = products.filter((p) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.slug.toLowerCase().includes(q) ||
      (p.category?.name || "").toLowerCase().includes(q);
    const matchesStatus =
      statusFilter === "all"
        ? true
        : statusFilter === "active"
        ? p.isActive
        : statusFilter === "low_stock"
        ? p.isActive && p.availableStock <= 5
        : !p.isActive;
    const matchesCategory = categoryFilter === "all" || p.categoryId === categoryFilter;
    return matchesSearch && matchesStatus && matchesCategory;
  });

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {!embedded ? (
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Quản lý sản phẩm</h1>
            <p className="text-sm text-slate-400 mt-1">
              Danh sách tất cả sản phẩm số, cấu hình giá bán và kiểm tra số lượng tồn kho.
            </p>
          </div>
        ) : (
          <div className="text-xs text-slate-400">
            Hiển thị <strong className="text-white">{filteredProducts.length}</strong> / {products.length} sản phẩm
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {inactiveCount > 0 && (
            <button
              type="button"
              onClick={handleCleanupInactive}
              disabled={isCleaning}
              className="min-h-[44px] flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-3.5 py-2 text-xs font-semibold text-rose-300 transition-all disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{isCleaning ? "Đang dọn..." : `Dọn SP ẩn (${inactiveCount})`}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleOpenCreate}
            className="min-h-[44px] flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-600/30 hover:bg-indigo-500 transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm sản phẩm</span>
          </button>
        </div>
      </div>

      {/* Alert banner */}
      {alert && (
        <div
          className={`flex items-center justify-between p-4 rounded-xl border text-sm ${
            alert.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
              : "bg-rose-500/10 border-rose-500/20 text-rose-400"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {alert.type === "success" ? (
              <CheckCircle2 className="h-5 w-5 shrink-0" />
            ) : (
              <AlertCircle className="h-5 w-5 shrink-0" />
            )}
            <span>{alert.message}</span>
          </div>
          <button
            onClick={() => setAlert(null)}
            className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filter Pills + Search + Category Dropdown */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {[
            { id: "all" as const, label: "Tất cả", count: products.length },
            { id: "active" as const, label: "Đang bán", count: activeCount },
            { id: "low_stock" as const, label: "Sắp hết kho (≤5)", count: lowStockCount, warn: true },
            { id: "inactive" as const, label: "Đang ẩn", count: inactiveCount },
          ].map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setStatusFilter(pill.id)}
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all ${
                statusFilter === pill.id
                  ? "bg-indigo-600 text-white shadow-sm"
                  : pill.warn && pill.count > 0
                  ? "border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                  : "border border-slate-800 bg-slate-900/80 text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <span>{pill.label}</span>
              <span className="rounded-full bg-black/25 px-1.5 py-0.5 text-[10px] tabular-nums">
                {pill.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
            <input
              type="text"
              placeholder="Tìm theo tên sản phẩm, danh mục, slug..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-800 bg-slate-900/80 py-2.5 pl-10 pr-4 text-sm text-slate-200 placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Lọc theo danh mục"
            className="min-h-[44px] rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 py-2 text-sm text-slate-200 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">Tất cả danh mục</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Responsive mobile cards; table remains available on desktop. */}
      <AdminProductMobileCards
        products={filteredProducts}
        onDelete={handleDeleteProduct}
        onQuickImport={(prod) => {
          setQuickImportProduct(prod);
          setQuickImportText("");
        }}
      />

      {/* Product Table */}
      <div className="hidden md:block rounded-2xl border border-slate-800 bg-slate-900/40 backdrop-blur-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Sản phẩm</th>
                <th className="px-5 py-3.5 font-semibold">Danh mục</th>
                <th className="px-5 py-3.5 font-semibold">Loại</th>
                <th className="px-5 py-3.5 font-semibold">Giá bán</th>
                <th className="px-5 py-3.5 font-semibold">Tồn kho khả dụng</th>
                <th className="px-5 py-3.5 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-500">
                    Không tìm thấy sản phẩm nào phù hợp.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-5 py-4">
                      <div>
                        <div className="font-semibold text-white">{p.title}</div>
                        <div className="font-mono text-xs text-slate-500 mt-0.5">/{p.slug}</div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-800/80 px-2.5 py-1 text-xs text-slate-300 border border-slate-700/50">
                        <Layers className="h-3 w-3 text-slate-400" />
                        {p.category?.name || "Chung"}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <span className="text-xs font-mono text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                        {p.type}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-semibold text-emerald-400">
                        {formatVND(p.price)}
                      </div>
                      <div className="mt-0.5">
                        {p.fulfillmentType === "API_DROPSHIP" ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20" title="Nguồn API sàn (Có thể khóa giá thủ công)">
                            <span>⚡ Nguồn API</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20" title="Giá bán cố định">
                            <span>🔒 Giá cố định</span>
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${
                            p.availableStock <= 5
                              ? "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                              : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                          }`}
                        >
                          {p.availableStock >= 99999 ? "Vô hạn (SMM)" : `${p.availableStock} sẵn sàng`}
                        </span>
                        {p.fulfillmentType === "API_DROPSHIP" && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                            API Sàn
                          </span>
                        )}
                        <span className="text-xs text-slate-500">
                          (Đã bán: {p.soldStock})
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {p.fulfillmentType === "API_DROPSHIP" ? (
                          <Link
                            href="/admin/suppliers"
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-600/20 text-blue-400 hover:bg-blue-600 hover:text-white px-2 py-1 text-xs font-medium border border-blue-500/30 transition-all"
                            title="Quản lý đối tác và đồng bộ tồn kho API sàn"
                          >
                            <Truck className="h-3.5 w-3.5" />
                            <span>Đồng bộ sàn</span>
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setQuickImportProduct(p);
                              setQuickImportText("");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600/20 text-indigo-300 hover:bg-indigo-600 hover:text-white px-2.5 py-1.5 text-xs font-medium border border-indigo-500/30 transition-all"
                            title="Nạp nhanh key trực tiếp tại đây"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            <span>Nạp key</span>
                          </button>
                        )}

                        <Link
                          href={`/admin/products/${p.id}`}
                          className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition-all"
                          title="Mở trang chỉnh sửa sản phẩm"
                          aria-label={`Chỉnh sửa ${p.title}`}
                        >
                          <Edit className="h-4 w-4" />
                        </Link>

                        <button
                          onClick={() => handleDeleteProduct(p.id, p.title)}
                          className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition-all"
                          title="Xóa hoặc ẩn sản phẩm"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>

                        <Link
                          href={`/products/${p.slug}`}
                          target="_blank"
                          className="inline-flex items-center p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition-all"
                          title="Xem trang sản phẩm"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Modal (Create / Edit) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-xl rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-indigo-400" />
                <h3 className="text-lg font-bold text-white">Thêm sản phẩm mới</h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Tên sản phẩm *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Windows 11 Pro Bản Quyền Vĩnh Viễn"
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Slug (Đường dẫn tĩnh) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="windows-11-pro-ban-quyen"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 font-mono text-sm text-indigo-300 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Giá bán (VND) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step={1000}
                    placeholder="150000"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Giá gốc niêm yết (VND)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    placeholder="350000"
                    value={originalPrice}
                    onChange={(e) => setOriginalPrice(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Loại sản phẩm
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="LICENSE_KEY">LICENSE_KEY (Mã key)</option>
                    <option value="ACCOUNT">ACCOUNT (Tài khoản user|pass)</option>
                    <option value="COURSE_LINK">COURSE_LINK (Link Drive/Tài liệu)</option>
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                      Danh mục
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsCreatingNewCategory(!isCreatingNewCategory)}
                      className="text-xs text-indigo-400 hover:underline"
                    >
                      {isCreatingNewCategory ? "Chọn có sẵn" : "+ Danh mục mới"}
                    </button>
                  </div>
                  {isCreatingNewCategory ? (
                    <input
                      type="text"
                      required
                      placeholder="Tên danh mục mới..."
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      className="w-full rounded-xl border border-indigo-500/50 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                  ) : (
                    <select
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  URL Hình ảnh (Thumbnail)
                </label>
                <input
                  type="url"
                  placeholder="https://images.unsplash.com/..."
                  value={thumbnailUrl}
                  onChange={(e) => setThumbnailUrl(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
                <p className="mt-1 text-xs text-slate-400">Dán link ảnh công khai trực tiếp (jpg, png, webp, svg). Tránh dùng link Google Drive/Docs vì có quyền riêng tư.</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Mô tả sản phẩm
                </label>
                <textarea
                  rows={3}
                  placeholder="Mô tả tính năng, hướng dẫn kích hoạt nhanh..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-600/30 hover:bg-indigo-500 disabled:opacity-50"
                >
                  {loading ? "Đang tạo..." : "Tạo sản phẩm"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inline Quick Key Import Modal */}
      {quickImportProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="relative w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-indigo-400" />
                  <span>Nạp key nhanh</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {quickImportProduct.title} — hiện còn{" "}
                  <strong className="text-emerald-400">{quickImportProduct.availableStock}</strong> sẵn sàng
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuickImportProduct(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleQuickImportSubmit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-300">
                    Mỗi dòng 1 key / tài khoản
                  </label>
                  <span className="text-xs font-mono text-indigo-300">
                    {quickImportCount} dòng hợp lệ
                  </span>
                </div>
                <textarea
                  rows={8}
                  autoFocus
                  placeholder={"KEY-001\nKEY-002\nemail|password"}
                  value={quickImportText}
                  onChange={(e) => setQuickImportText(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setQuickImportProduct(null)}
                  className="min-h-[44px] rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isImportingKeys || quickImportCount === 0}
                  className="min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  {isImportingKeys ? "Đang nạp..." : `Nạp ${quickImportCount} key ngay`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
