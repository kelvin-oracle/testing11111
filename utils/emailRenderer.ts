
import { EMAIL_HEADER, EMAIL_FOOTER } from "../templates/common";

/**
 * Merges data into a raw HTML template string.
 * Replaces {{ key }} with the corresponding value from the data object.
 */
export const processTemplate = (htmlBody: string, data: Record<string, any> = {}): string => {
  let processedBody = htmlBody;

  // 1. Inject Common Data if not present
  const mergedData = {
    year: new Date().getFullYear(),
    app_name: "Civil Class Hub",
    origin: window.location.origin,
    ...data
  };

  // 2. Regex Replacement
  Object.keys(mergedData).forEach(key => {
    const value = mergedData[key];
    const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
    processedBody = processedBody.replace(regex, String(value || ''));
  });

  // 3. Combine with Header and Footer
  return `${EMAIL_HEADER}${processedBody}${EMAIL_FOOTER}`;
};
