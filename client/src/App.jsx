import { useEffect, useState } from "react";
import { Link, NavLink, Route, Routes, useNavigate } from "react-router-dom";
import axios from "axios";
import { Search, UserRound, BriefcaseBusiness, LogOut, Star, MapPin, ClipboardList, ShieldCheck } from "lucide-react";

// Always target the backend API, even if Render's VITE_API_URL setting
// contains only the service origin and accidentally omits the /api prefix.
const configuredApiUrl = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV
    ? "http://localhost:5000"
    : "https://skilllink-of-krishnagurijepalli.onrender.com")
).trim().replace(/\/+$/, "");
const API = /\/api$/i.test(configuredApiUrl)
  ? configuredApiUrl
  : `${configuredApiUrl}/api`;

const api = axios.create({ baseURL: API });
api.interceptors.request.use(config => {
  const token = localStorage.getItem("skilllink_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("skilllink_user")); } catch { return null; }
  });
  const [notice, setNotice] = useState("");
  const navigate = useNavigate();

  function login(data) {
    localStorage.setItem("skilllink_token", data.token);
    localStorage.setItem("skilllink_user", JSON.stringify(data.user));
    setUser(data.user);
    navigate("/dashboard");
  }
  function logout() {
    const wasWorker = user?.role === "worker";
    localStorage.removeItem("skilllink_token");
    localStorage.removeItem("skilllink_user");
    setUser(null);
    navigate(wasWorker ? "/worker-thank-you" : "/");
  }
  function flash(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3500);
  }

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand"><span className="brand-mark">S</span> SkillLink</Link>
        <nav>
          <NavLink to="/">Home</NavLink>
          <NavLink to="/workers">Find Workers</NavLink>
          {user && <NavLink to="/dashboard">Dashboard</NavLink>}
        </nav>
        <div className="nav-actions">
          {user ? <><span className="user-chip">{user.name} · {user.role}</span><button className="btn btn-light btn-small" onClick={logout}><LogOut size={15}/> Logout</button></>
            : <><Link className="btn btn-light btn-small" to="/login">Login</Link><Link className="btn btn-primary btn-small" to="/register">Join SkillLink</Link></>}
        </div>
      </header>
      {notice && <div className="toast">{notice}</div>}
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<AuthPage mode="login" onAuth={login} />} />
          <Route path="/register" element={<AuthPage mode="register" onAuth={login} />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/worker-thank-you" element={<WorkerThankYou />} />
          <Route path="/workers" element={<WorkersPage user={user} flash={flash} />} />
          <Route path="/dashboard" element={<Dashboard user={user} flash={flash} />} />
          <Route path="*" element={<div className="empty-state">Page not found. <Link to="/">Go home</Link></div>} />
        </Routes>
      </main>
      <footer>© {new Date().getFullYear()} SkillLink · Connecting skilled workers with customers</footer>
    </>
  );
}


function WorkerThankYou() {
  return <section className="thank-you-wrap">
    <div className="thank-you-card">
      <div className="thank-you-icon">✓</div>
      <span className="eyebrow">SKILLLINK COMMUNITY</span>
      <h1>Thank You!</h1>
      <h2>Visit Again</h2>
      <p>Thank you for sharing your skills and being a valued part of SkillLink. We appreciate the work you do and look forward to seeing you again.</p>
      <div className="thank-you-actions"><Link className="btn btn-primary" to="/">Back to Home</Link><Link className="btn btn-outline" to="/login">Login Again</Link></div>
    </div>
  </section>;
}

function Home() {
  return <div>
    <section className="hero">
      <div className="hero-copy">
        <span className="eyebrow">YOUR LOCAL SERVICE MARKETPLACE</span>
        <h1>Find the right hands for <span>every job.</span></h1>
        <p>Discover skilled professionals, compare quotations and manage service bookings in one simple place.</p>
        <div className="hero-actions"><Link className="btn btn-primary" to="/workers">Find a professional <Search size={17}/></Link><Link className="btn btn-outline" to="/register">Become a worker</Link></div>
        <div className="trust-row"><span>✓ Skilled professionals</span><span>✓ Clear quotations</span><span>✓ Easy booking</span></div>
      </div>
      <div className="hero-art">
        <div className="art-circle"><BriefcaseBusiness size={88}/></div>
        <div className="floating-card"><span className="avatar">✓</span><div><b>Service made simple</b><small>Request · Compare · Book</small></div></div>
      </div>
    </section>
    <section className="section">
      <div className="section-heading"><span className="eyebrow">HOW IT WORKS</span><h2>Three simple steps</h2><p>From finding a professional to completing your service.</p></div>
      <div className="steps-grid">
        <InfoCard number="01" title="Discover" text="Search professionals by skill, category and location."/>
        <InfoCard number="02" title="Compare" text="Review profiles and receive quotations for your request."/>
        <InfoCard number="03" title="Book" text="Choose a quotation, track the booking and leave a review."/>
      </div>
    </section>
    <section className="cta"><div><h2>Have a skill to share?</h2><p>Create a worker profile and connect with customers looking for your services.</p></div><Link className="btn btn-white" to="/register">Join as a worker</Link></section>
  </div>;
}

function InfoCard({ number, title, text }) {
  return <div className="info-card"><span className="step-number">{number}</span><h3>{title}</h3><p>{text}</p></div>;
}

function AuthPage({ mode, onAuth }) {
  const isRegister = mode === "register";
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "customer" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const { data } = await api.post(`/auth/${mode === "register" ? "register" : "login"}`, form);
      onAuth(data);
    } catch (err) { setError(err.response?.data?.message || "Could not connect to server."); }
    finally { setBusy(false); }
  }
  return <div className="auth-wrap"><form className="panel auth-panel" onSubmit={submit}>
    <span className="eyebrow">{isRegister ? "GET STARTED" : "WELCOME BACK"}</span>
    <h2>{isRegister ? "Create your account" : "Login to SkillLink"}</h2>
    <p className="muted">{isRegister ? "Choose how you want to use SkillLink." : "Enter your account details to continue."}</p>
    {isRegister && <><label>Full name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Your name"/></label>
      <label>Account type<select value={form.role} onChange={e=>setForm({...form,role:e.target.value})}><option value="customer">Customer</option><option value="worker">Worker / Service professional</option></select></label></>}
    <label>Email address<input required type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder="you@example.com"/></label>
    <label>Password<input required minLength="8" type="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} placeholder="At least 8 characters"/></label>
    {!isRegister && <p className="auth-switch"><Link to="/forgot-password">Forgot password?</Link></p>}
    {error && <div className="error">{error}</div>}
    <button className="btn btn-primary btn-full" disabled={busy}>{busy ? "Please wait..." : isRegister ? "Create account" : "Login"}</button>
    <p className="auth-switch">{isRegister ? "Already registered?" : "New to SkillLink?"} <Link to={isRegister ? "/login" : "/register"}>{isRegister ? "Login" : "Create account"}</Link></p>
  </form></div>;
}


function ForgotPassword() {
  const [email,setEmail]=useState("");
  const [otp,setOtp]=useState("");
  const [password,setPassword]=useState("");
  const [sent,setSent]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  async function requestCode(e) {
    e.preventDefault(); setError(""); setMessage("");
    try {
      const {data}=await api.post("/auth/forgot-password",{email});
      setSent(true); setMessage(data.developmentOtp ? `Development reset code: ${data.developmentOtp}` : data.message);
    } catch(err) { setError(err.response?.data?.message || "Could not request a reset code."); }
  }
  async function reset(e) {
    e.preventDefault(); setError(""); setMessage("");
    try {
      const {data}=await api.post("/auth/reset-password",{email,otp,password});
      setMessage(data.message); setSent(false); setOtp(""); setPassword("");
    } catch(err) { setError(err.response?.data?.message || "Could not reset password."); }
  }
  return <div className="auth-wrap"><form className="panel auth-panel" onSubmit={sent ? reset : requestCode}>
    <span className="eyebrow">ACCOUNT RECOVERY</span><h2>{sent ? "Create a new password" : "Forgot your password?"}</h2>
    <p className="muted">We will send a one-time reset code to your registered email.</p>
    <label>Email address<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} disabled={sent}/></label>
    {sent && <><label>6-digit reset code<input required inputMode="numeric" maxLength="6" value={otp} onChange={e=>setOtp(e.target.value)} placeholder="Enter OTP"/></label>
      <label>New password<input type="password" minLength="8" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label></>}
    {message && <div className="success">{message}</div>}{error && <div className="error">{error}</div>}
    <button className="btn btn-primary btn-full">{sent ? "Reset password" : "Send reset code"}</button>
    <p className="auth-switch"><Link to="/login">Back to login</Link></p>
  </form></div>;
}

function WorkersPage({ user, flash }) {
  const [workers, setWorkers] = useState([]);
  const [filters, setFilters] = useState({ search: "", location: "", category: "" });
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [request, setRequest] = useState({ category: "", description: "", location: "", preferredDate: "", budget: "" });
  const [error, setError] = useState("");
  async function load() {
    setLoading(true);
    try { const { data } = await api.get("/workers", { params: filters }); setWorkers(data); }
    catch { setError("Could not load workers. Check that the backend and MongoDB are running."); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);
  async function createRequest(e) {
    e.preventDefault(); setError("");
    try {
      await api.post("/requests", request);
      setSelected(null); setRequest({ category:"", description:"", location:"", preferredDate:"", budget:"" });
      flash("Service request created. Matching workers can now send quotations.");
    } catch (err) { setError(err.response?.data?.message || "Please log in as a customer to request a service."); }
  }
  return <div className="page-wrap">
    <div className="page-heading"><span className="eyebrow">FIND LOCAL EXPERTS</span><h1>Discover skilled workers</h1><p>Search professionals and find the right person for your service.</p></div>
    <div className="search-panel panel">
      <div className="search-field"><Search size={18}/><input placeholder="Skill or keyword" value={filters.search} onChange={e=>setFilters({...filters,search:e.target.value})}/></div>
      <input placeholder="Category e.g. Electrician" value={filters.category} onChange={e=>setFilters({...filters,category:e.target.value})}/>
      <input placeholder="Location e.g. Anantapur" value={filters.location} onChange={e=>setFilters({...filters,location:e.target.value})}/>
      <button className="btn btn-primary" onClick={load}>Search</button>
    </div>
    {error && <div className="error">{error}</div>}
    {loading ? <p className="muted">Loading professionals...</p> : workers.length === 0 ? <div className="empty-state">No worker profiles found yet. Workers can register and create their profiles.</div> :
      <div className="worker-grid">{workers.map(w=><WorkerCard key={w._id} worker={w} onRequest={()=>{setSelected(w);setRequest({...request,category:w.skills?.[0] || "",location:w.location || ""});}}/>)}</div>}
    {selected && <div className="modal-backdrop" onClick={()=>setSelected(null)}><form className="panel modal" onSubmit={createRequest} onClick={e=>e.stopPropagation()}>
      <button type="button" className="modal-close" onClick={()=>setSelected(null)}>×</button><h2>Request a service</h2><p className="muted">Your request will be visible to matching workers. Selected profile: {selected.user?.name}</p>
      <label>Service category<input required value={request.category} onChange={e=>setRequest({...request,category:e.target.value})}/></label>
      <label>Describe the work<textarea required rows="3" value={request.description} onChange={e=>setRequest({...request,description:e.target.value})}/></label>
      <label>Service location<input required value={request.location} onChange={e=>setRequest({...request,location:e.target.value})}/></label>
      <label>Preferred date<input type="date" value={request.preferredDate} onChange={e=>setRequest({...request,preferredDate:e.target.value})}/></label>
      <label>Approximate budget (₹)<input type="number" min="0" value={request.budget} onChange={e=>setRequest({...request,budget:e.target.value})}/></label>
      <button className="btn btn-primary btn-full">Submit service request</button>
    </form></div>}
  </div>;
}

function WorkerCard({ worker, onRequest }) {
  return <article className="worker-card">
    <div className="worker-card-top"><div className="worker-avatar">{worker.user?.name?.charAt(0)?.toUpperCase() || "W"}</div><div><h3>{worker.user?.name || "Professional"}</h3><span className="muted small">{worker.verified ? "Verified professional" : "Profile not yet verified"}</span></div></div>
    <div className="tags">{(worker.skills || []).map(s=><span className="tag" key={s}>{s}</span>)}</div>
    <p className="worker-bio">{worker.bio || "Skilled service professional available for customer requests."}</p>
    <div className="worker-meta"><span><MapPin size={14}/> {worker.location || "Location not added"}</span><span>{worker.experience || 0} years experience</span></div>
    <div className="worker-meta"><span><Star size={14} className="star"/> {worker.averageRating ? worker.averageRating.toFixed(1) : "New"} ({worker.reviewCount || 0} reviews)</span><span>{worker.availability ? "Available" : "Unavailable"}</span></div>
    <button className="btn btn-primary btn-full" disabled={!worker.availability} onClick={onRequest}>Request service</button>
  </article>;
}

function Dashboard({ user, flash }) {
  const [profile, setProfile] = useState({ skills:"", experience:0, location:"", serviceRadius:10, bio:"", availability:true, hourlyRate:0 });
  const [requests, setRequests] = useState([]);
  const [quotes, setQuotes] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [stats, setStats] = useState(null);
  const [workers, setWorkers] = useState([]);
  const [error, setError] = useState("");

  async function refresh() {
    setError("");
    try {
      if (user.role === "worker") {
        const [p,r,q,b,t] = await Promise.all([api.get("/workers/me"),api.get("/requests"),api.get("/quotations"),api.get("/bookings"),api.get("/payments/history")]);
        if (p.data) setProfile({...p.data, skills:(p.data.skills || []).join(",")});
        setRequests(r.data); setQuotes(q.data); setBookings(b.data); setTransactions(t.data);
      } else if (user.role === "customer") {
        const [r,q,b,t] = await Promise.all([api.get("/requests"),api.get("/quotations"),api.get("/bookings"),api.get("/payments/history")]);
        setRequests(r.data); setQuotes(q.data); setBookings(b.data); setTransactions(t.data);
      } else {
        const [s,w,b,t] = await Promise.all([api.get("/admin/stats"),api.get("/admin/workers"),api.get("/bookings"),api.get("/payments/history")]);
        setStats(s.data); setWorkers(w.data); setBookings(b.data); setTransactions(t.data);
      }
    } catch (err) { setError(err.response?.data?.message || "Could not load dashboard data."); }
  }
  useEffect(() => { refresh(); }, [user.role]);

  async function saveProfile(e) {
    e.preventDefault();
    try { await api.post("/workers/profile", profile); flash("Worker profile saved."); refresh(); }
    catch (err) { setError(err.response?.data?.message || "Could not save profile."); }
  }
  async function sendQuote(e, requestId) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try { await api.post("/quotations", { requestId, price: form.get("price"), message: form.get("message") }); flash("Quotation sent."); refresh(); }
    catch (err) { setError(err.response?.data?.message || "Could not send quotation."); }
  }
  async function acceptQuote(id) {
    try { await api.post(`/quotations/${id}/accept`); flash("Quotation accepted and booking created."); refresh(); }
    catch (err) { setError(err.response?.data?.message || "Could not accept quotation."); }
  }
  async function updateBooking(id, status) {
    try { await api.patch(`/bookings/${id}/status`, { status }); flash("Booking status updated."); refresh(); }
    catch (err) { setError(err.response?.data?.message || "Could not update booking."); }
  }
  async function verifyWorker(id, verified) {
    try { await api.patch(`/admin/workers/${id}/verify`, { verified }); flash("Worker verification updated."); refresh(); }
    catch (err) { setError(err.response?.data?.message || "Could not update worker."); }
  }
  async function reviewBooking(e, bookingId) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try { await api.post("/reviews", { bookingId, rating: form.get("rating"), comment: form.get("comment") }); flash("Review submitted."); e.currentTarget.reset(); }
    catch (err) { setError(err.response?.data?.message || "Could not submit review. A booking can be reviewed only once after completion."); }
  }

  if (!user) return <div className="empty-state">Please <Link to="/login">login</Link> to view your dashboard.</div>;

  return <div className="page-wrap">
    <div className="page-heading"><span className="eyebrow">YOUR WORKSPACE</span><h1>Hello, {user.name}</h1><p>Manage your SkillLink activity from one place.</p></div>
    {error && <div className="error">{error}</div>}
    {user.role === "worker" && <>
      <section className="panel dashboard-section"><h2><UserRound size={20}/> Your professional profile</h2>
        <form className="form-grid" onSubmit={saveProfile}>
          <label>Skills (comma separated)<input value={profile.skills} onChange={e=>setProfile({...profile,skills:e.target.value})} placeholder="Electrician, Wiring"/></label>
          <label>Experience (years)<input type="number" min="0" value={profile.experience} onChange={e=>setProfile({...profile,experience:e.target.value})}/></label>
          <label>Location<input value={profile.location} onChange={e=>setProfile({...profile,location:e.target.value})} placeholder="Anantapur"/></label>
          <label>Service radius (km)<input type="number" min="0" value={profile.serviceRadius} onChange={e=>setProfile({...profile,serviceRadius:e.target.value})}/></label>
          <label>Hourly rate (₹)<input type="number" min="0" value={profile.hourlyRate} onChange={e=>setProfile({...profile,hourlyRate:e.target.value})}/></label>
          <label className="check-label"><input type="checkbox" checked={profile.availability} onChange={e=>setProfile({...profile,availability:e.target.checked})}/> Available for jobs</label>
          <label className="full-span">Short bio<textarea rows="3" value={profile.bio} onChange={e=>setProfile({...profile,bio:e.target.value})}/></label>
          <div className="full-span"><button className="btn btn-primary">Save profile</button></div>
        </form>
      </section>
      <section className="dashboard-section"><h2>Matching service requests</h2>
        {requests.length ? <div className="stack">{requests.map(r=><div className="panel request-row" key={r._id}><div><b>{r.category}</b><p>{r.description}</p><small>{r.location} · Customer: {r.customer?.name}</small></div><form className="quote-form" onSubmit={e=>sendQuote(e,r._id)}><input name="price" required type="number" min="0" placeholder="Your price ₹"/><input name="message" placeholder="Short message"/><button className="btn btn-primary btn-small">Send quote</button></form></div>)}</div> : <Empty text="No matching open requests yet. Add your skills to your profile."/>}
      </section>
      <Bookings bookings={bookings} role="worker" onStatus={updateBooking}/>
      <PaymentHistory transactions={transactions} role="worker"/>
    </>}
    {user.role === "customer" && <>
      <section className="dashboard-section"><h2>My service requests</h2>{requests.length ? <div className="stack">{requests.map(r=><div className="panel compact-row" key={r._id}><div><b>{r.category}</b><p>{r.description}</p><small>{r.location}</small></div><Status>{r.status}</Status></div>)}</div> : <Empty text="You have not submitted a service request yet. Visit Find Workers to get started."/>}</section>
      <section className="dashboard-section"><h2>Worker quotations</h2>{quotes.length ? <div className="stack">{quotes.map(q=><div className="panel compact-row" key={q._id}><div><b>{q.request?.category || "Service"} · ₹{q.price}</b><p>{q.message}</p><small>Worker: {q.worker?.name} · {q.status}</small></div>{q.status === "sent" && <button className="btn btn-primary btn-small" onClick={()=>acceptQuote(q._id)}>Accept quotation</button>}</div>)}</div> : <Empty text="No quotations received yet. Submit a service request and matching workers can send their price quotations here."/>}</section>
      <PaymentOptions bookings={bookings}/>
      <Bookings bookings={bookings} role="customer" onReview={reviewBooking}/>
      <PaymentHistory transactions={transactions} role="customer"/>
    </>}
    {user.role === "admin" && <>
      <section className="stats-grid">{stats && Object.entries(stats).map(([k,v])=><div className="panel stat-card" key={k}><span>{k.replace(/([A-Z])/g," $1")}</span><b>{v}</b></div>)}</section>
      <section className="dashboard-section"><h2><ShieldCheck size={20}/> Worker verification</h2>{workers.length ? <div className="stack">{workers.map(w=><div className="panel compact-row" key={w._id}><div><b>{w.user?.name}</b><p>{(w.skills || []).join(", ")} · {w.location}</p><small>{w.user?.email}</small></div><button className={`btn btn-small ${w.verified ? "btn-light" : "btn-primary"}`} onClick={()=>verifyWorker(w._id,!w.verified)}>{w.verified ? "Remove verification" : "Verify worker"}</button></div>)}</div> : <Empty text="No worker profiles yet."/>}</section>
      <Bookings bookings={bookings} role="admin" onStatus={updateBooking}/>
      <PaymentHistory transactions={transactions} role="admin"/>
    </>}
  </div>;
}


function PaymentOptions({ bookings }) {
  const hasPayableBooking = bookings.some(b => b.status !== "cancelled" && b.paymentStatus !== "paid");
  return <section className="dashboard-section">
    <h2><ShieldCheck size={20}/> Payment options</h2>
    <div className="payment-method-grid">
      <article className="panel payment-method-card"><span className="payment-method-icon">UPI</span><div><b>UPI payments</b><p>Pay using supported UPI apps through the secure Razorpay checkout.</p></div></article>
      <article className="panel payment-method-card"><span className="payment-method-icon">▤</span><div><b>Debit / Credit cards</b><p>Use supported debit or credit cards in the payment gateway.</p></div></article>
      <article className="panel payment-method-card"><span className="payment-method-icon">₹</span><div><b>Net Banking</b><p>Choose a supported bank in the Razorpay checkout window.</p></div></article>
      <article className="panel payment-method-card"><span className="payment-method-icon">Cash</span><div><b>Cash after service</b><p>Select cash on an accepted booking and ask the worker to confirm receipt.</p></div></article>
    </div>
    <p className="payment-note">{hasPayableBooking
      ? "Choose Pay online or Cash after service in the booking card below. Online payments require Razorpay test/live keys in server/.env."
      : "Payment becomes available after you receive a worker quotation and accept it to create a booking."}</p>
  </section>;
}

function Bookings({ bookings, role, onStatus, onReview }) {
  async function cashPayment(id) {
    try { await api.post("/payments/cash",{bookingId:id}); window.location.reload(); }
    catch(e) { alert(e.response?.data?.message || "Could not select cash payment."); }
  }
  async function onlinePayment(id) {
    try {
      const {data:order}=await api.post("/payments/razorpay/order",{bookingId:id});
      if (!window.Razorpay) {
        await new Promise((resolve,reject)=>{const script=document.createElement("script");script.src="https://checkout.razorpay.com/v1/checkout.js";script.onload=resolve;script.onerror=reject;document.body.appendChild(script);});
      }
      const checkout=new window.Razorpay({key:order.keyId,amount:order.amount,currency:order.currency,name:"SkillLink",description:"Worker service booking",order_id:order.orderId,
        handler:async response=>{try {await api.post("/payments/razorpay/verify",{bookingId:id,...response});window.location.reload();} catch(e){alert(e.response?.data?.message || "Payment verification failed.");}},
        theme:{color:"#0f766e"}});
      checkout.open();
    } catch(e) { alert(e.response?.data?.message || "Online payment could not be started."); }
  }
  async function confirmCash(id) {
    try { await api.patch(`/payments/${id}/cash-confirm`); window.location.reload(); }
    catch(e) { alert(e.response?.data?.message || "Could not confirm cash receipt."); }
  }
  async function invoice(id) {
    try {
      const {data}=await api.get(`/invoices/${id}`);
      const w=window.open("","_blank","width=800,height=900");
      if(!w) return alert("Allow pop-ups to view the invoice.");
      w.document.write(`<html><head><title>SkillLink Invoice</title><style>body{font:15px Arial;padding:40px;color:#203532}h1{color:#0f766e}.box{border:1px solid #ddd;padding:20px;margin:18px 0}.row{display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid #eee}.total{font-size:22px;font-weight:bold}</style></head><body><h1>SkillLink</h1><h2>Service Invoice</h2><div class="box"><div class="row"><b>Invoice</b><span>${data.invoiceNumber}</span></div><div class="row"><b>Date</b><span>${new Date(data.date).toLocaleDateString()}</span></div><div class="row"><b>Customer</b><span>${data.customer?.name || ""} (${data.customer?.email || ""})</span></div><div class="row"><b>Worker</b><span>${data.worker?.name || ""}</span></div><div class="row"><b>Service</b><span>${data.service?.category || "Service"}</span></div><div class="row"><b>Description</b><span>${data.service?.description || ""}</span></div><div class="row"><b>Location</b><span>${data.service?.location || ""}</span></div><div class="row"><b>Payment</b><span>${data.paymentMethod} / ${data.paymentStatus}</span></div><div class="row total"><b>Total</b><span>₹${data.amount}</span></div></div><p>Thank you for choosing SkillLink.</p><button onclick="window.print()">Print / Save as PDF</button></body></html>`);
      w.document.close();
    } catch(e) { alert(e.response?.data?.message || "Could not load invoice."); }
  }
  return <section className="dashboard-section"><h2><ClipboardList size={20}/> {role === "worker" ? "Assigned bookings" : "Booking history"}</h2>
    {bookings.length ? <div className="stack">{bookings.map(b=><div className="panel compact-row booking-row" key={b._id}>
      <div><b>{b.request?.category || "Service"} · ₹{b.amount}</b><p>{b.request?.description}</p><small>{role === "worker" ? `Customer: ${b.customer?.name}` : `Worker: ${b.worker?.name}`} · {b.request?.location}</small></div>
      <div className="booking-actions"><Status>{b.status}</Status>
        {role === "customer" && <><span className="status">{b.paymentStatus || "pending"} · {b.paymentMethod || "unpaid"}</span>
          {b.paymentStatus !== "paid" && b.status !== "cancelled" && <><button className="btn btn-small btn-primary" onClick={()=>onlinePayment(b._id)}>Pay online (UPI / Card / Net Banking)</button><button className="btn btn-small btn-light" onClick={()=>cashPayment(b._id)}>Cash after service</button></>}
          <button className="btn btn-small btn-light" onClick={()=>invoice(b._id)}>Invoice / PDF</button></>}</div>
      <div className="booking-actions">
        {(role === "worker" || role === "admin") && b.paymentMethod === "cash" && b.paymentStatus !== "paid" && <button className="btn btn-small btn-light" onClick={()=>confirmCash(b._id)}>Confirm cash received</button>}
        {(role === "worker" || role === "admin") && b.status !== "completed" && b.status !== "cancelled" && <select value={b.status} onChange={e=>onStatus(b._id,e.target.value)}><option value="confirmed">Confirmed</option><option value="in_progress">In progress</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select>}
        {role === "customer" && b.status === "completed" && <form className="review-form" onSubmit={e=>onReview(e,b._id)}><select name="rating" defaultValue="5"><option value="5">5 stars</option><option value="4">4 stars</option><option value="3">3 stars</option><option value="2">2 stars</option><option value="1">1 star</option></select><input name="comment" placeholder="Write a review"/><button className="btn btn-small btn-primary">Review</button></form>}
      </div>
    </div>)}</div> : <Empty text="No bookings yet. Accept a worker quotation to create your first booking. Your booking history will appear here."/>}
  </section>;
}


function PaymentHistory({ transactions, role }) {
  const money = value => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
  return <section className="dashboard-section">
    <h2><ClipboardList size={20}/> {role === "worker" ? "Payment & earnings history" : role === "admin" ? "All payment transactions" : "My transaction history"}</h2>
    {!transactions.length ? <Empty text="No payment activity yet. Once you accept a quotation and choose a payment method, pending and completed payment records will appear here."/> :
      <div className="transaction-table-wrap"><table className="transaction-table"><thead><tr><th>Transaction</th><th>Service</th>{role !== "worker" && <th>Worker</th>}{role !== "customer" && <th>Customer</th>}<th>Amount</th><th>Method</th><th>Date</th><th>Status</th></tr></thead><tbody>
        {transactions.map(item => <tr key={item._id}><td><b>{item.invoiceNumber || `SL-${String(item._id).slice(-8).toUpperCase()}`}</b><small>{item.paymentReference || item._id}</small></td><td>{item.request?.category || "Service"}</td>{role !== "worker" && <td>{item.worker?.name || "—"}</td>}{role !== "customer" && <td>{item.customer?.name || "—"}</td>}<td><b>{money(item.amount)}</b></td><td>{item.paymentMethod === "razorpay" ? "Online (Razorpay)" : item.paymentMethod === "cash" ? "Cash" : item.paymentMethod || "Unpaid"}</td><td>{new Date(item.paidAt || item.updatedAt || item.createdAt).toLocaleDateString("en-IN")}</td><td><Status>{item.paymentStatus || "pending"}</Status></td></tr>)}
      </tbody></table></div>}
  </section>;
}

function Status({ children }) {
  return <span className={`status status-${String(children).replaceAll("_","-")}`}>{String(children).replaceAll("_"," ")}</span>;
}
function Empty({ text }) { return <div className="empty-state">{text}</div>; }

export default App;
