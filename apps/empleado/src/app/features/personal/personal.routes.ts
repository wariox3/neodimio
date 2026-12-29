import { Routes } from '@angular/router';

export const PERSONAL_ROUTES: Routes = [
  {
    path: 'perfil',
    loadComponent: () =>
      import('./pages/personal-perfil-page/personal-perfil-page.component').then(
        (m) => m.PersonalPerfilPageComponent,
      ),
  },
  { path: '', redirectTo: 'perfil', pathMatch: 'full' },
];
