import React, { useState } from 'react';
import {
  HelpCircle,
  Phone,
  Mail,
  MapPin,
  Calendar,
  ShieldCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Search,
  Sparkles,
  PhoneCall,
  FileText,
  Lock,
  CreditCard,
  Clock,
  ArrowRight
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const GuestHelpSupport = () => {
  const { t } = useLanguage();

  // Active top-level section: 'faq' | 'contact' | 'policies'
  const [activeSection, setActiveSection] = useState('faq');

  // Expandable Accordions for FAQ
  const [expandedFaq, setExpandedFaq] = useState(null);

  // Active Policy Tab
  const [activePolicyTab, setActivePolicyTab] = useState('terms');

  // 1. Frequently Asked Questions Data
  const faqCategories = [
    {
      title: 'General Questions about GoOnStay',
      icon: Sparkles,
      color: 'text-[#8B63B5] bg-[#F4EFFA]',
      items: [
        {
          id: 'gen-1',
          q: 'What is GoOnStay?',
          a: 'GoOnStay is a modern, reliable hotel and stay booking platform offering verified boutique hotels, luxury resorts, suites, and homestays across premier tourist and business destinations in India.'
        },
        {
          id: 'gen-2',
          q: 'Do I need an account to browse hotels and compare prices?',
          a: 'No! You can freely explore hotels, compare transparent prices, check verified amenities, browse high-resolution room photos, and inspect interactive map locations without creating an account or logging in.'
        },
        {
          id: 'gen-3',
          q: 'Are the prices displayed on GoOnStay inclusive of all fees?',
          a: 'Yes, 100%. GoOnStay practices complete price transparency. All rates include room rent, applicable GST/taxes, and standard fees. There are no surprise checkout convenience fees.'
        },
        {
          id: 'gen-4',
          q: 'What devices and browsers can I use?',
          a: 'GoOnStay is fully responsive and optimized for modern web browsers on smartphones, tablets, laptops, and desktop computers.'
        }
      ]
    },
    {
      title: 'How to Search for Hotels',
      icon: Search,
      color: 'text-[#8B63B5] bg-[#F4EFFA]',
      items: [
        {
          id: 'src-1',
          q: 'How do I search for hotels in a specific city?',
          a: 'Simply click the search bar at the top of the homepage or search page, type your desired destination (e.g., Ahmedabad, Surat, Mumbai, Goa, Jaipur, Udaipur), select your travel dates, and click search.'
        },
        {
          id: 'src-2',
          q: 'What is the "Near Me" feature and how do I use it?',
          a: 'Click "Near Me" in the destination dropdown and grant browser location access. GoOnStay will automatically detect your physical GPS location and list available hotels closest to you, sorted by distance in kilometers.'
        },
        {
          id: 'src-3',
          q: 'How does the interactive map work?',
          a: 'On the Search Results page, you will see a 60:40 split view. The interactive map displays all available stays as price pills. When you drag or zoom the map to a new area, the hotel listing on the left automatically updates to show stays in that visible area.'
        },
        {
          id: 'src-4',
          q: 'Can I filter hotels by budget, star ratings, or amenities?',
          a: 'Yes. Use the "Filters" button on the search page to filter by nightly price range, star rating (3★, 4★, 5★), complimentary breakfast, and verified amenities like Wi-Fi, swimming pool, AC, parking, and dining.'
        }
      ]
    },
    {
      title: 'How to Book a Hotel',
      icon: Calendar,
      color: 'text-[#8B63B5] bg-[#F4EFFA]',
      items: [
        {
          id: 'bkg-1',
          q: 'What are the steps to book a hotel on GoOnStay?',
          a: 'Step 1: Search and select your preferred hotel. Step 2: Choose your desired room category and number of rooms. Step 3: Enter lead guest details (Name, Email, Mobile). Step 4: Pay securely via Razorpay. Step 5: Receive instant booking confirmation voucher.'
        },
        {
          id: 'bkg-2',
          q: 'How do I know my booking is confirmed?',
          a: 'Upon successful payment, you immediately see the official Booking Confirmation Voucher on-screen with your unique Booking Reference ID, along with an instant confirmation notification.'
        },
        {
          id: 'bkg-3',
          q: 'What payment methods can I use?',
          a: 'We accept all major payment methods powered by RBI-authorized Razorpay: UPI (Google Pay, PhonePe, Paytm, BHIM), Credit Cards, Debit Cards, Net Banking across all Indian banks, and approved digital wallets.'
        },
        {
          id: 'bkg-4',
          q: 'What identification documents do I need to carry at check-in?',
          a: 'All adult guests must carry an original government-approved photo ID proof with address (Aadhaar Card, Passport, Driving License, or Voter ID). Please note that PAN cards are generally not accepted by hotels as address proof.'
        }
      ]
    },
    {
      title: 'General Website & Platform Questions',
      icon: ShieldCheck,
      color: 'text-[#8B63B5] bg-[#F4EFFA]',
      items: [
        {
          id: 'web-1',
          q: 'Is my payment and personal information safe?',
          a: 'Yes. All transactions are protected by bank-grade 256-bit SSL encryption and Razorpay HMAC SHA-256 server-side verification. GoOnStay never stores your sensitive card numbers or PINs.'
        },
        {
          id: 'web-2',
          q: 'How do I switch the website language or currency?',
          a: 'Click the Menu / Profile button in the top navigation bar and select "Language". You can switch between English (IN), Hindi, and Gujarati, as well as change currencies between INR (₹), USD ($), and EUR (€).'
        },
        {
          id: 'web-3',
          q: 'How can a hotel owner list their property on GoOnStay?',
          a: 'Hotel owners can click "Become a host" in the top navigation menu to access our dedicated Partner onboarding portal and list their hotel or villa.'
        }
      ]
    }
  ];

  // 3. Terms & Policies Data
  const policies = {
    terms: {
      title: 'Website Terms & Conditions',
      icon: FileText,
      subtitle: 'Guidelines governing the use of the GoOnStay website and guest booking services.',
      sections: [
        {
          heading: '1. Platform Use & Eligibility',
          content: 'GoOnStay provides an online platform where guests can discover, compare, and reserve verified accommodations. Guests must be at least 18 years of age to book stays. By accessing the site, you agree to provide truthful and accurate guest details during the reservation process.'
        },
        {
          heading: '2. Transparency in Listings',
          content: 'All hotel photographs, listed amenities, nightly room tariffs, and property guidelines are provided directly by verified accommodation hosts. We strive for 100% accuracy in descriptions, pricing, and visual representations across our platform.'
        },
        {
          heading: '3. Guest Code of Conduct',
          content: 'Guests agree to respect hotel property rules, local municipal laws, and property staff. Any unlawful conduct, excessive noise disruptions, or intentional damage to property may result in reservation termination by the hotel management.'
        },
        {
          heading: '4. Limitation of Liability',
          content: 'GoOnStay acts as an intermediary reservation technology platform. While we strictly verify properties, on-site stay fulfillment and on-premise service delivery remain the responsibility of the registered property hosts.'
        }
      ]
    },
    privacy: {
      title: 'Privacy Policy',
      icon: Lock,
      subtitle: 'How GoOnStay respects and safeguards your personal data and privacy.',
      sections: [
        {
          heading: '1. Information We Collect',
          content: 'When you make a reservation, we collect essential booking information including lead guest name, email address, mobile phone number, and stay dates. Browsing and searching stays does not require an account.'
        },
        {
          heading: '2. Payment Security & Encryption',
          content: 'All payments are processed through RBI-authorized payment gateways (Razorpay) using bank-grade 256-bit SSL encryption. GoOnStay does not store your credit card numbers, CVV codes, UPI PINs, or net banking credentials on our servers.'
        },
        {
          heading: '3. How Information is Used',
          content: 'Your contact details are strictly used to generate official booking vouchers, transmit guest manifests to the reserved hotel, and deliver critical reservation updates via email or SMS.'
        },
        {
          heading: '4. Zero Third-Party Selling',
          content: 'We adhere to a strict non-disclosure policy. We never sell, rent, or trade your personal contact details to external marketing agencies or third-party advertisers.'
        }
      ]
    },
    booking: {
      title: 'General Booking Policy',
      icon: Calendar,
      subtitle: 'Standard rules regarding check-in times, room occupancy, and government identification.',
      sections: [
        {
          heading: '1. Check-in & Check-out Standard Times',
          content: 'Standard check-in time across most partner hotels is 12:00 PM (Noon) and standard check-out time is 11:00 AM. Early check-in or late check-out is subject to room availability and may incur supplemental hotel fees.'
        },
        {
          heading: '2. Mandatory Government Photo Identification',
          content: 'In compliance with Indian hotel safety regulations, all adult guests must present a valid government-approved original photo ID with address (Aadhaar Card, Passport, Voter ID, or Driving License) upon check-in. PAN cards are not recognized as address proof.'
        },
        {
          heading: '3. Room Occupancy Guidelines',
          content: 'Standard rooms typically accommodate up to 2 adults. Extra adult guests or children above 6 years may require an extra bed/rollaway mattress and may be subject to additional hotel charges as specified in the room details.'
        },
        {
          heading: '4. Special Requests & Preferences',
          content: 'Special requests such as smoking/non-smoking rooms, upper floors, or adjacent rooms are forwarded directly to the hotel management and are honored based on operational availability at check-in.'
        }
      ]
    },
    payment: {
      title: 'General Payment Policy',
      icon: CreditCard,
      subtitle: 'Transparent all-inclusive rates and secure digital payment processing.',
      sections: [
        {
          heading: '1. Complete Price Transparency',
          content: 'All room tariffs displayed on GoOnStay represent all-inclusive pricing containing base room rent, applicable Goods & Services Tax (GST), and standard service fees. There are no hidden platform charges added at payment.'
        },
        {
          heading: '2. Supported Payment Methods',
          content: 'We accept digital payments through Razorpay: UPI (Google Pay, PhonePe, Paytm, BHIM), major Credit Cards (Visa, MasterCard, RuPay, American Express), Debit Cards, and Net Banking across all major Indian banks.'
        },
        {
          heading: '3. Instant Digital Confirmation',
          content: 'Once payment verification completes via Razorpay SHA-256 HMAC protocol, your reservation is instantly confirmed and an official Booking Confirmation Voucher is issued immediately.'
        },
        {
          heading: '4. Invoicing & GST Details',
          content: 'Official tax invoices containing detailed GST breakup can be requested directly from the hotel front desk upon check-in or checkout for business expense reimbursement.'
        }
      ]
    }
  };

  const toggleFaq = (id) => {
    setExpandedFaq(prev => prev === id ? null : id);
  };

  const handleSelectSection = (sectionId) => {
    setActiveSection(sectionId);
    const el = document.getElementById('help-content-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="bg-[#f8fafc] text-slate-900 min-h-screen">

      {/* 1. HERO BANNER */}
      <div className="bg-gradient-to-b from-[#F4EFFA] via-[#F4EFFA]/40 to-[#f8fafc] border-b border-[#F4EFFA]/80 pt-10 pb-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white shadow-2xs border border-[#E4D7F5]/80 text-[#764EA0] text-xs font-black uppercase tracking-wider">
            <Sparkles className="w-4 h-4 text-[#8B63B5]" />
            <span>GoOnStay Guest Help & Information Desk</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 tracking-tight">
            How can we help you today?
          </h1>

          <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto font-medium">
            Find answers to common questions about searching stays, transparent pricing, and booking, or contact our customer support team directly without needing to log in.
          </p>
        </div>
      </div>

      {/* 2. THE 3 MAIN OPTION CARDS */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

          {/* Card 1: Frequently Asked Questions (FAQs) */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => handleSelectSection('faq')}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleSelectSection('faq'); }}
            className={`w-full p-6 rounded-3xl border transition-all text-left flex flex-col justify-between cursor-pointer group bg-white shadow-xs hover:shadow-md ${
              activeSection === 'faq'
                ? 'border-[#8B63B5] ring-4 ring-[#F4EFFA] shadow-lg -translate-y-1'
                : 'hover:border-slate-300 border-slate-200'
            }`}
          >
            <div>
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-4 transition-transform group-hover:scale-105 ${
                activeSection === 'faq' ? 'bg-[#8B63B5] text-white shadow-md' : 'bg-[#F4EFFA] text-[#8B63B5]'
              }`}>
                <HelpCircle className="w-6 h-6 stroke-[2.2]" />
              </div>
              <h3 className="text-lg font-black text-slate-900 mb-2">
                Frequently Asked Questions (FAQs)
              </h3>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                Find answers to common questions about searching stays, transparent pricing, room booking, and website guidance.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-black text-[#8B63B5]">
              <span>View FAQs</span>
              <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </div>
          </div>

          {/* Card 2: Contact Support */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => handleSelectSection('contact')}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleSelectSection('contact'); }}
            className={`w-full p-6 rounded-3xl border transition-all text-left flex flex-col justify-between cursor-pointer group bg-white shadow-xs hover:shadow-md ${
              activeSection === 'contact'
                ? 'border-[#8B63B5] ring-4 ring-[#F4EFFA] shadow-lg -translate-y-1'
                : 'hover:border-slate-300 border-slate-200'
            }`}
          >
            <div>
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-4 transition-transform group-hover:scale-105 ${
                activeSection === 'contact' ? 'bg-[#8B63B5] text-white shadow-md' : 'bg-[#F4EFFA] text-[#8B63B5]'
              }`}>
                <PhoneCall className="w-6 h-6 stroke-[2.2]" />
              </div>
              <h3 className="text-lg font-black text-slate-900 mb-2">
                Contact Support
              </h3>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                Reach customer care directly via verified 24x7 phone, official support email, or visit our operations desk.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-black text-[#8B63B5]">
              <span>View Contact Info</span>
              <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </div>
          </div>

          {/* Card 3: Terms & Policies */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => handleSelectSection('policies')}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleSelectSection('policies'); }}
            className={`w-full p-6 rounded-3xl border transition-all text-left flex flex-col justify-between cursor-pointer group bg-white shadow-xs hover:shadow-md ${
              activeSection === 'policies'
                ? 'border-[#8B63B5] ring-4 ring-[#F4EFFA] shadow-lg -translate-y-1'
                : 'hover:border-slate-300 border-slate-200'
            }`}
          >
            <div>
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-4 transition-transform group-hover:scale-105 ${
                activeSection === 'policies' ? 'bg-[#8B63B5] text-white shadow-md' : 'bg-[#F4EFFA] text-[#8B63B5]'
              }`}>
                <ShieldCheck className="w-6 h-6 stroke-[2.2]" />
              </div>
              <h3 className="text-lg font-black text-slate-900 mb-2">
                Terms & Policies
              </h3>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                Review website Terms & Conditions, Privacy Policy, General Booking Policy, and secure Payment Policy.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-black text-[#8B63B5]">
              <span>View Policies</span>
              <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </div>
          </div>

        </div>
      </div>

      {/* 3. CONTENT SECTION */}
      <div id="help-content-section" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 scroll-mt-6">

        {/* SECTION 1: FREQUENTLY ASKED QUESTIONS */}
        {activeSection === 'faq' && (
          <div className="space-y-8 animate-in fade-in duration-200">
            <div className="pb-4 border-b border-slate-200">
              <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <HelpCircle className="w-6 h-6 text-[#8B63B5]" />
                <span>Frequently Asked Questions (FAQs)</span>
              </h2>
              <p className="text-xs text-slate-500 font-semibold mt-1">
                Answers to general questions, hotel searching, room booking, and platform usage.
              </p>
            </div>

            {faqCategories.map((category) => {
              const CatIcon = category.icon;
              return (
                  <div key={category.title} className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
                    <div className="p-4 sm:p-5 bg-slate-50/80 border-b border-slate-100 flex items-center gap-3">
                      <div className={`p-2 rounded-xl ${category.color}`}>
                        <CatIcon className="w-5 h-5" />
                      </div>
                      <h3 className="text-sm sm:text-base font-black text-slate-900">
                        {category.title}
                      </h3>
                      <span className="text-[11px] font-bold text-slate-400 ml-auto">
                        {category.items.length} {category.items.length === 1 ? 'Question' : 'Questions'}
                      </span>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {category.items.map((item) => {
                        const isOpen = expandedFaq === item.id;
                        return (
                          <div key={item.id} className="transition-colors">
                            <button
                              type="button"
                              onClick={() => toggleFaq(item.id)}
                              className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-slate-50/50"
                            >
                              <span className="text-xs sm:text-sm font-extrabold text-slate-800">
                                {item.q}
                              </span>
                              <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180 text-[#8B63B5]' : ''}`} />
                            </button>
                            {isOpen && (
                              <div className="px-4 sm:px-5 pb-5 text-xs text-slate-600 font-medium leading-relaxed animate-in fade-in duration-150 border-t border-slate-50 bg-slate-50/30">
                                <p className="pt-2">{item.a}</p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

            {/* Quick Link to Contact */}
            <div className="p-6 rounded-3xl bg-gradient-to-r from-[#F4EFFA] to-[#F4EFFA] border border-[#E4D7F5] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-black text-slate-900">Didn't find what you were looking for?</h4>
                <p className="text-xs text-slate-600 font-medium mt-0.5">Our 24x7 customer support team is always available to help you.</p>
              </div>
              <button
                type="button"
                onClick={() => handleSelectSection('contact')}
                className="bg-[#8B63B5] hover:bg-[#764EA0] text-white text-xs font-black px-4 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer shrink-0"
              >
                Contact Support
              </button>
            </div>
          </div>
        )}

        {/* SECTION 2: CONTACT SUPPORT */}
        {activeSection === 'contact' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="pb-4 border-b border-slate-200">
              <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <PhoneCall className="w-6 h-6 text-[#8B63B5]" />
                <span>Customer Support Contact Information</span>
              </h2>
              <p className="text-xs text-slate-500 font-semibold mt-1">
                Reach our customer care team using official, verified contact channels.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

              {/* Channel 1: Phone Support */}
              <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs p-6 space-y-4 flex flex-col justify-between">
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-[#F4EFFA] text-[#8B63B5] flex items-center justify-center mb-4">
                    <Phone className="w-6 h-6 stroke-[2.2]" />
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-black uppercase mb-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    24x7 Live Assistance
                  </div>
                  <h3 className="text-lg font-black text-slate-900">Phone Support</h3>
                  <p className="text-xs text-slate-500 font-medium mt-1">
                    Speak directly with our dedicated customer support representatives in English, Hindi, or Gujarati.
                  </p>
                  <p className="text-xl font-black text-slate-900 mt-4 tracking-tight">
                    +91 79 4000 8888
                  </p>
                </div>
                <div className="pt-4 border-t border-slate-100">
                  <a
                    href="tel:+917940008888"
                    className="w-full inline-flex items-center justify-center gap-2 bg-[#8B63B5] hover:bg-[#764EA0] text-white font-black text-xs py-3 px-4 rounded-xl shadow-xs transition-all"
                  >
                    <Phone className="w-4 h-4" />
                    <span>Call Support Now</span>
                  </a>
                </div>
              </div>

              {/* Channel 2: Email Support */}
              <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs p-6 space-y-4 flex flex-col justify-between">
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-[#F4EFFA] text-[#8B63B5] flex items-center justify-center mb-4">
                    <Mail className="w-6 h-6 stroke-[2.2]" />
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F4EFFA] text-[#764EA0] text-[10px] font-black uppercase mb-2">
                    Fast Response (Within 2 Hours)
                  </div>
                  <h3 className="text-lg font-black text-slate-900">Email Assistance</h3>
                  <p className="text-xs text-slate-500 font-medium mt-1">
                    Send detailed pre-booking inquiries, platform feedback, or partnership questions to our official team.
                  </p>
                  <p className="text-lg font-black text-slate-900 mt-4 tracking-tight">
                    support@goonstay.com
                  </p>
                </div>
                <div className="pt-4 border-t border-slate-100">
                  <a
                    href="mailto:support@goonstay.com?subject=Guest%20Inquiry%20-%20GoOnStay"
                    className="w-full inline-flex items-center justify-center gap-2 bg-[#8B63B5] hover:bg-[#764EA0] text-white font-black text-xs py-3 px-4 rounded-xl shadow-xs transition-all"
                  >
                    <Mail className="w-4 h-4" />
                    <span>Send Email Message</span>
                  </a>
                </div>
              </div>

            </div>

            {/* Operations Desk Info Card */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  <MapPin className="w-6 h-6 stroke-[2.2]" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900">GoOnStay Operations & Technology Center</h4>
                  <p className="text-xs text-slate-600 font-medium mt-0.5">
                    Ahmedabad, Gujarat 380015, India
                  </p>
                  <p className="text-[11px] text-slate-400 font-bold mt-1">
                    Operating Hours: Monday – Sunday, 24 Hours a Day (Non-stop service)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-black">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Verified Desk
                </span>
              </div>
            </div>

            {/* Guidance for Guest Callers */}
            <div className="p-5 rounded-2xl bg-slate-100/80 border border-slate-200/90 text-xs text-slate-600 space-y-2">
              <h5 className="font-black text-slate-900 uppercase tracking-wider text-[11px]">Helpful Calling Tips:</h5>
              <ul className="list-disc list-inside space-y-1 text-slate-600 font-medium">
                <li>Have your preferred destination city and travel dates ready when calling.</li>
                <li>For general questions about how to search or select rooms, see the <button type="button" onClick={() => handleSelectSection('faq')} className="text-[#8B63B5] font-bold underline cursor-pointer">FAQs</button> above.</li>
                <li>We do not ask for card CVVs, OTPs, or net banking passwords over the phone.</li>
              </ul>
            </div>
          </div>
        )}

        {/* SECTION 3: TERMS & POLICIES */}
        {activeSection === 'policies' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="pb-4 border-b border-slate-200">
              <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <ShieldCheck className="w-6 h-6 text-[#8B63B5]" />
                <span>Terms & Policies</span>
              </h2>
              <p className="text-xs text-slate-500 font-semibold mt-1">
                Official terms of use, privacy protection, reservation policies, and payment terms for guests.
              </p>
            </div>

            {/* Policy Sub-Tabs */}
            <div className="flex flex-wrap gap-2 pb-2">
              {[
                { id: 'terms', label: 'Terms & Conditions', icon: FileText },
                { id: 'privacy', label: 'Privacy Policy', icon: Lock },
                { id: 'booking', label: 'General Booking Policy', icon: Calendar },
                { id: 'payment', label: 'General Payment Policy', icon: CreditCard }
              ].map(tab => {
                const TabIcon = tab.icon;
                const isSelected = activePolicyTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActivePolicyTab(tab.id)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#8B63B5] text-white shadow-sm ring-2 ring-[#E4D7F5]'
                        : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
                    }`}
                  >
                    <TabIcon className="w-4 h-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Policy Content Card */}
            {policies[activePolicyTab] && (
              <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs p-6 sm:p-8 space-y-6">
                <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                  <div className="w-10 h-10 rounded-xl bg-[#F4EFFA] text-[#8B63B5] flex items-center justify-center shrink-0">
                    {React.createElement(policies[activePolicyTab].icon, { className: 'w-5 h-5 stroke-[2.2]' })}
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-slate-900">
                      {policies[activePolicyTab].title}
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">
                      {policies[activePolicyTab].subtitle}
                    </p>
                  </div>
                </div>

                <div className="space-y-6 divide-y divide-slate-100">
                  {policies[activePolicyTab].sections.map((sec, idx) => (
                    <div key={idx} className={idx === 0 ? '' : 'pt-5'}>
                      <h4 className="text-sm font-black text-slate-900 mb-1.5 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{sec.heading}</span>
                      </h4>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium pl-6">
                        {sec.content}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
                  <span className="font-semibold">Last Updated: November 2026</span>
                  <span className="font-semibold text-[#764EA0] bg-[#F4EFFA] px-3 py-1 rounded-full self-start sm:self-auto">
                    Applies to all public guest bookings
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

      </div>

    </div>
  );
};

export default GuestHelpSupport;
