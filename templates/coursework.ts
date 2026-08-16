
import { emailLayout } from "./layout";

export const newTestHtml = `
    <h1>New Test Scheduled: {{ title }}</h1>
    <p>Hey there,</p>
    <p>A new test or calendar event for <strong>{{ courseName }}</strong> has been scheduled. Please take note of the details below.</p>
    <div class="card">
        <p style="margin: 5px 0;"><strong>Date & Time:</strong> {{ deadline }}</p>
        <p style="margin: 5px 0;"><strong>Lecturer:</strong> {{ lecturerName }}</p>
        {{#if description}}
        <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid #e2e8f0;">
            <p style="margin: 0 0 5px 0; font-size: 12px; text-transform: uppercase; color: #64748b; font-weight: bold;">Description</p>
            <p style="margin: 0; font-style: italic; color: #334155;">{{ description }}</p>
        </div>
        {{/if}}
    </div>
    <div style="text-align: center; margin: 30px 0; display: flex; flex-direction: column; align-items: center; gap: 15px;">
        <a href="{{ link }}" class="btn">View Timetable</a>
    </div>
    <p style="margin-top: 20px; font-size: 12px; color: #64748b;">
        If the button doesn't work, you can copy this link: <br>
        <a href="{{ link }}" style="color: #64748b;">{{ link }}</a>
    </p>
`;

export const newAssignmentHtml = `
    <h1>New Assignment: {{ title }}</h1>
    <p>Hey there,</p>
    <p>A new assignment for <strong>{{ courseName }}</strong> has been posted. Please check it out when you have a moment.</p>
    <div class="card">
        <p style="margin: 5px 0;"><strong>Deadline:</strong> {{ deadline }}</p>
        <p style="margin: 5px 0;"><strong>Lecturer:</strong> {{ lecturerName }}</p>
        {{#if description}}
        <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid #e2e8f0;">
            <p style="margin: 0 0 5px 0; font-size: 12px; text-transform: uppercase; color: #64748b; font-weight: bold;">Description</p>
            <p style="margin: 0; font-style: italic; color: #334155;">{{ description }}</p>
        </div>
        {{/if}}
    </div>
    <div style="text-align: center; margin: 30px 0; display: flex; flex-direction: column; align-items: center; gap: 15px;">
        <a href="{{ link }}" class="btn">View Assignment</a>
    </div>
    <p style="margin-top: 20px; font-size: 12px; color: #64748b;">
        If the button doesn't work, you can copy this link: <br>
        <a href="{{ link }}" style="color: #64748b;">{{ link }}</a>
    </p>
`;

export const submissionReceiptHtml = `
    <h1>Submission Received: {{ title }}</h1>
    <p>Hi,</p>
    <p>Just letting you know we've received your file for <strong>{{ title }}</strong>.</p>
    <div class="card" style="background-color: #f3f4f6; border-left: 4px solid #94a3b8;">
        <p style="margin: 5px 0; font-size: 14px;"><strong>File Name:</strong> {{ originalName }}</p>
        <p style="margin: 5px 0; font-size: 14px;"><strong>Reference ID:</strong> {{ systemName }}</p>
        <p style="margin: 5px 0; font-size: 14px;"><strong>Time Received:</strong> {{ timestamp }}</p>
    </div>
    <div style="text-align: center; margin: 30px 0;">
        <a href="{{ link }}" class="btn">Manage Submission</a>
    </div>
`;

export const newResourceHtml = `
    <h1>New Resource: {{ title }}</h1>
    <p>Hello,</p>
    <p>New study material has been added to the <strong>{{ module }}</strong> directory.</p>
    <div class="card">
        <p style="margin: 5px 0;"><strong>Shared by:</strong> {{ uploader }}</p>
        <p style="margin: 5px 0;"><strong>Category:</strong> {{ type }}</p>
        {{#if description}}
        <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid #e2e8f0;">
            <p style="margin: 0 0 5px 0; font-size: 12px; text-transform: uppercase; color: #64748b; font-weight: bold;">Description</p>
            <p style="margin: 0; font-style: italic; color: #334155;">{{ description }}</p>
        </div>
        {{/if}}
    </div>
    <div style="text-align: center; margin: 30px 0;">
        <a href="{{ link }}" class="btn">View Resource</a>
    </div>
    <p style="margin-top: 20px; font-size: 12px; color: #64748b;">
        Direct Link: <a href="{{ link }}" style="color: #64748b;">{{ link }}</a>
    </p>
`;

export const deadlineReminder = (data: { title: string; deadline: string; timeLeft: string; percentage: number; link: string }) => {
  const content = `
    <div style="text-align: center; margin-bottom: 25px;">
        <span style="background-color: #fee2e2; color: #b91c1c; border: 1px solid #fecaca; padding: 8px 16px; border-radius: 99px; font-weight: 800; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">
            ${data.timeLeft} Left
        </span>
    </div>

    <h1 style="text-align: center; color: #b91c1c; margin-top: 0;">Heads Up!</h1>
    <p style="text-align: center; font-size: 16px; margin-bottom: 30px; color: #334155;">
        <strong>${data.title}</strong> is due very soon.
    </p>

    <div style="margin: 30px 20px;">
        <div style="display: flex; justify-content: space-between; font-size: 10px; font-weight: bold; color: #64748b; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.5px;">
            <span>Timeline</span>
            <span>${data.percentage}% Gone</span>
        </div>
        <div style="width: 100%; background-color: #e2e8f0; border-radius: 99px; height: 8px; overflow: hidden;">
            <div style="width: ${data.percentage}%; background-color: #f43f5e; height: 100%; border-radius: 99px;"></div>
        </div>
    </div>

    <p style="text-align: center; color: #334155; margin-bottom: 30px;">
        The submission window closes on <strong>${data.deadline}</strong>.<br>
        Please try to upload your work before then.
    </p>

    <div style="text-align: center; margin-bottom: 20px;">
        <a href="${data.link}" class="btn" style="background-color: #f43f5e !important; box-shadow: 0 4px 6px -1px rgba(244, 63, 94, 0.4);">Submit Now</a>
    </div>
  `;
  return emailLayout(content, `⏳ Reminder: ${data.title} is due soon`);
};
