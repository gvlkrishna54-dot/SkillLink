const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ["customer", "worker", "admin"], default: "customer" },
  resetOtpHash: { type: String, default: null }, resetOtpExpires: { type: Date, default: null }
}, { timestamps: true });

const workerProfileSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  skills: [{ type: String, trim: true }],
  experience: { type: Number, default: 0, min: 0 },
  location: { type: String, default: "" },
  serviceRadius: { type: Number, default: 10 },
  bio: { type: String, default: "" },
  availability: { type: Boolean, default: true },
  verified: { type: Boolean, default: false },
  hourlyRate: { type: Number, default: 0, min: 0 }
}, { timestamps: true });

const serviceRequestSchema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  category: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  location: { type: String, required: true, trim: true },
  preferredDate: { type: String, default: "" },
  budget: { type: Number, min: 0 },
  status: { type: String, enum: ["open", "quoted", "booked", "closed"], default: "open" }
}, { timestamps: true });

const quotationSchema = new mongoose.Schema({
  request: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceRequest", required: true },
  worker: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  message: { type: String, default: "" },
  price: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ["sent", "accepted", "rejected"], default: "sent" }
}, { timestamps: true });

const bookingSchema = new mongoose.Schema({
  request: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceRequest", required: true },
  quotation: { type: mongoose.Schema.Types.ObjectId, ref: "Quotation", required: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  worker: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  amount: { type: Number, required: true },
  paymentMethod: { type: String, enum: ["unpaid", "cash", "upi", "razorpay"], default: "unpaid" },
  paymentStatus: { type: String, enum: ["pending", "paid"], default: "pending" },
  paymentReference: { type: String, default: "" },
  razorpayOrderId: { type: String, default: "" },
  paidAt: { type: Date },
  invoiceNumber: { type: String, default: "" },
  status: { type: String, enum: ["confirmed", "in_progress", "completed", "cancelled"], default: "confirmed" }
}, { timestamps: true });

const reviewSchema = new mongoose.Schema({
  booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true, unique: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  worker: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, default: "" }
}, { timestamps: true });

module.exports = {
  User: mongoose.model("User", userSchema),
  WorkerProfile: mongoose.model("WorkerProfile", workerProfileSchema),
  ServiceRequest: mongoose.model("ServiceRequest", serviceRequestSchema),
  Quotation: mongoose.model("Quotation", quotationSchema),
  Booking: mongoose.model("Booking", bookingSchema),
  Review: mongoose.model("Review", reviewSchema)
};
