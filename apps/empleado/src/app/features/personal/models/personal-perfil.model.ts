/** Datos del perfil que el usuario puede llenar. `null` borra el dato. */
export interface PersonalPerfilRequest {
  identificacion_id: number | null;
  /** Fecha sin hora, `yyyy-MM-dd`. */
  fecha_nacimiento: string | null;
  celular: string | null;
  ciudad_id: number | null;
  direccion: string | null;
  barrio: string | null;
  resumen: string | null;
}

/** Respuesta de `/per/perfil/detalle`. Sin perfil guardado los datos llegan en `null`. */
export interface PersonalPerfil extends PersonalPerfilRequest {
  /** Datos de la cuenta: se cambian en "Mi cuenta". */
  nombres: string | null;
  apellidos: string | null;
  numero_identificacion: string | null;
  email: string;

  identificacion_nombre: string | null;
  ciudad_nombre: string | null;
  estado_id: number | null;
  estado_nombre: string | null;
  fecha_actualizacion: string | null;
  porcentaje_completo: number;
}

export interface Ciudad {
  id: number;
  nombre: string;
  estado_nombre: string;
}

/** Ciudad con el texto que se muestra: hay nombres repetidos entre departamentos. */
export interface CiudadOpcion {
  id: number;
  etiqueta: string;
}

export interface Identificacion {
  id: number;
  nombre: string;
}
