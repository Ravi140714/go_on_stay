/**
 * Hotel Owner Dashboard Service
 * 
 * Aggregates owner statistics, property performance, earnings summary, and reviews.
 */

import apiClient from '../apiClient';
import { ENDPOINTS } from '../../config/apiEndpoints';

export const ownerDashboardService = {
  getAggregatedOwnerDashboard: async (params = {}, config = {}) => {
    const response = await apiClient.get(ENDPOINTS.HOTELS.OWNER_DASHBOARD, {
      ...config,
      params: { ...(config.params || {}), ...params },
    });
    return response.data;
  },

  getOwnerHotels: async (params = {}, config = {}) => {
    const response = await apiClient.get(ENDPOINTS.HOTELS.OWNER_HOTELS, {
      ...config,
      params: { page: 1, page_size: 10, ...(config.params || {}), ...params },
    });
    return response.data;
  },

  getOwnerBookings: async (params = {}, config = {}) => {
    const response = await apiClient.get(ENDPOINTS.BOOKINGS.MY_BOOKINGS, {
      ...config,
      params: { page: 1, page_size: 10, ...(config.params || {}), ...params },
    });
    return response.data;
  },

  getOwnerSettlements: async (params = {}, config = {}) => {
    const response = await apiClient.get(ENDPOINTS.PAYMENTS.SETTLEMENTS, {
      ...config,
      params: { ...(config.params || {}), ...params },
    });
    return response.data;
  },

  getOwnerPayoutAccount: async (config = {}) => {
    const response = await apiClient.get(ENDPOINTS.PAYMENTS.PAYOUT_ACCOUNT, config);
    return response.data;
  },

  getOwnerReviews: async (params = {}, config = {}) => {
    const response = await apiClient.get(`${ENDPOINTS.REVIEWS.LIST_CREATE}?owner=true`, {
      ...config,
      params: { page: 1, page_size: 10, ...(config.params || {}), ...params },
    });
    return response.data;
  },

  respondToReview: async (reviewId, responseText) => {
    const response = await apiClient.post(ENDPOINTS.REVIEWS.RESPOND(reviewId), {
      response: responseText,
    });
    return response.data;
  },
};

export default ownerDashboardService;
