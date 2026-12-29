import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { providePrimeNG } from 'primeng/config';
import { ToastService } from '@semantica/core';
import { PersonalPerfil } from '../../models/personal-perfil.model';
import { PersonalPerfilService } from '../../services/personal-perfil.service';
import { PersonalPerfilPageComponent } from './personal-perfil-page.component';

const PERFIL: PersonalPerfil = {
  nombres: 'Ana',
  apellidos: 'Ruiz',
  numero_identificacion: '123',
  email: 'ana@example.com',
  identificacion_id: 3,
  identificacion_nombre: 'Cédula de ciudadanía',
  fecha_nacimiento: '1990-05-17',
  celular: '3001234567',
  ciudad_id: 1,
  ciudad_nombre: 'Medellín',
  estado_id: 1,
  estado_nombre: 'Antioquia',
  direccion: 'Calle 1 # 2-3',
  barrio: 'Centro',
  resumen: null,
  fecha_actualizacion: null,
  porcentaje_completo: 86,
};

describe('PersonalPerfilPageComponent', () => {
  let fixture: ComponentFixture<PersonalPerfilPageComponent>;
  let component: PersonalPerfilPageComponent;
  let service: jasmine.SpyObj<PersonalPerfilService>;
  let toast: jasmine.SpyObj<ToastService>;

  beforeEach(() => {
    service = jasmine.createSpyObj<PersonalPerfilService>('PersonalPerfilService', [
      'getDetalle',
      'actualizar',
      'getIdentificaciones',
      'buscarCiudades',
    ]);
    service.getDetalle.and.returnValue(of(PERFIL));
    service.getIdentificaciones.and.returnValue(of([{ id: 3, nombre: 'Cédula de ciudadanía' }]));
    service.actualizar.and.returnValue(of({ ...PERFIL, porcentaje_completo: 100 }));
    toast = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error']);

    TestBed.configureTestingModule({
      imports: [PersonalPerfilPageComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        providePrimeNG(),
        { provide: PersonalPerfilService, useValue: service },
        { provide: ToastService, useValue: toast },
      ],
    });
    fixture = TestBed.createComponent(PersonalPerfilPageComponent);
    component = fixture.componentInstance;
  });

  it('llena el formulario sin correr el día de nacimiento', () => {
    fixture.detectChanges();
    expect(component.form.value.fecha_nacimiento).toEqual(new Date(1990, 4, 17));
    expect(component.form.value.ciudad).toEqual({ id: 1, etiqueta: 'Medellín, Antioquia' });
    expect(component.form.pristine).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('86%');
  });

  it('envía los datos con null en lo que se deja vacío y refresca el avance', () => {
    fixture.detectChanges();
    component.form.patchValue({ barrio: '  ', resumen: ' Guarda ', ciudad: null });
    component.guardar();
    expect(service.actualizar).toHaveBeenCalledOnceWith({
      identificacion_id: 3,
      fecha_nacimiento: '1990-05-17',
      celular: '3001234567',
      ciudad_id: null,
      direccion: 'Calle 1 # 2-3',
      barrio: null,
      resumen: 'Guarda',
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('100%');
    expect(toast.success).toHaveBeenCalled();
  });

  it('no guarda con un celular inválido', () => {
    fixture.detectChanges();
    component.form.patchValue({ celular: 'abc' });
    component.guardar();
    expect(service.actualizar).not.toHaveBeenCalled();
  });

  it('conserva lo escrito y muestra el error si falla el guardado', () => {
    service.actualizar.and.returnValue(
      throwError(() => ({ error: { detail: 'Ciudad no válida' } })),
    );
    fixture.detectChanges();
    component.form.patchValue({ barrio: 'Laureles' });
    component.guardar();
    fixture.detectChanges();
    expect(component.form.value.barrio).toBe('Laureles');
    expect(fixture.nativeElement.textContent).toContain('Ciudad no válida');
  });

  it('la búsqueda de ciudad sigue funcionando después de un error', () => {
    fixture.detectChanges();
    const evento = { originalEvent: new Event('input'), query: 'mede' };
    service.buscarCiudades.and.returnValue(throwError(() => new Error('red')));
    component.buscarCiudad(evento);
    expect(component.ciudades()).toEqual([]);
    service.buscarCiudades.and.returnValue(
      of([{ id: 1, nombre: 'Medellín', estado_nombre: 'Antioquia' }]),
    );
    component.buscarCiudad(evento);
    expect(component.ciudades()).toEqual([{ id: 1, etiqueta: 'Medellín, Antioquia' }]);
  });
});
