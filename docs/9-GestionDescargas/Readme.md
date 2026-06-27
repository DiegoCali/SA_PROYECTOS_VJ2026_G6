

# CDU - Gestión de Descargas de Contenido
## Caso de Uso De descargas
![texto alternativo](./Descargas_CDU.svg)

| Elemento | Descripción |
|----------|-------------|
| **Actores** | Usuario autenticado (con estado Premium activo) |
| **Propósito** | Permitir al usuario descargar contenido multimedia (videos) para visualizarlo sin conexión a internet. |
| **Precondición** | El usuario ha iniciado sesión, tiene un perfil seleccionado y cuenta con suscripción Premium activa. |
| **Postcondición** | El video queda almacenado localmente en el dispositivo del usuario, cifrado y disponible para reproducción sin conexión. |
| **Flujo principal** | 1. El usuario selecciona un contenido multimedia para descargar.<br>2. El sistema verifica que el usuario tenga estado Premium activo.<br>3. El sistema solicita la transmisión del video al API Gateway.<br>4. El API Gateway entrega la transmisión del video al Frontend.<br>5. El Frontend cifra el video.<br>6. El Frontend almacena el video cifrado localmente en el dispositivo.<br>7. El Frontend guarda la información del video (metadatos).<br>8. El sistema muestra al usuario la confirmación de descarga exitosa. |
| **Flujo alternativo** | 8a. Espacio insuficiente en el dispositivo → El sistema muestra el mensaje "Espacio insuficiente para realizar la descarga". |
| **Flujo de extensión** | **Ver Contenido Descargado**<br>1. El usuario solicita ver la lista de contenido descargado.<br>2. El Frontend recupera la información de los videos almacenados.<br>3. El sistema muestra la lista de contenido disponible.<br>4. El usuario selecciona un video para reproducir.<br>5. El Frontend recupera el video cifrado.<br>6. El Frontend descifra el video.<br>7. El sistema reproduce el video.<br><br>**Eliminar Contenido**<br>1. El usuario solicita eliminar un video descargado.<br>2. El Frontend elimina el video del almacenamiento local.<br>3. El sistema confirma la eliminación exitosa. |
|

## Diagrama de actividades
![texto alternativo](./Descargas_Act.svg)

<br>

## Diagrama de Secuencia
![texto alternativo](./Descargas_Sec.svg)