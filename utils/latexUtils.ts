export const preprocessLaTeX = (content: string) => {
  if (!content) return '';
  // Replace block math \[ ... \] with $$ ... $$
  let processed = content.replace(/\\\[/g, '$$$$').replace(/\\\]/g, '$$$$');
  // Replace inline math \( ... \) with $ ... $
  processed = processed.replace(/\\\(/g, '$').replace(/\\\)/g, '$');
  return processed;
};
