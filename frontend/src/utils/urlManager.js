/**
 * Global URL Query Parameter Manager
 * 
 * Ensures browser URLs remain clean of temporary UI/search state,
 * while strictly preserving all functional parameters needed for
 * payments (Razorpay), authentication (OAuth, password reset tokens),
 * and external integrations.
 */

// Critical parameters that MUST be preserved in browser URLs
export const PRESERVED_URL_PARAMS = new Set([
  // Razorpay and Payment Gateways
  'booking_id',
  'order_id',
  'payment_id',
  'razorpay_payment_id',
  'razorpay_order_id',
  'razorpay_signature',
  'status',
  'txn_id',
  'reference_id',
  // Authentication, OAuth, and Security
  'token',
  'code',
  'state',
  'uid',
  'access_token',
  'refresh_token',
  'session_id',
  'redirect',
  'next'
]);

/**
 * Cleans temporary UI query parameters from the browser URL without triggering
 * a page reload or breaking browser history.
 * 
 * Returns an object containing any parameters that were present in the URL,
 * so the component can initialize its state from them for backward compatibility.
 * 
 * @param {Array<string>} [additionalPreservedKeys=[]] - Additional keys to preserve if needed
 * @returns {Record<string, string>} Extracted query parameters
 */
export const cleanTemporaryUrlParams = (additionalPreservedKeys = []) => {
  if (typeof window === 'undefined' || !window.location.search) {
    return {};
  }

  const currentParams = new URLSearchParams(window.location.search);
  const extracted = {};
  const preservedParams = new URLSearchParams();
  const allowedSet = new Set([...PRESERVED_URL_PARAMS, ...additionalPreservedKeys]);

  let hasTemporaryParams = false;

  currentParams.forEach((val, key) => {
    extracted[key] = val;
    if (allowedSet.has(key)) {
      preservedParams.set(key, val);
    } else {
      hasTemporaryParams = true;
    }
  });

  if (hasTemporaryParams) {
    const newSearch = preservedParams.toString();
    const newUrl = newSearch 
      ? `${window.location.pathname}?${newSearch}${window.location.hash}`
      : `${window.location.pathname}${window.location.hash}`;

    try {
      window.history.replaceState(window.history.state || {}, document.title, newUrl);
    } catch (e) {
      console.warn('URL cleanup notice:', e);
    }
  }

  return extracted;
};
