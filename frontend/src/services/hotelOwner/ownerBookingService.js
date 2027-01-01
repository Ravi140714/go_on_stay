/**
 * Hotel Owner Booking Management Service
 * 
 * Handles owner booking inquiries, approvals, cancellations, and no-show processing.
 */

import apiClient from '../apiClient';
import { ENDPOINTS } from '../../config/apiEndpoints';

export const ownerBookingService = {
  getOwnerBookings: async (params = {}, config = {}) => {
    const response = await apiClient.get(ENDPOINTS.BOOKINGS.MY_BOOKINGS, {
      ...config,
      params: { page: 1, page_size: 10, ...(config.params || {}), ...params },
    });
    return response.data;
  },

  /**
   * Fetch all authorized reservation records for the authenticated Hotel Owner
   * across every server-side page so exports never truncate to a single page.
   */
  getAllOwnerBookings: async (params = {}, { signal } = {}) => {
    const allResults = [];
    let page = 1;
    let totalCount = 0;
    const MAX_PAGES = 100;

    while (page <= MAX_PAGES) {
      const response = await apiClient.get(ENDPOINTS.BOOKINGS.MY_BOOKINGS, {
        signal,
        skipDedupe: true,
        params: { ...params, page, page_size: 100 },
      });
      const data = response.data;

      if (Array.isArray(data)) {
        return { results: data, count: data.length };
      }

      const pageItems = Array.isArray(data?.results) ? data.results : [];
      totalCount = typeof data?.count === 'number' ? data.count : allResults.length + pageItems.length;
      allResults.push(...pageItems);

      if (!data?.next || pageItems.length === 0 || allResults.length >= totalCount) {
        break;
      }
      page += 1;
    }

    return { results: allResults, count: totalCount || allResults.length };
  },

  getBookingDetail: async (bookingId, config = {}) => {
    const response = await apiClient.get(ENDPOINTS.BOOKINGS.DETAIL(bookingId), config);
    return response.data;
  },

  approveBooking: async (bookingId) => {
    const cleanId = String(bookingId).replace(/^#/, '').trim();
    const response = await apiClient.post(ENDPOINTS.BOOKINGS.OWNER_APPROVAL(cleanId), {
      action: 'APPROVE',
      status: 'APPROVED',
    });
    return response.data;
  },

  rejectBooking: async (bookingId, reason = '') => {
    const cleanId = String(bookingId).replace(/^#/, '').trim();
    const response = await apiClient.post(ENDPOINTS.BOOKINGS.OWNER_APPROVAL(cleanId), {
      action: 'REJECT',
      status: 'REJECTED',
      reason: reason || 'Declined by host',
    });
    return response.data;
  },

  markNoShow: async (bookingId) => {
    const response = await apiClient.post(ENDPOINTS.BOOKINGS.NO_SHOW(bookingId));
    return response.data;
  },

  staffCheckIn: async (bookingId) => {
    const response = await apiClient.post(ENDPOINTS.BOOKINGS.CHECK_IN(bookingId));
    return response.data;
  },

  staffCheckOut: async (bookingId) => {
    const response = await apiClient.post(ENDPOINTS.BOOKINGS.CHECK_OUT(bookingId));
    return response.data;
  },
};

export default ownerBookingService;
