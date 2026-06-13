import { reviews } from "../data/seed";

export const reviewsApi = {
  async listForProduct(productId: string) {
    return reviews.filter((r) => r.productId === productId);
  },
};
