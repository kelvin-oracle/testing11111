import { emailLayout } from "./layout";

export const customEmailHtml = `
    {{#if title}}
    <h1>{{ title }}</h1>
    {{/if}}
    
    <p>Hey there,</p>
    
    <div style="white-space: pre-wrap; margin-bottom: 20px;">{{ body }}</div>
    
    {{#if buttonText}}
    {{#if buttonLink}}
    <div style="text-align: center; margin: 30px 0;">
        <a href="{{ buttonLink }}" class="btn">{{ buttonText }}</a>
    </div>
    {{/if}}
    {{/if}}
    
    {{#if buttonLink}}
    <p style="margin-top: 20px; font-size: 12px; color: #64748b;">
        If the button doesn't work, you can copy this link: <br>
        <a href="{{ buttonLink }}" style="color: #64748b;">{{ buttonLink }}</a>
    </p>
    {{/if}}
`;
