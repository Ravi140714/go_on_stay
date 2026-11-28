/**
 * Hotel Filter & Status Validation Utility
 *
 * Ensures that deleted, archived, suspended, unapproved, or decommissioned
 * hotel properties are strictly excluded from all customer-facing views:
 * - Homepage cards & carousels
 * - City-wise groupings (e.g. Ahmedabad Stays, Udaipur Stays)
 * - Search results & listings
 * - Map views & filters
 * - Saved Wishlist
 * - Direct URL accesses (/hotels/:id)
 */

const STORAGE_KEYS = [
  'goonstay_deleted_hotels_meta',
  'deleted_hotels_meta',
  'bmr_deleted_hotels'
];

/**
 * Retrieve set of hotel IDs marked as deleted/decommissioned in local storage
 */
export const getDeletedHotelIdsFromStorage = () => {
  if (typeof window === 'undefined') return new Set();

  const idSet = new Set();
  STORAGE_KEYS.forEach((key) => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((id) => idSet.add(String(id)));
      } else if (parsed && typeof parsed === 'object') {
        Object.keys(parsed).forEach((id) => idSet.add(String(id)));
      }
    } catch (e) {
      // Ignore JSON parse errors for storage keys
    }
  });

  return idSet;
};

/**
 * Determine if a single hotel entity is active, approved, and safe for customer display.
 * Returns false if deleted, archived, suspended, unapproved, or marked as deleted.
 */
export const isHotelActive = (hotel) => {
  if (!hotel || typeof hotel !== 'object') return false;

  // 1. Explicit boolean deletion & listing flags
  if (
    hotel.is_deleted === true ||
    hotel.deleted === true ||
    hotel.is_listed === false ||
    hotel.listed === false ||
    hotel.is_active === false ||
    hotel.active === false
  ) {
    return false;
  }

  // 2. Lifecycle status field check
  const status = String(hotel.status || '').toUpperCase().trim();
  const INACTIVE_STATUSES = [
    'DELETED',
    'ARCHIVED',
    'SUSPENDED',
    'REJECTED',
    'DRAFT',
    'PENDING',
    'SUBMITTED',
    'UNDER_REVIEW',
    'UNLISTED',
    'INACTIVE'
  ];
  if (INACTIVE_STATUSES.includes(status)) {
    return false;
  }

  // 3. Approval status check (unapproved properties are not customer-facing)
  if (hotel.is_approved === false) {
    return false;
  }

  // 4. Must be active/approved when lifecycle or approval fields are provided
  const hasStatusOrApproval = hotel.status !== undefined || hotel.is_approved !== undefined;
  if (hasStatusOrApproval && hotel.is_approved !== true && status !== 'APPROVED' && status !== 'ACTIVE') {
    return false;
  }

  // 5. Check if hotel ID is recorded in local deletion audit registry
  if (hotel.id !== undefined && hotel.id !== null) {
    const deletedIds = getDeletedHotelIdsFromStorage();
    if (deletedIds.has(String(hotel.id))) {
      return false;
    }
  }

  return true;
};

/**
 * Filter an array of hotels, excluding any deleted or decommissioned properties.
 */
export const filterActiveHotels = (hotels) => {
  if (!Array.isArray(hotels)) return [];
  return hotels.filter(isHotelActive);
};

/**
 * Sanitize localStorage 'bmr_recently_viewed' by removing any deleted/inactive properties.
 */
export const sanitizeRecentlyViewedStays = () => {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem('bmr_recently_viewed');
    if (!raw) return;
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return;

    const cleaned = list.filter(isHotelActive);
    if (cleaned.length !== list.length) {
      localStorage.setItem('bmr_recently_viewed', JSON.stringify(cleaned));
    }
  } catch (e) {
    // Ignore storage parse issues
  }
};
