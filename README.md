# SkillLink – MERN service marketplace

SkillLink connects customers with local skilled workers. The supplied project has been updated with password recovery, payment choices, transaction history, and a worker thank-you page.

## Included features

- Customer and worker registration/login with JWT authentication.
- Forgot password using a 6-digit email OTP (10-minute expiry).
- Worker profiles, skill/location search, service requests and quotations.
- Booking management and worker booking-status updates.
- Online payment through Razorpay Checkout (UPI, supported cards and net banking depend on the Razorpay account/configuration).
- Cash-after-service option, recorded as pending until the worker/admin confirms receipt.
- Payment/earnings transaction history for customers, workers and admins.
- Booking invoice with browser Print / Save as PDF.
- Admin worker verification and dashboard.
- Worker logout displays the “Thank You – Visit Again” page.
- Responsive React interface.

## Requirements

- Node.js 18 or newer
- MongoDB local service or MongoDB Atlas connection
- VS Code (recommended)

## 1. Configure MongoDB and backend

Open a terminal in the project folder:

```bash
cd server
npm install
```

Copy `.env.example` to `.env` and configure the values:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/skilllink
JWT_SECRET=replace_with_a_long_random_secret
CLIENT_URL=http://localhost:5173
NODE_ENV=development
```

For real password-reset emails, configure SMTP:

```env
SMTP_HOST=smtp.your-email-provider.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@example.com
SMTP_PASS=your-email-app-password
SMTP_FROM=SkillLink <your-email@example.com>
```

For online checkout, add Razorpay **TEST** keys from your Razorpay dashboard:

```env
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_test_key_secret
```

Never put these secrets in the React client, commit `.env`, or use live payment keys during local testing. Cash payment is available without Razorpay credentials. In development without SMTP, the API returns a development-only OTP in the forgot-password response. Production mode does not expose OTPs.

Start the backend:

```bash
npm run dev
```

The API runs at `http://localhost:5000`.

## 2. Start the React frontend

Open a second terminal in the project folder:

```bash
cd client
npm install
npm run dev
```

Open the Vite URL shown in the terminal, normally `http://localhost:5173`.

## 3. Test the new features

### Forgot password

1. Register an account and log out.
2. Open Login → **Forgot password?**.
3. Enter the registered email and request the OTP.
4. Enter the OTP and a new password.
5. Return to Login and sign in with the new password.

Configure SMTP to deliver OTPs to a real inbox. Without SMTP, use the development OTP returned by the local API.

### Payments and transaction history

1. Register a customer and a worker in separate browser sessions (or use a private/incognito window for the second account).
2. The worker adds skills and location in the worker dashboard.
3. The customer requests a service; the worker sends a quotation; the customer accepts it.
4. On the customer booking, select **Pay online (UPI / Card / Net Banking)** or **Cash after service**.
5. Razorpay checkout requires valid Razorpay TEST keys. The backend verifies the Razorpay signature before marking an online payment paid.
6. Cash stays pending until the assigned worker/admin selects **Confirm cash received**.
7. Customer, worker and admin dashboards show the payment/earnings history available to their account.

The application does not store card numbers, CVV or UPI PINs. Those are entered only in the payment provider's hosted checkout. Payment options presented by Razorpay depend on the merchant account and provider availability.

### Worker thank-you page

When a signed-in worker selects Logout, SkillLink clears the session and displays **Thank You! – Visit Again**, with links to Home and Login.


## Troubleshooting payment/server errors

1. In `server`, copy `.env.example` to `.env` and set `MONGO_URI`, a long `JWT_SECRET`, `CLIENT_URL=http://localhost:5173`, and both Razorpay TEST credentials. Keep the `.env` file private.
2. Restart the backend after every `.env` change: stop it with `Ctrl+C`, then run `npm run dev` again.
3. Open `http://localhost:5000/api/health`. It should report `database: "connected"` and `razorpayConfigured: true` before online checkout can work.
4. If order creation fails, the payment dialog now displays the Razorpay provider's development error instead of only the generic server message. Check that the test key ID and secret are from the same Razorpay account.
5. The app does not request browser notification permission. If the browser itself shows a site permission prompt, block that permission in the browser's Site settings for `http://localhost:5173`; browser permission prompts cannot be disabled by backend code.

## Security and production notes

- Use HTTPS and strong unique secrets in production.
- Configure SMTP and Razorpay LIVE credentials only on a secured server after merchant onboarding and testing.
- Add production-grade rate limiting, monitoring, backup, and restricted CORS before public deployment.
- Create/administer admin accounts securely; public registration intentionally permits only customer and worker roles.
- Cash confirmation is an explicit worker/admin action; do not treat a customer selecting cash as a completed payment.


## Dashboard workflow: quotations, bookings and payments

1. A customer submits a service request from **Find Workers**.
2. A worker creates a profile and adds the matching skill name (for example, `Carpenter`).
3. The worker sees matching open requests on the worker dashboard and sends a quotation.
4. The customer sees the quotation under **Worker quotations** and accepts it.
5. Acceptance creates a booking. The customer can then choose online payment (UPI/cards/net banking through Razorpay) or cash after service.
6. Booking and payment history are shown on the customer and worker dashboards. Pending/unpaid bookings are included in payment history too.

Payment options are shown on the customer dashboard even before a booking exists. Actual checkout is enabled after a quotation is accepted and a booking is created. Configure Razorpay keys in `server/.env` to use online checkout; use test keys while developing.
