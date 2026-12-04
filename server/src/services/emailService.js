import nodemailer from 'nodemailer';

let transporter = null;

// Lazy initialization of SMTP transporter (local development fallback only)
const getTransporter = () => {
  if (!transporter) {
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASS;

    if (!user || !pass) {
      console.warn('[EMAIL WARNING] EMAIL_USER or EMAIL_PASS not configured. OTP will be printed to console.');
      return null;
    }

    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user, pass },
    });
  }
  return transporter;
};

/**
 * Sends transactional email via HTTPS REST API (Resend or Brevo) on port 443
 * so Render free tier (which blocks SMTP ports 25/465/587) succeeds cleanly.
 * Falls back to nodemailer only when NODE_ENV !== 'production'.
 */
async function deliverEmail({ fromName, to, subject, html, label }) {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const brevoKey = process.env.BREVO_API_KEY?.trim();

  if (resendKey || brevoKey) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);

    try {
      if (resendKey) {
        const fromEmail = process.env.EMAIL_FROM?.trim() || 'onboarding@resend.dev';
        const fromHeader = fromEmail.includes('<') ? fromEmail : `${fromName} <${fromEmail}>`;

        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromHeader,
            to: [to],
            subject,
            html,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          throw new Error(`Resend HTTP ${res.status}: ${errText}`);
        }
        const data = await res.json().catch(() => ({}));
        console.log(`[EMAIL OK - RESEND] ${label} sent to ${to} (id: ${data.id || 'ok'})`);
        return true;
      }

      if (brevoKey) {
        const senderEmail = process.env.EMAIL_FROM?.trim() || 'no-reply@cineverseapp.cv';
        const res = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'api-key': brevoKey,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            sender: { name: fromName, email: senderEmail },
            to: [{ email: to }],
            subject,
            htmlContent: html,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          throw new Error(`Brevo HTTP ${res.status}: ${errText}`);
        }
        const data = await res.json().catch(() => ({}));
        console.log(`[EMAIL OK - BREVO] ${label} sent to ${to} (id: ${data.messageId || 'ok'})`);
        return true;
      }
    } catch (err) {
      console.error(`[EMAIL ERROR] HTTPS delivery failed for ${label}:`, err.message);
      return true;
    } finally {
      clearTimeout(timer);
    }
  }

  // Render production safety: never attempt blocked SMTP ports if no HTTPS email key is configured
  if (process.env.NODE_ENV === 'production') {
    console.warn(
      `[EMAIL WARNING] Production mode without RESEND_API_KEY or BREVO_API_KEY. Skipping ${label} delivery to ${to} (SMTP ports blocked on Render free tier).`
    );
    return true;
  }

  // Local development SMTP fallback
  const t = getTransporter();
  if (!t) return true;

  try {
    const info = await t.sendMail({
      from: `"${fromName}" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html,
    });
    console.log(`[EMAIL OK - SMTP] ${label} sent to ${to} (messageId: ${info.messageId})`);
    return true;
  } catch (error) {
    console.error(`[EMAIL ERROR] Failed to send ${label} via SMTP:`, error.message);
    return true;
  }
}

// ── 1. Creative Cinema-Themed Signup OTP Email ─────────────────
export const sendOtpEmail = async (toEmail, otp, userName) => {
  if (process.env.NODE_ENV !== 'production') {
    console.log(`\n======================================================`);
    console.log(`[CINEVERSE AUTH] OTP FOR ${toEmail}: >>> ${otp} <<<`);
    console.log(`======================================================\n`);
  }

  const html = `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Cineverse Premiere Pass</title>
        </head>
        <body style="margin: 0; padding: 0; background-color: #07070A; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #FFFFFF; -webkit-font-smoothing: antialiased;">
          <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #07070A; padding: 40px 16px;">
            <tr>
              <td align="center">
                <!-- Main Container -->
                <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 540px; background: #0F0E17; border-radius: 20px; border: 1px solid #222032; box-shadow: 0 20px 40px rgba(0,0,0,0.8); overflow: hidden;">
                  
                  <!-- Top Banner / Cinema Neon Header -->
                  <tr>
                    <td style="background: linear-gradient(135deg, #1A1230 0%, #2A153A 50%, #151025 100%); padding: 36px 30px 24px; text-align: center; border-bottom: 1px solid #282042;">
                      <div style="display: inline-block; padding: 6px 14px; background: rgba(255, 107, 44, 0.15); border: 1px solid rgba(255, 107, 44, 0.4); border-radius: 20px; font-size: 11px; font-weight: 700; color: #FF6B2C; letter-spacing: 1.5px; text-transform: uppercase; margin-bottom: 14px;">
                        🎬 Official Premiere Invitation
                      </div>
                      <div style="font-size: 30px; font-weight: 900; letter-spacing: 4px; color: #FFFFFF; margin: 0;">
                        CINEVERSE
                      </div>
                      <div style="font-size: 13px; color: #A78BFA; font-weight: 600; letter-spacing: 1px; margin-top: 6px;">
                        DISCOVER · RATE · CONNECT
                      </div>
                    </td>
                  </tr>

                  <!-- Card Body -->
                  <tr>
                    <td style="padding: 32px 36px 28px;">
                      <h2 style="font-size: 22px; font-weight: 800; color: #FFFFFF; margin: 0 0 12px; line-height: 1.3;">
                        Lights, Camera, Action! 🎥
                      </h2>
                      <p style="font-size: 15px; color: #A0A0B5; line-height: 1.6; margin: 0 0 24px;">
                        Hi <strong style="color: #FFFFFF;">${userName || 'Movie Buff'}</strong>, welcome to Cineverse! You are just one scene away from exploring thousands of movies, curating your personal watchlist, and connecting with movie lovers worldwide.
                      </p>

                      <!-- Cinema Ticket Stub / OTP Box -->
                      <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background: #151322; border: 2px dashed #3D3558; border-radius: 14px; padding: 24px; text-align: center; margin: 24px 0;">
                        <tr>
                          <td>
                            <div style="font-size: 11px; font-weight: 800; color: #8B5CF6; letter-spacing: 2px; text-transform: uppercase; margin-bottom: 10px;">
                              🎟️ YOUR 6-DIGIT PREMIERE PASSCODE
                            </div>
                            <div style="font-size: 40px; font-weight: 900; letter-spacing: 12px; color: #FF6B2C; font-family: 'Courier New', Courier, monospace; margin: 8px 0; text-shadow: 0 0 15px rgba(255, 107, 44, 0.4);">
                              ${otp}
                            </div>
                            <div style="font-size: 12px; color: #787590; margin-top: 10px; font-weight: 500;">
                              Valid for <strong style="color: #A0A0B5;">10 minutes</strong> · Single-use only
                            </div>
                          </td>
                        </tr>
                      </table>

                      <p style="font-size: 13px; color: #787590; line-height: 1.6; margin: 20px 0 0; text-align: center;">
                        Enter this code in the Cineverse app to activate your account. If you did not request this, you can safely ignore this email.
                      </p>
                    </td>
                  </tr>

                  <!-- Cinema Perks Checklist -->
                  <tr>
                    <td style="padding: 0 36px 28px;">
                      <div style="background: rgba(255, 255, 255, 0.02); border: 1px solid rgba(255, 255, 255, 0.05); border-radius: 12px; padding: 16px 20px;">
                        <div style="font-size: 12px; font-weight: 700; color: #A78BFA; letter-spacing: 0.5px; margin-bottom: 8px;">
                          WHAT'S WAITING FOR YOU IN CINEVERSE:
                        </div>
                        <div style="font-size: 13px; color: #A0A0B5; line-height: 1.7;">
                          🍿 Discover Bollywood, Hollywood & Regional Indian Cinema<br>
                          ⭐ Rate & write spoiler-free verdicts with friends<br>
                          📅 Track upcoming theatrical & OTT releases in real time
                        </div>
                      </div>
                    </td>
                  </tr>

                  <!-- Footer -->
                  <tr>
                    <td style="background: #0B0A12; padding: 24px 30px; text-align: center; border-top: 1px solid #1E1A2E;">
                      <div style="font-size: 13px; font-style: italic; color: #8F8CA8; margin-bottom: 12px;">
                        "Every great story begins with a ticket. See you in the theater!"
                      </div>
                      <div style="font-size: 11px; color: #55526C; letter-spacing: 0.5px;">
                        © ${new Date().getFullYear()} Cineverse Entertainment Platform. All rights reserved.
                      </div>
                    </td>
                  </tr>

                </table>
              </td>
            </tr>
          </table>
        </body>
      </html>
    `;

  return deliverEmail({
    fromName: 'Cineverse',
    to: toEmail,
    subject: `🍿 ${otp} is your Cineverse Premiere Pass`,
    html,
    label: 'Signup OTP',
  });
};

// ── 2. Creative Cinema-Themed Password Reset Email ─────────────
export const sendPasswordResetEmail = async (toEmail, otp, userName) => {
  if (process.env.NODE_ENV !== 'production') {
    console.log(`\n======================================================`);
    console.log(`[CINEVERSE RESET PASSWORD] OTP FOR ${toEmail}: >>> ${otp} <<<`);
    console.log(`======================================================\n`);
  }

  const html = `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Cineverse Password Reset</title>
        </head>
        <body style="margin: 0; padding: 0; background-color: #07070A; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #FFFFFF; -webkit-font-smoothing: antialiased;">
          <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #07070A; padding: 40px 16px;">
            <tr>
              <td align="center">
                <!-- Main Container -->
                <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 540px; background: #0F0E17; border-radius: 20px; border: 1px solid #222032; box-shadow: 0 20px 40px rgba(0,0,0,0.8); overflow: hidden;">
                  
                  <!-- Top Banner / Security Clapperboard -->
                  <tr>
                    <td style="background: linear-gradient(135deg, #2A101D 0%, #1A0D15 100%); padding: 36px 30px 24px; text-align: center; border-bottom: 1px solid #381527;">
                      <div style="display: inline-block; padding: 6px 14px; background: rgba(233, 53, 193, 0.15); border: 1px solid rgba(233, 53, 193, 0.4); border-radius: 20px; font-size: 11px; font-weight: 700; color: #E935C1; letter-spacing: 1.5px; text-transform: uppercase; margin-bottom: 14px;">
                        🔒 Director's Security Cut
                      </div>
                      <div style="font-size: 30px; font-weight: 900; letter-spacing: 4px; color: #FFFFFF; margin: 0;">
                        CINEVERSE
                      </div>
                      <div style="font-size: 13px; color: #EC4899; font-weight: 600; letter-spacing: 1px; margin-top: 6px;">
                        ACCOUNT SECURITY & ACCESS
                      </div>
                    </td>
                  </tr>

                  <!-- Card Body -->
                  <tr>
                    <td style="padding: 32px 36px 28px;">
                      <h2 style="font-size: 22px; font-weight: 800; color: #FFFFFF; margin: 0 0 12px; line-height: 1.3;">
                        Reset Your Password Cue 🎬
                      </h2>
                      <p style="font-size: 15px; color: #A0A0B5; line-height: 1.6; margin: 0 0 24px;">
                        Hi <strong style="color: #FFFFFF;">${userName || 'Movie Buff'}</strong>, we received a cue to reset the password for your Cineverse account. Use your unique 6-digit access code below to complete the reset:
                      </p>

                      <!-- Golden Access Ticket / OTP Box -->
                      <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background: #171016; border: 2px dashed #591F38; border-radius: 14px; padding: 24px; text-align: center; margin: 24px 0;">
                        <tr>
                          <td>
                            <div style="font-size: 11px; font-weight: 800; color: #E935C1; letter-spacing: 2px; text-transform: uppercase; margin-bottom: 10px;">
                              🎟️ YOUR 6-DIGIT RESET CODE
                            </div>
                            <div style="font-size: 40px; font-weight: 900; letter-spacing: 12px; color: #EC4899; font-family: 'Courier New', Courier, monospace; margin: 8px 0; text-shadow: 0 0 15px rgba(233, 53, 193, 0.4);">
                              ${otp}
                            </div>
                            <div style="font-size: 12px; color: #8F697C; margin-top: 10px; font-weight: 500;">
                              Valid for <strong style="color: #D1A3B8;">10 minutes</strong> · Single-use only
                            </div>
                          </td>
                        </tr>
                      </table>

                      <div style="background: rgba(239, 68, 68, 0.08); border-left: 3px solid #EF4444; border-radius: 4px; padding: 12px 16px; margin: 20px 0;">
                        <p style="font-size: 13px; color: #E5A4A4; line-height: 1.5; margin: 0;">
                          <strong>Security Notice:</strong> If you did not request this password reset, please disregard this email. Your current password remains secure and active.
                        </p>
                      </div>
                    </td>
                  </tr>

                  <!-- Footer -->
                  <tr>
                    <td style="background: #0B0A12; padding: 24px 30px; text-align: center; border-top: 1px solid #1E1A2E;">
                      <div style="font-size: 11px; color: #55526C; letter-spacing: 0.5px;">
                        © ${new Date().getFullYear()} Cineverse Entertainment Platform · Discover · Rate · Connect
                      </div>
                    </td>
                  </tr>

                </table>
              </td>
            </tr>
          </table>
        </body>
      </html>
    `;

  return deliverEmail({
    fromName: 'Cineverse Security',
    to: toEmail,
    subject: `🎬 ${otp} is your Cineverse Director's Access Code (Password Reset)`,
    html,
    label: 'Password Reset',
  });
};

// ── 3. Creative Cinema-Themed Welcome Email (First Login) ───────
export const sendWelcomeEmail = async (toEmail, userName) => {
  console.log(`\n======================================================`);
  console.log(`[CINEVERSE WELCOME] Sending First-Time Welcome Email to ${toEmail}`);
  console.log(`======================================================\n`);

  const html = `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Welcome to Cineverse</title>
        </head>
        <body style="margin: 0; padding: 0; background-color: #07070A; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #FFFFFF; -webkit-font-smoothing: antialiased;">
          <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #07070A; padding: 40px 16px;">
            <tr>
              <td align="center">
                <!-- Main Container -->
                <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 560px; background: #0F0E17; border-radius: 20px; border: 1px solid #222032; box-shadow: 0 20px 40px rgba(0,0,0,0.8); overflow: hidden;">
                  
                  <!-- Top Banner / Cinema Neon Header -->
                  <tr>
                    <td style="background: linear-gradient(135deg, #180D2A 0%, #2A153A 50%, #0F0A1F 100%); padding: 38px 30px 26px; text-align: center; border-bottom: 1px solid #282042;">
                      <div style="display: inline-block; padding: 6px 14px; background: rgba(167, 139, 250, 0.15); border: 1px solid rgba(167, 139, 250, 0.4); border-radius: 20px; font-size: 11px; font-weight: 700; color: #A78BFA; letter-spacing: 1.5px; text-transform: uppercase; margin-bottom: 14px;">
                        ⭐ VIP Cinema Pass Activated
                      </div>
                      <div style="font-size: 32px; font-weight: 900; letter-spacing: 4px; color: #FFFFFF; margin: 0;">
                        CINEVERSE
                      </div>
                      <div style="font-size: 13px; color: #E935C1; font-weight: 600; letter-spacing: 1.5px; margin-top: 6px;">
                        THE ULTIMATE MOVIE SOCIAL PLATFORM
                      </div>
                    </td>
                  </tr>

                  <!-- Welcome Hero Body -->
                  <tr>
                    <td style="padding: 34px 36px 20px;">
                      <h1 style="font-size: 24px; font-weight: 800; color: #FFFFFF; margin: 0 0 14px; line-height: 1.3; text-align: center;">
                        Welcome to the Big Screen, <span style="color: #FF6B2C;">${userName || 'Movie Buff'}</span>! 🎥
                      </h1>
                      <p style="font-size: 15px; color: #A0A0B5; line-height: 1.7; margin: 0 0 24px; text-align: center;">
                        Your Cineverse account is fully verified and your first sign-in is officially recorded. From blockbuster premieres to hidden indie masterpieces, you now have the front row seat to cinema.
                      </p>

                      <!-- Feature Showcase Cards -->
                      <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin: 20px 0;">
                        <tr>
                          <td style="padding: 14px 18px; background: #141221; border-radius: 12px; border: 1px solid #25203A; margin-bottom: 12px; display: block;">
                            <div style="font-size: 15px; font-weight: 700; color: #FFFFFF; margin-bottom: 4px;">
                              🍿 Build Your Dream Watchlist
                            </div>
                            <div style="font-size: 13px; color: #8F8CA8; line-height: 1.5;">
                              Save movies you want to watch across theaters and streaming platforms in one unified list.
                            </div>
                          </td>
                        </tr>
                        <tr><td style="height: 10px;"></td></tr>
                        <tr>
                          <td style="padding: 14px 18px; background: #141221; border-radius: 12px; border: 1px solid #25203A; margin-bottom: 12px; display: block;">
                            <div style="font-size: 15px; font-weight: 700; color: #FFFFFF; margin-bottom: 4px;">
                              ⭐ Rate & Review Spoiler-Free
                            </div>
                            <div style="font-size: 13px; color: #8F8CA8; line-height: 1.5;">
                              Drop your personal rating out of 10 and write authentic reviews for the community.
                            </div>
                          </td>
                        </tr>
                        <tr><td style="height: 10px;"></td></tr>
                        <tr>
                          <td style="padding: 14px 18px; background: #141221; border-radius: 12px; border: 1px solid #25203A; display: block;">
                            <div style="font-size: 15px; font-weight: 700; color: #FFFFFF; margin-bottom: 4px;">
                              🎬 Explore Deep Filmographies
                            </div>
                            <div style="font-size: 13px; color: #8F8CA8; line-height: 1.5;">
                              Dive into actors, directors, trailers, release dates, and box office stats.
                            </div>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <!-- Quote & Sign Off -->
                  <tr>
                    <td style="padding: 10px 36px 30px; text-align: center;">
                      <div style="border-top: 1px dashed #2A2640; padding-top: 24px;">
                        <p style="font-size: 14px; font-style: italic; color: #A78BFA; margin: 0 0 6px;">
                          "Cinema is a matter of what's in the frame and what's out."
                        </p>
                        <p style="font-size: 12px; color: #6D6A87; margin: 0;">— Martin Scorsese</p>
                      </div>
                    </td>
                  </tr>

                  <!-- Footer -->
                  <tr>
                    <td style="background: #0B0A12; padding: 22px 30px; text-align: center; border-top: 1px solid #1E1A2E;">
                      <div style="font-size: 11px; color: #55526C; letter-spacing: 0.5px;">
                        © ${new Date().getFullYear()} Cineverse Entertainment Platform · All rights reserved.
                      </div>
                    </td>
                  </tr>

                </table>
              </td>
            </tr>
          </table>
        </body>
      </html>
    `;

  return deliverEmail({
    fromName: 'Cineverse',
    to: toEmail,
    subject: `🎬 Welcome to Cineverse, ${userName || 'Movie Buff'}! Your VIP Pass is Activated 🍿`,
    html,
    label: 'Welcome Email',
  });
};
