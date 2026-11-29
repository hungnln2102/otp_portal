import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchPublicPriceList, fetchSellerPriceList } from "../services/pricingService";
import type { PublicPriceCategory, PublicPriceItem } from "../types/pricing";

export type PricePageMode = "public" | "seller";

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();
}

export function usePublicPriceList(mode: PricePageMode = "public") {
  const isSellerMode = mode === "seller";
  const sellerKeyRef = useRef<string>("");

  const [items, setItems] = useState<PublicPriceItem[]>([]);
  const [categories, setCategories] = useState<PublicPriceCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isUnlocked, setIsUnlocked] = useState<boolean>(!isSellerMode);
  const [loading, setLoading] = useState<boolean>(!isSellerMode);
  const [verifying, setVerifying] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [gateError, setGateError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const loadPriceList = useCallback(
    async (signal?: AbortSignal) => {
      if (isSellerMode && !sellerKeyRef.current) {
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const data = isSellerMode
          ? await fetchSellerPriceList(sellerKeyRef.current, signal)
          : await fetchPublicPriceList(signal);
        setItems(data.items);
        setCategories(data.categories);
        setUpdatedAt(data.updated_at || null);
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        setError(err?.message || "Không thể tải bảng giá. Vui lòng thử lại sau.");
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [isSellerMode]
  );

  useEffect(() => {
    if (isSellerMode) {
      sellerKeyRef.current = "";
      setIsUnlocked(false);
      setItems([]);
      setCategories([]);
      setSelectedCategory("all");
      setSearchQuery("");
      setError(null);
      setGateError(null);
      setLoading(false);
      return;
    }

    setIsUnlocked(true);
    const controller = new AbortController();
    void loadPriceList(controller.signal);
    return () => controller.abort();
  }, [isSellerMode, loadPriceList]);

  const unlockWithKey = useCallback(async (rawKey: string) => {
    const cleanKey = rawKey.trim();
    if (!cleanKey) {
      setGateError("Vui lòng nhập mã xác minh.");
      return false;
    }

    setVerifying(true);
    setGateError(null);
    setError(null);
    try {
      const data = await fetchSellerPriceList(cleanKey);
      sellerKeyRef.current = cleanKey;
      setItems(data.items);
      setCategories(data.categories);
      setUpdatedAt(data.updated_at || null);
      setIsUnlocked(true);
      return true;
    } catch (err: any) {
      setGateError(err?.message || "Mã xác minh không hợp lệ.");
      return false;
    } finally {
      setVerifying(false);
    }
  }, []);

  const lock = useCallback(() => {
    if (!isSellerMode) return;
    sellerKeyRef.current = "";
    setIsUnlocked(false);
    setItems([]);
    setCategories([]);
    setSelectedCategory("all");
    setSearchQuery("");
    setError(null);
    setGateError(null);
  }, [isSellerMode]);

  const filteredItems = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    return items.filter((item) => {
      if (selectedCategory !== "all" && item.category_slug !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const haystack = normalizeSearchText(
        `${item.product_name} ${item.variant_name} ${item.duration} ${item.desc} ${item.category}`
      );
      return haystack.includes(q);
    });
  }, [items, selectedCategory, searchQuery]);

  const selectedCategoryName = useMemo(() => {
    if (selectedCategory === "all") return "Tất cả sản phẩm";
    return categories.find((c) => c.slug === selectedCategory)?.name || "Danh mục";
  }, [categories, selectedCategory]);

  const resetFilters = useCallback(() => {
    setSelectedCategory("all");
    setSearchQuery("");
  }, []);

  return {
    items,
    filteredItems,
    categories,
    selectedCategory,
    selectedCategoryName,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    isUnlocked,
    loading,
    verifying,
    error,
    gateError,
    updatedAt,
    unlockWithKey,
    lock,
    refresh: () => void loadPriceList(),
    resetFilters,
  };
}
