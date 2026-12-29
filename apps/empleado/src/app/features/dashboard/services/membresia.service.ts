import { Injectable, computed, signal } from '@angular/core';
import { Observable, finalize, map, of, shareReplay, tap } from 'rxjs';
import { BaseHttpService, PaginatedResponse } from '../../../core';
import { API_ENDPOINTS } from '../../../core/constants/api-endpoints.constants';
import { Membresia } from '../models/membresia.model';

const OMITIDA_KEY = 'semantica-seleccion-empresa-omitida';

/**
 * Empresas a las que pertenece el usuario autenticado.
 *
 * Se consultan a `/mas/user-tenant/lista` una vez por sesión: de ahí sale si
 * el usuario tiene o no empresa asociada.
 */
@Injectable({ providedIn: 'root' })
export class MembresiaService extends BaseHttpService {
  /** `null` mientras no se han consultado. */
  private readonly _membresias = signal<Membresia[] | null>(null);
  private readonly _seleccionOmitida = signal(this.restaurarOmitida());
  /** Consulta en curso, compartida para no repetirla si se pide dos veces. */
  private enCurso$: Observable<Membresia[]> | null = null;

  readonly membresias = this._membresias.asReadonly();
  readonly cargadas = computed(() => this._membresias() !== null);
  readonly tieneEmpresa = computed(() => (this._membresias()?.length ?? 0) > 0);

  /** El usuario decidió continuar sin elegir empresa: no se le vuelve a pedir en esta sesión. */
  readonly seleccionOmitida = this._seleccionOmitida.asReadonly();

  /**
   * Consulta las membresías, aunque ya estén cargadas. Con `empleado=true` el
   * backend solo devuelve las empresas donde el usuario tiene empleado
   * asignado: sin empleado, el portal no tiene nada que mostrarle ahí.
   */
  cargar(): Observable<Membresia[]> {
    this.enCurso$ ??= this.get<PaginatedResponse<Membresia>>('/mas/user-tenant/lista', {
      empleado: true,
    }).pipe(
      map((res) => res?.items ?? []),
      tap((membresias) => this._membresias.set(membresias)),
      finalize(() => (this.enCurso$ = null)),
      shareReplay(1),
    );
    return this.enCurso$;
  }

  /** Devuelve las membresías ya cargadas o las consulta si aún no se han pedido. */
  asegurar(): Observable<Membresia[]> {
    const actuales = this._membresias();
    return actuales ? of(actuales) : this.cargar();
  }

  /** Recuerda en `sessionStorage` que se omitió la elección, para no repetirla al recargar. */
  omitirSeleccion(): void {
    this._seleccionOmitida.set(true);
    try {
      sessionStorage.setItem(OMITIDA_KEY, 'true');
    } catch {
      // Sin almacenamiento disponible solo vive en memoria.
    }
  }

  /** Saca al usuario de la empresa: elimina su membresía y la quita de la lista. */
  salir(membresiaId: number): Observable<void> {
    return this.delete(API_ENDPOINTS.userTenant.eliminar(membresiaId)).pipe(
      tap(() =>
        this._membresias.update((lista) => lista?.filter((m) => m.id !== membresiaId) ?? null),
      ),
    );
  }

  /** Olvida las membresías y la elección omitida (al iniciar o cerrar la sesión). */
  limpiar(): void {
    this._membresias.set(null);
    this.enCurso$ = null;
    this._seleccionOmitida.set(false);
    try {
      sessionStorage.removeItem(OMITIDA_KEY);
    } catch {
      // Nada que limpiar.
    }
  }

  private restaurarOmitida(): boolean {
    try {
      return sessionStorage.getItem(OMITIDA_KEY) === 'true';
    } catch {
      return false;
    }
  }
}
