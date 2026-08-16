import React, { useState, useRef, useEffect } from 'react';
import { 
  X, 
  Send, 
  Loader2, 
  Trash2,
  HardHat,
  Crown,
  ChevronRight,
  AlertTriangle,
  Download,
  ExternalLink,
  Youtube,
  Maximize2
} from 'lucide-react';
import { supabase } from '../supabaseClient';
import UnifiedLoader from './UnifiedLoader';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import 'katex/dist/katex.min.css';
import { preprocessLaTeX } from '../utils/latexUtils';

interface Message {
  role: 'user' | 'bot';
  content: string;
}

interface HubNavigatorBotProps {
  themeColor?: string;
  hidden?: boolean;
}

const HubNavigatorBot: React.FC<HubNavigatorBotProps> = ({ themeColor = '#10b981', hidden = false }) => {
  const navigate = useNavigate();
  const isDark = typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false;
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [bgImage, setBgImage] = useState<string | null>(null);
  
  const [monthlyTokens, setMonthlyTokens] = useState(0);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [currentMonth, setCurrentMonth] = useState<string>('');
  const [requestStatus, setRequestStatus] = useState<'NONE' | 'PENDING'>('NONE');
  
  // Dynamic System Settings
  const [instructionTemplate, setInstructionTemplate] = useState<string>('');
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const FREE_LIMIT = 50000;

  // Fallback instruction
  const FALLBACK_INSTRUCTION = `
IDENTITY: HUB-E Class Intelligence. 
CONTEXT: You are the AI assistant for the 'Civil Class Hub'.
RULES:
1. Always refer to the user as {{name}}.
2. Maintain a professional, natural tone.
3. Keep answers concise for Free Tier.
4. Use Markdown for formatting.
  `;

  useEffect(() => {
    fetchAssets();
    const handleOpenRequest = () => handleFabClick();
    window.addEventListener('open-hube-chat', handleOpenRequest);
    return () => window.removeEventListener('open-hube-chat', handleOpenRequest);
  }, [userProfile]);

  const fetchAssets = async () => {
    try {
        const { data: bgData } = await supabase.from('static_photos').select('image_data').limit(1).single();
        if (bgData) setBgImage(bgData.image_data);

        const { data: settingsData } = await supabase
          .from('system_settings')
          .select('key, value')
          .eq('key', 'hub_e_system_instruction')
          .maybeSingle();
        
        if (settingsData) setInstructionTemplate(settingsData.value);
    } catch (e) {}
  };

  useEffect(() => {
    const loadProfile = async () => {
       const { data: { user } } = await supabase.auth.getUser();
       if (user) {
          const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
          setUserProfile(data);
          setRequestStatus(data.ai_access_status || 'NONE');
       }
    };
    loadProfile();
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      initSession();
    }
  }, [isOpen]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const handleFabClick = () => {
    setIsOpen(true);
  };

  const initSession = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const now = new Date();
      const monthKey = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}`;
      setCurrentMonth(monthKey);
      
      const { data: usageData } = await supabase
        .from('user_ai_usage')
        .select('tokens_used')
        .eq('user_id', user.id)
        .eq('month_year', monthKey)
        .maybeSingle();

      if (usageData) {
        setMonthlyTokens(usageData.tokens_used);
        const { data: history } = await supabase
          .from('messages')
          .select('role, content')
          .eq('user_id', user.id)
          .eq('month_key', monthKey)
          .is('chat_id', null)
          .order('created_at', { ascending: true });
        
        setMessages(history || []);
      } else {
        await supabase.from('user_ai_usage').insert([{ user_id: user.id, month_year: monthKey, tokens_used: 0 }]);
        setMonthlyTokens(0);
        setMessages([]);
      }
    }
  };

  const recordTokenUsage = async (tokenCount: number) => {
    if (!userProfile?.id || !currentMonth) return;
    try {
        const { data: usageRes } = await supabase.from('user_ai_usage').select('tokens_used').eq('user_id', userProfile.id).eq('month_year', currentMonth).maybeSingle();
        const { data: profileRes } = await supabase.from('profiles').select('ai_tokens_used').eq('id', userProfile.id).maybeSingle();

        const newMonthlyTotal = (usageRes?.tokens_used || 0) + tokenCount;
        const newGlobalTotal = (profileRes?.ai_tokens_used || 0) + tokenCount;
        
        await Promise.all([
          supabase.from('user_ai_usage').update({ tokens_used: newMonthlyTotal }).eq('user_id', userProfile.id).eq('month_year', currentMonth),
          supabase.from('profiles').update({ ai_tokens_used: newGlobalTotal }).eq('id', userProfile.id)
        ]);
        setMonthlyTokens(newMonthlyTotal);
    } catch (e) { console.error("Quota sync failure:", e); }
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;

    if (monthlyTokens >= FREE_LIMIT) {
      setMessages(prev => [...prev, { role: 'bot', content: "CRITICAL: Free Tier quota (50k) exhausted. Request access to HUB-E Plus for extended logic." }]);
      return;
    }

    const userPrompt = inputValue.trim();
    const newMessages = [...messages, { role: 'user', content: userPrompt } as Message];
    setMessages(newMessages);
    setInputValue('');
    setIsLoading(true);

    try {
      let rawSystemInstruction = instructionTemplate || FALLBACK_INSTRUCTION;
      const userName = userProfile?.full_name?.split(' ').pop() || 'Engineer';
      const systemInstruction = rawSystemInstruction.replace(/{{name}}/g, userName) + "\nNote: You are in 'Surface Mode'. Keep answers brief and natural. Use Markdown.";

      await supabase.from('messages').insert([{ 
        user_id: userProfile.id, 
        month_key: currentMonth, 
        role: 'user', 
        content: userPrompt 
      }]);

      const { data, error } = await supabase.functions.invoke('hub-ai', {
        body: {
          history: messages, // Send prev history for context
          message: userPrompt,
          systemInstruction: systemInstruction,
          model: 'gemini-3-flash-preview',
          tier: 'FREE'
        }
      });

      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);

      const botText = data.text || "Handshake unstable. Logic stream disrupted.";

      setMessages(prev => [...prev, { role: 'bot', content: botText }]);
      
      await supabase.from('messages').insert([{ 
        user_id: userProfile.id, 
        month_key: currentMonth, 
        role: 'bot', 
        content: botText 
      }]);
      
      const usage = data.usageMetadata?.totalTokenCount || Math.ceil((userPrompt.length + botText.length) / 4);
      await recordTokenUsage(usage); 

    } catch (error: any) {
      let errorMsg = error.message || "Protocol Exception.";
      console.error("Hub-E Error:", error);
      
      // Add visual error message to chat
      setMessages(prev => [...prev, { 
        role: 'bot', 
        content: `**SYSTEM ERROR:** ${errorMsg}\n\n*Please try again in a few moments.*` 
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestPremium = async () => {
    if (requestStatus === 'PENDING') return;
    if (!confirm("Dispatch formal request for Premium Intelligence access?")) return;
    
    try {
       await supabase.from('profiles').update({ ai_access_status: 'PENDING' }).eq('id', userProfile.id);
       setRequestStatus('PENDING');
       
       const { data: admins } = await supabase.from('profiles').select('id').eq('role', 'ADMIN');
       if (admins && admins.length > 0) {
          const adminNotifications = admins.map(admin => ({
             user_id: admin.id,
             title: 'AI Access Request',
             body: `${userProfile.full_name} requests HUB-E Plus access.`,
             type: 'ADMIN',
             link: '/users'
          }));
          await supabase.from('user_notifications').insert(adminNotifications);
       }
       alert("Signal dispatched. Admin will review your clearance.");
    } catch (e) {
       alert("Signal blocked.");
    }
  };

  const LinkRenderer = (props: any) => {
    const { href, children } = props;
    const isResource = href?.match(/\.(pdf|zip|docx|xlsx|pptx)$/i);
    const isYoutube = href?.includes('youtube.com') || href?.includes('youtu.be');
    
    if (isResource) {
        return (
            <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 hover:bg-emerald-500/20 transition-all my-2 no-underline group">
                <Download className="w-4 h-4 group-hover:scale-110 transition-transform" />
                <span className="text-xs font-bold uppercase tracking-wide">Download Resource</span>
            </a>
        );
    }

    if (isYoutube) {
        return (
            <a href={href} target="_blank" rel="noopener noreferrer" className="block my-2 no-underline group">
                <div className="bg-red-500/5 border border-red-500/20 rounded-xl p-3 flex items-center gap-3 hover:bg-red-500/10 transition-all">
                    <div className="w-10 h-10 bg-red-500/10 rounded-lg flex items-center justify-center text-red-500">
                        <Youtube className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-red-400 truncate">{children}</p>
                        <p className="text-[9px] text-red-400/60 uppercase tracking-widest">Watch Video</p>
                    </div>
                    <ExternalLink className="w-4 h-4 text-red-400/50 group-hover:text-red-400" />
                </div>
            </a>
        );
    }

    return (
        <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 underline decoration-blue-400/30 underline-offset-4 transition-colors">
            {children} <ExternalLink className="w-3 h-3" />
        </a>
    );
  };

  return (
    <>
      <button 
        onClick={handleFabClick}
        className={`fixed bottom-24 lg:bottom-6 right-6 z-[600] w-14 h-14 sm:w-16 sm:h-16 rounded-[2rem] flex items-center justify-center shadow-2xl border-4 border-white dark:border-slate-800 transition-all duration-500 hover:scale-110 active:scale-95 group ${(isOpen || hidden) ? 'scale-0 pointer-events-none' : 'scale-100'} ${hidden ? 'opacity-0' : 'opacity-100'}`}
        style={{ backgroundColor: isDark ? '#0f172a' : themeColor }}
      >
        <BotIcon style={{ color: isDark ? themeColor : 'white' }} className="w-8 h-8 group-hover:rotate-12 transition-transform" />
      </button>

      <div className={`fixed inset-y-0 right-0 z-[550] flex transition-all duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${isOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'}`}>
        <div className="w-[85vw] sm:w-[50vw] max-md:w-screen bg-brand-surface shadow-[-40px_0_100px_rgba(0,0,0,0.4)] flex flex-col border-l dark:border-white/5 overflow-hidden">
          
          <div className="flex-1 flex flex-col min-w-0 relative h-full">
            {bgImage && (
              <div className="absolute inset-0 z-0 opacity-10 pointer-events-none grayscale brightness-50">
                 <img src={bgImage} className="w-full h-full object-cover blur-3xl" alt="" />
              </div>
            )}

            <header className="h-20 border-b dark:border-white/5 flex items-center justify-between px-8 bg-brand-surface/80 backdrop-blur-2xl z-10 shrink-0">
              <div className="flex flex-col leading-none">
                  <h3 className="text-sm font-black uppercase tracking-[0.2em] flex items-center gap-2 text-brand-text">HUB-E <div className="w-2 h-2 rounded-full bg-brand animate-pulse"></div></h3>
                  <span className="text-[7px] font-black text-brand-muted uppercase mt-1">Tier: Free | Surface Mode</span>
              </div>
              <div className="flex items-center gap-4">
                 <button onClick={() => setIsOpen(false)} className="p-2.5 bg-brand-island hover:bg-rose-500/10 hover:text-rose-500 rounded-xl transition-all"><X className="w-5 h-5 text-brand-muted" /></button>
              </div>
            </header>

            {(userProfile?.ai_tier === 'FREE' || !userProfile?.ai_tier) && (
               <div className="bg-gradient-to-r from-brand to-emerald-600 p-3 text-white flex items-center justify-between z-10 shadow-lg">
                  <div className="flex items-center gap-2">
                     <Crown className="w-4 h-4 text-yellow-300 animate-pulse" />
                     <p className="text-[9px] font-black uppercase tracking-widest">Upgrade to HUB-E Plus</p>
                  </div>
                  <button 
                    onClick={handleRequestPremium}
                    disabled={requestStatus === 'PENDING'}
                    className="px-3 py-1.5 bg-white text-brand rounded-lg text-[8px] font-black uppercase tracking-widest hover:brightness-110 active:scale-95 transition-all disabled:opacity-50"
                  >
                     {requestStatus === 'PENDING' ? 'Request Sent' : 'Request Access'}
                  </button>
               </div>
            )}

            <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 no-scrollbar z-10 scroll-smooth">
              {messages.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-20 grayscale">
                   <HardHat className="w-24 h-24 text-brand-muted" />
                   <p className="text-[10px] font-black uppercase tracking-[0.5em]">Initialize Hub Handshake</p>
                </div>
              )}
              {messages.map((msg, idx) => (
                <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-3 duration-500`}>
                  <div className={`p-3.5 rounded-2xl md:rounded-3xl text-xs md:text-sm max-w-[92%] shadow-xl transition-all ${
                    msg.role === 'user' ? 'bg-slate-900 text-white rounded-tr-none border border-white/5' : 'bg-brand-surface dark:bg-slate-800 text-brand-text rounded-tl-none border border-slate-200 dark:border-white/5'
                  }`}>
                    {msg.content.includes("SYSTEM ERROR") && <AlertTriangle className="w-4 h-4 text-rose-500 mb-2" />}
                    <div className="leading-relaxed font-medium">
                      {msg.role === 'bot' ? (
                        <div className="markdown-body">
                           <ReactMarkdown 
                             remarkPlugins={[remarkMath, remarkGfm]} 
                             rehypePlugins={[rehypeKatex]}
                             components={{
                               a: LinkRenderer,
                               h1: ({node, ...props}) => <h1 className="text-base font-black uppercase mt-4 mb-2 text-brand-text" {...props} />,
                               h2: ({node, ...props}) => <h2 className="text-sm font-black uppercase mt-3 mb-1 text-brand-text/90" {...props} />,
                               h3: ({node, ...props}) => <h3 className="text-xs font-bold uppercase mt-2 mb-1 text-brand-text/80" {...props} />,
                               p: ({node, ...props}) => <p className="mb-2 leading-relaxed opacity-90" {...props} />,
                               ul: ({node, ...props}) => <ul className="list-disc ml-4 mb-2 space-y-1 opacity-90" {...props} />,
                               ol: ({node, ...props}) => <ol className="list-decimal ml-4 mb-2 space-y-1 opacity-90" {...props} />,
                               li: ({node, ...props}) => <li className="pl-1" {...props} />,
                               strong: ({node, ...props}) => <strong className="font-bold text-brand" {...props} />,
                               code: ({node, ...props}) => <code className="bg-black/10 dark:bg-black/30 px-1.5 py-0.5 rounded text-[10px] font-mono text-brand" {...props} />,
                               pre: ({node, ...props}) => <pre className="bg-black/10 dark:bg-black/30 p-3 rounded-xl overflow-x-auto mb-2 text-[10px] font-mono" {...props} />,
                               blockquote: ({node, ...props}) => <blockquote className="border-l-4 border-brand/20 pl-3 italic opacity-70 my-2" {...props} />,
                             }}
                           >
                             {preprocessLaTeX(msg.content)}
                           </ReactMarkdown>
                        </div>
                      ) : msg.content}
                    </div>
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex justify-start">
                   <div className="p-4 bg-brand-surface rounded-3xl rounded-tl-none border border-slate-200 dark:border-white/5 shadow-2xl flex items-center justify-center">
                      <UnifiedLoader size="sm" variant="default" />
                   </div>
                </div>
              )}
            </div>

            <div className="px-6 py-2 bg-brand-surface/90 backdrop-blur border-t dark:border-white/5 z-10">
               <div className="flex justify-between text-[7px] font-black uppercase tracking-widest text-brand-muted mb-1">
                  <span>Logic Quota</span>
                  <span>{Math.min(100, (monthlyTokens/FREE_LIMIT)*100).toFixed(0)}% Used</span>
               </div>
               <div className="w-full h-1 bg-brand-island rounded-full overflow-hidden">
                  <div className={`h-full transition-all duration-1000 ${monthlyTokens > FREE_LIMIT ? 'bg-rose-500' : 'bg-brand'}`} style={{ width: `${Math.min(100, (monthlyTokens/FREE_LIMIT)*100)}%` }}></div>
               </div>
            </div>

            <div className="p-4 md:p-6 bg-brand-surface/80 backdrop-blur-2xl z-10 shrink-0">
              <div className="flex gap-3 md:gap-4">
                <input 
                  className="flex-1 bg-brand-island border border-slate-200 dark:border-white/5 rounded-[1.5rem] px-5 md:px-8 py-3.5 md:py-5 outline-none text-xs md:text-sm shadow-inner focus:ring-4 focus:ring-brand/10 transition-all placeholder:text-brand-muted/40 text-brand-text" 
                  placeholder="Dispatch query..."
                  value={inputValue}
                  onChange={e => setInputValue(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleSendMessage()}
                />
                <button 
                  onClick={handleSendMessage}
                  disabled={isLoading || !inputValue.trim()}
                  className="p-3.5 md:p-5 bg-brand text-white rounded-[1.5rem] shadow-2xl hover:brightness-110 transition-all flex items-center justify-center active:scale-90 disabled:opacity-30 min-w-[3.5rem]"
                >
                  {isLoading ? <UnifiedLoader size="sm" style={{ '--loader-primary': '#ffffff', '--loader-secondary': 'rgba(255,255,255,0.4)' } as React.CSSProperties} /> : <Send className="w-5 h-5 md:w-6 md:h-6" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

const BotIcon = ({ className, style }: any) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={className} style={style}>
    <path d="M12 8V4H8" />
    <rect width="16" height="12" x="4" y="8" rx="3" />
    <path d="M2 14h2" />
    <path d="M20 14h2" />
    <path d="M15 13v2" />
    <path d="M9 13v2" />
  </svg>
);

export default HubNavigatorBot;
