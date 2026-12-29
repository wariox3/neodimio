import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, catchError, of, switchMap } from 'rxjs';
import { AutoCompleteCompleteEvent, AutoCompleteModule } from 'primeng/autocomplete';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { ProgressBarModule } from 'primeng/progressbar';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { ToastService, extractErrorMessage, trimFormValues } from '@semantica/core';
import {
  ErrorAlertComponent,
  LoadingSpinnerComponent,
  PageHeaderComponent,
  TrimInputDirective,
} from '@semantica/ui';
import { ROUTE_PATHS } from '../../../../core/constants/route-paths.constants';
import {
  CiudadOpcion,
  Identificacion,
  PersonalPerfil,
  PersonalPerfilRequest,
} from '../../models/personal-perfil.model';
import { PersonalPerfilService } from '../../services/personal-perfil.service';

/**
 * Perfil personal del usuario. No depende de la empresa elegida. Ningún dato es
 * obligatorio: se puede guardar por partes y el porcentaje indica lo que falta.
 */
@Component({
  selector: 'app-personal-perfil-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    AutoCompleteModule,
    ButtonModule,
    DatePickerModule,
    InputTextModule,
    MessageModule,
    ProgressBarModule,
    SelectModule,
    TextareaModule,
    ErrorAlertComponent,
    LoadingSpinnerComponent,
    PageHeaderComponent,
    TrimInputDirective,
  ],
  templateUrl: './personal-perfil-page.component.html',
  styleUrl: './personal-perfil-page.component.scss',
})
export class PersonalPerfilPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly personalPerfilService = inject(PersonalPerfilService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly busquedaCiudad = new Subject<string>();

  readonly rutaCuenta = ROUTE_PATHS.dashboard.perfil;
  readonly fechaMinima = new Date(1900, 0, 1);
  readonly fechaMaxima = new Date();
  readonly resumenMax = 2000;

  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly saving = signal(false);
  readonly saveError = signal<string | null>(null);
  readonly perfil = signal<PersonalPerfil | null>(null);
  readonly identificaciones = signal<Identificacion[]>([]);
  readonly ciudades = signal<CiudadOpcion[]>([]);

  readonly nombreCompleto = computed(() => {
    const perfil = this.perfil();
    return [perfil?.nombres, perfil?.apellidos].filter(Boolean).join(' ') || '—';
  });

  readonly form = this.fb.group({
    identificacion_id: this.fb.control<number | null>(null),
    fecha_nacimiento: this.fb.control<Date | null>(null),
    celular: this.fb.control<string | null>(null, [Validators.pattern(/^\+?[\d\s-]{7,20}$/)]),
    ciudad: this.fb.control<CiudadOpcion | null>(null),
    direccion: this.fb.control<string | null>(null, [Validators.maxLength(120)]),
    barrio: this.fb.control<string | null>(null, [Validators.maxLength(100)]),
    resumen: this.fb.control<string | null>(null, [Validators.maxLength(this.resumenMax)]),
  });

  constructor() {
    this.busquedaCiudad
      .pipe(
        // El error se atrapa adentro para que la búsqueda siga funcionando después.
        switchMap((nombre) =>
          this.personalPerfilService.buscarCiudades(nombre).pipe(catchError(() => of([]))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((ciudades) =>
        this.ciudades.set(
          ciudades.map((c) => ({ id: c.id, etiqueta: `${c.nombre}, ${c.estado_nombre}` })),
        ),
      );
  }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.personalPerfilService
      .getDetalle()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (perfil) => {
          this.mostrar(perfil);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loadError.set(extractErrorMessage(err, 'No se pudo cargar tu perfil.'));
          this.loading.set(false);
        },
      });

    this.personalPerfilService
      .getIdentificaciones()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => this.identificaciones.set(items),
        // Lo avisa el interceptor; el resto del formulario sigue disponible.
        error: () => this.identificaciones.set([]),
      });
  }

  buscarCiudad(event: AutoCompleteCompleteEvent): void {
    this.busquedaCiudad.next(event.query.trim());
  }

  guardar(): void {
    trimFormValues(this.form);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { ciudad, fecha_nacimiento, identificacion_id, ...textos } = this.form.getRawValue();
    const data: PersonalPerfilRequest = {
      identificacion_id,
      fecha_nacimiento: fecha_nacimiento ? aFechaIso(fecha_nacimiento) : null,
      ciudad_id: ciudad?.id ?? null,
      celular: textos.celular || null,
      direccion: textos.direccion || null,
      barrio: textos.barrio || null,
      resumen: textos.resumen || null,
    };

    this.saving.set(true);
    this.saveError.set(null);
    this.personalPerfilService
      .actualizar(data)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (perfil) => {
          this.mostrar(perfil);
          this.saving.set(false);
          this.toastService.success('Perfil guardado correctamente');
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.saveError.set(extractErrorMessage(err, 'No se pudo guardar tu perfil.'));
        },
      });
  }

  private mostrar(perfil: PersonalPerfil): void {
    this.perfil.set(perfil);
    this.form.reset({
      identificacion_id: perfil.identificacion_id,
      fecha_nacimiento: perfil.fecha_nacimiento ? desdeFechaIso(perfil.fecha_nacimiento) : null,
      celular: perfil.celular,
      ciudad:
        perfil.ciudad_id === null
          ? null
          : {
              id: perfil.ciudad_id,
              etiqueta: [perfil.ciudad_nombre, perfil.estado_nombre].filter(Boolean).join(', '),
            },
      direccion: perfil.direccion,
      barrio: perfil.barrio,
      resumen: perfil.resumen,
    });
  }
}

/** `yyyy-MM-dd` en hora local: `toISOString()` podría correr el día. */
function aFechaIso(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

/** Medianoche local: `new Date('yyyy-MM-dd')` la toma en UTC y muestra el día anterior. */
function desdeFechaIso(fecha: string): Date {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return new Date(anio, mes - 1, dia);
}
