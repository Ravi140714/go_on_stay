/**
 * Review Service
 * 
 * Handles querying hotel reviews and submitting verified customer reviews.
 */

import apiClient from '../apiClient';
import { ENDPOINTS } from '../../config/apiEndpoints';

export const reviewService = {
  getHotelReviews: async (hotelId, params = {}, config = {}) => {
    const response = await apiClient.get(
      ENDPOINTS.REVIEWS.LIST_CREATE,
      {
        ...config,
        params: { hotel_id: hotelId, page: 1, page_size: 10, ...(config.params || {}), ...params },
      }
    );
    return response.data;
  },

  createReview: async (reviewPayload) => {
    const response = await apiClient.post(ENDPOINTS.REVIEWS.LIST_CREATE, reviewPayload);
    return response.data;
  },

  getReviewDetail: async (reviewId, config = {}) => {
    const response = await apiClient.get(ENDPOINTS.REVIEWS.DETAIL(reviewId), config);
    return response.data;
  },
};

export default reviewService;
