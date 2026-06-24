# Explicacion del Algoritmo de Recomendacion

## Objetivo

El motor de recomendacion busca responder esta pregunta:

**Que contenido del catalogo se parece mas a los gustos del perfil activo?**

Para responderla, el sistema usa un enfoque de **Content-Based Filtering** basado en generos.

Esto significa que no compara personas entre si, sino que analiza:

- que ha visto el perfil
- cuanto progreso tuvo en cada reproduccion
- como califico los contenidos
- que generos tienen esos contenidos

Con eso construye un perfil de gustos y luego busca contenido similar.

---

## Idea general

El algoritmo funciona en 4 etapas:

1. Obtener senales del perfil
2. Construir un vector de preferencias por genero
3. Buscar candidatos en el catalogo
4. Calcular afinidad y ordenar resultados

---

## 1. Obtener senales del perfil

El `recommendation-service` consulta tres microservicios:

- `history-service`: historial reciente de reproduccion
- `rating-service`: calificaciones del perfil
- `catalog-service`: detalle del contenido y sus generos

Las senales que usa son estas:

### Historial

Cada reproduccion aporta informacion sobre interes real del usuario.

No es lo mismo:

- abrir un contenido y salir rapido
- verlo casi completo

Por eso se calcula un peso segun el progreso.

### Calificaciones

Las calificaciones aportan una senal explicita:

- si un perfil da 5 estrellas o recomienda un contenido, sus generos ganan fuerza
- si da 1 estrella o marca que no lo recomienda, esos generos se penalizan

Esto vuelve el algoritmo mas solido, porque no depende solo de lo visto sino tambien de lo que realmente le gusto o disgusto al perfil.

---

## 2. Construir el vector de preferencias

El motor convierte la actividad del usuario en un vector por generos.

Ejemplo conceptual:

```text
Accion = 5.2
Drama = 4.7
Comedia = 1.3
Terror = -1.5
```

Eso significa:

- el perfil tiene alta afinidad por `Accion` y `Drama`
- algo de interes por `Comedia`
- rechazo hacia `Terror`

### Aporte del historial

Para cada contenido visto se usa esta formula:

```text
senal_historial = history_weight * (1 + progreso_segundos / duracion_total_segundos)
```

En la implementacion actual:

- `history_weight = 1.0`

Entonces:

- si vio el 100% de un contenido: aporta `2.0`
- si vio el 50%: aporta `1.5`
- si vio muy poco: aporta apenas arriba de `1.0`

Ese valor se suma a todos los generos del contenido.

Ejemplo:

Si vio casi completa una pelicula de `Accion` y `Drama`, ambos generos suben.

### Aporte de las calificaciones

Para cada rating se calcula una senal adicional:

```text
senal_rating = rating_weight * ((estrellas - 3) / 2 + bonus_recomendado)
```

Donde:

- `rating_weight = 2.0`
- `bonus_recomendado = +0.75` si `recommended = true`
- `bonus_recomendado = -0.75` si `recommended = false`

### Ejemplos de senal de rating

#### Caso muy positivo

```text
5 estrellas + recomendado = true
```

Calculo:

```text
((5 - 3) / 2) + 0.75 = 1 + 0.75 = 1.75
senal_rating = 2.0 * 1.75 = 3.5
```

Resultado: los generos de ese contenido reciben un refuerzo fuerte.

#### Caso neutro

```text
3 estrellas sin senal adicional
```

Calculo:

```text
((3 - 3) / 2) = 0
```

Resultado: no cambia casi nada.

#### Caso muy negativo

```text
1 estrella + recomendado = false
```

Calculo:

```text
((1 - 3) / 2) - 0.75 = -1 - 0.75 = -1.75
senal_rating = 2.0 * -1.75 = -3.5
```

Resultado: los generos de ese contenido bajan mucho en el vector del usuario.

---

## 3. Buscar candidatos

Cuando el vector del usuario ya esta construido, el sistema toma los generos mas fuertes.

Por ejemplo:

```text
Top 5 generos del perfil:
- Accion
- Drama
- Ciencia Ficcion
- Comedia
- Romance
```

Con esos generos, el motor consulta al `catalog-service` para traer contenidos candidatos.

Importante:

- no recomienda contenidos ya vistos
- no recomienda contenidos ya calificados
- solo deja candidatos nuevos para el perfil

Si no encuentra suficientes candidatos o no hay senales, usa un **fallback** con contenido popular de generos generales.

---

## 4. Calcular afinidad

Cada contenido candidato se convierte tambien en un vector de generos.

Ejemplo:

Si una pelicula tiene:

- `Accion`
- `Drama`

Su vector se interpreta como:

```text
Accion = 1
Drama = 1
Comedia = 0
Terror = 0
...
```

Luego se compara ese vector con el vector del usuario usando **similitud de coseno**.

### Que significa la similitud de coseno

La similitud de coseno mide que tan parecidas son dos direcciones vectoriales.

En palabras simples:

**mide que tanto coinciden los generos del contenido con los gustos del perfil**

La formula es:

```text
similitud(U, C) = (U . C) / (||U|| * ||C||)
```

Donde:

- `U` = vector del usuario
- `C` = vector del contenido

El resultado tiende a interpretarse asi:

- cercano a `1`: muy buen match
- cercano a `0`: casi no coincide
- si el genero tiene pesos negativos, tambien puede perjudicar el match

---

## Ejemplo completo

Supongamos este perfil:

### Interacciones del perfil

1. Vio casi completa una pelicula de `Accion` y `Drama`
2. Dio 5 estrellas a una serie de `Drama` y `Romance`
3. Dio 1 estrella a una pelicula de `Terror`

### Vector resultante aproximado

```text
Accion = 2.0
Drama = 5.5
Romance = 3.5
Terror = -3.5
```

### Candidato A

Generos:

- `Drama`
- `Romance`

Resultado:

- score alto
- se recomienda

### Candidato B

Generos:

- `Terror`
- `Suspenso`

Resultado:

- score bajo o castigado por el peso negativo de `Terror`
- probablemente no se recomienda

---

## Que devuelve el motor

Por cada recomendacion, el backend retorna:

- `content_id`
- `score`
- `reason`
- `matching_genres`

Ejemplo:

```json
{
  "content_id": "90d7d601-6eec-46ec-b469-b9bcb3bee47d",
  "score": 0.8742,
  "reason": "Porque te gusto contenido parecido",
  "matching_genres": ["Drama", "Accion"]
}
```

Luego el frontend muestra esto como:

- porcentaje de afinidad
- motivo textual
- chips de generos coincidentes

---

## Ventajas del enfoque usado

### 1. Funciona con pocos datos

No necesita miles de usuarios para empezar a recomendar.

### 2. Es explicable

Se puede justificar facilmente por que algo fue recomendado:

- por historial
- por rating alto
- por coincidencia de generos

### 3. Penaliza gustos negativos

No solo aprende lo que gusta; tambien aprende lo que no gusta.

### 4. Es extensible

La arquitectura permite cambiar o complementar la estrategia con:

- collaborative filtering
- sistemas hibridos
- popularidad global
- tiempo de recencia

---

## Limitaciones actuales

Aunque el algoritmo ya es funcional y solido, tiene limites naturales:

1. Se basa principalmente en generos
2. No usa actores, director, anio o lenguaje como features
3. No aprende de usuarios parecidos
4. No usa recencia como peso extra
5. No explota estadisticas globales de consumo

---

## Mejoras futuras posibles

Algunas mejoras que se podrian agregar despues:

1. Ponderar mas lo reciente que lo antiguo
2. Incluir actores, reparto o tipo de contenido como features
3. Agregar popularidad del contenido como factor secundario
4. Implementar estrategia hibrida con collaborative filtering
5. Guardar y reutilizar cache real de recomendaciones con expiracion

---

## Resumen corto

El algoritmo hace esto:

1. mira que vio el perfil
2. mira como califico lo que consumio
3. traduce eso a gustos por genero
4. busca contenidos con generos similares
5. calcula afinidad matematica con similitud de coseno
6. ordena y devuelve los mejores resultados

En una frase:

**el sistema recomienda contenido nuevo que se parece, por generos, a lo que el perfil vio y califico positivamente, evitando lo que ya consumio y penalizando lo que califico mal**
