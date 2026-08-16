
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SignJWT, importPKCS8 } from 'https://deno.land/x/jose@v4.14.4/index.ts';

// Declare Deno global for TypeScript environment
declare const Deno: any;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: any) => {
  // 1. Handle CORS Preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // 2. Parse Request Body
    const body = await req.json().catch((err) => {
      throw new Error(`Invalid JSON Body: ${err.message}`);
    });
    
    const { to, subject, templateId, sender, cc, replyTo, attachment, category: reqCategory } = body;
    let htmlBody = body.html || body.htmlContent || body.message;

    // 3. Secrets & DB Init
    const BREVO_KEY = Deno.env.get("BREVO_KEY");
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("Server Config Error: Missing SUPABASE keys.");
    }

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // 4. Categorization Logic
    // AUTH: Password resets, access decisions (High Priority, Always Send)
    // URGENT: Security alerts, account locks (High Priority, Always Send)
    // NOTIFICATION: Assignments, Resources, General (Rate Limited, Opt-In Checked)
    let category = reqCategory || 'NOTIFICATION';
    
    if (['FORGOT_PASSWORD', 'REQUEST_APPROVED', 'REQUEST_REJECTED', 'ACCESS_RESTORED'].includes(templateId)) {
        category = 'AUTH';
    } else if (['ACCESS_RESTRICTED'].includes(templateId)) {
        category = 'URGENT';
    }

    console.log(`[Send-Email] Target: ${to} | Template: ${templateId} | Category: ${category}`);

    // 5. Special Logic: Password Reset Link Generation
    if (templateId === "FORGOT_PASSWORD" && !htmlBody) {
      console.log("[Send-Email] Generating recovery link via Admin API...");
      const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
        type: "recovery",
        email: to,
        options: { redirectTo: body.redirectTo || "https://civil.kelvinsunday.site/reset-password" },
      });

      if (linkError || !linkData) {
        throw new Error(`Supabase Admin Failed: ${linkError?.message || 'No data'}`);
      }

      htmlBody = `
        <div style="font-family: Helvetica, Arial, sans-serif; padding: 20px; color: #333;">
          <h2 style="color: #10b981;">Reset Your Password</h2>
          <p>We received a request to reset the identity key for your Civil Class Hub access node.</p>
          <p>Click the secure link below to re-establish your credentials:</p>
          <div style="margin: 20px 0;">
            <a href="${linkData.properties.action_link}" style="background-color: #10b981; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;">Reset Password</a>
          </div>
          <p style="font-size: 12px; color: #666;">If you did not request this, please ignore this email.</p>
        </div>
      `;
    }

    // 6. THE SMART GATEKEEPER (Rules Engine)
    let userId = null;

    if (category === 'NOTIFICATION') {
        // Resolve User ID from Email
        const { data: userProfile } = await supabaseAdmin
            .from('profiles')
            .select('id, last_emailed_at')
            .eq('email', to.toLowerCase().trim())
            .maybeSingle();

        if (userProfile) {
            userId = userProfile.id;

            // RULE A: Opt-In Check
            const { data: subData } = await supabaseAdmin
                .from('mailing_list')
                .select('is_subscribed')
                .eq('user_id', userId)
                .maybeSingle();

            // Default to true if not found in list (fallback), but if found and false, block.
            if (subData && subData.is_subscribed === false) {
                console.warn(`[Gatekeeper] Blocked: User ${to} has opted out.`);
                return new Response(JSON.stringify({ success: false, error: "User unsubscribed" }), {
                    headers: { ...corsHeaders, "Content-Type": "application/json" },
                    status: 200 // Soft fail
                });
            }

            // RULE B: Rate Limiting (2 Hours)
            if (userProfile.last_emailed_at) {
                const lastSent = new Date(userProfile.last_emailed_at).getTime();
                const now = Date.now();
                const twoHours = 2 * 60 * 60 * 1000;

                if (now - lastSent < twoHours) {
                    console.warn(`[Gatekeeper] Rate Limited: Last email to ${to} was < 2h ago.`);
                    // Return success to UI so the app doesn't think it broke, but we skip sending
                    return new Response(JSON.stringify({ success: true, skipped: true, reason: "Rate Limit" }), {
                        headers: { ...corsHeaders, "Content-Type": "application/json" },
                        status: 200
                    });
                }
            }
        }
    }

    // 7. Payload Validation
    if (!to) throw new Error("Missing 'to' recipient address.");
    if (!htmlBody) throw new Error("Missing content (html/message).");

    const finalSender = sender || { name: "Civil Class Hub", email: "agaba@kelvinsunday.site" };
    const finalSubject = subject || "Civil Hub Notification";
    
    // Headers for Deliverability
    const emailHeaders = {
        "List-Unsubscribe": "<mailto:unsubscribe@kelvinsunday.site>"
    };

    // --- FAILOVER LOGIC START ---
    let providerUsed = 'None';
    let messageId = '';

    // ATTEMPT 1: BREVO (Primary)
    try {
      if (!BREVO_KEY) throw new Error("BREVO_KEY not configured.");

      console.log(`[Send-Email] Attempting Primary Provider (Brevo)...`);

      const brevoPayload: any = {
        sender: { name: finalSender.name, email: finalSender.email },
        to: [{ email: to }],
        subject: finalSubject,
        htmlContent: htmlBody,
        headers: emailHeaders
      };

      if (cc) brevoPayload.cc = cc;
      if (replyTo) brevoPayload.replyTo = replyTo;
      if (attachment) brevoPayload.attachment = attachment;

      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": BREVO_KEY,
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify(brevoPayload),
      });

      let data;
      const text = await res.text();
      try { data = JSON.parse(text); } catch { data = { message: text }; }

      if (!res.ok) {
        throw new Error(`Brevo Error (${res.status}): ${data.message || data.code || text}`);
      }

      providerUsed = 'Brevo';
      messageId = data.messageId;
      console.log(`[Send-Email] Success via Brevo. ID: ${messageId}`);

    } catch (brevoError: any) {
      console.warn(`[Send-Email] Primary Provider Failed: ${brevoError.message}`);

      // ATTEMPT 2: RESEND (Failover)
      if (RESEND_API_KEY) {
        console.log(`[Send-Email] Attempting Failover Provider (Resend)...`);
        
        try {
          const resendPayload = {
            from: "Civil Class Hub <onboarding@resend.dev>",
            to: [to],
            subject: finalSubject,
            html: htmlBody,
            reply_to: replyTo?.email || finalSender.email,
            headers: emailHeaders
          };

          const resendRes = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${RESEND_API_KEY}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify(resendPayload)
          });

          let resendData;
          const resendText = await resendRes.text();
          try { resendData = JSON.parse(resendText); } catch { resendData = { message: resendText }; }

          if (!resendRes.ok) {
            throw new Error(`Resend Error (${resendRes.status}): ${resendData.message || resendData.name || resendText}`);
          }

          providerUsed = 'Resend';
          messageId = resendData.id;
          console.log(`[Send-Email] Success via Resend (Failover). ID: ${messageId}`);

        } catch (resendError: any) {
          console.error(`[Send-Email] Failover Provider Failed: ${resendError.message}`);
          throw new Error(`All providers failed. Brevo: ${brevoError.message} | Resend: ${resendError.message}`);
        }
      } else {
        throw brevoError;
      }
    }

    // 8. Post-Send Telemetry (Update Last Emailed)
    // We try to find userId if we didn't already earlier
    let pushToken = null;
    if (category === 'NOTIFICATION') {
        if (!userId) {
             const { data: u } = await supabaseAdmin.from('profiles').select('id, push_token').eq('email', to).maybeSingle();
             userId = u?.id;
             pushToken = u?.push_token;
        } else {
             const { data: u } = await supabaseAdmin.from('profiles').select('push_token').eq('id', userId).maybeSingle();
             pushToken = u?.push_token;
        }
        if (userId) {
            await supabaseAdmin.from('profiles').update({ last_emailed_at: new Date().toISOString() }).eq('id', userId);
        }
    }

    // 8.5 Push Notifications (FCM HTTP v1)
    const FIREBASE_SERVICE_ACCOUNT = Deno.env.get("FIREBASE_SERVICE_ACCOUNT");
    if (FIREBASE_SERVICE_ACCOUNT && pushToken) {
      try {
        const serviceAccount = JSON.parse(FIREBASE_SERVICE_ACCOUNT);
        
        const privateKey = await importPKCS8(serviceAccount.private_key, 'RS256');
        const jwt = await new SignJWT({
          iss: serviceAccount.client_email,
          sub: serviceAccount.client_email,
          aud: 'https://oauth2.googleapis.com/token',
          scope: 'https://www.googleapis.com/auth/firebase.messaging'
        })
          .setProtectedHeader({ alg: 'RS256' })
          .setIssuedAt()
          .setExpirationTime('1h')
          .sign(privateKey);

        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
            assertion: jwt
          })
        });
        const tokenData = await tokenRes.json();
        const accessToken = tokenData.access_token;

        if (accessToken) {
          const projectId = serviceAccount.project_id;
          const fcmUrl = `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`;
          
          await fetch(fcmUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`
            },
            body: JSON.stringify({
              message: {
                token: pushToken,
                notification: {
                  title: finalSubject,
                  body: "You have a new notification."
                },
                data: {
                  url: '/notifications'
                }
              }
            })
          });
        }
      } catch (e) {
        console.error("FCM v1 Send Error:", e);
      }
    }

    // 9. Return Success
    return new Response(JSON.stringify({ 
      success: true, 
      provider: providerUsed, 
      id: messageId 
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error: any) {
    console.error("[Send-Email] FATAL ERROR:", error.message);
    
    return new Response(JSON.stringify({ 
      success: false, 
      error: error.message || "Unknown server error" 
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  }
});
