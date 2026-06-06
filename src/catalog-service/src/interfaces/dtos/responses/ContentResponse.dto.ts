export class ContentResponse {
    id: string;
    titulo: string;
    sinopsis: string;
    tipo: string;
    anioEstreno: number;
    duracionMinutos: number;
    clasificacionEdad: string;
    urlPoster: string;
    generos: Array<{ id: string; nombre: string }>;
    reparto: Array<{ id: string; nombre: string; personaje?: string; rol?: string }>;
    temporadas?: Array<{
        id: string;
        numero: number;
        titulo: string;
        anioEstreno: number;
        episodios: Array<{
            id: string;
            numero: number;
            titulo: string;
            sinopsis: string;
            duracion: number;
        }>;
    }>;
    calificacion?: {
        porcentajeRecomendacion: number;
        totalVotos: number;
        totalLikes: number;
        totalDislikes: number;
        usuarioCalifico?: string | null;
    };

    constructor(data?: Partial<ContentResponse>) {
        this.id = data?.id || '';
        this.titulo = data?.titulo || '';
        this.sinopsis = data?.sinopsis || '';
        this.tipo = data?.tipo || '';
        this.anioEstreno = data?.anioEstreno || 0;
        this.duracionMinutos = data?.duracionMinutos || 0;
        this.clasificacionEdad = data?.clasificacionEdad || '';
        this.urlPoster = data?.urlPoster || '';
        this.generos = data?.generos || [];
        this.reparto = data?.reparto || [];
        this.temporadas = data?.temporadas;
        this.calificacion = data?.calificacion;
    }

    static fromContent(content: any): ContentResponse {
        return new ContentResponse({
            id: content.id,
            titulo: content.titulo,
            sinopsis: content.sinopsis,
            tipo: content.tipo,
            anioEstreno: content.anioEstreno,
            duracionMinutos: content.duracionMinutos,
            clasificacionEdad: content.clasificacionEdad,
            urlPoster: content.urlPoster,
            generos: content.generos?.map((g: any) => ({ 
                id: g.id, 
                nombre: g.nombre 
            })) || [],
            reparto: content.reparto?.map((r: any) => ({ 
                id: r.id, 
                nombre: r.nombreCompleto || r.nombre,
                personaje: r.personaje,
                rol: r.rolEnContenido
            })) || [],
            temporadas: content.temporadas?.map((t: any) => ({
                id: t.id,
                numero: t.numeroTemporada,
                titulo: t.titulo,
                anioEstreno: t.anioEstreno,
                episodios: t.episodios?.map((e: any) => ({
                    id: e.id,
                    numero: e.numeroEpisodio,
                    titulo: e.titulo,
                    sinopsis: e.sinopsis,
                    duracion: e.duracionMinutos
                })) || []
            })),
            calificacion: content.calificacion
        });
    }
}