export function landingPage(baseUrl: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Stockroom — AI Inventory for Distributors</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:system-ui,-apple-system,sans-serif;color:#111;background:#fff}
  a{color:inherit;text-decoration:none}

  /* NAV */
  nav{display:flex;justify-content:space-between;align-items:center;padding:16px 32px;border-bottom:1px solid #e5e7eb;position:sticky;top:0;background:#fff;z-index:10}
  .logo{font-size:20px;font-weight:800;color:#2563eb}
  .nav-links{display:flex;gap:24px;align-items:center}
  .nav-links a{font-size:14px;color:#6b7280}
  .btn{display:inline-block;padding:10px 20px;border-radius:8px;font-size:14px;font-weight:600;cursor:pointer}
  .btn-primary{background:#16a34a;color:#fff}
  .btn-primary:hover{background:#15803d}
  .btn-outline{border:1px solid #d1d5db;color:#374151}
  .btn-outline:hover{background:#f9fafb}

  /* HERO */
  .hero{text-align:center;padding:80px 24px 60px;background:linear-gradient(135deg,#eff6ff 0%,#fff 60%)}
  .hero-badge{display:inline-block;background:#dbeafe;color:#1d4ed8;font-size:12px;font-weight:600;padding:4px 12px;border-radius:999px;margin-bottom:16px}
  .hero h1{font-size:clamp(32px,5vw,56px);font-weight:800;line-height:1.1;margin-bottom:16px;color:#111}
  .hero h1 span{color:#2563eb}
  .hero-urdu{font-size:clamp(18px,3vw,28px);color:#6b7280;margin-bottom:12px;font-style:italic}
  .hero p{font-size:18px;color:#6b7280;max-width:600px;margin:0 auto 32px}
  .hero-btns{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}

  /* FEATURES */
  .section{padding:64px 24px;max-width:1100px;margin:0 auto}
  .section-title{text-align:center;font-size:clamp(24px,3vw,36px);font-weight:800;margin-bottom:8px}
  .section-sub{text-align:center;color:#6b7280;font-size:16px;margin-bottom:48px}
  .grid-3{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px}
  .card{background:#f9fafb;border:1px solid #e5e7eb;border-radius:12px;padding:24px}
  .card-icon{font-size:32px;margin-bottom:12px}
  .card h3{font-size:18px;font-weight:700;margin-bottom:8px}
  .card p{color:#6b7280;font-size:14px;line-height:1.6}
  .card .urdu{color:#9ca3af;font-size:13px;margin-top:4px;font-style:italic}

  /* DEMO */
  .demo-section{background:#f9fafb;padding:64px 24px}
  .demo-inner{max-width:900px;margin:0 auto}
  .chat{background:#fff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden}
  .chat-header{background:#2563eb;color:#fff;padding:12px 20px;font-size:14px;font-weight:600}
  .chat-body{padding:20px;display:flex;flex-direction:column;gap:12px}
  .msg{max-width:80%;padding:10px 14px;border-radius:12px;font-size:14px;line-height:1.5}
  .msg-user{background:#2563eb;color:#fff;align-self:flex-end;border-bottom-right-radius:4px}
  .msg-claude{background:#f3f4f6;color:#111;align-self:flex-start;border-bottom-left-radius:4px}
  .msg-claude strong{color:#2563eb}

  /* VS TABLE */
  .vs-table{width:100%;border-collapse:collapse;margin-top:32px}
  .vs-table th{background:#2563eb;color:#fff;padding:12px 16px;text-align:left;font-size:14px}
  .vs-table td{padding:12px 16px;border-bottom:1px solid #e5e7eb;font-size:14px}
  .vs-table tr:hover td{background:#f9fafb}
  .yes{color:#16a34a;font-weight:700}
  .no{color:#dc2626}

  /* PRICING */
  .pricing-section{padding:64px 24px;max-width:1100px;margin:0 auto}
  .plans{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px;margin-top:40px}
  .plan{border:1px solid #e5e7eb;border-radius:16px;padding:32px;position:relative}
  .plan.popular{border:2px solid #2563eb;background:#eff6ff}
  .plan-badge{position:absolute;top:-12px;left:50%;transform:translateX(-50%);background:#2563eb;color:#fff;font-size:11px;font-weight:700;padding:4px 12px;border-radius:999px}
  .plan-name{font-size:18px;font-weight:700;margin-bottom:4px}
  .plan-urdu{font-size:13px;color:#9ca3af;margin-bottom:16px;font-style:italic}
  .plan-price{font-size:36px;font-weight:800;color:#2563eb;margin-bottom:4px}
  .plan-price span{font-size:14px;color:#6b7280;font-weight:400}
  .plan-features{list-style:none;margin:20px 0;display:flex;flex-direction:column;gap:8px}
  .plan-features li{font-size:14px;color:#374151;padding-left:20px;position:relative}
  .plan-features li::before{content:"✓";position:absolute;left:0;color:#16a34a;font-weight:700}

  /* PAYMENT */
  .payment-section{background:#f9fafb;padding:64px 24px}
  .payment-inner{max-width:700px;margin:0 auto;text-align:center}
  .payment-steps{display:flex;flex-direction:column;gap:16px;margin-top:32px;text-align:left}
  .step{display:flex;gap:16px;align-items:flex-start;background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:20px}
  .step-num{background:#2563eb;color:#fff;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;flex-shrink:0}
  .step-text h4{font-size:15px;font-weight:700;margin-bottom:4px}
  .step-text p{font-size:14px;color:#6b7280}
  .easypaisa{background:#00a651;color:#fff;padding:16px 24px;border-radius:12px;margin-top:24px;font-size:16px;font-weight:700}
  .jazzcash{background:#cc0000;color:#fff;padding:16px 24px;border-radius:12px;margin-top:12px;font-size:16px;font-weight:700}

  /* CTA */
  .cta-section{text-align:center;padding:80px 24px;background:linear-gradient(135deg,#2563eb,#1d4ed8)}
  .cta-section h2{font-size:clamp(28px,4vw,44px);font-weight:800;color:#fff;margin-bottom:8px}
  .cta-section p{color:#bfdbfe;font-size:18px;margin-bottom:32px}
  .btn-white{background:#fff;color:#2563eb;padding:14px 32px;border-radius:8px;font-size:16px;font-weight:700}
  .btn-white:hover{background:#eff6ff}

  /* FOOTER */
  footer{text-align:center;padding:24px;color:#9ca3af;font-size:13px;border-top:1px solid #e5e7eb}

  @media(max-width:600px){
    nav{padding:12px 16px}
    .hero{padding:48px 16px 40px}
  }
</style>
</head>
<body>

<!-- NAV -->
<nav>
  <div class="logo">📦 Stockroom</div>
  <div class="nav-links">
    <a href="#features">Features</a>
    <a href="#pricing">Pricing</a>
    <a href="#how-to-pay">How to Pay</a>
    <a href="${baseUrl}/import">Import Products</a>
    <a href="${baseUrl}/auth/authorize" class="btn btn-outline">Sign In</a>
    <a href="${baseUrl}/auth/signup" class="btn btn-primary">Sign Up Free</a>
  </div>
</nav>

<!-- HERO -->
<section class="hero">
  <div class="hero-badge">🤖 AI-Powered Inventory Management</div>
  <h1>Manage Your Stock With <span>Simple Chat</span></h1>
  <div class="hero-urdu">بس بات کریں — باقی AI کرے گا</div>
  <p>No training. No complex software. Just tell Claude what happened and your inventory updates automatically. Perfect for distributors and retailers.</p>
  <div class="hero-btns">
    <a href="${baseUrl}/auth/signup" class="btn btn-primary">Start Free Trial →</a>
    <a href="#features" class="btn btn-outline">See How It Works</a>
  </div>
</section>

<!-- FEATURES -->
<section class="section" id="features">
  <div class="section-title">Everything You Need to Run Your Business</div>
  <div class="section-sub">سب کچھ جو آپ کے کاروبار کو چاہیے</div>
  <div class="grid-3">
    <div class="card">
      <div class="card-icon">💬</div>
      <h3>Talk in Urdu or English</h3>
      <p>Just say "100 brake pads aayi hain" and stock updates automatically. No forms, no clicks.</p>
      <div class="urdu">اردو یا انگریزی میں بات کریں</div>
    </div>
    <div class="card">
      <div class="card-icon">📊</div>
      <h3>Live Stock Dashboard</h3>
      <p>See all your products, current stock levels, and what needs reordering — in one glance.</p>
      <div class="urdu">سٹاک کا مکمل جائزہ</div>
    </div>
    <div class="card">
      <div class="card-icon">🔔</div>
      <h3>Low Stock Alerts</h3>
      <p>Ask "kya kya khatam ho raha hai?" and get instant list of items below reorder level.</p>
      <div class="urdu">کم سٹاک کی فوری اطلاع</div>
    </div>
    <div class="card">
      <div class="card-icon">🛒</div>
      <h3>Purchase Orders</h3>
      <p>Create, send, and receive purchase orders by just describing what you need.</p>
      <div class="urdu">خریداری کے آرڈر بنائیں</div>
    </div>
    <div class="card">
      <div class="card-icon">👥</div>
      <h3>Multiple Staff</h3>
      <p>Add your staff members. Each person logs in with their own account.</p>
      <div class="urdu">ایک سے زیادہ ملازمین</div>
    </div>
    <div class="card">
      <div class="card-icon">🔒</div>
      <h3>Your Data is Private</h3>
      <p>Each company sees only their own data. Fully isolated and secure.</p>
      <div class="urdu">آپ کا ڈیٹا محفوظ ہے</div>
    </div>
  </div>
</section>

<!-- DEMO CHAT -->
<section class="demo-section">
  <div class="demo-inner">
    <div class="section-title">See It In Action</div>
    <div class="section-sub">دیکھیں کیسے کام کرتا ہے</div>
    <div class="chat">
      <div class="chat-header">💬 Claude with Stockroom MCP Connected</div>
      <div class="chat-body">
        <div class="msg msg-user">Honda CB150 brake pads kitni hain?</div>
        <div class="msg msg-claude"><strong>Stockroom:</strong> CB150 Brake Pads — 45 pairs in stock. Reorder level: 20 ✅</div>
        <div class="msg msg-user">Aaj supplier se 100 YBR chains aayi hain</div>
        <div class="msg msg-claude"><strong>Stockroom:</strong> +100 YBR Chain recorded. New stock: 215 ✅</div>
        <div class="msg msg-user">Kya kya reorder karna hai?</div>
        <div class="msg msg-claude"><strong>Stockroom:</strong> 3 items below reorder level:<br>• CB125 Clutch Plate: 8 left (min: 15)<br>• Sprocket Kit 428: 5 left (min: 10)<br>• Air Filter YBR: 2 left (min: 20)</div>
        <div class="msg msg-user">Teeno ka order lagao supplier 1 se, delivery Friday</div>
        <div class="msg msg-claude"><strong>Stockroom:</strong> Purchase Order #12 created — 3 items, delivery 2026-12-20 ✅</div>
      </div>
    </div>
  </div>
</section>

<!-- VS TABLE -->
<section class="section">
  <div class="section-title">Why Better Than POS Software?</div>
  <div class="section-sub">روایتی سافٹ ویئر سے بہتر کیوں؟</div>
  <table class="vs-table">
    <tr>
      <th>Feature</th>
      <th>Traditional POS</th>
      <th>Stockroom AI</th>
    </tr>
    <tr><td>Training needed</td><td class="no">Weeks</td><td class="yes">Zero</td></tr>
    <tr><td>Language</td><td class="no">English only</td><td class="yes">Urdu + English</td></tr>
    <tr><td>Update stock</td><td class="no">Click through menus</td><td class="yes">Just say it</td></tr>
    <tr><td>Works on mobile</td><td class="no">Usually not</td><td class="yes">Any device</td></tr>
    <tr><td>Monthly cost</td><td class="no">PKR 5,000–20,000</td><td class="yes">PKR 2,000–5,000</td></tr>
    <tr><td>AI powered</td><td class="no">❌</td><td class="yes">✅</td></tr>
    <tr><td>Setup time</td><td class="no">Days</td><td class="yes">30 minutes</td></tr>
  </table>
</section>

<!-- PRICING -->
<section class="pricing-section" id="pricing">
  <div class="section-title">Simple, Affordable Pricing</div>
  <div class="section-sub">سادہ اور سستی قیمت</div>
  <div class="plans">
    <div class="plan">
      <div class="plan-name">Starter</div>
      <div class="plan-urdu">شروعات</div>
      <div class="plan-price">PKR 2,000<span>/month</span></div>
      <ul class="plan-features">
        <li>1 user account</li>
        <li>Up to 500 products</li>
        <li>Stock tracking</li>
        <li>Purchase orders</li>
        <li>WhatsApp support</li>
      </ul>
      <a href="#how-to-pay" class="btn btn-outline" style="width:100%;text-align:center;display:block">Get Started</a>
    </div>
    <div class="plan popular">
      <div class="plan-badge">Most Popular</div>
      <div class="plan-name">Business</div>
      <div class="plan-urdu">کاروبار</div>
      <div class="plan-price">PKR 5,000<span>/month</span></div>
      <ul class="plan-features">
        <li>Up to 5 users</li>
        <li>Unlimited products</li>
        <li>Stock tracking</li>
        <li>Purchase orders</li>
        <li>Bulk CSV import</li>
        <li>Priority support</li>
      </ul>
      <a href="#how-to-pay" class="btn btn-primary" style="width:100%;text-align:center;display:block">Get Started</a>
    </div>
    <div class="plan">
      <div class="plan-name">Enterprise</div>
      <div class="plan-urdu">بڑا کاروبار</div>
      <div class="plan-price">PKR 10,000<span>/month</span></div>
      <ul class="plan-features">
        <li>Unlimited users</li>
        <li>Unlimited products</li>
        <li>Everything in Business</li>
        <li>Custom setup help</li>
        <li>Dedicated support</li>
        <li>Staff training</li>
      </ul>
      <a href="#how-to-pay" class="btn btn-outline" style="width:100%;text-align:center;display:block">Contact Us</a>
    </div>
  </div>
</section>

<!-- HOW TO PAY -->
<section class="payment-section" id="how-to-pay">
  <div class="payment-inner">
    <div class="section-title">How to Get Started</div>
    <div class="section-sub">شروع کیسے کریں</div>
    <div class="payment-steps">
      <div class="step">
        <div class="step-num">1</div>
        <div class="step-text">
          <h4>Choose your plan and send payment</h4>
          <p>Send payment via Easypaisa to the number below. Include your <strong>business name</strong> in the payment message.</p>
        </div>
      </div>
      <div class="step">
        <div class="step-num">2</div>
        <div class="step-text">
          <h4>WhatsApp us your payment screenshot</h4>
          <p>Send the screenshot on WhatsApp and we will activate your account within 1 hour.</p>
        </div>
      </div>
      <div class="step">
        <div class="step-num">3</div>
        <div class="step-text">
          <h4>Create your account</h4>
          <p>Sign up at the link we send you. Use your business email and choose a password. Your company data is fully private — no other business can see it.</p>
        </div>
      </div>
      <div class="step">
        <div class="step-num">4</div>
        <div class="step-text">
          <h4>Connect to Claude Desktop</h4>
          <p>Open Claude Desktop → <strong>Settings → Integrations → Add integration</strong> → paste the server URL we give you → sign in with your email and password.</p>
        </div>
      </div>
      <div class="step">
        <div class="step-num">5</div>
        <div class="step-text">
          <h4>Connect to ChatGPT (optional)</h4>
          <p>Open ChatGPT → <strong>Settings → Connected apps → Add custom app</strong> → paste the same server URL → sign in.<br>
          <strong>Important:</strong> In the <em>Name</em> field, type your own business name (e.g. "Rahman Stationery"). Every customer uses their own business name so there is no conflict.</p>
        </div>
      </div>
      <div class="step">
        <div class="step-num">6</div>
        <div class="step-text">
          <h4>We import your products for free</h4>
          <p>Send us your product list in Excel, CSV or WhatsApp — we import all your items at no extra charge. You can start asking questions immediately after.</p>
        </div>
      </div>
    </div>
    <div class="easypaisa">🟢 Easypaisa: 0345-9839105 · Muhammad Imran</div>
  </div>
</section>

<!-- CTA -->
<section class="cta-section">
  <h2>Ready to Modernize Your Business?</h2>
  <p>اپنے کاروبار کو جدید بنانے کے لیے تیار ہیں؟</p>
  <a href="${baseUrl}/auth/signup" class="btn btn-white">Create Free Account →</a>
</section>

<!-- FOOTER -->
<footer>
  <p>© 2026 Stockroom · AI-Native Inventory Management · Built on Cloudflare Workers</p>
  <p style="margin-top:4px">
    <a href="${baseUrl}/auth/signup" style="color:#2563eb">Sign Up</a> ·
    <a href="${baseUrl}/auth/authorize" style="color:#2563eb">Login</a> ·
    <a href="${baseUrl}/import" style="color:#2563eb">Import Products</a>
  </p>
</footer>

</body>
</html>`;
}
