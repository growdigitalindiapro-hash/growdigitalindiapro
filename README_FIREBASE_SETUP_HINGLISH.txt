# Grow Digital India Pro – Firebase migration work package

## What was changed in this package
- Added Firebase Web SDK initialization (`lib/firebase/client.ts`).
- Added a compatibility data/auth facade at `lib/supabase/client.ts` so existing page imports can be migrated in stages to Firebase Auth + Firestore.
- Removed Supabase packages from `package.json`; run `npm install` to regenerate the lockfile.
- Added Privacy Policy, Terms of Use, Refund & Cancellation Policy, and Contact pages.
- Added a starter Firestore security rules file (`firestore.rules`).
- Added profile, business and product image uploads to Firebase Storage (`storage.rules`); product listings support MOQ, B2B/B2C prices and delivery/service duration. Seller GSTIN is kept in the private account profile, not the public business listing.
- Added `.env.local.example` with placeholder names for Firebase Web App configuration. Keep real local environment values in `.env.local`, which is ignored by Git.

## Required setup before running
1. Copy `.env.local.example` to `.env.local` and fill the Firebase values from Firebase Console → Project settings → General → Your apps.
2. Verify the Firebase Web App configuration matches the intended Firebase project.
3. In Firebase Console, create a Cloud Firestore database (production mode) in the intended region.
4. In Authentication, enable Email/Password. Set email verification and password reset templates:
   - Sender: Grow Digital India Pro
   - From: noreply@growdigitalindiapro.com
   - Reply-to: care@growdigitalindiapro.com
5. Latest `firestore.rules` ko Firebase Console ya Firebase CLI se publish karein. Admin rules buyer/seller account profiles edit, seller products manage, plans assign/upgrade aur invoice records create karne deti hain. Public account signup se admin role assign nahi hona chahiye.
6. Firebase Console ke Storage section me default bucket enable/create karein, phir latest `storage.rules` ko Storage → Rules me publish karein. Business/product photos public listing ke liye readable hain; profile photos owner/admin read kar sakte hain. Admin seller ke liye PDF invoice (15 MB max) upload kar sakta hai; seller apne My Profile mein invoice dekhta hai.
7. Create the first admin account through the normal registration flow, then set `profiles/{AUTH_UID}` field `role` to `admin` using Firebase Console. Do not make public registration able to choose the admin role.
8. Run `npm install`, then `npm run dev`.

## Deploying to Vercel with `growdigitalindiapro.com`
1. Create a **private** GitHub repository and upload the project source. `.gitignore` excludes `.env.local`, dependency folders and build output. Never commit `.env.local`, service-account files, or Razorpay secrets.
2. In Vercel, import the private repository as a new project. Keep the detected Next.js framework and the default build command (`npm run build`).
3. Vercel Project → Settings → Environment Variables: add the six `NEXT_PUBLIC_FIREBASE_*` values from your local `.env.local` or Firebase Project settings. Add them for Production, then redeploy. Do not add Razorpay secret variables; payment checkout/webhooks are not implemented.
4. Vercel Project → Settings → Domains: add `growdigitalindiapro.com` and `www.growdigitalindiapro.com`. Copy the exact DNS records Vercel displays into your domain registrar's DNS panel; do not guess the records. Wait for Vercel to confirm the domain and issue HTTPS.
5. Firebase Console → Authentication → Settings → Authorized domains: add both `growdigitalindiapro.com` and `www.growdigitalindiapro.com`.
6. Publish the latest `firestore.rules` and `storage.rules` before testing admin edits and invoice uploads. Test registration/login, buyer and seller profiles, product photos, invoices and admin permissions on the HTTPS domain.

## Important limitations / not yet production-ready
- This is an initial migration layer, not a verified full production migration. Legacy pages still use Supabase-shaped query calls; the compatibility facade covers common operations but must be tested against every workflow and Firestore indexes/rules.
- Homepage and buyer discovery read named business listings from Firestore immediately; explicitly rejected listings are hidden. Results depend on published Firestore read rules.
- Paid plans are shown only inside the seller's My Profile → Business Profile area, not on the homepage. Active, non-zero-price entries in the Admin Dashboard's `subscription_plans` collection replace the standard plan options. Add a description and HTTPS payment link to enable the plan CTA; otherwise it opens Contact.
- Razorpay checkout creation and webhook signature verification are not implemented in this package. Do not accept live payments until secure server-side Razorpay endpoints and webhook verification are added.
- Admin Dashboard email, phone ya GSTIN se buyer/seller dhoondh sakta hai; profiles, seller products, verification/Trust tags, subscription plans aur seller invoice PDFs manage kar sakta hai. Login email changes aur Firebase Auth user deletion browser dashboard se supported nahi hain; unke liye Firebase Console/Admin SDK use karein.
- Seller subdomains, paid lead gating, plan entitlement checks, and automatic badge activation still require end-to-end implementation and testing.
- The policies are starter drafts, not legal advice. Have them reviewed and update them to match actual data retention, complaint/grievance process, payment and cancellation terms before publishing.
- Never put Razorpay secret keys, webhook secrets, Firebase service-account JSON, or private keys in browser code or chat.

Public support details requested:
- Phone: 9646803587
- Email: care@growdigitalindiapro.com
\n\nRefund policy update: Successful plan payments are final and non-refundable/non-transferable once the plan is activated, subject to applicable law and investigation of duplicate charges or payment debits where activation failed. ECS mandate cancellation stops future collections; it does not automatically refund prior successful collections.\n