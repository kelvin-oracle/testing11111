
export const forgotPasswordHtml = `
    <h1>Reset Password</h1>
    <p>Hello,</p>
    <p>We received a request to reset your password for Civil Class Hub.</p>
    <p>Click the secure link below to set a new password:</p>
    <div style="text-align: center;">
      <a href="{{ link }}" class="btn">Reset Password</a>
    </div>
    <p style="margin-top: 30px; font-size: 14px; color: #64748b;">
      <em>Link expires in 24 hours. If you did not request this, ignore this message.</em>
    </p>
`;

export const accessApprovedHtml = `
    <h1 style="color: #10b981;">Access Approved</h1>
    <p>Hello <strong>{{ name }}</strong>,</p>
    <p>Your request to join the <strong>Civil Class Hub</strong> has been reviewed and <span style="color:#10b981; font-weight:bold;">APPROVED</span>.</p>
    {{ notes_section }}
    <p>Your account has been approved. You can now create your account.</p>
    <div style="text-align: center;">
      <a href="{{ origin }}/#/signup" class="btn">Create Account</a>
    </div>
`;

export const accessDeniedHtml = `
    <h1 style="color: #f43f5e;">Access Denied</h1>
    <p>Hello {{ name }},</p>
    <p>Your request to access the Civil Class Hub has been <span style="color: #f43f5e; font-weight: bold;">DECLINED</span>.</p>
    <div class="card" style="border-left: 4px solid #f43f5e;">
      <p style="margin: 0; font-size: 14px; color: #64748b; font-weight: bold; text-transform: uppercase;">Reason:</p>
      <p style="margin-top: 5px; font-style: italic;">"{{ reason }}"</p>
    </div>
`;

export const accessRestrictedHtml = `
    <h1 style="color: #f43f5e;">Access Suspended</h1>
    <p><strong>{{ name }}</strong>,</p>
    <p>Your access to the Civil Class Hub has been <span style="color: #f43f5e; font-weight: bold;">temporarily suspended</span>.</p>
    <div class="card" style="border-left: 4px solid #f43f5e; background-color: #fff1f2;">
      <p style="margin:0;"><strong>Reason:</strong> {{ reason }}</p>
    </div>
    <p>If you believe this is an error, you can lodge a formal appeal directly via the terminal.</p>
    <div style="text-align: center; margin-top: 30px;">
      <a href="{{ origin }}/#/login/password?uid={{ uuid }}&mode=appeal" class="btn" style="background-color: #f43f5e;">Appeal Restriction</a>
    </div>
`;

export const accessRestoredHtml = `
    <h1 style="color: #10b981;">Access Restored</h1>
    <p><strong>{{ name }}</strong>,</p>
    <p>Your access to the Civil Class Hub has been <span class="highlight">RESTORED</span>.</p>
    <p>You may now log in normally.</p>
    <div style="text-align: center;">
      <a href="{{ origin }}/" class="btn">Login</a>
    </div>
`;

export const applicationReceivedHtml = `
    <h1>Application Received</h1>
    <p>Hello <strong>{{ name }}</strong>,</p>
    <p>Your request to access the Civil Class Hub has been received.</p>
    <p>The administration will review your details shortly.</p>
    <div class="card">
      <p style="margin:0; font-size:12px; font-weight:bold; color:#64748b;">STATUS: PENDING REVIEW</p>
    </div>
`;

export const appealReceivedHtml = `
    <h1>Appeal Received</h1>
    <p>We have received your appeal regarding your account suspension.</p>
    <p>The administration will review your justification statement.</p>
    <p>No further action is required at this time.</p>
`;
