
import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { HardHat } from 'lucide-react';

const AuthLayout: React.FC = () => {
  const [images, setImages] = useState<string[]>([]);
  const [currentImgIndex, setCurrentImgIndex] = useState(0);
  const location = useLocation();

  // Determine if we should hide the side branding for a centered layout
  const isCenteredView = location.pathname.includes('/signup/complete') || location.pathname.includes('/signup/security');

  useEffect(() => {
    // Check platform
    const isMobile = window.innerWidth < 768;
    const platform = isMobile ? 'MOBILE' : 'DESKTOP';
    
    // 1. Try to load from cache first for instant render
    const cached = localStorage.getItem(`auth_bg_cache_${platform}`);
    if (cached) {
      try {
        setImages(JSON.parse(cached));
      } catch (e) {
        console.warn("Cache parse failed");
      }
    }
    // 2. Fetch fresh in background
    fetchBackgrounds(platform);
  }, []);

  const fetchBackgrounds = async (platform: string) => {
    try {
      // Prioritize platform specific images, fallback to generic (null platform or DESKTOP default)
      let { data } = await supabase.from('static_photos')
        .select('image_data')
        .eq('platform', platform)
        .order('updated_at');
      
      // Fallback if no specific platform images found
      if (!data || data.length === 0) {
         const { data: fallback } = await supabase.from('static_photos')
            .select('image_data')
            .eq('platform', 'DESKTOP') // Default fallback
            .order('updated_at');
         data = fallback;
      }

      if (data && data.length > 0) {
        const imageUrls = data.map((d: any) => d.image_data);
        setImages(imageUrls);
        
        // Safe Storage Logic
        try {
          localStorage.setItem(`auth_bg_cache_${platform}`, JSON.stringify(imageUrls));
        } catch (storageErr) {
          console.warn("Local Storage Full/Error:", storageErr);
          // Optional: Clear old keys if needed, or just ignore caching this time
        }
        
        // Preload first image
        const firstImg = new Image();
        firstImg.src = imageUrls[0];
      }
    } catch (err) {
      console.error('Auth BG Error:', err);
    }
  };

  useEffect(() => {
    if (images.length > 1) {
      const slideTimer = setInterval(() => {
        setCurrentImgIndex((idx) => (idx + 1) % images.length);
      }, 9000);
      return () => clearInterval(slideTimer);
    }
  }, [images]);

  // Preload the next image whenever the current index changes
  useEffect(() => {
    if (images.length > 0) {
      const nextIdx = (currentImgIndex + 1) % images.length;
      const nextImg = new Image();
      nextImg.src = images[nextIdx];
    }
  }, [currentImgIndex, images]);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-slate-900 animate-in fade-in duration-1000">
      {/* Shared Background Slideshow */}
      <div className="absolute inset-0 z-0 bg-slate-950">
        {images.length > 0 ? (
          images.map((src, idx) => (
            <div 
              key={idx} 
              className={`absolute inset-0 transition-opacity duration-[3000ms] ease-in-out ${
                idx === currentImgIndex ? 'opacity-100 scale-110' : 'opacity-0 scale-100'
              } transform transition-transform duration-[25000ms]`}
            >
              <img src={src} className="w-full h-full object-cover" alt="" />
            </div>
          ))
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-900 via-slate-900 to-black" />
        )}
        <div className="absolute inset-0 bg-black/40 backdrop-brightness-75" />
      </div>

      <div className="relative z-10 flex flex-col md:flex-row min-h-screen">
        {/* Side Branding - Persistent and appears with the background, hidden on centered views */}
        {!isCenteredView && (
          <div className="hidden md:flex md:w-1/2 flex-col justify-end p-16 text-white drop-shadow-2xl animate-in slide-in-from-left-10 duration-1000">
            <div className="mb-8 w-20 h-20 bg-white/10 backdrop-blur-[20px] rounded-3xl flex items-center justify-center border border-white/20 shadow-2xl animate-hub-fade">
              <HardHat className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-6xl font-black mb-4 tracking-tighter leading-none">
              Civil Class<br/><span className="text-emerald-400">Hub.</span>
            </h2>
            <p className="text-white/80 max-w-md font-medium text-lg leading-relaxed">
              Access restricted to approved class members only. Manage assignments, Access resources, and AI learning tools.
            </p>
          </div>
        )}

        {/* View container where screens morph - Only revealed after bg is ready */}
        <div className={`flex-1 flex items-center justify-center p-4 md:p-12 relative ${isCenteredView ? 'w-full' : ''}`}>
          <Outlet />
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
