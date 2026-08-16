export const exportToDocx = async (content: string, filename: string) => {
    exportToTxt(content, filename ? filename.replace('.docx', '.txt') : 'document.txt');
};

export const exportToPptx = async (content: string, filename: string) => {
    exportToTxt(content, filename ? filename.replace('.pptx', '.txt') : 'presentation.txt');
};

export const exportToPdf = (content: string, filename: string) => {
    exportToTxt(content, filename ? filename.replace('.pdf', '.txt') : 'document.txt');
};

export const exportToTxt = (content: string, filename: string) => {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename || "document.txt";
    link.click();
    URL.revokeObjectURL(link.href);
};
