import { Routes } from '@angular/router';
import { authGuard } from '@guards/auth.guard';

// Signed-in screens (tabs, pet details, pet creation, medical record creation) use authGuard.
export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full',
  },
  {
    path: 'login',
    loadComponent: () => import('./pages/auth/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'auth/callback',
    loadComponent: () => import('./pages/auth/callback/callback.page').then((m) => m.CallbackPage),
  },
  {
    path: 'tabs',
    canActivate: [authGuard],
    loadChildren: () => import('./shared/components/tabs/tab.routes').then((m) => m.routes),
  },
  {
    path: 'pet-details/:id',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/pet-detail/pet-details.page').then((m) => m.PetDetailsPage),
  },
  {
    path: 'pet-creation',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/pet-creation/pet-creation.page').then((m) => m.PetCreationPage),
  },
  {
    path: 'pet-details/:id/medical-record-creation',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/medical-record-creation/medical-record-creation.page').then(
        (m) => m.MedicalRecordCreationPage,
      ),
  },
  // Unknown URLs go back to the start page, which decides between login and home.
  // Keep this route last.
  {
    path: '**',
    redirectTo: '/',
  },
];
