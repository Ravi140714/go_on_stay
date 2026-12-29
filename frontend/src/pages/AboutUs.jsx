import React from 'react';
import {
  Hotel, ShieldCheck, Tag, CheckCircle2, Award, Users, Building2,
  Lock, Sparkles, Clock, Heart, Star, PhoneCall
} from 'lucide-react';

const AboutUs = () => {
  return (
    <div className="bg-[#F8F9FB] text-slate-900 min-h-screen pb-20">
      
      {/* Hero Header Banner */}
      <section className="relative py-16 bg-gradient-to-b from-[#F4EFFA]/80 via-white to-slate-50 border-b border-slate-200 overflow-hidden">
        <div className="absolute top-0 right-1/4 w-96 h-96 rounded-full bg-[#8B63B5]/10 blur-3xl pointer-events-none"></div>
        <div className="absolute top-1/3 left-1/4 w-96 h-96 rounded-full bg-[#8B63B5]/10 blur-3xl pointer-events-none"></div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#F4EFFA] border border-[#E4D7F5] text-[#764EA0] text-xs font-extrabold uppercase tracking-wider mb-4 shadow-xs">
            <Sparkles className="w-3.5 h-3.5 text-[#8B63B5]" /> Discover GoOnStay
          </div>

          <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight leading-tight mb-4">
            About <span className="bg-gradient-to-r from-[#8B63B5] via-[#8B63B5] to-[#764EA0] bg-clip-text text-transparent">GoOnStay</span>
          </h1>

          <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
            GoOnStay is an independent luxury & boutique hotel reservation platform designed to connect travelers directly with hotel owners and property hosts with total pricing transparency.
          </p>
        </div>
      </section>

      {/* Main Why Book With GoOnStay Section */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
          <span className="text-xs font-extrabold text-[#8B63B5] uppercase tracking-widest block">Core Platform Value</span>
          <h2 className="text-3xl font-black text-slate-900">Why Book With GoOnStay?</h2>
          <p className="text-xs sm:text-sm text-slate-500">Direct booking advantages built for seamless hospitality & total pricing transparency</p>
        </div>

        {/* Feature Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
          
          <div className="card-white p-8 space-y-4 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 border border-slate-200">
            <div className="w-14 h-14 rounded-2xl bg-[#F4EFFA] border border-[#E4D7F5] flex items-center justify-center text-[#8B63B5] mb-2 shadow-xs">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-extrabold text-slate-900">100% Real-Time Availability</h3>
            <p className="text-xs text-slate-600 leading-relaxed font-medium">
              Our date-overlap backend calculation ensures rooms displayed are guaranteed available for your selected check-in and check-out dates without double-booking risk.
            </p>
          </div>

          <div className="card-white p-8 space-y-4 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 border border-slate-200">
            <div className="w-14 h-14 rounded-2xl bg-[#F4EFFA] border border-[#E4D7F5] flex items-center justify-center text-[#8B63B5] mb-2 shadow-xs">
              <Tag className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-extrabold text-slate-900">Direct Owner Pricing</h3>
            <p className="text-xs text-slate-600 leading-relaxed font-medium">
              No middleman price inflation. Hotel owners update room prices directly with complete tax breakdowns, clear nightly rates, and promotional coupon discounts.
            </p>
          </div>

          <div className="card-white p-8 space-y-4 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 border border-slate-200">
            <div className="w-14 h-14 rounded-2xl bg-[#F4EFFA] border border-[#E4D7F5] flex items-center justify-center text-[#8B63B5] mb-2 shadow-xs">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-extrabold text-slate-900">Verified Payment Signature</h3>
            <p className="text-xs text-slate-600 leading-relaxed font-medium">
              Razorpay integration with backend HMAC SHA256 signature verification guarantees 100% payment safety, instant receipt generation, and confirmation emails.
            </p>
          </div>

        </div>

        {/* Additional Platform Features */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="card-white p-8 flex items-start gap-5 border border-slate-200">
            <div className="w-12 h-12 rounded-2xl bg-[#F4EFFA] border border-[#E4D7F5] flex items-center justify-center text-[#8B63B5] shrink-0">
              <Lock className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h4 className="text-lg font-black text-slate-900">Enterprise Security & Privacy</h4>
              <p className="text-xs text-slate-600 leading-relaxed font-semibold">
                Your credentials and payment data are protected using TLS encryption, secure authentication tokens, and server-side payment verification mechanisms.
              </p>
            </div>
          </div>

          <div className="card-white p-8 flex items-start gap-5 border border-slate-200">
            <div className="w-12 h-12 rounded-2xl bg-[#F4EFFA] border border-[#E4D7F5] flex items-center justify-center text-[#8B63B5] shrink-0">
              <Clock className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h4 className="text-lg font-black text-slate-900">Instant Check-in Vouchers</h4>
              <p className="text-xs text-slate-600 leading-relaxed font-semibold">
                Immediately receive a verified digital voucher with unique booking ID upon successful payment verification to present at hotel check-in desk.
              </p>
            </div>
          </div>
        </div>

      </section>

    </div>
  );
};

export default AboutUs;
