import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { StaffDepartmentProvider } from './context/StaffDepartmentContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Toast from './components/Toast';
import ProtectedRoute from './components/ProtectedRoute';
import { CustomerRoute, OwnerRoute, AdminRoute, StaffRoute, DepartmentRouteGuard } from './routes';
import ScrollToTop from './components/ScrollToTop';

// Brand-consistent Suspense Loading Fallback
const PageLoadingFallback = () => (
  <div className="min-h-[70vh] flex flex-col items-center justify-center bg-slate-50 text-slate-900 px-4">
    <div className="flex flex-col items-center gap-3">
      <div className="w-10 h-10 border-4 border-rose-600 border-t-transparent rounded-full animate-spin"></div>
      <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">Loading Experience...</p>
    </div>
  </div>
);

// 1. Customer & Public Pages (Code-Split)
const Home = lazy(() => import('./pages/Home'));
const AboutUs = lazy(() => import('./pages/AboutUs'));
const Login = lazy(() => import('./pages/Login'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const Register = lazy(() => import('./pages/Register'));
const Profile = lazy(() => import('./pages/Profile'));
const HotelSearch = lazy(() => import('./pages/HotelSearch'));
const HotelDetails = lazy(() => import('./pages/HotelDetails'));
const BookingPage = lazy(() => import('./pages/BookingPage'));
const PaymentPage = lazy(() => import('./pages/PaymentPage'));
const BookingConfirmation = lazy(() => import('./pages/BookingConfirmation'));
const MyBookings = lazy(() => import('./pages/MyBookings'));
const Wishlist = lazy(() => import('./pages/Wishlist'));
const BecomeHost = lazy(() => import('./pages/BecomeHost'));
const PartnerBenefits = lazy(() => import('./pages/PartnerBenefits'));
const RealTimeInventory = lazy(() => import('./pages/RealTimeInventory'));
const Offers = lazy(() => import('./pages/Offers'));
const SupportTickets = lazy(() => import('./pages/SupportTickets'));
const GuestHelpSupport = lazy(() => import('./pages/GuestHelpSupport'));

// 2. Hotel Owner Pages (Code-Split)
const OwnerDashboard = lazy(() => import('./pages/owner/OwnerDashboard'));
const AddEditHotel = lazy(() => import('./pages/owner/AddEditHotel'));
const ManageRooms = lazy(() => import('./pages/owner/ManageRooms'));
const AddEditRoom = lazy(() => import('./pages/owner/AddEditRoom'));

// 3. Admin Pages (Code-Split)
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));

// 4. Staff Department Portals (Code-Split)
const StaffDashboard = lazy(() => import('./pages/staff/StaffDashboard'));
const ReservationPortal = lazy(() => import('./pages/staff/departments/ReservationPortal'));
const CustomerSupportPortal = lazy(() => import('./pages/staff/departments/CustomerSupportPortal'));
const RefundsClaimsPortal = lazy(() => import('./pages/staff/departments/RefundsClaimsPortal'));
const PayoutsEscrowPortal = lazy(() => import('./pages/staff/departments/PayoutsEscrowPortal'));
const HotelVerificationPortal = lazy(() => import('./pages/staff/departments/HotelVerificationPortal'));

const App = () => {
  return (
    <AuthProvider>
      <LanguageProvider>
        <Router>
          <StaffDepartmentProvider>
            <ScrollToTop />
            <div className="flex flex-col min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-rose-600 selection:text-white">
            {/* Skip to Main Content Link for Keyboard Users (WCAG 2.2 AA 2.4.1) */}
            <a href="#main-content" className="skip-link">
              Skip to main content
            </a>
            <Navbar />
            <main id="main-content" tabIndex={-1} className="flex-grow outline-none">
              <Suspense fallback={<PageLoadingFallback />}>
                <Routes>
                  {/* Public Routes */}
                  <Route path="/" element={<Home />} />
                  <Route path="/about" element={<AboutUs />} />
                  <Route path="/search" element={<HotelSearch />} />
                  <Route path="/hotels/:id" element={<HotelDetails />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/forgot-password" element={<ForgotPassword />} />
                  <Route path="/register" element={<Register />} />
                  <Route path="/become-host" element={<BecomeHost />} />
                  <Route path="/partner-benefits" element={<PartnerBenefits />} />
                  <Route path="/real-time-inventory" element={<RealTimeInventory />} />
                  <Route path="/offers" element={<Offers />} />
                  <Route path="/help" element={<GuestHelpSupport />} />
                  <Route path="/support" element={<GuestHelpSupport />} />

                  {/* Protected Guest Routes */}
                  <Route
                    path="/profile"
                    element={
                      <ProtectedRoute>
                        <Profile />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/wishlist"
                    element={
                      <ProtectedRoute>
                        <Wishlist />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/booking"
                    element={
                      <CustomerRoute>
                        <BookingPage />
                      </CustomerRoute>
                    }
                  />
                  <Route
                    path="/payment"
                    element={
                      <CustomerRoute>
                        <PaymentPage />
                      </CustomerRoute>
                    }
                  />
                  <Route
                    path="/booking-confirmation/:id"
                    element={
                      <CustomerRoute>
                        <BookingConfirmation />
                      </CustomerRoute>
                    }
                  />
                  <Route
                    path="/my-bookings"
                    element={
                      <ProtectedRoute>
                        <MyBookings />
                      </ProtectedRoute>
                    }
                  />

                  {/* Protected Hotel Owner Routes */}
                  <Route
                    path="/owner/dashboard"
                    element={
                      <OwnerRoute>
                        <OwnerDashboard />
                      </OwnerRoute>
                    }
                  />
                  <Route
                    path="/owner/dashboard/:subTab"
                    element={
                      <OwnerRoute>
                        <OwnerDashboard />
                      </OwnerRoute>
                    }
                  />
                  <Route
                    path="/owner/hotels/new"
                    element={
                      <OwnerRoute>
                        <AddEditHotel />
                      </OwnerRoute>
                    }
                  />
                  <Route
                    path="/owner/hotels/:id/edit"
                    element={
                      <OwnerRoute>
                        <AddEditHotel />
                      </OwnerRoute>
                    }
                  />
                  <Route
                    path="/owner/hotels/:hotelId/rooms"
                    element={
                      <OwnerRoute>
                        <ManageRooms />
                      </OwnerRoute>
                    }
                  />
                  <Route
                    path="/owner/hotels/:hotelId/rooms/new"
                    element={
                      <OwnerRoute>
                        <AddEditRoom />
                      </OwnerRoute>
                    }
                  />
                  <Route
                    path="/owner/hotels/:hotelId/rooms/:roomId/edit"
                    element={
                      <OwnerRoute>
                        <AddEditRoom />
                      </OwnerRoute>
                    }
                  />

                  {/* Strict Department-Isolated Staff Portals */}
                  <Route
                    path="/staff"
                    element={
                      <StaffRoute>
                        <StaffDashboard />
                      </StaffRoute>
                    }
                  />
                  <Route
                    path="/staff/dashboard"
                    element={
                      <StaffRoute>
                        <StaffDashboard />
                      </StaffRoute>
                    }
                  />
                  <Route
                    path="/staff/reservation"
                    element={
                      <DepartmentRouteGuard targetDepartment="RESERVATION">
                        <ReservationPortal />
                      </DepartmentRouteGuard>
                    }
                  />
                  <Route
                    path="/staff/support"
                    element={
                      <DepartmentRouteGuard targetDepartment="CUSTOMER_SUPPORT">
                        <CustomerSupportPortal />
                      </DepartmentRouteGuard>
                    }
                  />
                  <Route
                    path="/staff/refunds"
                    element={
                      <DepartmentRouteGuard targetDepartment="REFUNDS_AND_CLAIMS">
                        <RefundsClaimsPortal />
                      </DepartmentRouteGuard>
                    }
                  />
                  <Route
                    path="/staff/payouts"
                    element={
                      <DepartmentRouteGuard targetDepartment="PAYOUT_AND_ESCROW">
                        <PayoutsEscrowPortal />
                      </DepartmentRouteGuard>
                    }
                  />
                  <Route
                    path="/staff/verification"
                    element={
                      <DepartmentRouteGuard targetDepartment="HOTEL_VERIFICATION">
                        <HotelVerificationPortal />
                      </DepartmentRouteGuard>
                    }
                  />

                  {/* Support Tickets Route */}
                  <Route
                    path="/support/tickets"
                    element={
                      <ProtectedRoute>
                        <SupportTickets />
                      </ProtectedRoute>
                    }
                  />

                  {/* Protected Admin Routes */}
                  <Route
                    path="/admin/dashboard"
                    element={
                      <AdminRoute>
                        <AdminDashboard />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/dashboard/:subTab"
                    element={
                      <AdminRoute>
                        <AdminDashboard />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/dashboard"
                    element={<Navigate to="/admin/dashboard" replace />}
                  />
                  <Route
                    path="/dashboard/:subTab"
                    element={
                      <AdminRoute>
                        <AdminDashboard />
                      </AdminRoute>
                    }
                  />

                  {/* Catch all redirect to Home */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </main>
          <Footer />
          <Toast />
        </div>
        </StaffDepartmentProvider>
      </Router>
    </LanguageProvider>
  </AuthProvider>
  );
};

export default App;
