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

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    provideIonicAngular(),
    provideRouter(routes, withPreloading(PreloadAllModules)),
    provideHttpClient(withInterceptors([loadingInterceptor, authInterceptor])),
    // Handle sign-in deep links from app start, on every page.
    provideAppInitializer(() => {
      inject(AuthService).listenForDeepLink();
    }),
  ],
};
