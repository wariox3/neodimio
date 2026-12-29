export const ROUTE_PATHS = {
  auth: {
    login: '/auth/login',
    forgotPassword: '/auth/forgot-password',
    resetPassword: '/auth/restablecer-clave',
    register: '/auth/register',
    verifyEmail: '/auth/verify-email',
    resendVerification: '/auth/resend-verification',
  },
  dashboard: {
    root: '/dashboard',
    inicio: '/dashboard/inicio',
    pagos: '/dashboard/pagos',
    reclamos: '/dashboard/reclamos',
    solicitudes: '/dashboard/solicitudes',
    capacitaciones: '/dashboard/capacitaciones',
    certificadoLaboral: '/dashboard/certificado-laboral',
    turnos: '/dashboard/turnos',
    programaciones: '/dashboard/programaciones',
    reportesProgramacion: '/dashboard/reportes-programacion',
    actualizarInformacion: '/dashboard/actualizar-informacion',
    creditos: '/dashboard/creditos',
    anticipoNomina: '/dashboard/anticipo-nomina',
    /** Cuenta del usuario y sus empresas. */
    perfil: '/dashboard/perfil',
    /** Datos personales del usuario, independientes de la empresa. */
    personalPerfil: '/dashboard/personal/perfil',
  },
  legal: {
    politicaPrivacidad: '/politica-de-privacidad',
    terminosUso: '/terminos-de-uso',
  },
} as const;
