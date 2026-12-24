# Vivienda en España: base de evidencia

Borja Romero, economista (independiente). Versión de trabajo de diciembre de 2026, sin DOI.

**España tiene un déficit de vivienda extendido por casi todo el país.** Con los supuestos centrales, cerrarlo a 1 de enero de 2041 exige llegar a unas 265.000 viviendas al año desde 2031, 2,7 veces la producción actual.

**[Ver la web del estudio](https://phraselium.github.io/vivienda-espana-evidencia/)** · [Informe ejecutivo (PDF, 12 páginas)](web/informe/informe_breve.pdf) · [Anexo de evidencia (PDF)](web/informe/informe_ejecutivo.pdf) · [Documento técnico](web/tecnico/documento_tecnico.md)

**Otro estudio del autor:** [Inmigración en España: ¿suma o resta?](https://github.com/Phraselium/inmigracion-espana-evidencia)

## Qué hay aquí

| Carpeta | Contenido |
|---|---|
| [web/](web/) | La web publicada, con el informe, su anexo de evidencia, el documento técnico y las descargas |
| [web/datos/](web/datos/) | Registro de las cifras del estudio, con fuente, periodo, rango y nivel de evidencia; detalle por provincias y áreas urbanas |
| [calculo/](calculo/) | Cálculo de las cifras centrales, con sus datos de partida |
| [compartir/](compartir/) | Tarjeta de cada municipio al compartir su enlace; se crea al publicar |
| [datos_graficos/](datos_graficos/) | Tablas de las que salen los gráficos |
| [preregistros/](preregistros/) | Hipótesis y diseños fijados antes de estimar, con su huella |

## Comprobar las cifras centrales

```bash
python3 calculo/calcula.py
```

Recalcula el déficit de 2021-2025, la producción necesaria hasta 2041 y el calendario de cierre, y los compara con lo publicado. Solo necesita Python 3.9 o posterior, sin conexión ni paquetes. Los [supuestos y las entradas](calculo/README.md) están explicados aparte.

## Qué no incluye

- El código de estimación de los modelos econométricos.
- La base de datos completa y los ficheros originales descargados. Cada cifra indica su fuente oficial.
- Las series de terceros que no se pueden redistribuir, como las del Notariado o el Anuario de los Registradores.
- Los documentos de trabajo y las revisiones internas.

El documento técnico y los pre-registros citan rutas como `src/`, `docs/` u `output/`. Son del repositorio de trabajo, que no es público.

## Nivel de evidencia

Ningún resultado propio se presenta como efecto causal. Cada cifra lleva su capa: C1, hechos con al menos dos fuentes; C2, cotas con supuestos explícitos; C3s, descomposiciones que dependen de restricciones de signo; C4, cálculos y asociaciones exploratorias. Los errores detectados están en la [fe de erratas](web/tecnico/documento_tecnico.md#anexo-d-fe-de-erratas) del documento técnico.

## Cómo citar y licencias

> Romero, B. (2026). *Vivienda en España: base de evidencia*. Documento de trabajo. https://github.com/Phraselium/vivienda-espana-evidencia

Textos, tablas y figuras: CC BY 4.0. Código de `calculo/` y `compartir/`: MIT; sus fuentes tipográficas, OFL. Los datos de terceros conservan su licencia. Detalle en [LICENSE](LICENSE).

El código y los borradores se elaboraron con asistentes de inteligencia artificial, bajo la supervisión del autor, que responde del contenido.
