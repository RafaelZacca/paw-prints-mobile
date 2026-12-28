import { ApplicationConfig, inject, provideAppInitializer } from '@angular/core';
import {
  RouteReuseStrategy,
  provideRouter,
  withPreloading,
  PreloadAllModules,
} from '@angular/router';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular/standalone';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { loadingInterceptor } from '@interceptors/loading.interceptor';
import { authInterceptor } from '@interceptors/auth.interceptor';
import { AuthService } from '@services/auth.service';
import { SignInNonceService } from '@services/sign-in-nonce.service';
import { loadRuntimeConfig } from '@services/runtime-config.service';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    provideIonicAngular(),
    provideRouter(routes, withPreloading(PreloadAllModules)),
    provideHttpClient(withInterceptors([loadingInterceptor, authInterceptor])),
    // Reads the API URL the container was started with; keeps environment.apiUrl when there is none.
    provideAppInitializer(loadRuntimeConfig),
    // Handle sign-in deep links from app start, on every page.
    provideAppInitializer(() => {
      inject(AuthService).listenForDeepLink();
      // A sign-in left unanswered past its lifetime doesn't outlive a restart.
      // Not awaited, so start-up isn't held up by it.
      inject(SignInNonceService).discardExpired();
    }),
  ],
};
