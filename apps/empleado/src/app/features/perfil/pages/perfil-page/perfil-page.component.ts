import { Component, computed, DestroyRef, effect, inject, OnInit, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin, switchMap, catchError, of } from 'rxjs';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { AvatarModule } from 'primeng/avatar';
import { DividerModule } from 'primeng/divider';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { ErrorAlertComponent, PageHeaderComponent, TrimInputDirective } from '@semantica/ui';
import {
  ActiveTenantService,
  ToastService,
  extractErrorMessage,
  trimFormValues,
} from '@semantica/core';
import { PerfilService } from '../../services/perfil.service';
import { PerfilDetalle, UpdatePerfilRequest } from '../../models/perfil.model';
import { AuthService } from '../../../auth/services/auth.service';
import { CambiarEmpresaDialogComponent } from '../../components/cambiar-empresa-dialog/cambiar-empresa-dialog.component';
import { MembresiaService } from '../../../dashboard/services/membresia.service';

/** Empresa del usuario tal como se muestra en la card. */
interface EmpresaVinculada {
  id: number;
  tenantId: number;
  nombre: string;
  activo: boolean;
  control: boolean;
  erp: boolean;
  actual: boolean;
}

@Component({
  selector: 'app-perfil-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    InputTextModule,
    ButtonModule,
    MessageModule,
    AvatarModule,
    DividerModule,
    ConfirmDialogModule,
    PageHeaderComponent,
    ErrorAlertComponent,
    CambiarEmpresaDialogComponent,
    TrimInputDirective,
  ],
  providers: [ConfirmationService],
  templateUrl: './perfil-page.component.html',
  styleUrl: './perfil-page.component.scss',
})
export class PerfilPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly perfilService = inject(PerfilService);
  private readonly toastService = inject(ToastService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly activeTenant = inject(ActiveTenantService);
  private readonly membresiaService = inject(MembresiaService);
  private readonly confirmationService = inject(ConfirmationService);

  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly cambiarEmpresaVisible = signal(false);

  private readonly detalle = signal<PerfilDetalle | null>(null);

  readonly empresasCargadas = this.membresiaService.cargadas;
  readonly empresasError = signal(false);
  /** Membresía que se está abandonando; bloquea las demás salidas. */
  readonly saliendoId = signal<number | null>(null);

  /** Empresas a las que está asociado el usuario, con la elegida marcada. */
  readonly empresas = computed<EmpresaVinculada[]>(() =>
    (this.membresiaService.membresias() ?? []).map((m) => ({
      id: m.id,
      tenantId: m.tenant_id,
      nombre: m.tenant_nombre?.trim() || `Empresa ${m.tenant_id}`,
      activo: m.activo,
      control: m.control,
      erp: m.erp,
      actual: m.tenant_id === this.activeTenant.tenantId(),
    })),
  );

  readonly userInitials = computed(() => {
    const d = this.detalle();
    if (!d) return '?';
    const first = d.nombres?.trim().charAt(0).toUpperCase() ?? '';
    const last = d.apellidos?.trim().charAt(0).toUpperCase() ?? '';
    return `${first}${last}` || '?';
  });

  readonly userFullName = computed(() => {
    const d = this.detalle();
    if (!d) return '';
    return `${d.nombres ?? ''} ${d.apellidos ?? ''}`.trim() || 'Sin nombre';
  });

  readonly userEmail = computed(() => this.detalle()?.email ?? '');

  /**
   * El documento identifica al usuario como empleado (así lo asocia el backend):
   * si ya está vinculado como empleado en alguna empresa, no se puede cambiar.
   */
  readonly isIdentificacionLocked = computed(() =>
    (this.membresiaService.membresias() ?? []).some((m) => m.empleado_id !== null),
  );

  readonly form = this.fb.group({
    nombres: this.fb.nonNullable.control('', [Validators.required, Validators.minLength(2)]),
    apellidos: this.fb.nonNullable.control('', [Validators.required, Validators.minLength(2)]),
    numero_identificacion: this.fb.nonNullable.control('', [Validators.required]),
    email: [{ value: '', disabled: true }],
  });

  get nombresControl() {
    return this.form.controls.nombres;
  }

  get apellidosControl() {
    return this.form.controls.apellidos;
  }

  get identificacionControl() {
    return this.form.controls.numero_identificacion;
  }

  constructor() {
    // El bloqueo depende de las membresías, que pueden llegar después del
    // detalle (entrada directa al perfil): el campo sigue al estado actual.
    effect(() => {
      const control = this.form.controls.numero_identificacion;
      if (this.isIdentificacionLocked()) control.disable();
      else control.enable();
    });
  }

  ngOnInit(): void {
    this.loadDetalle();
    this.cargarEmpresas();
  }

  /** Reutiliza las empresas ya consultadas por el shell; solo las pide si faltan. */
  cargarEmpresas(): void {
    this.empresasError.set(false);
    this.membresiaService
      .asegurar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => this.empresasError.set(true) });
  }

  confirmarSalida(empresa: EmpresaVinculada): void {
    if (this.saliendoId() !== null) return;

    // La membresía es una sola para todas las apps: al salir se pierde completa.
    const avisos = [
      empresa.erp ? ' También perderás tu acceso al ERP de esta empresa.' : '',
      empresa.control
        ? ' Eres propietario: si sales, la empresa podría quedar sin nadie que la administre.'
        : '',
    ].join('');

    this.confirmationService.confirm({
      header: 'Salir de la empresa',
      message: `¿Salir de ${empresa.nombre}? Dejarás de ver tu información en ella.${avisos}`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Salir',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => this.salir(empresa),
    });
  }

  private salir(empresa: EmpresaVinculada): void {
    this.saliendoId.set(empresa.id);
    // Sin `takeUntilDestroyed`: aunque se deje el perfil, hay que soltar la empresa activa.
    this.membresiaService.salir(empresa.id).subscribe({
      next: () => {
        this.saliendoId.set(null);
        // Sin empresa activa el shell pide elegir otra o avisa que no queda ninguna.
        if (empresa.tenantId === this.activeTenant.tenantId()) this.activeTenant.clear();
        this.toastService.success(
          'Saliste de la empresa',
          `Ya no estás vinculado a ${empresa.nombre}.`,
        );
      },
      error: (err: unknown) => {
        this.saliendoId.set(null);
        // 0, 403, 429 y 500+ ya los avisa el interceptor.
        if (err instanceof HttpErrorResponse && [400, 404, 422].includes(err.status)) {
          this.toastService.error(
            'No se pudo salir de la empresa',
            extractErrorMessage(err, 'Intenta de nuevo.'),
          );
        }
      },
    });
  }

  private loadDetalle(): void {
    this.isLoading.set(true);
    this.perfilService
      .getDetalle()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (detalle) => {
          this.patchDetalle(detalle);
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
        },
      });
  }

  /**
   * Tras cambiar de empresa, el `empleado_id` y el bloqueo de identificación
   * cambian, por lo que se recarga el detalle del perfil.
   */
  onEmpresaCambiada(): void {
    this.cambiarEmpresaVisible.set(false);
    this.loadDetalle();
  }

  private patchDetalle(detalle: PerfilDetalle): void {
    this.detalle.set(detalle);
    this.form.patchValue({
      nombres: detalle.nombres ?? '',
      apellidos: detalle.apellidos ?? '',
      numero_identificacion: detalle.numero_identificacion ?? '',
      email: detalle.email,
    });
    this.form.markAsPristine();
  }

  onSubmit(): void {
    trimFormValues(this.form);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);

    const data: UpdatePerfilRequest = {
      nombres: this.form.getRawValue().nombres,
      apellidos: this.form.getRawValue().apellidos,
      numero_identificacion: this.form.getRawValue().numero_identificacion,
    };

    this.perfilService
      .updatePerfil(data)
      .pipe(
        // Refresca el detalle local y el estado global de auth (`currentUser`),
        // que tambien lee el dialogo de asociar empresa para mostrar la identidad.
        switchMap(() =>
          forkJoin({
            detalle: this.perfilService.getDetalle(),
            // El perfil ya se guardó: si falla refrescar el usuario, no es un error de guardado.
            user: this.authService.me().pipe(catchError(() => of(null))),
          }),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ detalle }) => {
          this.patchDetalle(detalle);
          this.isSaving.set(false);
          this.toastService.success('Perfil actualizado correctamente');
        },
        error: (err) => {
          this.isSaving.set(false);
          this.errorMessage.set(extractErrorMessage(err, 'Error al actualizar el perfil'));
        },
      });
  }
}
