require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const nodemailer = require("nodemailer");
const Razorpay = require("razorpay");
const { User, WorkerProfile, ServiceRequest, Quotation, Booking, Review } = require("./models");
const { auth, allow } = require("./middleware");

const app = express();
// Allow the configured frontend origin(s), local development, and the current
// public SkillLink frontend URL. Render does not inherit the local .env file,
// so keep the production browser origin explicitly allowed as well.
const allowedOrigins = new Set([
  ...(process.env.CLIENT_URL || "http://localhost:5173").split(","),
  "https://skilllink-of-gurijepallikrishna.onrender.com"
].map((url) => url.trim().replace(/\/+$/, "")).filter(Boolean));
app.use(cors({
  origin: (origin, callback) => {
    const normalizedOrigin = origin ? origin.replace(/\/+$/, "") : "";
    if (!origin || allowedOrigins.has("*") || allowedOrigins.has(normalizedOrigin)) {
      return callback(null, true);
    }
    console.warn("Blocked CORS request from origin:", normalizedOrigin);
    return callback(new Error("CORS origin not allowed"));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));
app.use(express.json({ limit: "1mb" }));

const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const tokenFor = (user) => jwt.sign(
  { id: user._id.toString(), role: user.role, name: user.name },
  process.env.JWT_SECRET,
  { expiresIn: "7d" }
);

app.get("/", (req, res) => res.json({ message: "SkillLink API is running" }));
const healthResponse = (req, res) => res.status(200).json({
  service: "SkillLink API",
  status: "ok",
  database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
  razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
  timestamp: new Date().toISOString()
});
app.get("/api/health", healthResponse);
// Short alias for simple uptime checks; keep the existing API health route.
app.get("/health", healthResponse);

// Authentication
app.post("/api/auth/register", asyncRoute(async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) return res.status(400).json({ message: "Name, email and password are required." });
  if (String(password).length < 8) return res.status(400).json({ message: "Password must contain at least 8 characters." });
  if (role && !["customer", "worker"].includes(role)) return res.status(400).json({ message: "Invalid registration role." });

  const normalizedEmail = String(email).toLowerCase().trim();
  if (await User.findOne({ email: normalizedEmail })) return res.status(409).json({ message: "Email is already registered." });

  const hashed = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email: normalizedEmail, password: hashed, role: role || "customer" });
  if (user.role === "worker") await WorkerProfile.create({ user: user._id });
  res.status(201).json({ token: tokenFor(user), user: { id: user._id, name: user.name, email: user.email, role: user.role } });
}));

app.post("/api/auth/login", asyncRoute(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: String(email || "").toLowerCase().trim() });
  if (!user || !(await bcrypt.compare(password || "", user.password))) {
    return res.status(401).json({ message: "Invalid email or password." });
  }
  res.json({ token: tokenFor(user), user: { id: user._id, name: user.name, email: user.email, role: user.role } });
}));

app.get("/api/auth/me", auth, asyncRoute(async (req, res) => {
  const user = await User.findById(req.user.id).select("-password");
  if (!user) return res.status(404).json({ message: "User not found." });
  res.json(user);
}));


// Password reset: OTP is emailed when SMTP is configured. In local development only,
// the OTP is returned in the response to make testing possible.
app.post("/api/auth/forgot-password", asyncRoute(async (req, res) => {
  const email = String(req.body.email || "").toLowerCase().trim();
  if (!email) return res.status(400).json({ message: "Enter your registered email." });
  const user = await User.findOne({ email });
  // Do not disclose whether an email is registered.
  if (!user) return res.json({ message: "If the account exists, a reset code has been sent." });
  const otp = String(crypto.randomInt(100000, 1000000));
  user.resetOtpHash = crypto.createHash("sha256").update(otp).digest("hex");
  user.resetOtpExpires = new Date(Date.now() + 10 * 60 * 1000);
  await user.save();
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587),
      secure: String(process.env.SMTP_SECURE || "false") === "true",
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER, to: user.email,
      subject: "SkillLink password reset code",
      text: `Your SkillLink password reset code is ${otp}. It expires in 10 minutes.`
    });
    return res.json({ message: "If the account exists, a reset code has been sent." });
  }
  if (process.env.NODE_ENV === "production") return res.status(503).json({ message: "Email service is not configured." });
  res.json({ message: "Development mode: use this reset code. Configure SMTP before deployment.", developmentOtp: otp });
}));

app.post("/api/auth/reset-password", asyncRoute(async (req, res) => {
  const email = String(req.body.email || "").toLowerCase().trim();
  const otp = String(req.body.otp || "").trim();
  const password = String(req.body.password || "");
  if (password.length < 8) return res.status(400).json({ message: "New password must contain at least 8 characters." });
  const user = await User.findOne({ email });
  const hash = crypto.createHash("sha256").update(otp).digest("hex");
  if (!user || !user.resetOtpHash || user.resetOtpExpires < new Date() ||
      !crypto.timingSafeEqual(Buffer.from(user.resetOtpHash), Buffer.from(hash))) {
    return res.status(400).json({ message: "Invalid or expired reset code." });
  }
  user.password = await bcrypt.hash(password, 12);
  user.resetOtpHash = null; user.resetOtpExpires = null;
  await user.save();
  res.json({ message: "Password reset successful. Please log in." });
}));

// Worker profiles and discovery
app.get("/api/workers", asyncRoute(async (req, res) => {
  const { search = "", location = "", category = "" } = req.query;
  const filter = {};
  if (location) filter.location = { $regex: String(location), $options: "i" };
  if (category) filter.skills = { $in: [new RegExp(String(category), "i")] };
  if (search) filter.$or = [
    { skills: { $in: [new RegExp(String(search), "i")] } },
    { location: { $regex: String(search), $options: "i" } },
    { bio: { $regex: String(search), $options: "i" } }
  ];
  const profiles = await WorkerProfile.find(filter).populate("user", "name email").sort({ verified: -1, createdAt: -1 }).limit(100);
  const ids = profiles.map(p => p.user?._id).filter(Boolean);
  const reviews = await Review.aggregate([
    { $match: { worker: { $in: ids } } },
    { $group: { _id: "$worker", average: { $avg: "$rating" }, count: { $sum: 1 } } }
  ]);
  const map = new Map(reviews.map(r => [String(r._id), r]));
  res.json(profiles.filter(p => p.user).map(p => ({
    ...p.toObject(),
    averageRating: map.get(String(p.user._id))?.average || 0,
    reviewCount: map.get(String(p.user._id))?.count || 0
  })));
}));

app.get("/api/workers/me", auth, allow("worker"), asyncRoute(async (req, res) => {
  const profile = await WorkerProfile.findOne({ user: req.user.id }).populate("user", "name email");
  res.json(profile);
}));

app.post("/api/workers/profile", auth, allow("worker"), asyncRoute(async (req, res) => {
  const { skills, experience, location, serviceRadius, bio, availability, hourlyRate } = req.body;
  const profile = await WorkerProfile.findOneAndUpdate(
    { user: req.user.id },
    {
      skills: Array.isArray(skills) ? skills : String(skills || "").split(",").map(s => s.trim()).filter(Boolean),
      experience: Math.max(0, Number(experience) || 0),
      location: String(location || "").trim(),
      serviceRadius: Math.max(0, Number(serviceRadius) || 0),
      bio: String(bio || "").trim(),
      availability: availability !== false,
      hourlyRate: Math.max(0, Number(hourlyRate) || 0)
    },
    { new: true, upsert: true, runValidators: true }
  );
  res.json(profile);
}));

// Customer service requests
app.post("/api/requests", auth, allow("customer"), asyncRoute(async (req, res) => {
  const { category, description, location, preferredDate, budget } = req.body;
  if (!category || !description || !location) return res.status(400).json({ message: "Category, description and location are required." });
  const item = await ServiceRequest.create({
    customer: req.user.id, category, description, location, preferredDate,
    budget: budget === "" || budget == null ? undefined : Number(budget)
  });
  res.status(201).json(item);
}));

app.get("/api/requests", auth, asyncRoute(async (req, res) => {
  let filter = {};
  if (req.user.role === "customer") filter.customer = req.user.id;
  else if (req.user.role === "worker") {
    const profile = await WorkerProfile.findOne({ user: req.user.id });
    const skills = (profile?.skills || []).map(skill => String(skill).trim()).filter(Boolean);
    // Match service categories without case sensitivity (e.g. Carpenter / carpenter).
    filter = {
      status: { $in: ["open", "quoted"] },
      ...(skills.length
        ? { $or: skills.map(skill => ({ category: { $regex: `^${skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } })) }
        : { category: "__no_matching_category__" })
    };
  }
  const requests = await ServiceRequest.find(filter).populate("customer", "name").sort({ createdAt: -1 });
  res.json(requests);
}));

// Quotations
app.post("/api/quotations", auth, allow("worker"), asyncRoute(async (req, res) => {
  const { requestId, price, message } = req.body;
  if (!mongoose.isValidObjectId(requestId) || Number(price) < 0 || price === "") return res.status(400).json({ message: "Valid request and price are required." });
  const request = await ServiceRequest.findById(requestId);
  if (!request || !["open", "quoted"].includes(request.status)) return res.status(404).json({ message: "Request is not available." });
  const profile = await WorkerProfile.findOne({ user: req.user.id });
  if (!profile || !profile.skills.some(s => s.toLowerCase() === request.category.toLowerCase())) {
    return res.status(403).json({ message: "Your profile must include this service category." });
  }
  const quote = await Quotation.findOneAndUpdate(
    { request: requestId, worker: req.user.id },
    { price: Number(price), message: message || "", status: "sent" },
    { new: true, upsert: true, runValidators: true }
  );
  request.status = "quoted";
  await request.save();
  res.status(201).json(quote);
}));

app.get("/api/quotations", auth, asyncRoute(async (req, res) => {
  let filter = {};
  if (req.user.role === "worker") filter.worker = req.user.id;
  else if (req.user.role === "customer") {
    const mine = await ServiceRequest.find({ customer: req.user.id }).select("_id");
    filter.request = { $in: mine.map(x => x._id) };
  } else if (req.user.role !== "admin") return res.status(403).json({ message: "Not allowed." });
  const quotes = await Quotation.find(filter).populate({ path: "request", populate: { path: "customer", select: "name" } }).populate("worker", "name email").sort({ createdAt: -1 });
  res.json(quotes);
}));

app.post("/api/quotations/:id/accept", auth, allow("customer"), asyncRoute(async (req, res) => {
  const quote = await Quotation.findById(req.params.id);
  if (!quote) return res.status(404).json({ message: "Quotation not found." });
  const request = await ServiceRequest.findById(quote.request);
  if (!request || String(request.customer) !== req.user.id) return res.status(403).json({ message: "This is not your request." });
  if (request.status === "booked" || quote.status !== "sent") return res.status(409).json({ message: "This quotation can no longer be accepted." });

  quote.status = "accepted";
  await quote.save();
  await Quotation.updateMany({ request: request._id, _id: { $ne: quote._id } }, { status: "rejected" });
  request.status = "booked";
  await request.save();
  const booking = await Booking.create({
    request: request._id, quotation: quote._id, customer: req.user.id,
    worker: quote.worker, amount: quote.price
  });
  res.status(201).json(booking);
}));

// Bookings
app.get("/api/bookings", auth, asyncRoute(async (req, res) => {
  const filter = req.user.role === "admin" ? {} :
    req.user.role === "worker" ? { worker: req.user.id } : { customer: req.user.id };
  const bookings = await Booking.find(filter)
    .populate("customer", "name email")
    .populate("worker", "name email")
    .populate({ path: "request", select: "category description location preferredDate" })
    .sort({ createdAt: -1 });
  res.json(bookings);
}));

app.patch("/api/bookings/:id/status", auth, allow("worker", "admin"), asyncRoute(async (req, res) => {
  const { status } = req.body;
  if (!["in_progress", "completed", "cancelled"].includes(status)) return res.status(400).json({ message: "Invalid booking status." });
  const booking = await Booking.findById(req.params.id);
  if (!booking) return res.status(404).json({ message: "Booking not found." });
  if (req.user.role === "worker" && String(booking.worker) !== req.user.id) return res.status(403).json({ message: "Not your booking." });
  booking.status = status;
  await booking.save();
  res.json(booking);
}));


// Payment history is derived from booking payment records and scoped to the signed-in role.
app.get("/api/payments/history", auth, asyncRoute(async (req, res) => {
  // Include unpaid and pending bookings too, so customers and workers see the full payment timeline.
  const filter = req.user.role === "admin" ? {} :
    req.user.role === "worker" ? { worker: req.user.id } :
    { customer: req.user.id };
  const records = await Booking.find(filter)
    .populate("customer", "name email")
    .populate("worker", "name email")
    .populate({ path: "request", select: "category description location" })
    .sort({ updatedAt: -1 });
  res.json(records);
}));

// Payments. Razorpay credentials are required for real online checkout.
// Cash is recorded as a pending payment until the worker/admin confirms receipt.
app.post("/api/payments/cash", auth, allow("customer"), asyncRoute(async (req, res) => {
  const booking = await Booking.findById(req.body.bookingId);
  if (!booking || String(booking.customer) !== req.user.id) return res.status(404).json({ message: "Booking not found." });
  booking.paymentMethod = "cash";
  booking.paymentStatus = "pending";
  await booking.save();
  res.json({ message: "Cash payment selected. Pay the worker after the service.", booking });
}));

app.patch("/api/payments/:bookingId/cash-confirm", auth, allow("worker", "admin"), asyncRoute(async (req, res) => {
  const booking = await Booking.findById(req.params.bookingId);
  if (!booking) return res.status(404).json({ message: "Booking not found." });
  if (req.user.role === "worker" && String(booking.worker) !== req.user.id)
    return res.status(403).json({ message: "Not your booking." });
  if (booking.paymentMethod !== "cash") return res.status(400).json({ message: "This booking is not marked for cash payment." });
  booking.paymentStatus = "paid";
  booking.paidAt = new Date();
  if (!booking.invoiceNumber) booking.invoiceNumber = `SL-${Date.now()}-${booking._id.toString().slice(-5).toUpperCase()}`;
  await booking.save();
  res.json({ message: "Cash receipt confirmed.", booking });
}));

app.post("/api/payments/razorpay/order", auth, allow("customer"), asyncRoute(async (req, res) => {
  const keyId = String(process.env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || "").trim();
  if (!keyId || !keySecret) {
    return res.status(503).json({ message: "Online payment is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to server/.env, then restart the backend." });
  }
  const booking = await Booking.findById(req.body.bookingId);
  if (!booking || String(booking.customer) !== req.user.id) return res.status(404).json({ message: "Booking not found." });
  if (booking.status === "cancelled") return res.status(409).json({ message: "Payment is unavailable for a cancelled booking." });
  if (booking.paymentStatus === "paid") return res.status(409).json({ message: "This booking is already paid." });
  const amountInPaise = Math.round(Number(booking.amount) * 100);
  if (!Number.isSafeInteger(amountInPaise) || amountInPaise < 100) {
    return res.status(400).json({ message: "Booking amount must be at least ₹1.00 to create a Razorpay order." });
  }
  try {
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order = await razorpay.orders.create({
      amount: amountInPaise, currency: "INR",
      receipt: `sl_${booking._id.toString().slice(-18)}`
    });
    booking.razorpayOrderId = order.id;
    await booking.save();
    res.json({ orderId: order.id, amount: order.amount, currency: order.currency, keyId });
  } catch (error) {
    console.error("Razorpay order creation failed:", error?.error?.description || error.message);
    const providerMessage = error?.error?.description || error?.message || "Unknown Razorpay error";
    res.status(502).json({ message: `Razorpay could not create the payment order: ${providerMessage}. Check that your TEST key ID and secret belong to the same Razorpay account.` });
  }
}));

app.post("/api/payments/razorpay/verify", auth, allow("customer"), asyncRoute(async (req, res) => {
  const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  const booking = await Booking.findById(bookingId);
  if (!booking || String(booking.customer) !== req.user.id) return res.status(404).json({ message: "Booking not found." });
  if (!booking.razorpayOrderId || booking.razorpayOrderId !== razorpay_order_id) return res.status(400).json({ message: "Payment order does not match this booking." });
  const expected = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "")
    .update(`${razorpay_order_id}|${razorpay_payment_id}`).digest("hex");
  const a = Buffer.from(expected); const b = Buffer.from(String(razorpay_signature || ""));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(400).json({ message: "Payment signature verification failed." });
  booking.paymentMethod = "razorpay"; booking.paymentStatus = "paid";
  booking.paymentReference = razorpay_payment_id; booking.paidAt = new Date();
  if (!booking.invoiceNumber) booking.invoiceNumber = `SL-${Date.now()}-${booking._id.toString().slice(-5).toUpperCase()}`;
  await booking.save();
  res.json({ message: "Payment successful.", booking });
}));

app.get("/api/invoices/:bookingId", auth, asyncRoute(async (req, res) => {
  const booking = await Booking.findById(req.params.bookingId)
    .populate("customer", "name email").populate("worker", "name email")
    .populate({ path: "request", select: "category description location preferredDate" });
  if (!booking) return res.status(404).json({ message: "Invoice not found." });
  if (req.user.role !== "admin" && String(booking.customer?._id) !== req.user.id && String(booking.worker?._id) !== req.user.id)
    return res.status(403).json({ message: "You cannot view this invoice." });
  res.json({ invoiceNumber: booking.invoiceNumber || `SL-${booking._id.toString().slice(-8).toUpperCase()}`,
    bookingId: booking._id, date: booking.createdAt, customer: booking.customer, worker: booking.worker,
    service: booking.request, amount: booking.amount, paymentMethod: booking.paymentMethod,
    paymentStatus: booking.paymentStatus, paymentReference: booking.paymentReference, paidAt: booking.paidAt,
    bookingStatus: booking.status });
}));

// Reviews
app.post("/api/reviews", auth, allow("customer"), asyncRoute(async (req, res) => {
  const { bookingId, rating, comment } = req.body;
  const booking = await Booking.findById(bookingId);
  if (!booking || String(booking.customer) !== req.user.id) return res.status(404).json({ message: "Booking not found." });
  if (booking.status !== "completed") return res.status(400).json({ message: "You can review only completed bookings." });
  const review = await Review.create({
    booking: booking._id, customer: req.user.id, worker: booking.worker,
    rating: Number(rating), comment: comment || ""
  });
  res.status(201).json(review);
}));

app.get("/api/reviews/:workerId", asyncRoute(async (req, res) => {
  const reviews = await Review.find({ worker: req.params.workerId }).populate("customer", "name").sort({ createdAt: -1 });
  res.json(reviews);
}));

// Admin
app.get("/api/admin/stats", auth, allow("admin"), asyncRoute(async (req, res) => {
  const [users, workers, pendingVerification, requests, bookings, disputes] = await Promise.all([
    User.countDocuments(), User.countDocuments({ role: "worker" }),
    WorkerProfile.countDocuments({ verified: false }), ServiceRequest.countDocuments(),
    Booking.countDocuments(), Promise.resolve(0)
  ]);
  res.json({ users, workers, pendingVerification, requests, bookings, disputes });
}));

app.get("/api/admin/workers", auth, allow("admin"), asyncRoute(async (req, res) => {
  const profiles = await WorkerProfile.find().populate("user", "name email").sort({ createdAt: -1 });
  res.json(profiles);
}));

app.patch("/api/admin/workers/:id/verify", auth, allow("admin"), asyncRoute(async (req, res) => {
  const profile = await WorkerProfile.findByIdAndUpdate(req.params.id, { verified: Boolean(req.body.verified) }, { new: true });
  if (!profile) return res.status(404).json({ message: "Worker profile not found." });
  res.json(profile);
}));

app.use((req, res) => res.status(404).json({ message: "API route not found." }));
app.use((err, req, res, next) => {
  console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} failed:`, err.stack || err);
  if (err.code === 11000) return res.status(409).json({ message: "This record already exists." });
  if (err.name === "ValidationError") return res.status(400).json({ message: err.message });
  if (err.name === "CastError") return res.status(400).json({ message: `Invalid ${err.path || "record"} value.` });
  // In development, return the actual error to make local debugging possible.
  // Production responses intentionally avoid exposing internal implementation details.
  const message = process.env.NODE_ENV === "production"
    ? "The server could not complete this request. Please try again later."
    : (err.message || "Unknown backend error");
  res.status(500).json({ message });
});

const PORT = process.env.PORT || 5000;
mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("MongoDB connected");
    app.listen(PORT, () => console.log(`SkillLink API running on port ${PORT}`));
  })
  .catch(err => {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  });

 
