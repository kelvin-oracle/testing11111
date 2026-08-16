import pdfIcon from '../icons/pdf17.svg';
import docIcon from '../icons/word.svg';
import xlsIcon from '../icons/excel.svg';
import pptIcon from '../icons/pptx.svg';
import jpgIcon from '../icons/jpg.svg';
import genericIcon from '../icons/generic file.svg';

export const getFileExtension = (url: string) => {
  if (!url) return '';
  return url.split('.').pop()?.split('?')[0]?.toLowerCase() || '';
};

export const getIconForExtension = (ext: string) => {
  if (ext === 'pdf') return pdfIcon;
  if (ext === 'doc' || ext === 'docx') return docIcon;
  if (ext === 'xls' || ext === 'xlsx') return xlsIcon;
  if (ext === 'ppt' || ext === 'pptx') return pptIcon;
  if (ext === 'jpg' || ext === 'jpeg' || ext === 'png') return jpgIcon;
  return genericIcon;
};

export const generateDynamicOgImage = async (fileUrl: string | undefined): Promise<string> => {
  return new Promise((resolve) => {
    if (!fileUrl) {
      resolve('/icon.png');
      return;
    }

    const ext = getFileExtension(fileUrl);
    const overlayIconUrl = getIconForExtension(ext);

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    // Standard OG image size is 1200x630, but since we are doing an icon, 
    // let's do a square 512x512 to match our favicon logic.
    canvas.width = 512;
    canvas.height = 512;

    if (!ctx) {
      resolve('/icon.png');
      return;
    }

    // Fill background (optional, maybe white or transparent)
    ctx.fillStyle = '#020617'; // slate-950
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const baseImage = new Image();
    baseImage.crossOrigin = "anonymous";
    baseImage.onload = () => {
      // Draw base favicon in the center
      ctx.drawImage(baseImage, 0, 0, 512, 512);

      const overlayImage = new Image();
      overlayImage.crossOrigin = "anonymous";
      overlayImage.onload = () => {
        // Draw overlay icon in bottom right (taking up ~20-25% to be visible)
        // A small circle in the corner taking up about 15% (sqrt(0.15) ~ 0.38)
        const size = 180; 
        const padding = 32;
        const x = canvas.width - size - padding;
        const y = canvas.height - size - padding;

        // Draw a circle background for the overlay icon
        ctx.beginPath();
        ctx.arc(x + size / 2, y + size / 2, size / 2, 0, 2 * Math.PI);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#10b981'; // brand color
        ctx.stroke();
        ctx.closePath();

        // Draw the overlay icon inside the circle
        const iconPadding = 30;
        ctx.drawImage(overlayImage, x + iconPadding, y + iconPadding, size - 2 * iconPadding, size - 2 * iconPadding);

        resolve(canvas.toDataURL('image/png'));
      };
      
      overlayImage.onerror = () => {
        resolve('/icon.png');
      };
      
      overlayImage.src = overlayIconUrl;
    };
    
    baseImage.onerror = () => {
      resolve('/icon.png'); // Fallback
    };
    
    baseImage.src = '/icon.png';
  });
};
