import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_ENDPOINTS, BaseHttpService, PaginatedResponse } from '../../../core';
import {
  Ciudad,
  Identificacion,
  PersonalPerfil,
  PersonalPerfilRequest,
} from '../models/personal-perfil.model';

/** `mas_identificacion.tipo_persona_id`: el backend solo acepta documentos de persona natural. */
const PERSONA_NATURAL = 2;

@Injectable({ providedIn: 'root' })
export class PersonalPerfilService extends BaseHttpService {
  getDetalle(): Observable<PersonalPerfil> {
    return this.get<PersonalPerfil>(API_ENDPOINTS.personalPerfil.detalle);
  }

  /** Guarda el perfil (lo crea la primera vez) y devuelve el detalle actualizado. */
  actualizar(data: PersonalPerfilRequest): Observable<PersonalPerfil> {
    return this.patch<PersonalPerfil>(API_ENDPOINTS.personalPerfil.actualizar, data);
  }

  getIdentificaciones(): Observable<Identificacion[]> {
    return this.get<PaginatedResponse<Identificacion>>(API_ENDPOINTS.catalogo.identificaciones, {
      tipo_persona_id: PERSONA_NATURAL,
    }).pipe(map((res) => res.items));
  }

  buscarCiudades(nombre: string): Observable<Ciudad[]> {
    return this.get<PaginatedResponse<Ciudad>>(API_ENDPOINTS.catalogo.ciudades, { nombre }).pipe(
      map((res) => res.items),
    );
  }
}
