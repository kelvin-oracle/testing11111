import React from 'react';

interface EmptyStateProps {
  icon: React.ElementType;
  title: string;
  description: string;
  action?: {
    label: string;
    icon: React.ElementType;
    onClick: () => void;
  };
  secondaryAction?: {
    label: string;
    icon: React.ElementType;
    onClick: () => void;
  };
}

const EmptyState: React.FC<EmptyStateProps> = ({ icon: Icon, title, description, action, secondaryAction }) => {
  return (
    <div className="flex flex-col items-center justify-center text-center p-8 min-h-[280px] gap-4 w-full">
      <div className="w-20 h-20 rounded-3xl bg-brand-island flex items-center justify-center border border-brand-glass-border">
        <Icon size={32} className="text-brand-muted" />
      </div>
      
      <h3 className="text-brand-text font-black text-lg">{title}</h3>
      <p className="text-brand-muted text-sm max-w-xs leading-relaxed">{description}</p>
      
      {action && (
        <button 
          onClick={action.onClick}
          className="flex items-center gap-2 px-6 py-3 bg-brand text-white rounded-2xl font-black text-sm shadow-lg shadow-brand/20 hover:opacity-90 transition-opacity mt-2"
        >
          <action.icon size={16} />
          {action.label}
        </button>
      )}
      
      {secondaryAction && (
        <button 
          onClick={secondaryAction.onClick}
          className="flex items-center gap-2 px-6 py-3 bg-brand-island text-brand-muted rounded-2xl font-black text-sm border border-brand-glass-border hover:text-brand transition-colors"
        >
          <secondaryAction.icon size={16} />
          {secondaryAction.label}
        </button>
      )}
    </div>
  );
};

export default EmptyState;
