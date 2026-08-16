
import { emailLayout } from "./layout";

// --- Auth & Access ---

export const ForgotPassword = (data: { link: string; name?: string }) => {
  const content = `
    <h1>Credential Recovery</h1>
    <p>Hello,</p>
    <p>We received a request to reset the identity key for your Civil Class Hub access node.</p>
    <p>If you initiated this request, use the secure link below to re-establish your credentials:</p>
    <div style="text-align: center;">
      <a href="${data.link}" class="btn">Reset Password</a>
    </div>
    <p style="margin-top: 30px; font-size: 14px; color: #64748b;">
      <em>Note: This link will expire in 24 hours. If you did not request this, ignore this message. Your account remains secure.</em>
    </p>
  `;
  return emailLayout(content, "Password Reset");
};

export const RequestApproved = (data: { name: string; notes?: string }) => {
  const content = `
    <h1 style="color: #10b981;">Access Authorized</h1>
    <p>Hello <strong>${data.name}</strong>,</p>
    <p>Your request to join the <strong>Civil Class Hub</strong> has been reviewed and <span class="highlight">APPROVED</span> by the administration.</p>
    ${data.notes ? `<div class="card alert-success"><p style="margin:0"><strong>Admin Note:</strong> ${data.notes}</p></div>` : ''}
    <p>You have been whitelisted in the registry. Please proceed to create your official account.</p>
    <div style="text-align: center;">
      <a href="${window.location.origin}/#/signup" class="btn">Initialize Account</a>
    </div>
  `;
  return emailLayout(content, "Access Approved");
};

export const RequestRejected = (data: { name: string; reason: string }) => {
  const content = `
    <h1 style="color: #f43f5e;">Access Denied</h1>
    <p>Hello ${data.name},</p>
    <p>Your request to access the Civil Class Hub has been reviewed and <span style="color: #f43f5e; font-weight: bold;">DECLINED</span>.</p>
    <div class="card alert-danger">
      <p style="margin: 0; font-size: 14px; color: #64748b; font-weight: bold; text-transform: uppercase; letter-spacing: 1px;">Admin Directive:</p>
      <p style="margin-top: 5px; font-style: italic;">"${data.reason}"</p>
    </div>
    <p>If you believe this decision is an error, please contact the class representative or submit a formal appeal.</p>
  `;
  return emailLayout(content, "Access Denied");
};

// --- Notifications ---

export const ApplicationReceived = (data: { name: string }) => {
  const content = `
    <h1>Application Received</h1>
    <p>Hello <strong>${data.name}</strong>,</p>
    <p>Your request to access the Civil Class Hub has been logged in our registry.</p>
    <p>The administration will review your credentials shortly. You will receive a confirmation email once a decision is made.</p>
    <div class="card">
      <p style="margin:0; font-size:12px; font-weight:bold; color:#64748b;">STATUS: PENDING REVIEW</p>
    </div>
  `;
  return emailLayout(content, "Application Received");
};

export const AppealReceived = () => {
  const content = `
    <h1>Appeal Logged</h1>
    <p>We have received your appeal regarding account restriction.</p>
    <p>The administration will review your justification statement and verify your identity.</p>
    <p>No further action is required at this time.</p>
  `;
  return emailLayout(content, "Appeal Submitted");
};

export const AccessRestricted = (data: { name: string; reason: string }) => {
  const content = `
    <h1 style="color: #f43f5e;">Access Restricted</h1>
    <p><strong>${data.name}</strong>,</p>
    <p>Your access to the Civil Class Hub has been temporarily <span style="color: #f43f5e; font-weight: bold;">BLOCKED</span> by an administrator.</p>
    <div class="card alert-danger">
      <p style="margin:0;"><strong>Reason:</strong> ${data.reason}</p>
    </div>
    <p>Please contact the administration if you believe this is an error.</p>
  `;
  return emailLayout(content, "Access Restricted");
};

export const AccessRestored = (data: { name: string }) => {
  const content = `
    <h1 style="color: #10b981;">Access Restored</h1>
    <p><strong>${data.name}</strong>,</p>
    <p>Your access to the Civil Class Hub has been <span class="highlight">RESTORED</span>.</p>
    <p>You may now log in to the terminal normally.</p>
    <div style="text-align: center;">
      <a href="${window.location.origin}/" class="btn">Login</a>
    </div>
  `;
  return emailLayout(content, "Access Restored");
};

// --- System ---

export const SubmissionRecorded = (data: { title: string; link: string; timestamp: string }) => {
  const content = `
    <h1>Submission Logged</h1>
    <p>Your deliverables for <strong>${data.title}</strong> have been successfully synchronized to the R2 Registry.</p>
    <div class="card" style="display: flex; align-items: center; gap: 15px;">
      <div style="background-color: #10b981; color: white; border-radius: 50%; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; font-size: 20px;">✓</div>
      <div>
        <p style="margin: 0; font-weight: bold;">Status: SUBMITTED</p>
        <p style="margin: 0; font-size: 12px; color: #64748b;">${new Date(data.timestamp).toLocaleString()}</p>
      </div>
    </div>
    <p>You can verify or update your files via the assignment portal.</p>
    <div style="text-align: center;">
      <a href="${data.link}" class="btn">Manage Submission</a>
    </div>
  `;
  return emailLayout(content, "Submission Recorded");
};

export const getTemplate = (id: string, data: any) => {
    switch (id) {
        case 'FORGOT_PASSWORD': return ForgotPassword(data);
        case 'REQUEST_APPROVED': return RequestApproved(data);
        case 'REQUEST_REJECTED': return RequestRejected(data);
        case 'APPLICATION_RECEIVED': return ApplicationReceived(data);
        case 'APPEAL_RECEIVED': return AppealReceived();
        case 'ACCESS_RESTRICTED': return AccessRestricted(data);
        case 'ACCESS_RESTORED': return AccessRestored(data);
        case 'SUBMISSION_RECORDED': return SubmissionRecorded(data);
        default: return emailLayout(`<pre>${JSON.stringify(data, null, 2)}</pre>`, "Notification");
    }
};
