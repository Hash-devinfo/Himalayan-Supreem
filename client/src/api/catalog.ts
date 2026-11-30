import { api, withQuery } from "./client";

// Same lists as server/src/constants/enums.ts
export type ProductStatus = "draft" | "published" | "unpublished" | "archived";
export type CategoryStatus = "active" | "hidden" | "archived";
export type VariantStatus = "active" | "unavailable" | "archived";
export type SizeUnit = "g" | "kg" | "ml" | "l" | "pcs";

export interface AdminCategory {
  _id: string;
  name: string;
  slug: string;
  status: CategoryStatus;
  description?: string;
  sortOrder?: number;
}

export interface CategoryRef {
  _id: string;
  name: string;
  slug: string;
  status?: CategoryStatus;
}

// One product photo. The first photo in the list is the main one.
export interface ProductImage {
  publicId: string;
  url: string; // large, for the product page
  thumbUrl?: string; // small, for cards and lists
  alt: string;
  width?: number;
  height?: number;
}

export interface AdminProduct {
  _id: string;
  name: string;
  slug: string;
  category: CategoryRef; // filled in by the list and details endpoints
  shortDescription?: string;
  description?: string;
  images: ProductImage[];
  ingredients?: string;
  allergens?: string;
  storageInstructions?: string;
  usageDirections?: string;
  origin?: string;
  claims: string[];
  tags: string[];
  certificates: string[];
  status: ProductStatus;
  seo?: { title?: string; description?: string };
  minPrice?: number;
  maxPrice?: number;
  inStock: boolean;
  ratingAvg: number;
  ratingCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminVariant {
  _id: string;
  product: string;
  sku: string;
  label: string;
  sizeValue: number;
  sizeUnit: SizeUnit;
  price: number;
  costPrice?: number;
  shippingWeightGrams: number;
  lowStockThreshold?: number;
  reservedQty: number;
  availableQty: number;
  status: VariantStatus;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProductInput {
  name?: string;
  category?: string;
  slug?: string;
  shortDescription?: string;
  description?: string;
  ingredients?: string;
  allergens?: string;
  storageInstructions?: string;
  usageDirections?: string;
  origin?: string;
  claims?: string[];
  tags?: string[];
  seo?: { title?: string; description?: string };
}

export interface ProductListQuery {
  status?: ProductStatus;
  category?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface ProductListResponse {
  success: true;
  items: AdminProduct[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const productPath = (id: string) => `/admin/products/${encodeURIComponent(id)}`;

export const productsAdminApi = {
  list: (query: ProductListQuery = {}) =>
    api.get<ProductListResponse>(withQuery("/admin/products", query)),
  get: (id: string) =>
    api.get<{ success: true; product: AdminProduct; variants: AdminVariant[] }>(
      productPath(id),
    ),
  // Create and update answer with the product (its category as a plain ID)
  create: (body: ProductInput & { name: string; category: string }) =>
    api.post<{ success: true; product: { _id: string } }>(
      "/admin/products",
      body,
    ),
  update: (id: string, body: ProductInput) =>
    api.patch<{ success: true; product: { _id: string } }>(
      productPath(id),
      body,
    ),
  changeStatus: (id: string, status: ProductStatus) =>
    api.patch<{
      success: true;
      product: { _id: string; status: ProductStatus };
    }>(`${productPath(id)}/status`, { status }),
};
export interface CategoryInput {
  name?: string;
  slug?: string;
  description?: string;
  sortOrder?: number;
  status?: CategoryStatus; // only when creating
}

const categoryPath = (id: string) =>
  `/admin/categories/${encodeURIComponent(id)}`;

export const categoriesAdminApi = {
  list: (status?: CategoryStatus) =>
    api.get<{ success: true; categories: AdminCategory[] }>(
      withQuery("/admin/categories", { status }),
    ),
  create: (body: CategoryInput & { name: string }) =>
    api.post<{ success: true; category: AdminCategory }>(
      "/admin/categories",
      body,
    ),
  update: (id: string, body: Omit<CategoryInput, "status">) =>
    api.patch<{ success: true; category: AdminCategory }>(
      categoryPath(id),
      body,
    ),
  changeStatus: (id: string, status: CategoryStatus) =>
    api.patch<{ success: true; category: AdminCategory }>(
      `${categoryPath(id)}/status`,
      { status },
    ),
};

export interface VariantInput {
  sku?: string;
  label?: string;
  sizeValue?: number;
  sizeUnit?: SizeUnit;
  price?: number;
  costPrice?: number;
  shippingWeightGrams?: number;
  lowStockThreshold?: number;
  sortOrder?: number;
}

const variantPath = (productId: string, variantId?: string) =>
  `${productPath(productId)}/variants${variantId ? `/${encodeURIComponent(variantId)}` : ""}`;

export const variantsAdminApi = {
  create: (
    productId: string,
    body: VariantInput &
      Required<
        Pick<
          VariantInput,
          | "sku"
          | "label"
          | "sizeValue"
          | "sizeUnit"
          | "price"
          | "shippingWeightGrams"
        >
      >,
  ) =>
    api.post<{ success: true; variant: AdminVariant }>(
      variantPath(productId),
      body,
    ),
  update: (productId: string, variantId: string, body: VariantInput) =>
    api.patch<{ success: true; variant: AdminVariant }>(
      variantPath(productId, variantId),
      body,
    ),
  changeStatus: (productId: string, variantId: string, status: VariantStatus) =>
    api.patch<{ success: true; variant: AdminVariant }>(
      `${variantPath(productId, variantId)}/status`,
      { status },
    ),
};


// Product photos (same limits as server/src/modules/products/productImage.service.ts)
export const MAX_PRODUCT_IMAGES = 8;
export const MAX_PRODUCT_IMAGE_MB = 5;

interface ImagesResponse {
  success: true;
  images: ProductImage[];
  note?: string; // e.g. the photo is small and may look blurry
}

export const productImagesApi = {
  add: (productId: string, file: File, alt: string) => {
    const form = new FormData();
    form.append('alt', alt);
    form.append('image', file);
    return api.post<ImagesResponse>(`${productPath(productId)}/images`, form);
  },
  updateAlt: (productId: string, publicId: string, alt: string) =>
    api.patch<ImagesResponse>(`${productPath(productId)}/images`, { publicId, alt }),
  reorder: (productId: string, publicIds: string[]) =>
    api.put<ImagesResponse>(`${productPath(productId)}/images/order`, { publicIds }),
  remove: (productId: string, publicId: string) =>
    api.delete<ImagesResponse>(`${productPath(productId)}/images`, { publicId }),
};
