import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { AppRelease } from '../types';
import { 
  Download, 
  ArrowLeft, 
  ShieldCheck, 
  Share2, 
  PlusSquare,
  Bell,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Copy,
  Smartphone,
  Monitor,
  Apple
} from 'lucide-react';
import UnifiedLoader from '../components/UnifiedLoader';
import MetaTags from '../components/MetaTags';
import { useNavigate } from 'react-router-dom';
import { downloadFile } from '../services/downloadService';
import androidIcon from '../icons/android.svg';
import iosIcon from '../icons/ios.svg';
import windowsIcon from '../icons/windows.svg';

const DownloadPage: React.FC = () => {
  const navigate = useNavigate();
  const [releases, setReleases] = useState<AppRelease[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

  // Accordion state for detailed instructions
  const [activeGuide, setActiveGuide] = useState<'android' | 'windows' | 'ios' | null>('android');

  useEffect(() => {
    fetchReleases();
  }, []);

  const fetchReleases = async () => {
    try {
      const { data } = await supabase
        .from('app_releases')
        .select('*')
        .order('build_number', { ascending: false });
      setReleases(data || []);
    } catch (err) {
      console.error("Failed to fetch releases:", err);
    } finally {
      setLoading(false);
    }
  };

  const latestAndroid = releases.find(r => r.platform === 'ANDROID');
  const latestWindows = releases.find(r => r.platform === 'WINDOWS');

  const handleDownload = (release: AppRelease | undefined, defaultFilename: string) => {
    if (!release?.file_url) return;
    const finalFilename = release.version 
      ? `Civil_Class_Hub_v${release.version}.${defaultFilename.split('.').pop()}`
      : defaultFilename;
    downloadFile(release.file_url, finalFilename);
  };

  const copyReleaseLink = async (url: string | undefined, platformName: string) => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(platformName);
      setTimeout(() => setCopiedLink(null), 3000);
    } catch (e) {
      console.error("Copy error:", e);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center flex-col gap-4">
        <UnifiedLoader size="lg" variant="light" />
        <p className="text-xs font-semibold text-slate-400">
          Loading downloads...
        </p>
      </div>
    );
  }

  return (
    <>
      <MetaTags 
        title="Download Center & Apps | Civil Class Hub" 
        description="Get official Civil Class Hub applications for Android, Windows, and iOS."
      />

      <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8 font-sans">
        <div className="max-w-4xl mx-auto space-y-6">
          
          {/* Header Banner */}
          <div className="bg-slate-900 p-6 md:p-8 rounded-2xl border border-slate-800 shadow-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 text-emerald-400 text-xs font-semibold border border-emerald-500/20">
                Official Apps & Releases
              </span>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
                Download Civil Class Hub
              </h1>
              <p className="text-slate-400 text-sm max-w-xl leading-relaxed">
                Install our official mobile and desktop applications for faster access, offline support, and push notifications.
              </p>
            </div>

            <button 
              onClick={() => navigate('/')} 
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-medium transition-all flex items-center gap-2 border border-slate-700 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Web App
            </button>
          </div>

          {/* Platform Switcher Tabs */}
          <div className="grid grid-cols-3 gap-2 bg-slate-900 p-1.5 rounded-xl border border-slate-800">
            <button 
              onClick={() => setActiveGuide('android')}
              className={`py-2.5 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2 ${
                activeGuide === 'android' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Smartphone className="w-4 h-4" /> Android
            </button>
            <button 
              onClick={() => setActiveGuide('windows')}
              className={`py-2.5 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2 ${
                activeGuide === 'windows' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Monitor className="w-4 h-4" /> Windows
            </button>
            <button 
              onClick={() => setActiveGuide('ios')}
              className={`py-2.5 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2 ${
                activeGuide === 'ios' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Apple className="w-4 h-4" /> iOS / Web App
            </button>
          </div>

          {/* 1. ANDROID PLATFORM CARD */}
          <div className="bg-slate-900 rounded-2xl p-6 md:p-8 border border-slate-800 shadow-md space-y-6">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-6 border-b border-slate-800">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-slate-800 rounded-xl flex items-center justify-center text-emerald-400 border border-slate-700 shrink-0">
                  <img src={androidIcon} alt="Android" className="w-7 h-7" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold text-white">Android App (.apk)</h2>
                    {latestAndroid && (
                      <span className="bg-slate-800 text-slate-300 px-2.5 py-0.5 rounded-md text-xs font-medium border border-slate-700">
                        v{latestAndroid.version || '1.0'}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-400 text-xs mt-1 leading-relaxed">
                    Compatible with Android phones and tablets running Android 7.0 or higher.
                  </p>
                </div>
              </div>

              <div className="w-full md:w-auto shrink-0 flex flex-col sm:flex-row gap-2">
                {latestAndroid ? (
                  <>
                    <button 
                      onClick={() => handleDownload(latestAndroid, 'Civil_Class_Hub.apk')}
                      className="w-full sm:w-auto px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition-all shadow-md active:scale-95"
                    >
                      <Download className="w-4 h-4" /> Download for Android
                    </button>
                    <button 
                      onClick={() => copyReleaseLink(latestAndroid.file_url, 'Android')}
                      className="px-3 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 border border-slate-700 active:scale-95 transition-all"
                      title="Copy Direct Download Link"
                    >
                      <Copy className="w-4 h-4" />
                      {copiedLink === 'Android' ? 'Copied' : 'Copy Link'}
                    </button>
                  </>
                ) : (
                  <span className="px-5 py-2.5 bg-slate-800 text-slate-400 rounded-xl text-xs font-medium text-center border border-slate-700">
                    Coming Soon
                  </span>
                )}
              </div>
            </div>

            {/* Android Instructions Accordion */}
            <div>
              <button 
                onClick={() => setActiveGuide(activeGuide === 'android' ? null : 'android')}
                className="w-full flex items-center justify-between py-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
              >
                <span className="flex items-center gap-2">
                  <HelpCircle className="w-4 h-4" /> Installation Guide for Android
                </span>
                {activeGuide === 'android' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {activeGuide === 'android' && (
                <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
                    <span className="text-xs font-bold text-emerald-400 block">Step 1</span>
                    <p className="font-semibold text-white">Download the APK</p>
                    <p className="text-slate-400 text-[11px] leading-relaxed">Tap the Download button above to start downloading the package.</p>
                  </div>
                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
                    <span className="text-xs font-bold text-emerald-400 block">Step 2</span>
                    <p className="font-semibold text-white">Allow Installation</p>
                    <p className="text-slate-400 text-[11px] leading-relaxed">If prompted by your browser, allow installs from unknown sources.</p>
                  </div>
                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
                    <span className="text-xs font-bold text-emerald-400 block">Step 3</span>
                    <p className="font-semibold text-white">Open & Install</p>
                    <p className="text-slate-400 text-[11px] leading-relaxed">Tap the downloaded file from your browser notifications to install.</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 2. WINDOWS PLATFORM CARD */}
          <div className="bg-slate-900 rounded-2xl p-6 md:p-8 border border-slate-800 shadow-md space-y-6">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-6 border-b border-slate-800">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-slate-800 rounded-xl flex items-center justify-center text-emerald-400 border border-slate-700 shrink-0">
                  <img src={windowsIcon} alt="Windows" className="w-7 h-7" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold text-white">Windows Desktop App (.exe)</h2>
                    {latestWindows && (
                      <span className="bg-slate-800 text-slate-300 px-2.5 py-0.5 rounded-md text-xs font-medium border border-slate-700">
                        v{latestWindows.version || '1.0'}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-400 text-xs mt-1 leading-relaxed">
                    Designed for Windows 10 and Windows 11 (64-bit).
                  </p>
                </div>
              </div>

              <div className="w-full md:w-auto shrink-0 flex flex-col sm:flex-row gap-2">
                {latestWindows ? (
                  <>
                    <button 
                      onClick={() => handleDownload(latestWindows, 'Civil_Class_Hub_Setup.exe')}
                      className="w-full sm:w-auto px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition-all shadow-md active:scale-95"
                    >
                      <Download className="w-4 h-4" /> Download for Windows
                    </button>
                    <button 
                      onClick={() => copyReleaseLink(latestWindows.file_url, 'Windows')}
                      className="px-3 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 border border-slate-700 active:scale-95 transition-all"
                      title="Copy Direct Download Link"
                    >
                      <Copy className="w-4 h-4" />
                      {copiedLink === 'Windows' ? 'Copied' : 'Copy Link'}
                    </button>
                  </>
                ) : (
                  <span className="px-5 py-2.5 bg-slate-800 text-slate-400 rounded-xl text-xs font-medium text-center border border-slate-700">
                    Coming Soon
                  </span>
                )}
              </div>
            </div>

            {/* Windows Instructions Accordion */}
            <div>
              <button 
                onClick={() => setActiveGuide(activeGuide === 'windows' ? null : 'windows')}
                className="w-full flex items-center justify-between py-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
              >
                <span className="flex items-center gap-2">
                  <HelpCircle className="w-4 h-4" /> Installation Guide for Windows
                </span>
                {activeGuide === 'windows' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {activeGuide === 'windows' && (
                <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
                    <span className="text-xs font-bold text-emerald-400 block">Step 1</span>
                    <p className="font-semibold text-white">Run the Installer</p>
                    <p className="text-slate-400 text-[11px] leading-relaxed">Double-click the downloaded .exe installer file.</p>
                  </div>
                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
                    <span className="text-xs font-bold text-amber-400 block flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" /> Security Notice
                    </span>
                    <p className="font-semibold text-white">Windows SmartScreen</p>
                    <p className="text-slate-400 text-[11px] leading-relaxed">If SmartScreen appears, click <span className="text-white font-semibold">More info</span> then <span className="text-white font-semibold">Run anyway</span>.</p>
                  </div>
                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
                    <span className="text-xs font-bold text-emerald-400 block">Step 3</span>
                    <p className="font-semibold text-white">Open Application</p>
                    <p className="text-slate-400 text-[11px] leading-relaxed">Launch the app anytime from your Desktop or Start Menu.</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3. IOS / PWA PLATFORM CARD */}
          <div className="bg-slate-900 rounded-2xl p-6 md:p-8 border border-slate-800 shadow-md space-y-6">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-6 border-b border-slate-800">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-slate-800 rounded-xl flex items-center justify-center text-emerald-400 border border-slate-700 shrink-0">
                  <img src={iosIcon} alt="iOS" className="w-7 h-7" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold text-white">iOS Web App (PWA)</h2>
                    <span className="bg-slate-800 text-slate-300 px-2.5 py-0.5 rounded-md text-xs font-medium border border-slate-700">
                      Safari App
                    </span>
                  </div>
                  <p className="text-slate-400 text-xs mt-1 leading-relaxed">
                    Install Civil Class Hub directly to your iPhone or iPad home screen via Safari.
                  </p>
                </div>
              </div>
            </div>

            {/* iOS Instructions Grid */}
            <div>
              <button 
                onClick={() => setActiveGuide(activeGuide === 'ios' ? null : 'ios')}
                className="w-full flex items-center justify-between py-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
              >
                <span className="flex items-center gap-2">
                  <HelpCircle className="w-4 h-4" /> Installation Guide for iPhone & iPad
                </span>
                {activeGuide === 'ios' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {activeGuide === 'ios' && (
                <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-400">Step 1</span>
                      <Share2 className="w-4 h-4 text-slate-400" />
                    </div>
                    <p className="font-semibold text-white">Open in Safari</p>
                    <p className="text-slate-400 text-[11px] leading-relaxed">Open this site in Safari and tap the Share icon at the bottom of your screen.</p>
                  </div>

                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-400">Step 2</span>
                      <PlusSquare className="w-4 h-4 text-slate-400" />
                    </div>
                    <p className="font-semibold text-white">Add to Home Screen</p>
                    <p className="text-slate-400 text-[11px] leading-relaxed">Scroll down the menu and tap <span className="text-white font-medium">Add to Home Screen</span>.</p>
                  </div>

                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-400">Step 3</span>
                      <Bell className="w-4 h-4 text-slate-400" />
                    </div>
                    <p className="font-semibold text-white">Launch & Enable Alerts</p>
                    <p className="text-slate-400 text-[11px] leading-relaxed">Open the app icon on your Home Screen and allow notifications when prompted.</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Security Banner */}
          <div className="bg-slate-900/80 p-5 rounded-2xl border border-slate-800 text-center space-y-1">
            <div className="inline-flex items-center gap-1.5 text-emerald-400 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4" /> Verified & Secure Downloads
            </div>
            <p className="text-slate-400 text-xs max-w-xl mx-auto leading-relaxed">
              All official apps distributed here are scanned, verified, and served securely.
            </p>
          </div>

        </div>
      </div>
    </>
  );
};

export default DownloadPage;

