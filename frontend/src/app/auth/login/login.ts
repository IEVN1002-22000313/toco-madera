import { IdentidadTocoMadera } from '../../core/ui/identidad-toco-madera';
import { mensajeNotificable } from '../../core/services/notificaciones';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import Swal from 'sweetalert2';
import { Auth } from '../../core/services/auth';

@Component({
  selector: 'app-login', standalone: true,
  imports: [IdentidadTocoMadera, FormsModule, RouterLink],
  templateUrl: './login.html', styleUrl: './login.css'
})
export class Login {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  correo = '';
  password = '';
  readonly cargando = signal(false);
  readonly error = mensajeNotificable('error');
  readonly mostrarPassword = signal(false);
  registroExitoso = this.route.snapshot.queryParamMap.get('registrado') === '1';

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

  cambiarVisibilidad(): void { this.mostrarPassword.update(v => !v); }

  iniciarSesion(): void {
    if (this.cargando()) return;
    this.error.set('');
    if (!this.correo.trim() || !this.password) {
      const mensaje = 'Ingresa tu correo y contraseña.';
      this.error.set(mensaje);
      void this.alertaTerracota('Campos incompletos', mensaje, 'warning');
      return;
    }
    this.cargando.set(true);
    this.auth.iniciarSesion({ correo: this.correo.trim(), password: this.password }).subscribe({
      next: respuesta => {
        this.cargando.set(false);
        this.password = '';
        const destino = respuesta.usuario.rol === 'ADMIN'
          ? '/admin/dashboard'
          : (() => {
              // Nunca usar un returnUrl arbitrario: permitir solo los destinos del cliente.
              const retorno = this.route.snapshot.queryParamMap.get('returnUrl');
              const permitidos = ['/cliente/carrito', '/cliente/checkout', '/cliente/mis-pedidos'];
              return retorno && permitidos.includes(retorno) ? retorno : '/';
            })();

        void this.alertaTerracota(
          '¡Bienvenido a Toco Madera!',
          `Hola ${respuesta.usuario.nombre || 'de nuevo'}, iniciaste sesión correctamente.`,
          'success'
        ).then(() => {
          this.router.navigateByUrl(destino);
        });
      },
      error: (e: HttpErrorResponse) => {
        this.cargando.set(false);
        let mensajeErrorLogin = 'No fue posible iniciar sesión. Intenta nuevamente.';
        if (e.status === 0) mensajeErrorLogin = 'En este momento no hay conexión. Inténtalo nuevamente.';
        else if (e.status === 401) mensajeErrorLogin = 'Correo o contraseña incorrectos.';
        else if (e.status === 403) mensajeErrorLogin = 'Esta cuenta está desactivada.';

        this.error.set(mensajeErrorLogin);
        void this.alertaTerracota('Error al iniciar sesión', mensajeErrorLogin, 'error');
      }
    });
  }
}