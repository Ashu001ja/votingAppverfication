require("dotenv").config();

const express = require("express");
const nodemailer = require("nodemailer");
const bodyParser = require("body-parser");

const connectDB = require("./db/db");
const OTP = require("./model/otpModel");

const app = express();
app.use(express.json());
const PORT = process.env.PORT || 3000;





app.use(bodyParser.json());



const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 587,
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
    connectionTimeout: 10000, // add this
  });


app.post("/send-otp", async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ msg: "Email required" });
    }

  
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

 
    await OTP.findOneAndDelete({ email });

   
    await OTP.create({
      email,
      otp,
      expiresAt,
    });

    const mailOptions = {
      from: process.env.EMAIL_USER,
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
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
            
            * {
                margin: 0;
                padding: 0;
                box-sizing: border-box;
            }
            
            body {
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                line-height: 1.6;
                color: #333;
                background-color: #f8fafc;
                padding: 20px;
            }
            
            .email-container {
                max-width: 600px;
                margin: 0 auto;
                background: white;
                border-radius: 16px;
                overflow: hidden;
                box-shadow: 0 10px 25px rgba(0, 0, 0, 0.05);
                border: 1px solid #e2e8f0;
            }
            
            .email-header {
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                padding: 40px 30px;
                text-align: center;
                color: white;
            }
            
            .logo {
                font-size: 28px;
                font-weight: 700;
                margin-bottom: 10px;
                display: inline-block;
            }
            
            .email-header h1 {
                font-size: 28px;
                font-weight: 600;
                margin: 0;
                letter-spacing: -0.5px;
            }
            
            .email-header p {
                opacity: 0.9;
                margin-top: 8px;
                font-weight: 300;
            }
            
            .email-content {
                padding: 40px 30px;
            }
            
            .otp-container {
                text-align: center;
                margin: 30px 0;
            }
            
            .otp-code {
                display: inline-block;
                background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
                color: white;
                font-size: 42px;
                font-weight: 700;
                padding: 20px 40px;
                border-radius: 12px;
                letter-spacing: 8px;
                margin: 20px 0;
                box-shadow: 0 8px 20px rgba(245, 87, 108, 0.2);
                font-family: 'Courier New', monospace;
            }
            
            .instructions {
                background: #f8fafc;
                padding: 25px;
                border-radius: 12px;
                margin: 30px 0;
                border-left: 4px solid #667eea;
            }
            
            .instructions h3 {
                color: #2d3748;
                margin-bottom: 15px;
                font-size: 18px;
            }
            
            .instructions ul {
                list-style-position: inside;
                color: #4a5568;
            }
            
            .instructions li {
                margin-bottom: 8px;
            }
            
            .validity {
                text-align: center;
                padding: 20px;
                background: #fff7ed;
                border-radius: 12px;
                margin: 25px 0;
                border: 1px solid #fed7aa;
            }
            
            .validity-icon {
                font-size: 24px;
                margin-bottom: 10px;
                color: #f97316;
            }
            
            .footer {
                text-align: center;
                padding: 30px;
                color: #718096;
                font-size: 14px;
                border-top: 1px solid #e2e8f0;
                background: #f8fafc;
            }
            
            .social-links {
                margin-top: 20px;
            }
            
            .social-icon {
                display: inline-block;
                margin: 0 10px;
                color: #667eea;
                text-decoration: none;
                font-weight: 500;
            }
            
            /* Responsive Design */
            @media (max-width: 620px) {
                .email-container {
                    border-radius: 12px;
                    margin: 10px;
                }
                
                .email-header {
                    padding: 30px 20px;
                }
                
                .email-header h1 {
                    font-size: 24px;
                }
                
                .email-content {
                    padding: 30px 20px;
                }
                
                .otp-code {
                    font-size: 32px;
                    padding: 15px 25px;
                    letter-spacing: 6px;
                }
            }
            
            @media (max-width: 480px) {
                .otp-code {
                    font-size: 28px;
                    padding: 12px 20px;
                    letter-spacing: 4px;
                }
                
                .email-header h1 {
                    font-size: 22px;
                }
            }
        </style>
    </head>
    <body>
        <div class="email-container">
            <div class="email-header">
                <div class="logo">🔐</div>
                <h1>Verify Your Email Address</h1>
                <p>Complete your registration with the OTP below</p>
            </div>
            
            <div class="email-content">
                <p>Hello,</p>
                <p>Thank you for signing up! To complete your registration, please use the following One-Time Password (OTP) to verify your email address:</p>
                
                <div class="otp-container">
                    <div class="otp-code">${otp}</div>
                </div>
                
                <div class="validity">
                    <div class="validity-icon">⏳</div>
                    <p><strong>This OTP is valid for 5 minutes</strong><br>
                    Please use it before it expires for security reasons.</p>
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
                
                <p style="color: #718096; margin-top: 25px; font-size: 14px;">
                    <em>If you didn't request this email, please ignore it or contact our support team.</em>
                </p>
            </div>
            
        </div>
    </body>
    </html> 
      `,
    };

    await transporter.sendMail(mailOptions);

    res.json({ msg: "OTP sent to email" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});


app.post("/verify-otp", async (req, res) => {
  try { 
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ msg: "Email and OTP required" });
    }

    const record = await OTP.findOne({ email });

    if (!record) {
      return res.status(200).json({success:false, msg: "Invalid OTP" });
    }

 
    if (record.expiresAt < new Date()) {
      await OTP.deleteOne({ email });

      return res.status(200).json({success:false, msg: "OTP expired" });
    }

   
    if (record.otp !== otp) { 
      return res.status(200).json({success:false, msg: "Invalid OTP" });
    }

    await OTP.deleteOne({ email });

    res.json({success:true, msg: "Email verified successfully" });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

 
  app.listen(PORT, async() => {
    await connectDB();
    console.log(`Server is running on port ${PORT}`);
  })