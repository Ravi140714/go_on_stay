/**
 * Hotel Owner Booking Management Service
 * 
 * Handles owner booking inquiries, approvals, cancellations, and no-show processing.
 */

import apiClient from '../apiClient';
import { ENDPOINTS } from '../../config/apiEndpoints';

export const ownerBookingService = {
  getOwnerBookings: async (config = {}) => {
    const response = await apiClient.get(ENDPOINTS.BOOKINGS.MY_BOOKINGS, config);
    return response.data;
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
