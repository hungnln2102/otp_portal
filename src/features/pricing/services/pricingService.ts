import type { PublicPriceListResponse } from "../types/pricing";

async function parsePriceListResponse(
  res: Response,
  fallbackMessage: string
): Promise<PublicPriceListResponse> {
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || data?.message || fallbackMessage);
  }

  return {
    success: true,
    categories: Array.isArray(data.categories) ? data.categories : [],
    items: Array.isArray(data.items) ? data.items : [],
    total: Number(data.total || 0),
    updated_at: data.updated_at,
  };
}

export async function fetchPublicPriceList(signal?: AbortSignal): Promise<PublicPriceListResponse> {
  const res = await fetch("/api/public/price-list", {
    method: "GET",
    headers: { Accept: "application/json" },
    signal,
  });

  return parsePriceListResponse(res, "Không thể tải bảng giá sản phẩm.");
}

export async function fetchSellerPriceList(
  key: string,
  signal?: AbortSignal
): Promise<PublicPriceListResponse> {
  const res = await fetch("/api/public/price-list/seller", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ key: key.trim() }),
    signal,
  });

  return parsePriceListResponse(res, "Không thể xác minh mã truy cập bảng giá CTV.");
}
