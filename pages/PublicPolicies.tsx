
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import PolicyViewer from '../components/PolicyViewer';
import { ArrowLeft, HardHat, FileText, Shield } from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';

const PublicPolicies: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'PRIVACY' | 'TERMS'>('PRIVACY');
  const [policies, setPolicies] = useState({ privacy: '', terms: '' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPolicies();
  }, []);

  const fetchPolicies = async () => {
    const waiter = new Promise(resolve => setTimeout(resolve, 2000));
    try {
      const { data } = await supabase.from('system_settings').select('*').in('key', ['privacy_policy_text', 'terms_text']);
      if (data) {
        setPolicies({
          privacy: data.find((s: any) => s.key === 'privacy_policy_text')?.value || 'No policy defined.',
          terms: data.find((s: any) => s.key === 'terms_text')?.value || 'No terms defined.'
        });
      }
    } catch (err) { console.error(err); } 
    finally { 
      await waiter;
      setLoading(false); 
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6 md:p-12 font-inter">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
           <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-emerald-500/10 rounded-2xl flex items-center justify-center border border-emerald-500/20">
                 <HardHat className="w-6 h-6 text-emerald-500" />
              </div>
              <div>
                 <h1 className="text-2xl font-black uppercase tracking-tight">Public Registry Policies</h1>
                 <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Civil Class Hub • Transparency Node</p>
              </div>
           </div>
           <button onClick={() => navigate('/login')} className="px-6 py-3 bg-white/5 hover:bg-white/10 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2">
              <ArrowLeft className="w-4 h-4" /> Return to Hub
           </button>
        </div>

        <div className="flex gap-2 p-1 bg-white/5 rounded-2xl border border-white/5 w-fit">
           <button 
             onClick={() => setActiveTab('PRIVACY')}
             className={`px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${activeTab === 'PRIVACY' ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
           >
             <Shield className="w-3.5 h-3.5" /> Privacy Policy
           </button>
           <button 
             onClick={() => setActiveTab('TERMS')}
             className={`px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${activeTab === 'TERMS' ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
           >
             <FileText className="w-3.5 h-3.5" /> Terms & Conditions
           </button>
        </div>

        <div className="bg-slate-900 rounded-[3rem] p-8 md:p-12 border border-white/5 shadow-2xl min-h-[60vh] flex flex-col justify-center">
           {loading ? (
             <div className="flex flex-col items-center justify-center gap-4">
                <UnifiedLoader />
                <p className="text-slate-500 uppercase text-xs font-black tracking-widest">Loading Policies...</p>
             </div>
           ) : (
             <PolicyViewer content={activeTab === 'PRIVACY' ? policies.privacy : policies.terms} />
           )}
        </div>
      </div>
    </div>
  );
};

export default PublicPolicies;
