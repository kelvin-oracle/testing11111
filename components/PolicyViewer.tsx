
import React from 'react';

interface PolicyViewerProps {
  content: string;
}

const PolicyViewer: React.FC<PolicyViewerProps> = ({ content }) => {
  // Basic markdown-ish parser to handle the user's formatting requirements
  // without heavy dependencies.
  
  const renderContent = (text: string) => {
    if (!text) return <p className="text-brand-muted italic">No content available.</p>;

    const lines = text.split('\n');
    return lines.map((line, index) => {
      // Headers
      if (line.startsWith('# ')) {
        return <h1 key={index} className="text-xl font-black text-brand-text uppercase tracking-tight mt-6 mb-3">{line.replace('# ', '')}</h1>;
      }
      if (line.startsWith('## ')) {
        return <h2 key={index} className="text-lg font-bold text-brand-text mt-5 mb-2">{line.replace('## ', '')}</h2>;
      }
      if (line.startsWith('### ')) {
        return <h3 key={index} className="text-sm font-bold text-brand-muted uppercase tracking-widest mt-4 mb-2">{line.replace('### ', '')}</h3>;
      }

      // Lists
      if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
        return (
          <div key={index} className="flex gap-3 ml-2 mb-1">
            <div className="w-1.5 h-1.5 rounded-full bg-brand mt-2 shrink-0"></div>
            <p className="text-sm text-brand-text/80 leading-relaxed" dangerouslySetInnerHTML={{__html: formatInline(line.substring(2))}} />
          </div>
        );
      }
      
      // Ordered Lists (basic numeric detection)
      if (/^\d+\./.test(line.trim())) {
         return (
            <div key={index} className="flex gap-2 ml-1 mb-1">
               <span className="font-bold text-brand text-sm">{line.split('.')[0]}.</span>
               <p className="text-sm text-brand-text/80 leading-relaxed" dangerouslySetInnerHTML={{__html: formatInline(line.substring(line.indexOf('.') + 1))}} />
            </div>
         );
      }

      // Blockquotes
      if (line.startsWith('> ')) {
        return <blockquote key={index} className="border-l-4 border-brand pl-4 py-1 my-3 text-brand-muted italic text-sm">{line.replace('> ', '')}</blockquote>;
      }

      // Empty lines
      if (line.trim() === '') {
        return <div key={index} className="h-3"></div>;
      }

      // HTML passthrough for centering or special formatting if admin uses tags
      if (line.includes('<') && line.includes('>')) {
         return <div key={index} className="text-sm text-brand-text/80 leading-relaxed mb-1" dangerouslySetInnerHTML={{__html: formatInline(line)}} />;
      }

      // Standard Paragraph
      return <p key={index} className="text-sm text-brand-text/80 leading-relaxed mb-1" dangerouslySetInnerHTML={{__html: formatInline(line)}} />;
    });
  };

  const formatInline = (text: string) => {
    // Basic bold/italic/underline replacement
    return text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/__(.*?)__/g, '<u>$1</u>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>');
  };

  return (
    <div className="policy-content font-inter">
      {renderContent(content)}
    </div>
  );
};

export default PolicyViewer;
