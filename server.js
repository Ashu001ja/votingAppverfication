require("dotenv").config();

const express = require("express");
const nodemailer = require("nodemailer");
const crypto = require("crypto");
const cors = require("cors");

const connectDB = require("./db/db");
const OTP = require("./model/otpModel");

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json()); // removed duplicate bodyParser.json()

// ─── Simple in-memory rate limiter (per email, per IP) ────────────────────────
const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX = 3;               // max 3 OTP requests per minute

function isRateLimited(key) {
  const now = Date.now();
  const entry = rateLimitMap.get(key) || { count: 0, startTime: now };

  if (now - entry.startTime > RATE_LIMIT_WINDOW_MS) {
    // Window expired — reset
    rateLimitMap.set(key, { count: 1, startTime: now });
    return false;
  }

  if (entry.count >= RATE_LIMIT_MAX) return true;

  entry.count++;
  rateLimitMap.set(key, entry);
  return false;
}

// ─── Email validation helper ──────────────────────────────────────────────────
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ─── Hash OTP before storing ──────────────────────────────────────────────────
function hashOTP(otp) {
  return crypto.createHash("sha256").update(otp).digest("hex");
}

// ─── Nodemailer transporter ───────────────────────────────────────────────────
const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
  connectionTimeout: 10000,
});

// ─── POST /send-otp ───────────────────────────────────────────────────────────
app.post("/send-otp", async (req, res) => {
  try {
    const { email } = req.body;

    // Input validation
    if (!email) {
      return res.status(400).json({ msg: "Email is required" });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ msg: "Invalid email format" });
    }

    // Rate limiting (by email)
    if (isRateLimited(email)) {
      return res
        .status(429)
        .json({ msg: "Too many requests. Please wait a minute and try again." });
    }

    // Generate and hash OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const hashedOTP = hashOTP(otp);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    // Upsert OTP record
    await OTP.findOneAndDelete({ email });
    await OTP.create({ email, otp: hashedOTP, expiresAt });

    // Send email
    const mailOptions = {
      from: `"Verify Email" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Verify Your Email - Your OTP Code",
      html: `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Email Verification</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            line-height: 1.6; color: #333; background-color: #f8fafc; padding: 20px;
        }
        .email-container {
            max-width: 600px; margin: 0 auto; background: white;
            border-radius: 16px; overflow: hidden;
            box-shadow: 0 10px 25px rgba(0,0,0,0.05); border: 1px solid #e2e8f0;
        }
        .email-header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            padding: 40px 30px; text-align: center; color: white;
        }
        .email-header h1 { font-size: 26px; font-weight: 600; }
        .email-header p { opacity: 0.9; margin-top: 8px; }
        .email-content { padding: 40px 30px; }
        .otp-container { text-align: center; margin: 30px 0; }
        .otp-code {
            display: inline-block;
            background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
            color: white; font-size: 42px; font-weight: 700;
            padding: 20px 40px; border-radius: 12px; letter-spacing: 8px;
            margin: 20px 0; box-shadow: 0 8px 20px rgba(245,87,108,0.2);
            font-family: 'Courier New', monospace;
        }
        .validity {
            text-align: center; padding: 20px; background: #fff7ed;
            border-radius: 12px; margin: 25px 0; border: 1px solid #fed7aa;
        }
        .instructions {
            background: #f8fafc; padding: 25px; border-radius: 12px;
            margin: 30px 0; border-left: 4px solid #667eea;
        }
        .instructions h3 { color: #2d3748; margin-bottom: 15px; }
        .instructions ul { list-style-position: inside; color: #4a5568; }
        .instructions li { margin-bottom: 8px; }
        .footer {
            text-align: center; padding: 30px; color: #718096;
            font-size: 14px; border-top: 1px solid #e2e8f0; background: #f8fafc;
        }
        @media (max-width: 480px) {
            .otp-code { font-size: 28px; padding: 12px 20px; letter-spacing: 4px; }
            .email-header h1 { font-size: 22px; }
            .email-content { padding: 25px 16px; }
        }
    </style>
</head>
<body>
    <div class="email-container">
        <div class="email-header">
            <div style="font-size:28px; margin-bottom:10px;">🔐</div>
            <h1>Verify Your Email Address</h1>
            <p>Complete your registration with the OTP below</p>
        </div>
        <div class="email-content">
            <p>Hello,</p>
            <p style="margin-top:12px;">
                Thank you for signing up! Use the OTP below to verify your email address:
            </p>
            <div class="otp-container">
                <div class="otp-code">${otp}</div>
            </div>
            <div class="validity">
                <div style="font-size:24px; margin-bottom:10px;">⏳</div>
                <p><strong>This OTP is valid for 5 minutes.</strong><br>
                Please use it before it expires.</p>
            </div>
            <div class="instructions">
                <h3>How to use this OTP:</h3>
                <ul>
                    <li>Copy the 6-digit code above</li>
                    <li>Return to the verification page</li>
                    <li>Paste or enter the code in the OTP field</li>
                    <li>Click "Verify Email" to complete</li>
                </ul>
            </div>
            <p style="color:#718096; margin-top:25px; font-size:14px;">
                <em>If you didn't request this, please ignore this email.</em>
            </p>
        </div>
        <div class="footer">
            &copy; ${new Date().getFullYear()} Your App. All rights reserved.
        </div>
    </div>
</body>
</html>`,
    };

    await transporter.sendMail(mailOptions);
    res.json({ msg: "OTP sent to email" });
  } catch (err) {
    console.error("[send-otp error]", err);
    res.status(500).json({ error: "Server error" });
  }
});

// ─── POST /verify-otp ─────────────────────────────────────────────────────────
app.post("/verify-otp", async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ msg: "Email and OTP are required" });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ msg: "Invalid email format" });
    }

    const record = await OTP.findOne({ email });

    if (!record) {
      return res.status(200).json({ success: false, msg: "Invalid OTP" });
    }

    // Check expiry
    if (record.expiresAt < new Date()) {
      await OTP.deleteOne({ email });
      return res.status(200).json({ success: false, msg: "OTP expired" });
    }

    // Compare hashed OTP
    if (record.otp !== hashOTP(otp)) {
      return res.status(200).json({ success: false, msg: "Invalid OTP" });
    }

    await OTP.deleteOne({ email });
    res.json({ success: true, msg: "Email verified successfully" });
  } catch (err) {
    console.error("[verify-otp error]", err); // was missing before
    res.status(500).json({ error: "Server error" });
  }
});

// ─── Start server AFTER DB connects ──────────────────────────────────────────
async function start() {
  try {
    await connectDB(); // connect first, then listen
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (err) {
    console.error("Failed to connect to DB:", err);
    process.exit(1);
  }
}

start();