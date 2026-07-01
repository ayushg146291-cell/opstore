import { listApprovedReviewsFn } from "./reviews.functions";
import type { Review } from "../types";

export const reviewsApi = {
  async listForProduct(productId: string): Promise<Review[]> {
    const res = await listApprovedReviewsFn({ data: { productId } });
    return res.items;
  },
};
