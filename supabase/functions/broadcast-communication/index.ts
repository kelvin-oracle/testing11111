import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SignJWT, importPKCS8 } from 'https://deno.land/x/jose@v4.14.4/index.ts';

declare const Deno: any;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: any) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { subject, htmlBody, audience, adminId } = body;

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const BREVO_KEY = Deno.env.get("BREVO_KEY");

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("Missing Supabase keys.");
    }

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // 1. Verify Admin
    const { data: adminProfile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', adminId)
      .single();

    if (!adminProfile || adminProfile.role !== 'ADMIN') {
      throw new Error("Unauthorized: Only admins can broadcast.");
    }

    // 2. Fetch Audience
    let query = supabaseAdmin.from('profiles').select('id, email, push_token');
    
    if (audience === 'RETAKERS') {
      query = query.eq('is_retaker', true);
    } else if (audience.startsWith('MODULE_')) {
      const moduleId = audience.replace('MODULE_', '');
      const { data: userModules } = await supabaseAdmin
        .from('user_modules')
        .select('user_id')
        .eq('module_id', moduleId);
      const userIds = userModules?.map(um => um.user_id) || [];
      if (userIds.length > 0) {
        query = query.in('id', userIds);
      } else {
        query = query.eq('id', '00000000-0000-0000-0000-000000000000'); // No match
      }
    }

    const { data: users, error: usersError } = await query;
    if (usersError) throw usersError;

    if (!users || users.length === 0) {
      return new Response(JSON.stringify({ success: true, sent: 0, failed: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 3. Prepare Batch Emails (Brevo allows up to 300 via BCC or multiple 'to')
    // We will use BCC to send one email to many to save API calls, with a dummy 'to'
    const emails = users.map(u => u.email).filter(e => e);
    const bccList = emails.map(email => ({ email }));
    
    let sentCount = 0;
    let failedCount = 0;

    if (bccList.length > 0 && BREVO_KEY) {
      try {
        const brevoPayload = {
          sender: { name: "Civil Class Hub Admin", email: "agaba@kelvinsunday.site" },
          to: [{ email: "agaba@kelvinsunday.site" }],
          bcc: bccList,
          subject: subject,
          htmlContent: htmlBody,
        };

        const res = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: {
            "api-key": BREVO_KEY,
            "Content-Type": "application/json",
            "Accept": "application/json",
          },
          body: JSON.stringify(brevoPayload),
        });

        if (res.ok) {
          sentCount = bccList.length;
        } else {
          failedCount = bccList.length;
          console.error("Brevo Error:", await res.text());
        }
      } catch (e) {
        failedCount = bccList.length;
        console.error("Email send failed:", e);
      }
    }

    // 4. In-App Notifications
    const notifications = users.map(u => ({
      user_id: u.id,
      title: subject,
      body: "You have a new administrative communication.",
      type: 'ADMIN',
      link: '/notifications',
      is_broadcast: true
    }));

    if (notifications.length > 0) {
      await supabaseAdmin.from('user_notifications').insert(notifications);
    }

    // 5. Push Notifications (FCM HTTP v1)
    const FIREBASE_SERVICE_ACCOUNT = Deno.env.get("FIREBASE_SERVICE_ACCOUNT");
    if (FIREBASE_SERVICE_ACCOUNT) {
      try {
        const serviceAccount = JSON.parse(FIREBASE_SERVICE_ACCOUNT);
        const pushTokens = users.map(u => u.push_token).filter(t => t);
        
        if (pushTokens.length > 0) {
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
            
            const sendPromises = pushTokens.map(token => {
              return fetch(fcmUrl, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${accessToken}`
                },
                body: JSON.stringify({
                  message: {
                    token: token,
                    notification: {
                      title: subject,
                      body: "You have a new administrative communication."
                    },
                    data: {
                      url: '/notifications'
                    }
                  }
                })
              });
            });
            
            await Promise.allSettled(sendPromises);
          }
        }
      } catch (e) {
        console.error("FCM v1 Send Error:", e);
      }
    }

    // 6. Log Communication
    await supabaseAdmin.from('communication_logs').insert([{
      admin_id: adminId,
      subject: subject,
      audience: audience,
      sent_count: sentCount,
      failed_count: failedCount
    }]);

    return new Response(JSON.stringify({ success: true, sent: sentCount, failed: failedCount }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error: any) {
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});
