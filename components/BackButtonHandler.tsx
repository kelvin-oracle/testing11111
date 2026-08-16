import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { App as CapacitorApp } from '@capacitor/app';

export const backButtonInterceptors: (() => boolean)[] = [];

export const registerBackInterceptor = (fn: () => boolean) => {
  backButtonInterceptors.push(fn);
  return () => {
    const idx = backButtonInterceptors.indexOf(fn);
    if (idx !== -1) backButtonInterceptors.splice(idx, 1);
  };
};

const BackButtonHandler: React.FC = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const setupBackButton = async () => {
      await CapacitorApp.addListener('backButton', ({ canGoBack }) => {
        for (let i = backButtonInterceptors.length - 1; i >= 0; i--) {
          const handled = backButtonInterceptors[i]();
          if (handled) return; 
        }

        if (canGoBack) {
          navigate(-1);
        } else {
          CapacitorApp.exitApp();
        }
      });
    };
    setupBackButton();

    return () => {
      CapacitorApp.removeAllListeners();
    };
  }, [navigate]);

  return null;
};

export default BackButtonHandler;
