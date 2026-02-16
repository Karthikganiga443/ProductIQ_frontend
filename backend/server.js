const express = require("express");
const { Pool } = require("pg");
const cors = require("cors");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "..", ".env") });

// node-fetch for Node < 18
const fetch = (...args) =>
  import("node-fetch").then(({ default: fetch }) => fetch(...args));

const app = express();
app.use(cors());
app.use(express.json({ limit: "25mb" }));

// ================= DATABASE =================

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
});

// Init DB
const initDb = async () => {
  try {
    await pool.query("SELECT 1");
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT UNIQUE NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        latitude TEXT,
        longitude TEXT,
        city TEXT,
        state TEXT,
        country TEXT
      )
    `);
    
    // Add columns if they don't exist (for existing DBs)
    await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS latitude TEXT");
    await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS longitude TEXT");
    await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS city TEXT");
    await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS state TEXT");
    await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS country TEXT");

    await pool.query(`
      CREATE TABLE IF NOT EXISTS product_scans (
        id SERIAL PRIMARY KEY,
        user_name TEXT,
        user_phone TEXT NOT NULL,
        product_name TEXT,
        query TEXT,
        category TEXT,
        city TEXT,
        state TEXT,
        country TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS otps (
        id SERIAL PRIMARY KEY,
        phone TEXT NOT NULL,
        otp TEXT NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log("Database initialized");
  } catch (err) {
    console.error("Database init failed:", err);
  }
};

initDb();

// ================= AUTHKEY.IO =================

const AUTHKEY_API_KEY = process.env.AUTHKEY_API_KEY;
const AUTHKEY_SENDER_ID = process.env.AUTHKEY_SENDER_ID || "SENDERID";
const AUTHKEY_COUNTRY_CODE = process.env.AUTHKEY_COUNTRY_CODE || "91";

const sendAuthKeySMS = async (phone, otp) => {
  if (!AUTHKEY_API_KEY || AUTHKEY_API_KEY === "YOUR_AUTH_KEY") {
    console.warn("AUTHKEY_API_KEY not set or is default. OTP will be logged to console only.");
    return false;
  }
  
  // Clean phone number (remove non-digits)
  const cleanPhone = phone.replace(/\D/g, '').slice(-10); // Last 10 digits for India
  // TEMPLATE FROM DASHBOARD SCREENSHOT: 
  // "Use {#otp#} as your OTP to access your {#company#}, OTP is confidential and valid for 5 mins This sms sent by authkey.io"
  
  // The exact string that AuthKey expects for DLT matching:
  // Note the spacing and punctuation must be exact.
  // "Use 123456 as your OTP to access your ProductIQ, OTP is confidential and valid for 5 mins This sms sent by authkey.io"
  
  const companyName = "ProductIQ"; 
  const defaultTemplate = `Use ${otp} as your OTP to access your ${companyName}, OTP is confidential and valid for 5 mins This sms sent by authkey.io`;
  
  // If user has a custom template in ENV that uses {otp}, use it. Otherwise use the default Dashboard one.
  const envTemplate = process.env.AUTHKEY_DLT_MESSAGE_TEMPLATE;
  let message = defaultTemplate;

  if (envTemplate && envTemplate.includes("{otp}")) {
    message = envTemplate.replace("{otp}", otp);
  }

  console.log("Sending SMS payload:", message);

  // Validate Template ID
  const dltTemplateId = process.env.AUTHKEY_DLT_TEMPLATE_ID;
  if (!dltTemplateId || dltTemplateId.length < 5 || dltTemplateId.includes("your_template_id")) {
      console.warn("=================================================================================");
      console.warn("WARNING: AUTHKEY_DLT_TEMPLATE_ID is missing or invalid in .env!");
      console.warn("Cannot use the 'SID' method. Trying generic SMS fallback...");
      console.warn("=================================================================================");
  }

  try {
    // Official Docs Method: using 'sid' and dynamic params
    // https://api.authkey.io/request?authkey=AUTHKEY&mobile=RecepientMobile&country_code=CountryCode&sid=1001&name=Twinkle&otp=1234
    
    // We construct params dynamically
    const params = new URLSearchParams({
      authkey: AUTHKEY_API_KEY,
      mobile: cleanPhone,
      country_code: AUTHKEY_COUNTRY_CODE,
      sender: AUTHKEY_SENDER_ID
    });

    if (dltTemplateId) {
        // Use SID method (Recommended)
        params.append("sid", dltTemplateId);
        params.append("otp", otp);
        params.append("company", "ProductIQ"); // Dynamic value for {#company#}
        console.log(`Sending SMS via SID ${dltTemplateId} with OTP ${otp}`);
    } else {
        // Fallback to 'sms' message string if no SID
        // Just in case user removed it
        const companyName = "ProductIQ";
        const message = `Use ${otp} as your OTP to access your ${companyName}, OTP is confidential and valid for 5 mins This sms sent by authkey.io`;
        params.append("sms", message);
        console.log("Sending SMS payload (fallback):", message);
    }
    
    // Debug URL (hide key)
    // console.log(`AuthKey URL: ${url.replace(AUTHKEY_API_KEY, "KEY")}`);

    const url = `https://api.authkey.io/request?${params.toString()}`;
    
    const response = await fetch(url, {
      method: "GET"
    });
    
    const text = await response.text();
    console.log("AuthKey Response:", text);

    // Parse response
    let sent = false;
    if (text && text.toLowerCase().includes("submitted successfully")) {
        sent = true;
    } else {
        try {
            const json = JSON.parse(text);
            if (json.Message === "Submitted Successfully") sent = true;
        } catch(e) {}
    }

    if (!sent) {
         console.warn("AuthKey SMS might have failed:", text);
    }

    return sent;
  } catch (error) {
    console.error("AuthKey Error:", error);
    return false;
  }
};



// ================= COHERE =================

const COHERE_API_KEY = process.env.COHERE_API_KEY;

if (!COHERE_API_KEY) {
  console.warn("⚠ COHERE_API_KEY not set");
}

// ================= LOGIN =================

// ================= LOGIN & OTP =================

// Generate and Send OTP
app.post("/api/send-otp", async (req, res) => {
  const { phone } = req.body;
  if (!phone) return res.status(400).json({ error: "Phone number required" });

  try {
    // Generate 6 digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes expiry

    // Save to DB (invalidate old OTPs for this phone technically not needed if we just check latest, but good practice to cleanup)
    // For simplicity, we just insert. We can have a cleanup job or check valid one in verify.
    await pool.query(
      "INSERT INTO otps (phone, otp, expires_at) VALUES ($1, $2, $3)",
      [phone, otp, expiresAt]
    );

    console.log(`Generated OTP for ${phone}: ${otp}`); // For debugging

    // Send via AuthKey
    const sentSMS = await sendAuthKeySMS(phone, otp);

    // Even if sending fails (e.g. invalid key), we allow it for dev testing if monitored via console
    // In prod, you might want to return error if sent === false
    
    const methods = [];
    if (sentSMS) methods.push("SMS");

    res.json({ 
      message: "OTP sent successfully", 
      dev_note: methods.length > 0 ? `Sent via ${methods.join(" & ")}` : "Check server logs for OTP" 
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to send OTP" });
  }
});

// Verify OTP and Login/Signup
app.post("/api/verify-otp", async (req, res) => {
  const { phone, otp, name, location, address } = req.body;

  if (!phone || !otp) {
    return res.status(400).json({ error: "Phone and OTP required" });
  }

  try {
    // Check if OTP exists and is valid (not expired)
    const otpRes = await pool.query(
      "SELECT * FROM otps WHERE phone = $1 AND otp = $2 AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1",
      [phone, otp]
    );

    if (otpRes.rows.length === 0) {
      return res.status(400).json({ error: "Invalid or expired OTP" });
    }

    // OTP Valid - Proceed to Login/Signup logic
    // Delete used OTP
    await pool.query("DELETE FROM otps WHERE id = $1", [otpRes.rows[0].id]);

    // Prepare location data
    const lat = location?.latitude ? String(location.latitude) : null;
    const lon = location?.longitude ? String(location.longitude) : null;
    const city = address?.city || null;
    const state = address?.state || null;
    const country = address?.country || null;

    // Check user
    const existing = await pool.query(
      "SELECT * FROM users WHERE phone=$1",
      [phone]
    );

    if (existing.rows.length > 0) {
      // Update location for existing user
      if (lat || lon || city || state || country) {
         await pool.query(
           "UPDATE users SET latitude = COALESCE($1, latitude), longitude = COALESCE($2, longitude), city = COALESCE($3, city), state = COALESCE($4, state), country = COALESCE($5, country) WHERE phone = $6",
           [lat, lon, city, state, country, phone]
         );
      }
      
      // Fetch updated user
      const updatedUser = await pool.query("SELECT * FROM users WHERE phone=$1", [phone]);
      
      return res.json({
        message: "Login successful",
        user: updatedUser.rows[0],
        isNew: false,
      });
    }

    // Create user if not exists
    // Name is optional here if existing, but required for new.
    // If name not provided for new user, we might retain 'User' or error.
    const userName = name || "User"; 

    const created = await pool.query(
      "INSERT INTO users(name, phone, latitude, longitude, city, state, country) VALUES($1, $2, $3, $4, $5, $6, $7) RETURNING *",
      [userName, phone, lat, lon, city, state, country]
    );

    return res.status(201).json({
      message: "User created",
      user: created.rows[0],
      isNew: true,
    });

  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Verification failed" });
  }
});

// Legacy/Direct Login (Optional: keep for dev bypass if needed, or remove)
app.post("/api/login", async (req, res) => {
  const { name, phone, location, address } = req.body;
  // ... (keeping existing logic for backward compatibility if needed, or can be removed)
  // For this task, we can keep it as a fallback or just use it internally.
  // Actually, let's leave it as is, but the frontend will use verify-otp now.
  if (!name || !phone) {
    return res.status(400).json({ error: "Name and phone required" });
  }

  try {
    // Prepare location data
    const lat = location?.latitude ? String(location.latitude) : null;
    const lon = location?.longitude ? String(location.longitude) : null;
    const city = address?.city || null;
    const state = address?.state || null;
    const country = address?.country || null;

    const existing = await pool.query(
      "SELECT * FROM users WHERE phone=$1",
      [phone]
    );

    if (existing.rows.length > 0) {
      // Update location
      if (lat || lon || city || state || country) {
         await pool.query(
           "UPDATE users SET latitude = COALESCE($1, latitude), longitude = COALESCE($2, longitude), city = COALESCE($3, city), state = COALESCE($4, state), country = COALESCE($5, country) WHERE phone = $6",
           [lat, lon, city, state, country, phone]
         );
      }
      const updatedUser = await pool.query("SELECT * FROM users WHERE phone=$1", [phone]);
      
      return res.json({
        message: "Login successful",
        user: updatedUser.rows[0],
        isNew: false,
      });
    }

    const created = await pool.query(
      "INSERT INTO users(name, phone, latitude, longitude, city, state, country) VALUES($1, $2, $3, $4, $5, $6, $7) RETURNING *",
      [name, phone, lat, lon, city, state, country]
    );

    return res.status(201).json({
      message: "User created",
      user: created.rows[0],
      isNew: true,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "DB error" });
  }
});

// ================= PRODUCT ANALYSIS (supports MANY images) =================

app.post("/api/analyze-product", async (req, res) => {
  try {
    if (!COHERE_API_KEY) {
      return res.status(500).json({ error: "COHERE_API_KEY missing" });
    }

    const { imageDataUrl, imageDataUrls, location, address, extraInfo } = req.body || {};

    let urls = [];
    if (Array.isArray(imageDataUrls)) {
      urls = imageDataUrls.filter((u) => typeof u === "string" && u.startsWith("data:image"));
    } else if (typeof imageDataUrl === "string") {
      urls = [imageDataUrl];
    }

    if (urls.length === 0) {
      return res.status(400).json({ error: "At least one imageDataUrl is required" });
    }

    let locationContext = "";
    if (address) {
      locationContext = `The user is currently in ${address.city}, ${address.state}, ${address.country}. Please consider local availability and pricing if applicable.`;
    } else if (location) {
      locationContext = `The user is currently at latitude ${location.latitude}, longitude ${location.longitude}. Please consider local availability and pricing if applicable.`;
    }

    let extraContext = "";
    if (extraInfo && extraInfo.trim()) {
      extraContext = `USER PROVIDED EXTRA INFO: ${extraInfo}. Please prioritize this information in your analysis.`;
    }

const prompt = `
You are an expert product analyst specializing in the Indian market. Your primary goal is to provide comparisons for the Indian user.

CRITICAL: ALL PRICES MUST BE IN INDIAN RUPEES (₹).
- If a product is from a global brand, you MUST convert the price from USD/EUR to INR (approx 1 USD = 85 INR).
- NEVER use the character '$' or the text 'USD'.
- EVERY price field in your JSON MUST start with the symbol '₹'.

HARD RULES (must follow):
1. All provided images represent the SAME product.
2. Identify the product from the image using real-world product knowledge.
3. Select BETWEEN 10 AND 20 products: include the identified product from the image PLUS at least 9 (up to 19) of the current TOP-TIER global and local brands as competitors. The total list must be at least 10 products.
4. SELECTION CRITERIA:
    - Best Choice: This is the technically superior product. Select it based ONLY on feature quality, advanced specifications, build durability, and overall performance benchmarks. Price should NOT be a factor for "Best Choice"—choose the absolute highest-quality option in the list.
    - Best Price: This is the "Best Value" option. Select it based on the highest feature-to-price ratio—the most quality for the fewest Rupees.
5. Output MUST be valid JSON only. NO markdown code blocks. NO introductory text.
6. Use real product names only.
7. Incorporate real user reviews and sentiment for each product.
8. If any rule is violated, regenerate the response.
${locationContext ? `9. ${locationContext}` : ""}
10. DYNAMIC HEADERS: You MUST determine the comparison headers based on the specific product category. Here are examples for 20 common categories:
    - Phones/Tablets: ["Battery", "Processor", "Camera", "Display Tech", "Pros", "Cons", "Rating"]
    - Ice Cream/Desserts: ["Ingredients", "Net Weight", "Flavour", "Texture", "Pros", "Cons", "Rating"]
    - Clothing/Apparel: ["Material", "Fit", "Wash Care", "Stitching Quality", "Pros", "Cons", "Rating"]
    - Laptops/PCs: ["Processor", "RAM/Storage", "Battery Life", "Portability", "Pros", "Cons", "Rating"]
    - Skincare: ["Key Ingredients", "Skin Type", "Ph Level", "Texture", "Pros", "Cons", "Rating"]
    - Packaged Snacks: ["Nutrition (Cal/Prot)", "Main Ingredients", "Salt/Sugar Content", "Shelf Life", "Pros", "Cons", "Rating"]
    - Footwear: ["Sole Material", "Cushioning", "Breathability", "Arch Support", "Pros", "Cons", "Rating"]
    - Small Appliances: ["Power (Watts)", "Capacity", "Number of Modes", "Safety Features", "Pros", "Cons", "Rating"]
    - Watches/Smartwatches: ["Movement/OS", "Water Resistance", "Case Material", "Strap Type", "Pros", "Cons", "Rating"]
    - Beverages: ["Caffeine/Sugar", "Main Extract", "Added Vitamins", "Carbonation", "Pros", "Cons", "Rating"]
    - Cosmetics/Makeup: ["Finish Type", "Longevity", "Pigmentation", "Allergens", "Pros", "Cons", "Rating"]
    - Headphones/Audio: ["Driver Size", "Battery/ANC", "Connectivity", "Weight", "Pros", "Cons", "Rating"]
    - Home Furniture: ["Material", "Dimensions", "Assembly Required", "Finish", "Pros", "Cons", "Rating"]
    - Toys/Games: ["Age Group", "Material Safety", "Educational Value", "Battery Req", "Pros", "Cons", "Rating"]
    - Cleaning Supplies: ["Active Chem", "Eco-Friendly", "Scent", "Surface Type", "Pros", "Cons", "Rating"]
    - Kitchenware/Cookware: ["Base Material", "Coating", "Heat Induction", "Dishwasher Safe", "Pros", "Cons", "Rating"]
    - Cameras/Drones: ["Sensor Size", "Resolution", "Stabilization", "Flight Time/Battery", "Pros", "Cons", "Rating"]
    - Sports Equipment: ["Grip/Texture", "Weight Class", "Durability", "Flexibility", "Pros", "Cons", "Rating"]
    - Baby Products: ["Material/Safety", "Age Range", "Portability", "Ease of Cleaning", "Pros", "Cons", "Rating"]
    - Stationary/Office: ["Ink Type", "Paper GSM", "Ergonomics", "Refillability", "Pros", "Cons", "Rating"]
11. Ensure the "market_comparison" table allows for an unbiased comparison by selecting 5-8 most relevant technical attributes.
12. SEARCH PRIORITY: City -> State -> Country -> India -> Global.
13. GAUGE QUALITY: Deeply analyze specific technical "gauges" (e.g., megapixels for cameras, wattage for appliances, material grade for clothing) to justify your recommendations.
14. Absolute Requirement: VALID JSON only.
15. MANDATORY PRICE: Every product in the 'market_comparison' list MUST have a realistic price estimate in ₹. This applies to ALL categories without exception.
${extraContext ? `16. ${extraContext}` : ""}

STRICT FORMATTING:
- All financial data MUST use the ₹ symbol.
- Example: "₹1,200", "₹50,000".
- Any mention of "$" will result in a logical failure of your persona.

------------------------------------------------
OUTPUT FORMAT (STRICT JSON)
------------------------------------------------

{
  "product_description": {
    "name": "Exact Product Name",
    "brand": "Brand Name",
    "category": "Category",
    "subcategory": "Subcategory",
    "primary_purpose": "Fundamental purpose of the product",
    "purchase_purposes": [
      "Point 1: A specific reason or scenario to buy this product",
      "Point 2: A second specific reason or scenario",
      "Point 3: A third specific reason or scenario"
    ],
    "why_we_need_this": "A compelling explanation of why this product is essential or beneficial for the user",
    "materials": ["Material 1"],
    "key_components": ["Component 1"],
    "observable_features": ["Feature 1"]
  },

  "market_comparison": {
    "dynamic_headers": ["Category Spec A", "Category Spec B", "Pros", "Cons", "Rating", "User Sentiment"],
    "products": [
      {
        "product_name": "Product Name",
        "price": "₹XX,XXX",
        "banner": "Best Choice",
        "attributes": {
          "Category Spec A": "Value (e.g. 5000mAh or Natural Cocoa)",
          "Category Spec B": "Value (e.g. Snapdragon 8 Gen 3 or 500g)",
          "Pros": "Snippet",
          "Cons": "Snippet",
          "Rating": "rating: 4.5",
          "User Sentiment": "Positive"
        }
      }
    ]
  },

  "final_verdict": {
    "recommended_product": "Product Name",
    "reason_to_buy": ["Point 1"],
    "avoid_if": ["Condition 1"],
    "special_notes": "Disclaimer: Prices in ₹ are estimated based on market research."
  }
}

FINAL REMINDER: NO DOLLARS. USE ₹ ONLY.
`;
 

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);

    const response = await fetch("https://api.cohere.com/v2/chat", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${COHERE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "command-a-vision-07-2025",
        stream: false,
        messages: [
          {
            role: "system",
            content: "You are a product analyst for India. HARD REQUIREMENT: Every price must be in Indian Rupees using the symbol ₹. You are FORBIDDEN from using the $ symbol. Convert all global prices to ₹ at an 85:1 ratio.",
          },
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              ...urls.map((u) => ({
                type: "image_url",
                image_url: {
                  url: u,
                  detail: "auto",
                },
              })),
            ],
          },
        ],
      }),
      signal: controller.signal,
    }).finally(() => clearTimeout(timeout));

    const data = await response.json();

    if (!response.ok) {
      return res.status(502).json({
        error: "Cohere failed",
        details: data,
      });
    }

    const text =
      data?.message?.content?.find((c) => c.type === "text")?.text;

    if (!text) {
      return res.status(500).json({ error: "Unexpected Cohere response" });
    }

    res.json({
      result: text,
      note: "AI-generated comparison. All prices are estimated in Indian Rupees (₹).",
    });
  } catch (err) {
    console.error("Analyze error:", err);
    res.status(500).json({ error: "Analysis failed" });
  }
});

// ================= SAVE SCAN =================

app.post("/api/save-scan", async (req, res) => {
  const { name, phone, productName, query, category, city, state, country, analysisResult } = req.body;

  if (!phone) {
    return res.status(400).json({ error: "User phone is required" });
  }

  try {
    // Get count for this user to create sequence 1. 2. 3.
    const countRes = await pool.query(
      "SELECT COUNT(*) FROM product_scans WHERE user_phone = $1",
      [phone]
    );
    const scanCount = parseInt(countRes.rows[0].count) + 1;
    const sequentialName = `${scanCount}. ${productName || "Product"}`;

    await pool.query(
      "INSERT INTO product_scans (user_name, user_phone, product_name, query, category, city, state, country) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
      [name, phone, sequentialName, query, category, city, state, country]
    );
    res.json({ success: true, message: "Scan saved successfully", orderNumber: scanCount });
  } catch (e) {
    console.error("Save scan error:", e);
    res.status(500).json({ error: "Failed to save scan" });
  }
});

// ================= START SERVER =================

const PORT = 3000;
const HOST = '0.0.0.0'; // Listen on all interfaces so phones on LAN can connect
app.listen(PORT, HOST, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`   (Also reachable on your LAN at http://<your-pc-ip>:${PORT})`);
});
