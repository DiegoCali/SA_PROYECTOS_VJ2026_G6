import { Injectable } from '@nestjs/common';
import { Observable, Subject } from 'rxjs';
import { RoomEvent } from '../entities/types';

/**
 * Bus de eventos en memoria de las salas. Alimenta el RPC server-streaming
 * `SubscribeEvents`: cada réplica del api-gateway se suscribe y recibe los
 * eventos para reenviarlos por socket.io.
 *
 * En memoria porque el servicio corre con 1 réplica (decisión de diseño). Si en
 * el futuro se escalara a varias réplicas, este Subject se reemplazaría por
 * Redis pub/sub.
 */
@Injectable()
export class RoomEventsService {
  private readonly events$ = new Subject<RoomEvent>();

  publish(event: RoomEvent): void {
    this.events$.next(event);
  }

  stream(): Observable<RoomEvent> {
    return this.events$.asObservable();
  }
}
