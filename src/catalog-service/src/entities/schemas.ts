export type TipoContenido = 'pelicula' | 'serie';

export interface FilterOptions {
  generos?: string[];
  tipo?: TipoContenido;
  anio_desde?: number;
  anio_hasta?: number;
  clasificacion_edad?: string;
}

export interface SearchRequest {
  query?: string;
  filters?: FilterOptions;
}

export interface ContenidoResponse {
  id: string;
  titulo: string;
  sinopsis: string;
  tipo_contenido: TipoContenido;
  anio_estreno: number;
  duracion_minutos: number | null;
  clasificacion_edad: string;
  url_poster: string;
  generos: string[];
  porcentaje_recomendacion: number;
}

export interface Reparto {
  id: string;
  biografia: string;
  rol_nombre: string;
  personaje_nombre: string;
}

export interface Episodio {
  id: string;
  numero_episodio: number;
  titulo: string;
  sinopsis: string;
}

export interface Temporada {
  id: string;
  numero_temporada: number;
  titulo: string;
  anio_estreno: number;
  episodios: Episodio[];
}

export interface ContenidoDetalleResponse extends ContenidoResponse {
  reparto: Reparto[];
  temporadas: Temporada[] | null;
}

export interface Genero {
  id: string;
  nombre: string;
}