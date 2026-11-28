/**
 * Customer Booking Service
 * 
 * Handles booking creation, retrieving customer bookings, cancellations, and status details.
 */

import apiClient from '../apiClient';
import { ENDPOINTS } from '../../config/apiEndpoints';

export const bookingService = {
  createBooking: async (bookingPayload) => {
    const response = await apiClient.post(ENDPOINTS.BOOKINGS.LIST_CREATE, bookingPayload);
    return response.data;
  },

  getMyBookings: async (params = {}, config = {}) => {
    // Backend filter automatically returns bookings belonging to authenticated user
    const response = await apiClient.get('/bookings/', {
      ...config,
      params: {
        page: 1,
        page_size: 10,
        ...(config.params || {}),
        ...params
      }
    });
    return response.data;
  },

  getBookingById: async (id, config = {}) => {
    const response = await apiClient.get(ENDPOINTS.BOOKINGS.DETAIL(id), config);
    return response.data;
  },

  getCancelPreview: async (id, config = {}) => {
    const cleanId = String(id).replace(/^#/, '').trim();
    const response = await apiClient.get(ENDPOINTS.BOOKINGS.CANCEL(cleanId), config);
    return response.data;
  },

  cancelBooking: async (id, payload = {}) => {
    const cleanId = String(id).replace(/^#/, '').trim();
    const response = await apiClient.post(ENDPOINTS.BOOKINGS.CANCEL(cleanId), payload);
    return response.data;
  },

  resendConfirmationEmail: async (bookingId) => {
    const cleanId = String(bookingId).replace(/^#/, '').trim();
    const response = await apiClient.post(ENDPOINTS.BOOKINGS.RESEND_EMAIL(cleanId));
    return response.data;
  },
};

export default bookingService;
