import type { BaseRecord, DataProvider, GetListParams } from "@refinedev/core";
import simpleRestDataProvider from "@refinedev/simple-rest";
import { API_BASE_URL, AUTH_STORAGE_KEY } from "../config";
import type { Product } from "../types/product";
import { isManualProductId } from "../utils/manualProducts";
import type { SaleRecord } from "../types/sale";
import type { ExpenseRecord } from "../types/expense";
import { getApiHeaders } from "./authProvider";

const base = simpleRestDataProvider(API_BASE_URL);

type HttpErrorLike = Error & { statusCode?: number; status?: number };

function createHttpError(status: number, message: string): HttpErrorLike {
  const error = new Error(message) as HttpErrorLike;
  error.statusCode = status;
  error.status = status;
  return error;
}

function normalizeListResponse<T>(json: unknown): T[] {
  if (Array.isArray(json)) return json as T[];
  if (!json || typeof json !== "object") return [];
  const o = json as Record<string, unknown>;
  const nested = o.data ?? o.items ?? o.results;
  if (Array.isArray(nested)) return nested as T[];
  return [];
}

function parseListEnvelope<T>(json: unknown): {
  rows: T[];
  total: number;
  totalAmount: number;
} {
  const rows = normalizeListResponse<T>(json);
  let total = rows.length;
  let totalAmount = 0;
  if (!json || typeof json !== "object") return { rows, total, totalAmount };
  const root = json as Record<string, unknown>;
  const p = root.pagination;
  if (p && typeof p === "object" && p !== null) {
    const envelope = p as Record<string, unknown>;
    const t = Number(envelope.total);
    if (!Number.isNaN(t)) total = Math.trunc(Math.max(t, 0));
    const amount = Number(envelope.totalAmount);
    if (Number.isFinite(amount)) totalAmount = amount;
  } else {
    const amount = Number(root.totalAmount);
    if (Number.isFinite(amount)) totalAmount = amount;
  }
  return { rows, total, totalAmount };
}

function parseSalesListEnvelope(json: unknown): {
  rows: SaleRecord[];
  total: number;
  totalAmount: number;
} {
  return parseListEnvelope<SaleRecord>(json);
}

function getOutletId(): string {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return "";
    const parsed = JSON.parse(raw) as { outletId?: string };
    return parsed?.outletId ?? "";
  } catch {
    return "";
  }
}

function extractOutletProducts(json: unknown): Record<string, unknown>[] {
  if (!json || typeof json !== "object") return [];
  const root = json as Record<string, unknown>;
  const inner = root.data && typeof root.data === "object" ? root.data as Record<string, unknown> : root;
  const products = inner.products;
  if (Array.isArray(products)) return products;
  if (products && typeof products === "object" && !Array.isArray(products)) {
    return Object.values(products) as Record<string, unknown>[];
  }
  if (Array.isArray(root.data)) return root.data;
  if (Array.isArray(json)) return json as Record<string, unknown>[];
  return [];
}

export const dataProvider: DataProvider = {
  ...base,
  getList: async <TData extends BaseRecord = BaseRecord>(
    params: GetListParams,
  ) => {
    const { resource } = params;
    if (resource === "products") {
      const outletId = getOutletId();
      const response = await fetch(
        `${API_BASE_URL}/outlet-products?outletId=${encodeURIComponent(outletId)}`,
        { headers: getApiHeaders() },
      );
      if (!response.ok) {
        throw createHttpError(response.status, "Could not load products");
      }
      const json = await response.json();
      const raw = extractOutletProducts(json);
      const data: Product[] = raw.map((r) => {
        const productId = String(r.productId ?? r._id ?? r.id ?? "");
        const isManual =
          r.isManual === true || r.IsManual === true || isManualProductId(productId);
        return {
          id: productId,
          productId,
          name: String(r.name ?? ""),
          price: Number(r.price) || 0,
          unit: r.unit != null ? String(r.unit) : undefined,
          active: r.active !== false,
          category: r.category != null ? String(r.category) : undefined,
          availableQuantity:
            r.quantity != null
              ? Number(r.quantity) || 0
              : r.availableQuantity != null
                ? Number(r.availableQuantity) || 0
                : undefined,
          ...(isManual ? { isManual: true } : {}),
        };
      });
      return {
        data: data as unknown as TData[],
        total: data.length,
      };
    }
    if (resource === "all-products") {
      const response = await fetch(`${API_BASE_URL}/products`, {
        headers: getApiHeaders(),
      });
      if (!response.ok) {
        throw createHttpError(response.status, "Could not load products");
      }
      const data = (await response.json()) as Product[];
      return {
        data: data as unknown as TData[],
        total: data.length,
      };
    }
    if (resource === "sales") {
      const qs = new URLSearchParams();
      const p = params.pagination;
      const meta = params.meta as
        | {
            salesDueOnly?: boolean;
            salesSearch?: string;
            startDate?: string;
            endDate?: string;
          }
        | undefined;

      if (!p || p.mode === "off") {
        qs.set("skip", "0");
        qs.set("limit", String(500));
      } else {
        const limit = Math.max(1, Math.floor(p.pageSize ?? 10));
        const currentPage = Math.max(1, Math.floor(p.currentPage ?? 1));
        const skip = (currentPage - 1) * limit;
        qs.set("skip", String(skip));
        qs.set("limit", String(limit));
      }
      if (meta?.salesDueOnly) qs.set("paymentMode", "Due");
      const searchTrim = meta?.salesSearch?.trim();
      if (searchTrim) qs.set("search", searchTrim);
      const startDate = meta?.startDate?.trim();
      const endDate = meta?.endDate?.trim();
      if (startDate) qs.set("startDate", startDate);
      if (endDate) qs.set("endDate", endDate);

      const url =
        qs.size > 0
          ? `${API_BASE_URL}/Sales?${qs.toString()}`
          : `${API_BASE_URL}/Sales`;
      const response = await fetch(url, {
        headers: getApiHeaders(),
      });
      if (!response.ok) {
        throw createHttpError(response.status, "Could not load sales");
      }
      const json = await response.json();
      const { rows: data, total, totalAmount } = parseSalesListEnvelope(json);
      return {
        data: data as unknown as TData[],
        total,
        totalAmount,
      };
    }
    if (resource === "expenses") {
      const qs = new URLSearchParams();
      const outletId = getOutletId();
      const meta = params.meta as
        | {
            summaryByDate?: boolean;
            expenseDate?: string;
            startDate?: string;
            endDate?: string;
          }
        | undefined;

      if (outletId) qs.set("outletId", outletId);
      if (meta?.summaryByDate) qs.set("groupBy", "date");
      if (meta?.expenseDate) qs.set("date", meta.expenseDate);
      const startDate = meta?.startDate?.trim();
      const endDate = meta?.endDate?.trim();
      if (startDate) qs.set("startDate", startDate);
      if (endDate) qs.set("endDate", endDate);

      const p = params.pagination;
      if (!p || p.mode === "off") {
        if (!meta?.expenseDate) {
          qs.set("skip", "0");
          qs.set("limit", String(meta?.summaryByDate ? 10 : 500));
        }
      } else {
        const limit = Math.max(1, Math.floor(p.pageSize ?? 10));
        const currentPage = Math.max(1, Math.floor(p.currentPage ?? 1));
        qs.set("skip", String((currentPage - 1) * limit));
        qs.set("limit", String(limit));
      }

      const url = `${API_BASE_URL}/expenses?${qs.toString()}`;
      const response = await fetch(url, { headers: getApiHeaders() });
      if (!response.ok) {
        throw createHttpError(response.status, "Could not load expenses");
      }
      const json = await response.json();
      const { rows: data, total, totalAmount } = parseListEnvelope<ExpenseRecord>(json);
      return {
        data: data as unknown as TData[],
        total,
        totalAmount,
      };
    }
    return base.getList(params);
  },
};
