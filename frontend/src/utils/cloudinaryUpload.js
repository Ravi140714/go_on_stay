/**
 * GoOnStay Cloudinary Signed Direct Image Upload Utility
 *
 * Implements the 3-step direct upload flow for public images (hotels, rooms, profiles/owners):
 *   1. GET  /api/cloudinary/status/      -> check availability
 *   2. POST /api/cloudinary/signature/   -> obtain signed upload params + validate size/format
 *   3. POST <signData.upload_url>        -> upload binary directly to Cloudinary (no Authorization header)
 *   4. Save returned `secure_url` to GoOnStay backend (Caller / Step C helpers)
 *
 * Gracefully falls back to standard multipart/form-data upload to Django if Cloudinary is not configured.
 * NEVER use this utility for private KYC/verification documents or support ticket attachments.
 */

import apiClient from '../services/apiClient';
import { ENDPOINTS } from '../config/apiEndpoints';
import { ownerHotelService } from '../services/hotelOwner/ownerHotelService';
import { ownerRoomService } from '../services/hotelOwner/ownerRoomService';

const STATUS_CACHE_TTL_MS = 60 * 1000;
let cachedStatus = null;
let cachedStatusAt = 0;

/**
 * Fetch Cloudinary configuration status from backend, cached briefly to avoid burst calls.
 */
export const getCloudinaryStatus = async ({ forceRefresh = false } = {}) => {
  const now = Date.now();
  if (!forceRefresh && cachedStatus && now - cachedStatusAt < STATUS_CACHE_TTL_MS) {
    return cachedStatus;
  }

  try {
    const response = await apiClient.get(ENDPOINTS.CLOUDINARY.STATUS, {
      skipDedupe: forceRefresh,
    });
    const data = response?.data || {};
    cachedStatus = {
      configured: Boolean(data.configured),
      cloud_name: data.cloud_name || '',
      supported_categories: Array.isArray(data.supported_categories) ? data.supported_categories : [],
    };
    cachedStatusAt = now;
    return cachedStatus;
  } catch (err) {
    console.warn('Cloudinary status check failed; using Django multipart fallback:', err);
    return { configured: false, cloud_name: '', supported_categories: [] };
  }
};

/**
 * Reset cached Cloudinary status (primarily for testing).
 */
export const resetCloudinaryStatusCache = () => {
  cachedStatus = null;
  cachedStatusAt = 0;
};

/**
 * Validate a File against backend-provided `max_file_size` and `allowed_formats`.
 */
const validateFileConstraints = (file, signData) => {
  if (!file) {
    throw new Error('No image file selected.');
  }

  const maxFileSize = Number(signData?.max_file_size);
  if (Number.isFinite(maxFileSize) && maxFileSize > 0 && file.size > maxFileSize) {
    const maxMb = (maxFileSize / (1024 * 1024)).toFixed(1).replace(/\.0$/, '');
    throw new Error(`Image size exceeds the ${maxMb}MB upload limit.`);
  }

  const allowedFormats = Array.isArray(signData?.allowed_formats)
    ? signData.allowed_formats.map((fmt) => String(fmt).toLowerCase().trim()).filter(Boolean)
    : [];

  if (allowedFormats.length > 0) {
    const ext = file.name && file.name.includes('.')
      ? file.name.split('.').pop().toLowerCase().trim()
      : '';
    const mimeSub = file.type && file.type.includes('/')
      ? file.type.split('/').pop().toLowerCase().replace('svg+xml', 'svg')
      : '';

    const normalizedExt = ext === 'jpg' && !allowedFormats.includes('jpg') && allowedFormats.includes('jpeg')
      ? 'jpeg'
      : ext === 'jpeg' && !allowedFormats.includes('jpeg') && allowedFormats.includes('jpg')
        ? 'jpg'
        : ext;

    const isAllowed =
      (normalizedExt && allowedFormats.includes(normalizedExt)) ||
      (mimeSub && allowedFormats.includes(mimeSub));

    if (!isAllowed) {
      throw new Error(`Unsupported image format. Allowed formats: ${allowedFormats.join(', ').toUpperCase()}.`);
    }
  }
};

/**
 * Step A + Step B: Request signed upload payload from GoOnStay backend, validate file,
 * and upload binary directly to Cloudinary without Authorization header.
 */
export const uploadImageToCloudinary = async (file, { category, targetId } = {}) => {
  const sigPayload = { category };
  if (targetId !== undefined && targetId !== null && targetId !== '') {
    sigPayload.target_id = targetId;
  }

  const sigRes = await apiClient.post(ENDPOINTS.CLOUDINARY.SIGNATURE, sigPayload);
  const signData = sigRes?.data || {};

  if (!signData.upload_url || !signData.signature || !signData.api_key) {
    throw new Error(signData.error || signData.detail || 'Invalid Cloudinary upload signature response.');
  }

  validateFileConstraints(file, signData);

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', signData.api_key);
  formData.append('timestamp', String(signData.timestamp));
  formData.append('signature', signData.signature);
  if (signData.folder) {
    formData.append('folder', signData.folder);
  }

  // Send directly to Cloudinary — never attach GoOnStay Authorization header
  const cldRes = await fetch(signData.upload_url, {
    method: 'POST',
    body: formData,
  });

  let cldData = {};
  try {
    cldData = await cldRes.json();
  } catch {
    cldData = {};
  }

  if (!cldRes.ok || !cldData.secure_url) {
    const errMsg = cldData?.error?.message || `Cloudinary upload failed (${cldRes.status}).`;
    throw new Error(errMsg);
  }

  return cldData.secure_url;
};

const isCategorySupported = (status, category) => {
  if (!status?.configured) return false;
  if (!Array.isArray(status.supported_categories) || status.supported_categories.length === 0) {
    return true;
  }
  return status.supported_categories.includes(category);
};

/**
 * Upload a hotel photo via Cloudinary direct upload (Steps A-C) or multipart fallback.
 */
export const uploadHotelImageWithFallback = async ({
  hotelId,
  file,
  isPrimary = false,
  caption = '',
  onUploadProgress,
}) => {
  const status = await getCloudinaryStatus();
  if (isCategorySupported(status, 'hotels')) {
    const secureUrl = await uploadImageToCloudinary(file, {
      category: 'hotels',
      targetId: hotelId,
    });
    const body = {
      image_url: secureUrl,
      is_primary: Boolean(isPrimary),
    };
    if (caption) body.caption = caption;
    const response = await apiClient.post(ENDPOINTS.HOTELS.UPLOAD_IMAGE(hotelId), body);
    return response.data;
  }

  const uploadData = new FormData();
  uploadData.append('image', file);
  uploadData.append('is_primary', isPrimary ? 'true' : 'false');
  if (caption) uploadData.append('caption', caption);
  return ownerHotelService.uploadHotelImage(hotelId, uploadData, onUploadProgress);
};

/**
 * Upload a room category photo via Cloudinary direct upload (Steps A-C) or multipart fallback.
 */
export const uploadRoomImageWithFallback = async ({
  roomId,
  file,
  isPrimary = false,
  onUploadProgress,
}) => {
  const status = await getCloudinaryStatus();
  if (isCategorySupported(status, 'rooms')) {
    const secureUrl = await uploadImageToCloudinary(file, {
      category: 'rooms',
      targetId: roomId,
    });
    const response = await apiClient.post(ENDPOINTS.ROOMS.UPLOAD_IMAGE(roomId), {
      image_url: secureUrl,
      is_primary: Boolean(isPrimary),
    });
    return response.data;
  }

  const uploadData = new FormData();
  uploadData.append('image', file);
  if (isPrimary) {
    uploadData.append('is_primary', 'true');
  }
  return ownerRoomService.uploadRoomImage(roomId, uploadData, onUploadProgress);
};

/**
 * Prepare avatar update payload for PATCH /api/users/profile/:
 *   - Uses Cloudinary direct upload (`owners` for HOTEL_OWNER, `profiles` otherwise) when configured.
 *   - Falls back to FormData('avatar', file) when Cloudinary is not configured.
 */
export const uploadAvatarWithFallback = async ({ file, role = '' }) => {
  const category = String(role).toUpperCase() === 'HOTEL_OWNER' ? 'owners' : 'profiles';
  const status = await getCloudinaryStatus();

  if (isCategorySupported(status, category)) {
    const secureUrl = await uploadImageToCloudinary(file, { category });
    return {
      isCloudinary: true,
      secureUrl,
      payload: {
        avatar: secureUrl,
        avatar_url: secureUrl,
      },
    };
  }

  const formData = new FormData();
  formData.append('avatar', file);
  return {
    isCloudinary: false,
    secureUrl: null,
    payload: formData,
  };
};
