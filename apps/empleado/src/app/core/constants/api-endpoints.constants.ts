const AUTH = '/auth/seguridad';

export const API_ENDPOINTS = {
  auth: {
    login: `${AUTH}/login`,
    logout: `${AUTH}/logout`,
    refresh: `${AUTH}/refresh`,
    me: `${AUTH}/me`,
    forgotPassword: '/auth/user/recuperar-clave',
    resetPassword: '/auth/user/restablecer-clave',
    register: '/auth/user/registrar',
    verifyEmail: '/auth/user/verificar',
    resendVerification: '/auth/user/reenviar-verificacion',
  },
  personalPerfil: {
    detalle: '/per/perfil/detalle',
    actualizar: '/per/perfil/actualizar',
  },
  catalogo: {
    ciudades: '/mas/ciudad/lista',
    identificaciones: '/mas/identificacion/lista',
  },
  tenant: {
    buscar: '/mas/tenant/seleccionar',
  },
  userTenant: {
    asociar: '/mas/user-tenant/asociar',
    eliminar: (id: number) => `/mas/user-tenant/eliminar/${id}`,
  },
} as const;
