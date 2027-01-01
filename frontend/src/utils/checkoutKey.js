// Only the server can authenticate a key pair. Reject known placeholders locally.
export function checkoutKeyError(key, orderId) {
  if (typeof key !== 'string' || !key.trim() ||
      key.trim() === 'rzp_test_mock' ||
      key.trim() === 'rzp_test_bookmyroom_key_2026' ||
      key.trim() === 'rzp_test_your_key_id_here') {
    return 'Payment unavailable. The server is missing a configured Razorpay Key ID. Please contact support.';
  }
  if (String(orderId).startsWith('order_mock_')) {
    return 'The server returned a mock order. Razorpay Test Mode requires an order created by Razorpay.';
  }
  return '';
}
