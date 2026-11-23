/**
 * Customer Hotel Service
 * 
 * Handles hotel discovery, listings, search filtering, city lists, and amenities.
 */

import apiClient from '../apiClient';
import { ENDPOINTS } from '../../config/apiEndpoints';
import { filterActiveHotels, isHotelActive } from '../../utils/hotelFilter';

export const hotelService = {
  getHotels: async (params = {}, config = {}) => {
    const mergedParams = { ...(config.params || {}), ...params };
    const response = await apiClient.get(ENDPOINTS.HOTELS.LIST, {
      ...config,
      params: mergedParams,
    });
    const data = response.data;
    if (data && Array.isArray(data.results)) {
      data.results = filterActiveHotels(data.results);
      data.count = data.results.length;
      return data;
    }
    if (Array.isArray(data)) {
      return filterActiveHotels(data);
    }
    return data;
  },

  getHotelById: async (id, config = {}) => {
    const response = await apiClient.get(ENDPOINTS.HOTELS.DETAIL(id), config);
    const hotel = response.data;
    if (hotel && !isHotelActive(hotel)) {
      const err = new Error('Hotel is no longer active or available.');
      err.response = { status: 404, data: { detail: 'Hotel decommissioned or deleted.' } };
      throw err;
    }
    return hotel;
  },

  getCities: async (config = {}) => {
    const response = await apiClient.get(ENDPOINTS.HOTELS.CITIES, config);
    return response.data;
  },

  getAmenities: async (config = {}) => {
    const response = await apiClient.get(ENDPOINTS.HOTELS.AMENITIES, config);
    return response.data;
  },

  searchHotels: async (params = {}, config = {}) => {
    // Both /hotels/ and /hotels/search/ are supported by Django backend
    const mergedParams = { ...(config.params || {}), ...params };
    const response = await apiClient.get(ENDPOINTS.HOTELS.SEARCH, {
      ...config,
      params: mergedParams,
    });
    const data = response.data;
    if (data && Array.isArray(data.results)) {
      data.results = filterActiveHotels(data.results);
      data.count = data.results.length;
      return data;
    }
    if (Array.isArray(data)) {
      return filterActiveHotels(data);
    }
    return data;
  },
};

export default hotelService;
