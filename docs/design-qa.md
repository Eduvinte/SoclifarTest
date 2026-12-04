# Design QA — Calendario de disponibilidad de Soclifar

## Objetivo y alcance

La revisión visual tomó como orientación los modelos de interfaz entregados durante el desarrollo y
evaluó la pantalla de disponibilidad (`/`) en escritorio y móvil. El objetivo fue conservar la
jerarquía visual de la referencia sin introducir datos o funciones que no existen en el dominio.

La validación priorizó la barra de filtros, los encabezados de días, la grilla horaria, el panel
contextual, el diálogo de reserva y el comportamiento responsive. Las imágenes de trabajo no se
incluyen en el repositorio; este documento conserva las decisiones, correcciones y resultados
reproducibles.

## Decisiones de producto y diseño

- La disponibilidad abre en **Semana**, la vista más útil para comparar horarios. **Día** permanece disponible para móvil y selección puntual.
- La semana muestra solo lunes a viernes, alineada con la jornada hábil 08:00–19:00 y con la referencia.
- Cada intervalo de 15 minutos es seleccionable. Elegir un intervalo libre abre el diálogo real de creación de reserva; no se duplicó el formulario ni la lógica de negocio en el panel lateral.
- Los intervalos ocupados consecutivos se agrupan visualmente en un único bloque `Reservado`, evitando fragmentar una reserva larga en múltiples celdas.
- El panel lateral usa nombre, tipo, sede y descripción provenientes de la API. No se inventaron fotografías, capacidad o equipamiento que el dominio actual no provee.
- Se omitió la vista **Mes** porque el producto solo implementa Día/Semana y agregar un control sin comportamiento sería engañoso.
- Los estados pasados, libres, reservados y seleccionados tienen tratamiento visual distinto; la leyenda documenta esos estados.
- En pantallas estrechas se prioriza la vista diaria y la grilla conserva desplazamiento interno sin generar overflow en el documento.

## Comparación visual

La implementación reproduce la jerarquía principal del modelo: shell lateral, breadcrumb, título prominente, acciones superiores, barra compacta de filtros, calendario como superficie dominante y panel contextual a la derecha. Se conservan el fondo gris azulado, superficies blancas, bordes suaves, azul como color primario y densidad de calendario de media hora.

Las diferencias son deliberadas y funcionales: no hay imagen de sala ni metadatos ficticios; la
nueva reserva usa el diálogo existente y accesible; y los bloques ocupados se renderizan solo
cuando la API devuelve reservas para la semana seleccionada.

## Historial de iteraciones

### Iteración 1

- [P2] La grilla de cinco días era demasiado ancha y viernes quedaba detrás de desplazamiento horizontal.
  - Corrección: ancho mínimo de semana de 760 a 620 px y columnas mínimas de 136 a 108 px.
- [P2] Una traslación decorativa en el pie introducía desplazamiento vertical interno.
  - Corrección: eliminación del desplazamiento fuera del flujo.

### Iteración 2

- [P2] La altura inicial de 24 px por cada 15 minutos hacía visible solo una fracción de la jornada.
  - Corrección inicial: ritmo de 12 px por cada 15 minutos para mostrar la jornada completa sin scroll.

### Iteración 3

- [P3] Las etiquetas horarias incluían AM/PM y añadían ruido visual.
  - Corrección: formato local de 24 horas (`08:00`–`19:00`).

### Iteración 4 — corrección solicitada

- [P2] La compresión de 12 px por cada 15 minutos dejaba las horas visualmente amontonadas y hacía difícil seguir una fila.
  - Corrección: aumento a 18 px por cada 15 minutos, equivalente a 36 px por media hora.
- [P2] Aumentar la altura sin contener la grilla habría alargado excesivamente la página.
  - Corrección: viewport interno de hasta `min(62vh, 620px)` con scroll vertical propio, overscroll contenido y espacio estable para la barra.
- [P2] El primer horario quedaba parcialmente debajo del encabezado fijo.
  - Corrección: posición específica de `08:00` dentro del primer bloque; encabezado semanal y columna `Hora` permanecen fijos.
- Evidencia posterior: `clientHeight` 559 px, `scrollHeight` 861 px y desplazamiento interno comprobado hasta `scrollTop` 317 px; `19:00` permanece visible al final.

No quedan hallazgos P0, P1 o P2 accionables.

## Interacciones y responsive comprobados

- Cambio entre Día y Semana.
- Navegación a la semana anterior y siguiente.
- Selección de recurso.
- Selección de un intervalo libre y apertura del diálogo `Crear reserva` con fecha/hora correctas.
- Cancelación del diálogo sin crear datos.
- Scroll vertical dentro de la grilla desde 08:00 hasta 19:00, conservando el encabezado y la columna horaria.
- Selección de `vie 4 dic, 17:00`: el diálogo mostró la hora correcta y cerró sin crear una reserva.
- Vista móvil 390 × 844 CSS px: `clientWidth` y `scrollWidth` del documento permanecen en 375 px.
- Vista de escritorio 1536 × 1024 CSS px: documento, contenido principal y calendario sin overflow horizontal.
- Carga limpia posterior al build en una pestaña nueva: 0 errores y 0 advertencias.

## Validación técnica

- `npm run lint`: aprobado.
- `npm run typecheck`: aprobado de forma secuencial después de generar `.next`.
- `npm run build`: aprobado; rutas `/`, `/admin`, `/login`, `/mis-reservas` y `/registro` generadas correctamente.
- `git diff --check`: aprobado.

**Resultado final:** aprobado.
