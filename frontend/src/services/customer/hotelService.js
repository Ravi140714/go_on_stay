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
    const mergedParams = { page: 1, page_size: 10, ...(config.params || {}), ...params };
    const response = await apiClient.get(ENDPOINTS.HOTELS.LIST, {
      ...config,
      params: mergedParams,
    });
    const data = response.data;
    if (data && Array.isArray(data.results)) {
      data.results = filterActiveHotels(data.results);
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

  getCities: (() => {
    let citiesPromise = null;
    let citiesCache = null;
    return async (config = {}) => {
      if (citiesCache) return citiesCache;
      if (citiesPromise) return citiesPromise;
      citiesPromise = apiClient
        .get(ENDPOINTS.HOTELS.CITIES, config)
        .then((response) => {
          citiesCache = response.data;
          return response.data;
        })
        .finally(() => {
          citiesPromise = null;
        });
      return citiesPromise;
    };
  })(),

  getAmenities: (() => {
    let amenitiesPromise = null;
    let amenitiesCache = null;
    return async (config = {}) => {
      if (amenitiesCache) return amenitiesCache;
      if (amenitiesPromise) return amenitiesPromise;
      amenitiesPromise = apiClient
        .get(ENDPOINTS.HOTELS.AMENITIES, config)
        .then((response) => {
          amenitiesCache = response.data;
          return response.data;
        })
        .finally(() => {
          amenitiesPromise = null;
        });
      return amenitiesPromise;
    };
  })(),

  searchHotels: async (params = {}, config = {}) => {
    // Both /hotels/ and /hotels/search/ are supported by Django backend
    const mergedParams = { page: 1, page_size: 10, ...(config.params || {}), ...params };
    const response = await apiClient.get(ENDPOINTS.HOTELS.SEARCH, {
      ...config,
      params: mergedParams,
    });
    const data = response.data;
    if (data && Array.isArray(data.results)) {
      data.results = filterActiveHotels(data.results);
      return data;
    }
    if (Array.isArray(data)) {
      return filterActiveHotels(data);
    }
    return data;
  },
};

export default hotelService;
