/**
 * Admin Route Guard
 * 
 * Ensures the user has ADMIN or SUPER_ADMIN privileges.
 */

import React from 'react';
import { Navigate } from 'react-router-dom';
import ProtectedRoute from '../components/ProtectedRoute';
import { ROLES, isAdminPortalAllowed } from '../config/roleConfig';

export const AdminRoute = ({ children }) => {
  if (!isAdminPortalAllowed()) {
    return <Navigate to="/" replace />;
  }

  return (
    <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.SUPER_ADMIN]}>
      {children}
    </ProtectedRoute>
  );
};

export default AdminRoute;
