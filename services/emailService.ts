
import { supabase } from '../supabaseClient';
import { processTemplate } from '../utils/emailRenderer';
import { 
  forgotPasswordHtml, 
  accessApprovedHtml, 
  accessDeniedHtml, 
  accessRestrictedHtml,
  accessRestoredHtml,
  applicationReceivedHtml,
  appealReceivedHtml
} from '../templates/auth';
import { 
  submissionReceiptHtml, 
  newAssignmentHtml, 
  newTestHtml,
  newResourceHtml,
  deadlineReminder
} from '../templates/coursework';
import { groupAllocationHtml } from '../templates/groups';
import { customEmailHtml } from '../templates/custom';

interface EmailPayload {
  to: string;
  subject: string;
  html?: string;
  templateId?: string;
  redirectTo?: string;
  sender?: { name: string; email: string };
}

/**
 * Base function to call the backend relay
 */
export const sendEmail = async (payload: EmailPayload) => {
  try {
    const { data, error } = await supabase.functions.invoke('send-email', {
      body: payload
    });

    if (error) {
        console.error("Supabase Invoke Error (Network/Auth):", error);
        throw new Error(`Edge Function Invocation Failed: ${error.message}`);
    }

    if (!data) {
        throw new Error("No response received from Email Relay.");
    }

    // Handle logical errors returned by the function (even with 200 OK status)
    if (!data.success) {
        console.error("Email Relay Logic Error:", data.error);
        throw new Error(data.error || 'Email dispatch failed at relay.');
    }
    
    return { success: true };
  } catch (error: any) {
    console.error('Email Service Exception:', error);
    return { success: false, error: error.message };
  }
};

// --- Helpers ---

const calculateTimeData = (deadlineIso: string) => {
  const now = Date.now();
  const target = new Date(deadlineIso).getTime();
  const diff = target - now;

  let timeLeft = "Expired";
  let percentage = 100;

  if (diff > 0) {
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / 1000 / 60) % 60);

    // Human Readable String
    if (days > 1) timeLeft = `${days} Days`;
    else if (days === 1) timeLeft = `1 Day`;
    else if (hours > 0) timeLeft = `${hours} Hours`;
    else timeLeft = `${minutes} Mins`;

    // Percentage Calculation (Panic Scale)
    // Assume 7 days is the "start" of the progress bar (0%)
    const maxDuration = 7 * 24 * 60 * 60 * 1000;
    const fraction = 1 - (diff / maxDuration);
    
    // Clamp between 0 and 100
    percentage = Math.min(100, Math.max(0, Math.round(fraction * 100)));

    // Force high percentages for urgent times
    if (diff < 24 * 60 * 60 * 1000) percentage = Math.max(percentage, 85); // < 24h
    if (diff < 3 * 60 * 60 * 1000) percentage = Math.max(percentage, 92);  // < 3h
  }

  return { timeLeft, percentage };
};

// --- Auth & Admin Actions ---

export const notifyPasswordReset = async (email: string, link: string) => {
  if (link.includes('reset-link') || !link) {
      return sendEmail({ 
          to: email, 
          subject: 'Civil Hub: Credential Recovery', 
          templateId: 'FORGOT_PASSWORD',
          redirectTo: `${window.location.origin}/reset-password`
      });
  }
  const html = processTemplate(forgotPasswordHtml, { link });
  return sendEmail({ to: email, subject: 'Civil Hub: Credential Recovery', html });
};

export const notifyAccessApproved = async (email: string, name: string, notes?: string) => {
  const notesHtml = notes 
    ? `<div class="card" style="background-color:#ecfdf5; border-left: 4px solid #10b981;"><p style="margin:0"><strong>Admin Note:</strong> ${notes}</p></div>` 
    : '';
  
  const html = processTemplate(accessApprovedHtml, { name, notes_section: notesHtml });
  return sendEmail({ to: email, subject: 'HUB ACCESS AUTHORIZED', html });
};

export const notifyAccessDenied = async (email: string, name: string, reason: string) => {
  const html = processTemplate(accessDeniedHtml, { name, reason });
  return sendEmail({ to: email, subject: 'Access Request Declined', html });
};

export const notifyAccessRestricted = async (email: string, name: string, reason: string, uuid: string) => {
  const html = processTemplate(accessRestrictedHtml, { name, reason, uuid });
  return sendEmail({ to: email, subject: 'HUB ACCESS RESTRICTED', html });
};

export const notifyAccessRestored = async (email: string, name: string) => {
  const html = processTemplate(accessRestoredHtml, { name });
  return sendEmail({ to: email, subject: 'Hub Appeal Update: Access Restored', html });
};

export const notifyApplicationReceived = async (email: string, name: string) => {
  const html = processTemplate(applicationReceivedHtml, { name });
  return sendEmail({ to: email, subject: 'Access Request Received', html });
};

export const notifyAppealReceived = async (email: string) => {
  const html = processTemplate(appealReceivedHtml, {});
  return sendEmail({ to: email, subject: 'Appeal Submitted', html });
};

// --- Coursework & Resource Notifications ---

export const notifySubmissionRecorded = async (email: string, title: string, link: string) => {
  // Legacy wrapper for simple calls
  return notifySubmissionDetailed(email, title, 'File Upload', 'System-ID', link);
};

export const notifySubmissionDetailed = async (email: string, title: string, originalName: string, systemName: string, link: string) => {
  const html = processTemplate(submissionReceiptHtml, { 
    title, 
    link, 
    timestamp: new Date().toLocaleString(),
    originalName,
    systemName
  });
  return sendEmail({ to: email, subject: `Submission Received: ${title}`, html });
};

export const notifyNewTest = async (email_list: string[], title: string, courseName: string, deadline: string, link: string) => {
  const html = processTemplate(newTestHtml, {
    title,
    courseName,
    deadline,
    lecturerName: 'Course Lecturer',
    link
  });
  
  const promises = email_list.map(email => 
    sendEmail({ to: email, subject: `New Test Scheduled: ${title}`, html })
  );
  
  const results = await Promise.all(promises);
  const success = results.some(r => r.success);
  return { success, error: success ? undefined : 'All dispatches failed' };
};

export const notifyNewAssignment = async (email_list: string[], title: string, courseName: string, deadline: string, link: string) => {
  const html = processTemplate(newAssignmentHtml, {
    title,
    courseName,
    deadline,
    lecturerName: 'Course Lecturer',
    link
  });
  
  // Parallel dispatch for all recipients (Client-side loop for now)
  const promises = email_list.map(email => 
    sendEmail({ to: email, subject: `New Assignment: ${title}`, html })
  );
  
  const results = await Promise.all(promises);
  // Return true if at least one succeeded
  const success = results.some(r => r.success);
  return { success, error: success ? undefined : 'All dispatches failed' };
};

export const notifyNewResource = async (
  email_list: string[], 
  title: string, 
  module: string, 
  link: string,
  uploader: string,
  category: string,
  description: string,
  fileType: string
) => {
  const html = processTemplate(newResourceHtml, {
    title,
    module,
    uploader,
    type: `${category} (${fileType})`,
    description,
    link
  });

  const promises = email_list.map(email => 
    sendEmail({ to: email, subject: `New Resource: ${title}`, html })
  );

  const results = await Promise.all(promises);
  const success = results.some(r => r.success);
  return { success, error: success ? undefined : 'All dispatches failed' };
};

export const notifyDeadlineApproaching = async (email: string, title: string, deadline: string, link: string) => {
  const { timeLeft, percentage } = calculateTimeData(deadline);
  const formattedDeadline = new Date(deadline).toLocaleString('en-US', { 
    weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric' 
  });

  const html = deadlineReminder({
    title,
    deadline: formattedDeadline,
    timeLeft,
    percentage,
    link
  });
  return sendEmail({ to: email, subject: `⏳ Action Required: ${title} due soon`, html });
};

// Deprecated wrapper kept for compatibility if needed
export const notifyDeadlineReminder = async (email: string, title: string, deadline: string, timeLeft: string, link: string, percentage: number = 85) => {
  const html = deadlineReminder({
    title,
    deadline,
    timeLeft,
    percentage,
    link
  });
  return sendEmail({ to: email, subject: `⏳ Action Required: ${title} due soon`, html });
};

// --- Group Notifications ---

export const notifyGroupAllocation = async (email: string, studentName: string, courseName: string, groupName: string, leaderName: string, leaderContact: string) => {
  const html = processTemplate(groupAllocationHtml, {
    studentName,
    courseName,
    groupSet: 'Project Groups',
    groupName,
    leaderName,
    leaderContact
  });
  return sendEmail({ to: email, subject: `Group Allocation: ${courseName}`, html });
};

export const sendCustomEmail = async (
  email_list: string[],
  subject: string,
  title: string,
  body: string,
  buttonText?: string,
  buttonLink?: string
) => {
  const html = processTemplate(customEmailHtml, {
    title,
    body,
    buttonText,
    buttonLink
  });

  const promises = email_list.map(email => 
    sendEmail({ to: email, subject, html })
  );

  const results = await Promise.all(promises);
  const success = results.some(r => r.success);
  return { success, error: success ? undefined : 'All dispatches failed' };
};
