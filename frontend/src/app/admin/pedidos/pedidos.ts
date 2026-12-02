import { etiquetaPedido } from '../../core/utils/etiquetas-pedido';
import { mensajeNotificable } from '../../core/services/notificaciones';
import { mensajeError } from '../../core/utils/mensajes';
import { formatearDinero } from '../../core/utils/dinero';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AdminPedidosService, PedidoRevision, DetalleRevision } from '../../core/services/admin-pedidos';

export interface ConfirmacionDecision {
  decision: 'APROBADO' | 'RECHAZADO';
  folio: string;
  motivo: string;
}

@Component({
  selector: 'app-pedidos-admin',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './pedidos.html',
  styleUrl: './pedidos.css',
})
export class PedidosAdmin implements OnInit {
  readonly etiquetaPedido = etiquetaPedido;

  private readonly api = inject(AdminPedidosService);
  readonly pedidos = signal<PedidoRevision[]>([]);
  readonly detalle = signal<DetalleRevision | null>(null);
  readonly cargando = signal(false);
  readonly guardando = signal(false);
  readonly error = mensajeNotificable('error');
  readonly mensaje = mensajeNotificable('exito');
  readonly filtro = signal('TODOS');
  readonly motivo = signal('');
  readonly confirmacionPendiente = signal<ConfirmacionDecision | null>(null);

  ngOnInit(): void { this.cargar(); }
  cargar(): void {
    this.cargando.set(true); this.error.set(''); this.mensaje.set('');
    this.api.listar().subscribe({
      next: r => { this.pedidos.set(r.pedidos ?? []); this.cargando.set(false); },
      error: (e: HttpErrorResponse) => { this.error.set(this.errorHttp(e)); this.cargando.set(false); }
    });
  }
  seleccionar(id: number): void {
    this.error.set(''); this.mensaje.set(''); this.detalle.set(null); this.motivo.set(''); this.confirmacionPendiente.set(null);
    this.api.detalle(id).subscribe({
      next: r => this.detalle.set(r),
      error: (e: HttpErrorResponse) => this.error.set(this.errorHttp(e))
    });
  }
  verPedidos(): PedidoRevision[] {
    const filtro = this.filtro();
    return filtro === 'TODOS' ? this.pedidos() : this.pedidos().filter(x => x.autorizacion === filtro);
  }
  cambiarFiltro(value: string): void { this.filtro.set(value); }
  cambiarMotivo(value: string): void { this.motivo.set(value); }
  puedeDecidir(p: PedidoRevision): boolean { return p.autorizacion === 'POR_REVISAR' && p.estado === 'CONFIRMADO'; }
  decidir(decision: 'APROBADO' | 'RECHAZADO'): void {
    const d = this.detalle(); if (!d || this.guardando() || !this.puedeDecidir(d.pedido)) return;
    const motivoLimpio = this.motivo().trim();
    if (decision === 'RECHAZADO' && motivoLimpio.length < 5) {
      this.error.set('Para rechazar escribe un motivo de al menos 5 caracteres.'); return;
    }
    this.error.set('');
    this.confirmacionPendiente.set({
      decision,
      folio: d.pedido.folio,
      motivo: motivoLimpio,
    });
  }
  cancelarConfirmacion(): void {
    if (!this.guardando()) {
      this.confirmacionPendiente.set(null);
    }
  }
  confirmarDecision(): void {
    const pend = this.confirmacionPendiente();
    const d = this.detalle();
    if (!pend || !d || this.guardando() || !this.puedeDecidir(d.pedido)) return;
    // No marcar éxito antes de que Flask confirme su transacción.
    this.guardando.set(true); this.error.set(''); this.mensaje.set('');
    const id = d.pedido.id_pedido;
    const { decision, motivo } = pend;
    this.api.decidir(id, decision, motivo).subscribe({
      next: r => {
        this.guardando.set(false);
        this.confirmacionPendiente.set(null);
        this.mensaje.set(decision === 'APROBADO' ? 'Pedido autorizado para fabricación.' : 'Pedido rechazado para fabricación.');
        this.detalle.set(null); this.cargar();
        this.api.detalle(id).subscribe({ next: x => this.detalle.set(x) });
      },
      error: (e: HttpErrorResponse) => {
        this.guardando.set(false);
        this.confirmacionPendiente.set(null);
        this.error.set(this.errorHttp(e));
      }
    });
  }
  readonly dinero = formatearDinero;
  private errorHttp(e: HttpErrorResponse): string {
    if (e.status === 401) return 'La sesión ha expirado. Vuelve a iniciar sesión como ADMIN.';
    if (e.status === 403) return 'La cuenta no tiene permisos administrativos.';
    return mensajeError(e, 'No pudimos completar la operación del pedido. Inténtalo nuevamente.');
  }
}