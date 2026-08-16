
export const EMAIL_HEADER = `
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
  body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 0; -webkit-font-smoothing: antialiased; }
  .wrapper { width: 100%; background-color: #f1f5f9; padding: 40px 0; }
  .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1); }
  .header { background-color: #020617; padding: 30px 20px; text-align: center; background-image: radial-gradient(circle at center, #1e293b 0%, #020617 100%); }
  .logo { display: inline-block; vertical-align: middle; width: 45px; height: 45px; object-fit: contain; margin-right: 12px; filter: drop-shadow(0 0 10px rgba(16, 185, 129, 0.3)); }
  .header-title { display: inline-block; vertical-align: middle; color: #ffffff; font-size: 20px; font-weight: 900; letter-spacing: 2px; text-transform: uppercase; margin: 0; }
  .content { padding: 40px 30px; color: #334155; line-height: 1.7; font-size: 16px; }
  .footer { background-color: #f8fafc; padding: 30px; text-align: center; color: #94a3b8; font-size: 12px; border-top: 1px solid #e2e8f0; }
  .btn { display: inline-block; background-color: #10b981; color: #ffffff !important; padding: 14px 28px; border-radius: 12px; text-decoration: none; font-weight: bold; margin-top: 20px; text-align: center; text-transform: uppercase; letter-spacing: 1px; font-size: 12px; box-shadow: 0 4px 6px -1px rgba(16, 185, 129, 0.4); }
  .btn:hover { background-color: #059669; }
  .highlight { color: #10b981; font-weight: bold; }
  .card { background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin: 20px 0; }
  .alert-danger { border-left: 4px solid #f43f5e; background-color: #fff1f2; }
  .alert-success { border-left: 4px solid #10b981; background-color: #ecfdf5; }
  h1 { color: #0f172a; font-size: 24px; font-weight: 800; margin-top: 0; margin-bottom: 20px; letter-spacing: -0.5px; }
  p { margin-bottom: 15px; }
  a { color: #10b981; text-decoration: none; font-weight: 600; }
</style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <div class="header">
        <img src="https://hvjiyhristzczbrzkico.supabase.co/storage/v1/object/public/assets/Gemini_Generated_Image_ehg3gqehg3gqehg3__1___1___1_-removebg-preview.png" class="logo" alt="Civil Class Hub Logo" />
        <span class="header-title">Civil Class Hub</span>
      </div>
      <div class="content">
`;

export const EMAIL_FOOTER = `
      </div>
      <div class="footer">
        <p style="margin-bottom: 5px; font-weight: bold; color: #64748b;">SECURE REGISTRY TERMINAL</p>
        <p>&copy; ${new Date().getFullYear()} Civil Engineering Class 2030. All rights reserved.</p>
      </div>
    </div>
  </div>
</body>
</html>
`;
