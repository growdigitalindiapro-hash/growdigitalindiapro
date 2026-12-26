GROW DIGITAL INDIA PRO - COMPLETE PROJECT PACKAGE
================================================

Is ZIP mein poora available Next.js project structure aur Supabase SQL setup hai.

FEATURES INCLUDED
- Homepage / business discovery UI
- Seller registration with email + password
- Email + password login for buyer, seller and admin roles
- Email verification flow (Supabase Auth configuration required)
- Forgot password + reset-password page
- Buyer and seller login both open My Profile; sellers can manage their business dashboard there
- Seller profile includes editable company details, contact fields and product/service catalogue pricing
- Buyer dashboard includes business discovery, saved listings and enquiry tracking
- Admin dashboard: business verification, plan creation/payment links, payment review
- Buyer dashboard
- Supabase setup SQL
- Next.js configuration and dependencies

IMPORTANT LIMITATIONS / SETUP
1. This is the complete source package available from the saved project files, not a claim that every future product feature is already implemented.
2. Razorpay is represented by admin-managed payment URLs and manual payment verification in this source. It is NOT an automatic Razorpay webhook/payment integration.
3. Individual seller subdomains, full 4-page catalogues, live lead-routing, Google Maps directions, production search indexing, Android app, and advanced admin controls still need separate implementation/integration.
4. SMS OTP is not used. Login is email + password only. Mobile/WhatsApp are optional contact details.
5. Install dependencies with: npm install
6. Copy .env.local.example to .env.local and enter your Supabase project URL and anon key. Never publish service-role keys.
7. Run: npm run dev
8. Production build: npm run build
9. Supabase SQL: use the supplied supabase/setup.sql only after checking the current database schema. If you already ran the same setup, do not blindly rerun; inspect any errors first.
10. In Supabase Authentication settings, configure the Site URL and allowed redirect URLs for your deployed domain. Configure email confirmation and SMTP/email delivery as required by your Supabase plan/settings.

CONTACT PROFILE
Seller mobile, WhatsApp and business details are saved in Firestore profile/business records and can be changed from My Profile. Product and service names, descriptions, categories and prices are managed in the same seller dashboard. These contact fields are not used for authentication.

This package has been checked for archive integrity. A full Next.js production build was not verified in this environment because dependencies could not be installed here. Run npm install and npm run build in your project environment and share any exact error screenshot for correction.
