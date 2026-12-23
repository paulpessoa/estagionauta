import { BrowserRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { Header } from './components/layout/Header';
import { Footer } from './components/Footer';
import { Toaster } from './components/ui/sonner';
import { ThemeProvider } from './components/theme-provider';
import { routes } from './route';
import { Suspense, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import ReviewModal from './components/modals/ReviewModal'
import { HelmetProvider } from 'react-helmet-async';
import { Toaster as ToasterShadcn } from './components/ui/toaster';
import { CookieConsent } from './components/layout/CookieConsent';
import RoverDrawer from './components/rover/RoverDrawer';
import { finishPendingAuth, useCampaign } from './lib/campaign';
import { landings } from './data/landings';
import BackendWakeup from './components/layout/BackendWakeup';

const queryClient = new QueryClient();

import { toast } from 'sonner';
import { BrainCircuit } from 'lucide-react';

function AppLayout() {
  const { user } = useAuth();
  useCampaign(user?.id);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  // Landing pages are full screen, without the app header, footer and assistant
  const isLanding = landings.some((l) => l.path === pathname.replace(/\/$/, ''));

  useEffect(() => {
    if (!user) return;
    const target = finishPendingAuth(user.created_at);
    // Only OAuth and e-mail links land on "/"; anywhere else the page already handled it
    if (target && target !== '/' && window.location.pathname === '/') {
      navigate(target, { replace: true });
    }
  }, [user, navigate]);

  return (
    <div className="flex flex-col min-h-screen">
      {!isLanding && <Header />}
      <main className={isLanding ? 'flex-grow' : 'flex-grow pt-14'}>
        <Suspense fallback={
          <div className="flex items-center justify-center min-h-[60vh] bg-background">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        }>
          <Routes>
            {routes.map(({ path, component: Component }) => (
              <Route key={path} path={path} element={<Component />} />
            ))}
          </Routes>
        </Suspense>
      </main>
      {!isLanding && <Footer />}
      {/* <ReviewModal /> */}
      <CookieConsent />

      {/* Floating Rover Widget - Only visible for authenticated users */}
      {user && !isLanding && <RoverDrawer />}


      {/* Custom keyframe animation for shadow pulsing */}
      <style>{`
        @keyframes pulse-shadow {
          0% {
            transform: scale(0.95);
            box-shadow: 0 0 0 0 rgba(124, 58, 237, 0.7);
          }
          70% {
            transform: scale(1);
            box-shadow: 0 0 0 15px rgba(124, 58, 237, 0);
          }
          100% {
            transform: scale(0.95);
            box-shadow: 0 0 0 0 rgba(124, 58, 237, 0);
          }
        }
      `}</style>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider
        defaultTheme='light'
        forcedTheme='light'
        attribute='class'
        disableTransitionOnChange
        enableSystem={false}
      >
        <HelmetProvider>
          <BrowserRouter>
            <BackendWakeup>
              <AuthProvider>
                <AppLayout />
                <Toaster />
                <ToasterShadcn />
              </AuthProvider>
            </BackendWakeup>
          </BrowserRouter>
        </HelmetProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;