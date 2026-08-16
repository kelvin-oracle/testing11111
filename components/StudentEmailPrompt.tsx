import React, { useState } from "react";
import { supabase } from "../supabaseClient";
import { Mail, CheckCircle2 } from "lucide-react";
import UnifiedLoader from "./UnifiedLoader";

const StudentEmailPrompt = ({
  profile,
  onComplete,
}: {
  profile: any;
  onComplete: () => void;
}) => {
  const [username, setUsername] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const dotCount = (username.match(/\./g) || []).length;
    if (dotCount !== 1) {
      setError("Invalid format. Must include exactly one dot (e.g. agaba.kelvinsunday)");
      return;
    }
    
    const email = `${username}@students.mak.ac.ug`;
    
    setSubmitting(true);
    setError("");
    const { error: updateError } = await supabase
      .from("profiles")
      .update({ student_email: email })
      .eq("id", profile.id);
    setSubmitting(false);
    if (updateError) {
      setError(updateError.message);
    } else {
      onComplete();
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-brand-surface w-full max-w-md rounded-[2rem] p-8 shadow-2xl border border-white/5 animate-in fade-in zoom-in-95 duration-500">
        <div className="w-16 h-16 bg-brand-island rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
          <Mail className="w-8 h-8 text-brand" />
        </div>
        <h2 className="text-2xl font-black text-center text-brand-text mb-2 tracking-tight">
          Student Email Required
        </h2>
        <p className="text-center text-sm font-medium text-brand-muted mb-8 leading-relaxed">
          Please provide your Makerere University student email to access
          Structures student software and continue using Civil Class Hub.
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-brand-muted ml-2">
              Academic Email
            </label>
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center bg-brand-island border border-slate-200 dark:border-white/5 rounded-2xl p-2 focus-within:ring-2 focus-within:ring-brand focus-within:border-transparent transition-all gap-2">
                <input
                  type="text"
                  value={username}
                  onChange={(e) => {
                    const val = e.target.value.toLowerCase().replace(/[0-9@\s]/g, "");
                    setUsername(val);
                    setError("");
                  }}
                  placeholder="agaba.kelvinsunday"
                  className="w-full bg-transparent px-3 py-2 text-sm font-bold text-brand-text placeholder-slate-400 focus:outline-none min-w-0 flex-1"
                  required
                />
                <div className="shrink-0 bg-brand/10 dark:bg-white/10 px-3 py-2 rounded-xl text-xs font-black text-brand text-center whitespace-nowrap">
                  @students.mak.ac.ug
                </div>
              </div>

              {username && (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center justify-between animate-in fade-in duration-200">
                  <span className="text-[9px] uppercase tracking-wider text-emerald-600/70 dark:text-emerald-400/70">Full Address:</span>
                  <span className="truncate ml-2 text-xs font-black">{username}@students.mak.ac.ug</span>
                </div>
              )}

              <p className="text-[10px] text-brand-muted font-medium ml-1">If your name is Agaba Kelvin Sunday, enter <span className="font-bold text-brand">agaba.kelvinsunday</span> only.</p>
              {error && (
                <p className="text-xs font-bold text-rose-500 mt-2 text-center">
                  {error}
                </p>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !username}
            className="w-full py-4 bg-brand text-white font-black uppercase text-xs tracking-widest rounded-2xl shadow-xl shadow-brand/20 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:scale-100"
          >
            {submitting ? (
              <UnifiedLoader size="sm" variant="light" />
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" /> Save & Continue
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default StudentEmailPrompt;
