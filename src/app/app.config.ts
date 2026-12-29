import { ApplicationConfig, LOCALE_ID, inject, provideAppInitializer } from '@angular/core';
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
import { APP_LANGUAGE, TRANSLATIONS_PATH, loadTranslations } from '@services/translation-loader';
import { APP_LOCALES } from '@shared/utils/app-language.utils';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    provideIonicAngular(),
    provideRouter(routes, withPreloading(PreloadAllModules)),
    provideHttpClient(withInterceptors([loadingInterceptor, authInterceptor])),
    // Reads the API URL the container was started with; keeps environment.apiUrl when there is none.
    provideAppInitializer(loadRuntimeConfig),
    // Dates follow the UI language: "5 de marzo de 2026" or "March 5, 2026".
    { provide: LOCALE_ID, useFactory: () => APP_LOCALES[inject(APP_LANGUAGE)] },
    // The translation files are read straight from the backend, so no token or spinner goes with them.
    provideTranslateService({
      loader: provideTranslateHttpLoader({
        prefix: TRANSLATIONS_PATH,
        suffix: '.json',
        useHttpBackend: true,
      }),
    }),
    // Loads the UI text before the first screen, so pages can call instant(). It runs alongside the
    // other initializers, so code they start (sign-in deep links) must wait with getAsync() instead.
    provideAppInitializer(loadTranslations),
    // Handle sign-in deep links from app start, on every page.
    provideAppInitializer(() => {
      inject(AuthService).listenForDeepLink();
      // A sign-in left unanswered past its lifetime doesn't outlive a restart.
      // Not awaited, so start-up isn't held up by it.
      inject(SignInNonceService).discardExpired();
    }),
  ],
};
