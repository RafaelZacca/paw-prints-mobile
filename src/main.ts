import { inject, provideAppInitializer } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  RouteReuseStrategy,
  provideRouter,
  withPreloading,
  PreloadAllModules,
} from '@angular/router';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular/standalone';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { loadingInterceptor } from '@interceptors/loading.interceptor';
import { registerAppIcons } from '@shared/utils/icon.utils';

import { routes } from './app/app.routes';
import { AppComponent } from './app/app.component';
import { authInterceptor } from '@interceptors/auth.interceptor';
import { AuthService } from '@services/auth.service';

registerAppIcons();

bootstrapApplication(AppComponent, {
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
});
