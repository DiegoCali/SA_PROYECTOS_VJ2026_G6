# Análisis SOLID del Sistema de Descargas



## S — Single Responsibility Principle (Responsabilidad Única)

### Se aplico en 

* `src/client/src/lib/crypto.ts`

El módulo de cifrado tiene una única responsabilidad bien definida: derivar claves y cifrar/descifrar blobs. No mezcla lógica de red, persistencia ni UI.

![alt text](img/image.png)

Cada función es pura y predecible: recibe datos, los procesa, los devuelve. No hay efectos secundarios, no hay persistencia, no hay llamadas de red. Esto hace que el módulo sea altamente cohesivo y fácil de testear de forma aislada.

* `src/client/src/types/downloads.ts`

La separación de tipos también respeta SRP. `DownloadMeta` describe únicamente los metadatos de visualización, mientras que `DownloadEntry` extiende para incluir datos de almacenamiento:

![alt text](img/image-1.png)

---

## O — Open/Closed Principle (Abierto/Cerrado)


Se aplica en 
* `src/client/src/types/downloads.ts`

La jerarquía de interfaces está cerrada para modificación del tipo base `DownloadMeta` y abierta para extensión vía `extends`. Cualquier nuevo tipo de almacenamiento  puede extender `DownloadMeta` sin tocarlo:

![alt text](img/image-1.png)




## L — Liskov Substitution Principle (Sustitución de Liskov)


Se aplico en 
* `src/client/src/types/downloads.ts`

`DownloadEntry` extiende `DownloadMeta` y es completamente sustituible: cualquier función que reciba `DownloadMeta` puede recibir `DownloadEntry` sin romperse. Las propiedades extra (`iv`, `encryptedData`) simplemente se ignoran silenciosamente en los contextos que no las necesitan:

![alt text](img/image-1.png)

* `src/client/src/lib/downloads.ts`

Las funciones del módulo demuestran la sustitución en acción. `getAllDownloads` devuelve `DownloadEntry[]`, pero puede pasarse directamente a `getDownloadMetaList` que lo trata como `DownloadMeta[]`:

![alt text](img/image-2.png)

---

## I — Interface Segregation Principle (Segregación de Interfaces)

Se aplico:

* `src/client/src/lib/downloads.ts`

El módulo exporta funciones individuales en lugar de una interfaz monolítica. Cada consumidor importa solo lo que necesita:

![alt text](img/image-3.png)


El resto de funciones (`saveDownload`, `downloadVideo`, `buildDownloadId`, etc.) permanecen disponibles para otros consumidores como `WatchPage` o `MovieDetailPage`, que importan exactamente lo que necesitan. Ningún cliente carga dependencias que no usa, lo que cumple ISP a la perfección.



## D — Dependency Inversion Principle (Inversión de Dependencias)


Se aplico en 
* `src/api-gateway/src/download/download.controller.ts`

El backend aplica Dependency Injection mediante NestJS. El controlador no instancia `SubscriptionClientService` directamente, sino que lo recibe inyectado a través del constructor. Depende de la abstracción `SubscriptionClientService` (una clase inyectable), no de su implementación concreta:

![alt text](img/image-4.png)

La inyección permite cambiar la fuente de datos de suscripciones (ej. de un microservicio HTTP a gRPC o cache en Redis) sin modificar el controlador. 

