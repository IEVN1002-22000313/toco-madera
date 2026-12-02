import { IdentidadTocoMadera } from '../../core/ui/identidad-toco-madera';
import { mensajeNotificable } from '../../core/services/notificaciones';
import { mensajeError } from '../../core/utils/mensajes';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import Swal from 'sweetalert2';
import { Auth } from '../../core/services/auth';

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [IdentidadTocoMadera, FormsModule, RouterLink],
  templateUrl: './registro.html',
  styleUrl: './registro.css',
})
export class Registro {
  // ========================================
  // 1. SERVICIOS
  // ========================================
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);

  // ========================================
  // 2. CAMPOS DEL FORMULARIO
  // ========================================
  nombre = '';
  correo = '';
  telefono = '';
  password = '';
  confirmarPassword = '';

  // ========================================
  // 3. ESTADO DE LA INTERFAZ
  // ========================================
  cargando = signal(false);
  error = mensajeNotificable('error');
  mostrarPassword = signal(false);

  private alertaTerracota(
    titulo: string,
    texto: string,
    icono: 'success' | 'error' | 'warning' | 'info'
  ) {
    return Swal.fire({
      title: titulo,
      text: texto,
      icon: icono,
      background: '#A65A2E',
      color: '#F9E9D5',
      confirmButtonColor: '#4B2E1F',
      confirmButtonText: 'Aceptar',
      customClass: {
        popup: 'rounded-2xl border border-[#F9E9D5]/25 shadow-2xl',
        confirmButton: 'rounded-xl px-5 py-2.5 font-bold text-[#F9E9D5]',
      },
    });
  }

  // ========================================
  // 4. MOSTRAR U OCULTAR CONTRASEÑAS
  // ========================================
  cambiarVisibilidad(): void {
    this.mostrarPassword.update((valor) => !valor);
  }

  // ========================================
  // 5. REGISTRAR CLIENTE
  // ========================================
  registrarCliente(): void {
    if (this.cargando()) {
      return;
    }

    this.error.set('');

    const nombreLimpio = this.nombre.trim();
    const correoLimpio = this.correo.trim().toLowerCase();
    const telefonoLimpio = this.telefono.trim();

    if (nombreLimpio.length < 2) {
      const mensaje = 'Ingresa un nombre de al menos 2 caracteres.';
      this.error.set(mensaje);
      void this.alertaTerracota('Revisa tu nombre', mensaje, 'warning');
      return;
    }

    // El HTML también valida correo, pero verificamos aquí
    // para evitar solicitudes inválidas al invocar el método.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoLimpio)) {
      const mensaje = 'Ingresa un correo electrónico válido.';
      this.error.set(mensaje);
      void this.alertaTerracota('Correo inválido', mensaje, 'warning');
      return;
    }

    // Teléfono nacional mexicano: exactamente 10 dígitos.
    // No aceptar espacios, letras, prefijos ni símbolos.
    if (!/^[0-9]{10}$/.test(telefonoLimpio)) {
      const mensaje = 'El teléfono es obligatorio y debe tener exactamente 10 dígitos.';
      this.error.set(mensaje);
      void this.alertaTerracota('Teléfono inválido', mensaje, 'warning');
      return;
    }

    if (this.password.length < 8 || this.password.length > 128) {
      const mensaje = 'La contraseña debe tener entre 8 y 128 caracteres.';
      this.error.set(mensaje);
      void this.alertaTerracota('Contraseña no válida', mensaje, 'warning');
      return;
    }

    if (this.password !== this.confirmarPassword) {
      const mensaje = 'Las contraseñas no coinciden.';
      this.error.set(mensaje);
      void this.alertaTerracota('Contraseñas distintas', mensaje, 'warning');
      return;
    }

    this.cargando.set(true);

    this.auth.registrar({
      nombre: nombreLimpio,
      correo: correoLimpio,
      telefono: telefonoLimpio,
      password: this.password,
    }).subscribe({
      next: () => {
        this.cargando.set(false);
        this.password = '';
        this.confirmarPassword = '';
        void this.alertaTerracota(
          '¡Cuenta creada!',
          'Tu cuenta se creó correctamente. Ahora puedes iniciar sesión.',
          'success'
        ).then(() => {
          this.router.navigate(['/login'], {
            queryParams: { registrado: '1' },
          });
        });
      },
      error: (error: HttpErrorResponse) => {
        this.cargando.set(false);
        let mensajeRegistroError = 'Ocurrió un error al crear la cuenta.';
        if (error.status === 409) {
          mensajeRegistroError = 'Este correo ya está registrado.';
        } else if (error.status === 400) {
          mensajeRegistroError = mensajeError(error, 'Revisa los datos del formulario e inténtalo nuevamente.');
        } else if (error.status === 0) {
          mensajeRegistroError = 'En este momento no hay conexión. Inténtalo nuevamente.';
        }

        this.error.set(mensajeRegistroError);
        void this.alertaTerracota('No se pudo crear la cuenta', mensajeRegistroError, 'error');
      },
    });
  }
}