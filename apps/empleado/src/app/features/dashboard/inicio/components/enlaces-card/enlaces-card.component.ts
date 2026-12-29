import { Component, effect, inject, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { LoadingSpinnerComponent, EmptyStateComponent, ErrorAlertComponent } from '@semantica/ui';
import { ActiveTenantService, extractErrorMessage } from '@semantica/core';
import { ButtonModule } from 'primeng/button';
import { Subscription } from 'rxjs';
import { EnlacesService } from '../../services/enlaces.service';
import { Enlace } from '../../models/enlace.model';

@Component({
  selector: 'app-enlaces-card',
  standalone: true,
  imports: [
    DatePipe,
    LoadingSpinnerComponent,
    EmptyStateComponent,
    ErrorAlertComponent,
    ButtonModule,
  ],
  templateUrl: './enlaces-card.component.html',
  styleUrl: './enlaces-card.component.scss',
})
export class EnlacesCardComponent {
  private readonly enlacesService = inject(EnlacesService);
  private readonly tenantId = inject(ActiveTenantService).tenantId;
  private consulta?: Subscription;

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly enlaces = signal<Enlace[]>([]);

  constructor() {
    // Los enlaces son de cada empresa: se recargan al cambiarla sin salir del inicio.
    effect((onCleanup) => {
      this.tenantId();
      untracked(() => this.loadEnlaces());
      onCleanup(() => this.consulta?.unsubscribe());
    });
  }

  loadEnlaces(): void {
    this.consulta?.unsubscribe();
    this.loading.set(true);
    this.error.set(null);

    this.consulta = this.enlacesService.getEnlaces().subscribe({
      next: (data) => {
        this.enlaces.set(data);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractErrorMessage(err, 'Error al cargar los enlaces'));
        this.loading.set(false);
      },
    });
  }
}
