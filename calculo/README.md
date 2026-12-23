# Cálculo de las cifras centrales

`python3 calcula.py` recalcula las cifras y las compara con [publicado.csv](publicado.csv), que recoge las del registro del estudio con su identificador.

## Método

1. **Déficit 2021-2025.** Hogares nuevos menos viviendas terminadas. Se calcula con 16 combinaciones de fuentes; la cifra central es el punto medio entre la menor y la mayor.
2. **Brecha a 1 de enero de 2026.** Déficit con las viviendas que desaparecen, más la emancipación retrasada, más los hogares del último trimestre de 2025. Se descuentan las viviendas protegidas, que ya cuentan como oferta.
3. **Evolución.** Cada año, la brecha sube con los hogares nuevos que proyecta el INE y con la reposición, y baja con las viviendas terminadas.
4. **Subida gradual.** Producción actual hasta 2027, subida lineal hasta 2031 y nivel constante después.
5. **Incertidumbre.** 27 combinaciones: hogares nuevos ×0,8, ×1 y ×1,2; reposición ×1, ×3 y ×5; brecha inicial mínima, central y máxima.

Es una contabilidad con supuestos, no una predicción ni la estimación de un efecto.

## Datos

| Fichero | Origen |
|---|---|
| `hogares_ecp.csv` | INE, Estadística Continua de Población, [tabla 60131](https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/60131?nult=300) |
| `proyeccion_hogares.csv` | INE, Proyección de Hogares 2026-2041, [tabla 54562](https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/54562?nult=20) |
| `viviendas_terminadas.csv` | Ministerio de Vivienda y Agenda Urbana, Boletín Estadístico: libres terminadas (tabla 32101000) y calificaciones definitivas de protegidas ([tabla 31306000](https://apps.fomento.gob.es/BoletinOnline2/sedal/31306000.XLS)) |
| `variantes_deficit.csv` | Hogares nuevos y viviendas terminadas según la fuente. Las variantes de la EPA incluyen correcciones propias del salto de la serie en 2021 |
| `componentes_estimados.csv` | **Estimaciones propias que aquí son un dato de entrada.** Su método está en el documento técnico; el código que las estima no se publica |
