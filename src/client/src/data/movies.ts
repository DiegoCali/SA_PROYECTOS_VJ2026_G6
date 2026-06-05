import type { Movie } from "@/types/movie"

export const ALL_MOVIES: Movie[] = [
  // === ACCION ===
  {
    id: 1,
    title: "Codigo Quetzal",
    year: 2024,
    duration: "2h 15min",
    poster:
      "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=400&h=600&fit=crop",
    backdrop:
      "https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=1920&h=1080&fit=crop",
    rating: 4.8,
    votes: 2453,
    badge: "Estreno",
    genre: ["accion", "thriller"],
    description:
      "Un agente secreto guatemalteco descubre una conspiracion internacional que amenaza la seguridad de Centroamerica. En una carrera contra el tiempo, debera usar todas sus habilidades para detener a una organizacion criminal.",
    director: "Carlos Martinez",
    cast: ["Juan Perez", "Maria Lopez", "Roberto Gonzalez"],
    maturityRating: "16+",
    type: "movie",
  },
  {
    id: 2,
    title: "Furia Nocturna",
    year: 2024,
    duration: "1h 58min",
    poster:
      "https://images.unsplash.com/photo-1509347528160-9a9e33742cdb?w=400&h=600&fit=crop",
    backdrop:
      "https://images.unsplash.com/photo-1518930259200-3e5b29f42096?w=1920&h=1080&fit=crop",
    rating: 4.5,
    votes: 1876,
    genre: ["accion", "ciencia-ficcion"],
    description:
      "En un futuro distopico, un grupo de rebeldes lucha contra un regimen totalitario usando tecnologia avanzada y estrategias de guerrilla urbana.",
    director: "Ana Rodriguez",
    cast: ["Pedro Castillo", "Laura Mendez"],
    maturityRating: "18+",
    type: "movie",
  },
  {
    id: 3,
    title: "Guardianes del Amanecer",
    year: 2023,
    duration: "2h 32min",
    poster:
      "https://images.unsplash.com/photo-1535016120720-40c646be5580?w=400&h=600&fit=crop",
    backdrop:
      "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&h=1080&fit=crop",
    rating: 4.7,
    votes: 3241,
    badge: "Top 10",
    genre: ["accion", "fantasia"],
    description:
      "Un grupo de heroes con poderes ancestrales mayas debe unirse para proteger al mundo de una antigua amenaza que ha despertado.",
    director: "Miguel Hernandez",
    cast: ["Sofia Ramirez", "Diego Torres", "Carmen Vega"],
    maturityRating: "13+",
    type: "movie",
  },

  // === DRAMA ===
  {
    id: 4,
    title: "Voces del Silencio",
    year: 2024,
    duration: "2h 8min",
    poster:
      "https://images.unsplash.com/photo-1485846234645-a62644f84728?w=400&h=600&fit=crop",
    backdrop:
      "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1920&h=1080&fit=crop",
    rating: 4.9,
    votes: 4521,
    badge: "Premiada",
    genre: ["drama"],
    description:
      "La historia de una familia guatemalteca que lucha por mantener sus tradiciones mientras enfrenta los desafios de la modernidad y la emigracion.",
    director: "Isabella Cruz",
    cast: ["Fernando Morales", "Elena Gutierrez", "Ricardo Paz"],
    maturityRating: "13+",
    type: "movie",
  },
  {
    id: 5,
    title: "El Ultimo Cafe",
    year: 2023,
    duration: "1h 52min",
    poster:
      "https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=400&h=600&fit=crop",
    backdrop:
      "https://images.unsplash.com/photo-1447933601403-0c6688de566e?w=1920&h=1080&fit=crop",
    rating: 4.6,
    votes: 2134,
    genre: ["drama", "romance"],
    description:
      "Un caficultor en las montañas de Antigua lucha por salvar su finca familiar mientras encuentra un amor inesperado.",
    director: "Patricia Valenzuela",
    cast: ["Andres Mejia", "Valentina Flores"],
    maturityRating: "PG",
    type: "movie",
  },

  // === COMEDIA ===
  {
    id: 6,
    title: "Locos por la Feria",
    year: 2024,
    duration: "1h 45min",
    poster:
      "https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=400&h=600&fit=crop",
    backdrop:
      "https://images.unsplash.com/photo-1513106580091-1d82408b8cd6?w=1920&h=1080&fit=crop",
    rating: 4.3,
    votes: 3876,
    badge: "Popular",
    genre: ["comedia"],
    description:
      "Tres amigos deciden emprender un negocio de comida en la feria de Jocotenango, pero todo sale terriblemente mal... y gracioso.",
    director: "Roberto Linares",
    cast: ["Carlos Ruiz", "Mario Estrada", "Lucia Soto"],
    maturityRating: "PG",
    type: "movie",
  },
  {
    id: 7,
    title: "Mi Suegra Alien",
    year: 2024,
    duration: "1h 38min",
    poster:
      "https://images.unsplash.com/photo-1594909122845-11baa439b7bf?w=400&h=600&fit=crop",
    backdrop:
      "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=1920&h=1080&fit=crop",
    rating: 4.1,
    votes: 2543,
    genre: ["comedia", "ciencia-ficcion"],
    description:
      "Un hombre descubre que su suegra es en realidad un extraterrestre disfrazado que ha venido a estudiar las costumbres humanas.",
    director: "Carmen Jimenez",
    cast: ["Eduardo Castillo", "Rosa Martinez", "Ana Maria Lopez"],
    maturityRating: "PG",
    type: "movie",
  },

  // === TERROR ===
  {
    id: 8,
    title: "La Llorona de Xela",
    year: 2024,
    duration: "1h 55min",
    poster:
      "https://images.unsplash.com/photo-1509248961725-9d3c0f8a7f6e?w=400&h=600&fit=crop",
    backdrop:
      "https://images.unsplash.com/photo-1505506874110-6a7a69069a08?w=1920&h=1080&fit=crop",
    rating: 4.4,
    votes: 1987,
    badge: "Escalofriante",
    genre: ["terror"],
    description:
      "Una familia se muda a una antigua casa en Quetzaltenango sin saber que un espiritu vengativo habita en sus paredes.",
    director: "Francisco Moreno",
    cast: ["Gabriela Reyes", "Manuel Santos", "Lucia Duarte"],
    maturityRating: "18+",
    type: "movie",
  },
  {
    id: 9,
    title: "Noches de Tikal",
    year: 2023,
    duration: "2h 1min",
    poster:
      "https://images.unsplash.com/photo-1559583985-c80d8ad9b29f?w=400&h=600&fit=crop",
    backdrop:
      "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1920&h=1080&fit=crop",
    rating: 4.5,
    votes: 2876,
    genre: ["terror", "thriller"],
    description:
      "Un grupo de arqueologos despierta algo antiguo y malvado mientras excavan en las ruinas mayas de Tikal.",
    director: "Javier Dominguez",
    cast: ["Alejandro Ruiz", "Patricia Mendoza", "Carlos Alberto"],
    maturityRating: "18+",
    type: "movie",
  },

  // === CIENCIA FICCION ===
  {
    id: 10,
    title: "Horizonte 2150",
    year: 2024,
    duration: "2h 25min",
    poster:
      "https://images.unsplash.com/photo-1446776877081-d282a0f896e2?w=400&h=600&fit=crop",
    backdrop:
      "https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=1920&h=1080&fit=crop",
    rating: 4.6,
    votes: 3456,
    badge: "Imperdible",
    genre: ["ciencia-ficcion"],
    description:
      "En el año 2150, la humanidad ha colonizado Marte. Una cientifica guatemalteca descubre una señal que podria cambiar todo lo que sabemos.",
    director: "Natalia Cardenas",
    cast: ["Mariana Velasquez", "Jorge Luis Ponce", "Andrea Salazar"],
    maturityRating: "13+",
    type: "movie",
  },

  // === SERIES ===
  {
    id: 11,
    title: "Herencia de Sangre",
    year: 2024,
    duration: "45min/ep",
    poster:
      "https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?w=400&h=600&fit=crop",
    backdrop:
      "https://images.unsplash.com/photo-1493246507139-91e8fad9978e?w=1920&h=1080&fit=crop",
    rating: 4.8,
    votes: 8765,
    badge: "Serie #1",
    genre: ["drama", "thriller"],
    description:
      "Una familia adinerada de Guatemala oculta oscuros secretos que amenazan con destruirlos cuando una joven periodista comienza a investigar.",
    director: "Multiple",
    cast: ["Isabella Torres", "Daniel Mejia", "Carmen Rosa", "Luis Fernando"],
    maturityRating: "16+",
    type: "series",
    seasons: 3,
    episodes: 24,
  },
  {
    id: 12,
    title: "Detectives del Mercado",
    year: 2024,
    duration: "30min/ep",
    poster:
      "https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=400&h=600&fit=crop",
    backdrop:
      "https://images.unsplash.com/photo-1533928298208-27ff66555d8d?w=1920&h=1080&fit=crop",
    rating: 4.5,
    votes: 5432,
    badge: "Nueva Temporada",
    genre: ["comedia", "drama"],
    description:
      "Dos vendedores del Mercado Central de Guatemala resuelven misterios mientras atienden su puesto de frutas.",
    director: "Multiple",
    cast: ["Roberto Carlos", "Maria Elena", "Paco Jimenez"],
    maturityRating: "PG",
    type: "series",
    seasons: 2,
    episodes: 16,
  },
  {
    id: 13,
    title: "Mundo Maya",
    year: 2023,
    duration: "50min/ep",
    poster:
      "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=400&h=600&fit=crop",
    backdrop:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=1920&h=1080&fit=crop",
    rating: 4.9,
    votes: 12543,
    badge: "Aclamada",
    genre: ["documental"],
    description:
      "Una impresionante serie documental que explora la historia, cultura y misterios de la antigua civilizacion Maya.",
    director: "National Geographic",
    cast: [],
    maturityRating: "PG",
    type: "series",
    seasons: 1,
    episodes: 8,
  },
  {
    id: 14,
    title: "Amor en Antigua",
    year: 2024,
    duration: "42min/ep",
    poster:
      "https://images.unsplash.com/photo-1485846234645-a62644f84728?w=400&h=600&fit=crop",
    backdrop:
      "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&h=1080&fit=crop",
    rating: 4.3,
    votes: 6789,
    genre: ["romance", "drama"],
    description:
      "Cuatro historias de amor entrelazadas en la magica ciudad de Antigua Guatemala, donde el pasado y presente se encuentran.",
    director: "Multiple",
    cast: ["Sofia Herrera", "Martin Castillo", "Lucia Paz", "David Montenegro"],
    maturityRating: "13+",
    type: "series",
    seasons: 2,
    episodes: 20,
  },
  {
    id: 15,
    title: "Cazadores de Mitos GT",
    year: 2024,
    duration: "45min/ep",
    poster:
      "https://images.unsplash.com/photo-1559583985-c80d8ad9b29f?w=400&h=600&fit=crop",
    backdrop:
      "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1920&h=1080&fit=crop",
    rating: 4.4,
    votes: 4321,
    genre: ["documental", "terror"],
    description:
      "Un equipo de investigadores paranormales explora las leyendas y mitos mas aterradores de Guatemala.",
    director: "Multiple",
    cast: ["Omar Rodriguez", "Paola Vega", "Edwin Morales"],
    maturityRating: "16+",
    type: "series",
    seasons: 4,
    episodes: 32,
  },
  {
    id: 16,
    title: "Galaxia Chapina",
    year: 2024,
    duration: "25min/ep",
    poster:
      "https://images.unsplash.com/photo-1446776877081-d282a0f896e2?w=400&h=600&fit=crop",
    backdrop:
      "https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=1920&h=1080&fit=crop",
    rating: 4.7,
    votes: 7654,
    badge: "Animacion",
    genre: ["animacion", "ciencia-ficcion"],
    description:
      "Serie animada que sigue las aventuras de un grupo de jovenes guatemaltecos que viajan por el espacio protegiendo la galaxia.",
    director: "Studio Chapin",
    cast: [],
    maturityRating: "PG",
    type: "series",
    seasons: 2,
    episodes: 26,
  },
]

export const FEATURED_MOVIES = ALL_MOVIES.filter((m) =>
  [1, 4, 11, 3, 8, 10].includes(m.id)
)

export const TRENDING_MOVIES = ALL_MOVIES.filter((m) =>
  [11, 1, 6, 13, 4, 8].includes(m.id)
)

export const NEW_RELEASES = ALL_MOVIES.filter((m) => m.year === 2024).slice(
  0,
  8
)

export const TOP_SERIES = ALL_MOVIES.filter((m) => m.type === "series")

export const ACTION_MOVIES = ALL_MOVIES.filter((m) =>
  m.genre.includes("accion")
)

export const COMEDY_MOVIES = ALL_MOVIES.filter((m) =>
  m.genre.includes("comedia")
)
