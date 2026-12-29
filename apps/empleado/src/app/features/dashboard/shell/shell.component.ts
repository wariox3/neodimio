import { Component, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { DrawerModule } from 'primeng/drawer';
import { MenuModule } from 'primeng/menu';
import { TooltipModule } from 'primeng/tooltip';
import { MenuItem } from 'primeng/api';
import { AuthService } from '../../auth/services/auth.service';
import { AsociarEmpresaDialogComponent } from '../components/asociar-empresa-dialog/asociar-empresa-dialog.component';
import { SeleccionarEmpresaDialogComponent } from '../components/seleccionar-empresa-dialog/seleccionar-empresa-dialog.component';
import { Membresia } from '../models/membresia.model';
import { MembresiaService } from '../services/membresia.service';
import { ActiveTenantService } from '@semantica/core';
import { ROUTE_PATHS } from '../../../core/constants/route-paths.constants';

interface NavChild {
  label: string;
  icon: string;
  route: string;
  requiresTenant?: boolean;
  disabled?: boolean;
  disabledLabel?: string;
}

interface NavGroup {
  label: string;
  icon: string;
  /** Opciones o subgrupos. */
  children: NavItem[];
}

type NavItem = NavChild | NavGroup;

export function isNavGroup(item: NavItem): item is NavGroup {
  return 'children' in item;
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    DrawerModule,
    MenuModule,
    TooltipModule,
    AsociarEmpresaDialogComponent,
    SeleccionarEmpresaDialogComponent,
  ],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
})
export class ShellComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly membresiaService = inject(MembresiaService);
  private readonly activeTenantService = inject(ActiveTenantService);

  readonly currentUser = this.authService.currentUser;
  readonly hasTenant = this.authService.hasTenant;
  readonly activeTenant = this.activeTenantService.tenant;
  readonly membresias = computed(() => this.membresiaService.membresias() ?? []);

  /** Solo se avisa cuando la consulta terminó y no trajo empresas. */
  readonly sinEmpresa = computed(
    () => this.membresiaService.cargadas() && !this.membresiaService.tieneEmpresa(),
  );

  /** Tiene empresas, pero ninguna elegida. */
  readonly sinSeleccion = computed(
    () => this.membresiaService.tieneEmpresa() && !this.activeTenantService.hasTenant(),
  );

  /** Sin empresa elegida hay que elegir una, salvo que ya se decidiera continuar sin ella. */
  readonly seleccionObligatoria = computed(
    () => this.sinSeleccion() && !this.membresiaService.seleccionOmitida(),
  );
  /** Con una sola empresa no hay nada que cambiar. */
  readonly puedeCambiarEmpresa = computed(() => this.membresias().length > 1);
  /** Modal abierto a petición: icono de la barra, menú del usuario o aviso sin empresa. */
  readonly cambiarEmpresaVisible = signal(false);
  readonly seleccionVisible = computed(
    () => this.seleccionObligatoria() || this.cambiarEmpresaVisible(),
  );

  readonly drawerVisible = signal(false);
  readonly dialogVisible = signal(false);

  readonly avatarLabel = computed(() => {
    const user = this.currentUser();
    if (!user) return '';
    const name = user.name?.trim();
    return (name ? name.charAt(0) : user.email.charAt(0)).toUpperCase();
  });

  readonly userMenuItems = computed<MenuItem[]>(() => [
    {
      label: 'Mi cuenta',
      icon: 'pi pi-user',
      command: () => this.router.navigate([ROUTE_PATHS.dashboard.perfil]),
    },
    ...(this.puedeCambiarEmpresa()
      ? [
          {
            label: 'Cambiar empresa',
            icon: 'pi pi-building',
            command: () => this.abrirCambiarEmpresa(),
          },
        ]
      : []),
    { separator: true },
    {
      label: 'Cerrar sesión',
      icon: 'pi pi-sign-out',
      command: () => this.logout(),
    },
  ]);

  constructor() {
    // Tras el login el dashboard es lo primero que se monta: ahí se consultan
    // las empresas del usuario. La empresa guardada de una visita anterior
    // solo se conserva si sigue entre las suyas y activa. Un error de la
    // consulta lo avisa el interceptor.
    this.membresiaService.asegurar().subscribe({
      next: (membresias) => {
        const guardada = membresias.find(
          (m) => m.tenant_id === this.activeTenantService.tenantId(),
        );
        if (!guardada?.activo) this.activeTenantService.clear();
      },
      error: () => undefined,
    });
  }

  abrirCambiarEmpresa(): void {
    this.cambiarEmpresaVisible.set(true);
  }

  onSeleccionVisibleChange(visible: boolean): void {
    if (!visible) this.cambiarEmpresaVisible.set(false);
  }

  /** Continúa sin empresa: el aviso superior permite elegirla después. */
  onSeleccionOmitida(): void {
    this.membresiaService.omitirSeleccion();
  }

  /** Fija la empresa y vuelve al inicio: lo que se estaba viendo era de la anterior. */
  onEmpresaSeleccionada(membresia: Membresia): void {
    // Elegir la que ya está activa solo cierra el modal.
    if (membresia.tenant_id === this.activeTenantService.tenantId()) {
      this.cambiarEmpresaVisible.set(false);
      return;
    }

    this.activeTenantService.set({
      id: membresia.tenant_id,
      nombre: membresia.tenant_nombre?.trim() || `Empresa ${membresia.tenant_id}`,
      propietario: membresia.control,
    });
    this.cambiarEmpresaVisible.set(false);
    this.router.navigateByUrl(ROUTE_PATHS.dashboard.inicio);
  }

  /** Conjuntos de labels de grupos actualmente expandidos */
  readonly expandedGroups = signal<Set<string>>(new Set(['Empresa', 'Personal', 'Finanzas']));

  readonly navItems: NavItem[] = [
    {
      label: 'Inicio',
      icon: 'pi pi-home',
      route: ROUTE_PATHS.dashboard.inicio,
    },
    {
      label: 'Empresa',
      icon: 'pi pi-building',
      children: [
        {
          label: 'Pagos',
          icon: 'pi pi-credit-card',
          route: ROUTE_PATHS.dashboard.pagos,
          requiresTenant: true,
        },
        {
          label: 'Reclamos',
          icon: 'pi pi-exclamation-triangle',
          route: ROUTE_PATHS.dashboard.reclamos,
          requiresTenant: true,
        },
        {
          label: 'Solicitudes',
          icon: 'pi pi-file',
          route: ROUTE_PATHS.dashboard.solicitudes,
          requiresTenant: true,
        },
        {
          label: 'Capacitaciones',
          icon: 'pi pi-book',
          route: ROUTE_PATHS.dashboard.capacitaciones,
          requiresTenant: true,
        },
        {
          label: 'Certificado laboral',
          icon: 'pi pi-id-card',
          route: ROUTE_PATHS.dashboard.certificadoLaboral,
          requiresTenant: true,
        },
        {
          label: 'Turnos',
          icon: 'pi pi-calendar',
          route: ROUTE_PATHS.dashboard.turnos,
          requiresTenant: true,
        },
        {
          label: 'Programaciones',
          icon: 'pi pi-table',
          route: ROUTE_PATHS.dashboard.programaciones,
          requiresTenant: true,
        },
        {
          label: 'Reportes programación',
          icon: 'pi pi-file-edit',
          route: ROUTE_PATHS.dashboard.reportesProgramacion,
          requiresTenant: true,
        },
        {
          label: 'Actualizar información',
          icon: 'pi pi-user-edit',
          route: ROUTE_PATHS.dashboard.actualizarInformacion,
          requiresTenant: true,
        },
        {
          label: 'Personal',
          icon: 'pi pi-user',
          children: [
            {
              label: 'Perfil',
              icon: 'pi pi-id-card',
              route: ROUTE_PATHS.dashboard.personalPerfil,
            },
          ],
        },
      ],
    },
    {
      label: 'Finanzas',
      icon: 'pi pi-wallet',
      children: [
        {
          label: 'Créditos',
          icon: 'pi pi-money-bill',
          route: ROUTE_PATHS.dashboard.creditos,
          requiresTenant: true,
          disabled: true,
        },
        {
          label: 'Anticipo de nómina',
          icon: 'pi pi-dollar',
          route: ROUTE_PATHS.dashboard.anticipoNomina,
          requiresTenant: true,
          disabled: true,
        },
      ],
    },
  ];

  readonly isNavGroup = isNavGroup;

  isExpanded(label: string): boolean {
    return this.expandedGroups().has(label);
  }

  toggleGroup(label: string): void {
    this.expandedGroups.update((set) => {
      const next = new Set(set);
      if (next.has(label)) {
        next.delete(label);
      } else {
        next.add(label);
      }
      return next;
    });
  }

  toggleDrawer(): void {
    this.drawerVisible.update((v) => !v);
  }

  openDialog(): void {
    this.dialogVisible.set(true);
  }

  logout(): void {
    this.authService.logout();
  }
}
