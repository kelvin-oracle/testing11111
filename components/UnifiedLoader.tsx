
import React from 'react';

interface UnifiedLoaderProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  variant?: 'default' | 'light' | 'dark';
  style?: React.CSSProperties;
}

const UnifiedLoader: React.FC<UnifiedLoaderProps> = ({ size = 'md', className = '', variant = 'default', style: customStyle }) => {
  const sizeClass = size === 'sm' ? 'loader-sm' : '';
  
  // Dynamic style injection for button contexts
  let baseStyle: React.CSSProperties = {};
  if (variant === 'light') {
    // For dark buttons: White primary, translucent white secondary
    baseStyle = { 
      '--loader-primary': '#ffffff', 
      '--loader-secondary': 'rgba(255,255,255,0.3)',
      color: '#ffffff' // Fallback for currentColor
    } as React.CSSProperties;
  } else if (variant === 'dark') {
    // For light buttons: Black primary, translucent black secondary
    baseStyle = { 
      '--loader-primary': '#000000', 
      '--loader-secondary': 'rgba(0,0,0,0.3)',
      color: '#000000' // Fallback for currentColor
    } as React.CSSProperties;
  }

  const finalStyle = { ...baseStyle, ...customStyle };

  return (
    <div 
      className={`loader ${sizeClass} ${className}`} 
      style={finalStyle}
      role="status"
      aria-label="Loading"
    >
      <span className="sr-only">Loading...</span>
    </div>
  );
};

export default UnifiedLoader;
