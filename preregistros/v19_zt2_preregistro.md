# ZT2 · Zonas tensionadas de la Ley 12/2023 en dos oleadas: especificación fijada antes de estimar (22-12-2026)

Orden del autor del 22-12-2026 («Aprueba todo», sobre el punto L.1 de la ronda 7). Capa C4. Se registra con un commit y la etiqueta local `prereg-zt2`; no tiene sello externo.

El commit está en una rama no publicada; el fichero conserva la redacción original y las desviaciones van al final.

## 1. Lo que ya se había visto
No es un diseño ciego. Antes de escribir esto se conocían, con los mismos datos de Cataluña:
- V9-D1a: −6,3 % en contratos frente al trimestre anterior a la declaración. V19-P13: de −12 a −17 % con otras bases y las dos oleadas juntas.
- Ronda 7, solo la primera oleada, base 2019T1-2023T1: −0,243 (0,030) en logaritmos, y sus placebos de fecha (el de 2023T2-2024T1, −0,050 con error 0,031).
- Que las tendencias previas se rechazan en V9 (p = 0,031-0,036) y que la caída empieza en 2023.
- Índices agregados de fianzas de la Comunitat Valenciana (0,98, 0,99 y 1,06 en 2023, 2024 y 2025 sobre 2021-2022).

No se ha visto: el estimador en dos oleadas con esta base, la renta con ella, el control valenciano por municipios, el Honest DiD sobre la base larga ni las pruebas de la sección 6.
**Consecuencia:** clase máxima SUGESTIVO, y ningún resultado puede subir de C4.

## 2. Pregunta y estimando
Cuánto cambian los contratos de alquiler registrados (y su renta media) en los municipios declarados zona tensionada, respecto a lo que habrían hecho sin la declaración. Estimando: media por municipio y trimestre de los efectos de las dos oleadas desde su primer trimestre completo. Un contrato registrado es una fianza depositada: no mide el parque en alquiler ni distingue menos oferta, prórrogas, paso a temporada o menos depósito.

## 3. Datos
- Cataluña: `data/raw/v3/incasol_fianzas_municipio_v3.csv.gz`, contratos y renta media trimestrales, 2019T1-2026T1.
- Declaraciones: `zt_vigente` (BOE). Oleada 1: vigente desde el 16-3-2024, tratada desde 2024T2 (140 municipios). Oleada 2: 2024T4 (131).
- Comunitat Valenciana: `data/raw/v5/gva_fianzas_AAAA.csv`, una fila por fianza, 2020-2025, anual. No hay zonas declaradas.

## 4. Especificación principal (E-ZT2-C contratos; E-ZT2-R renta)
- Resultado: logaritmo de contratos (o de la renta media). Panel equilibrado 2019T1-2026T1: al menos un contrato y renta en todos los trimestres.
- Callaway-Sant'Anna por oleada y trimestre. **Base: media de 2019T1-2023T1 sin 2020T2** (16 trimestres). **Anticipación permitida: 2023T2-2024T1**, desde la aprobación de la Ley 12/2023 en mayo de 2023; esos trimestres no entran en la base ni en el efecto y se publican aparte.
- Para la oleada 2, 2024T2 y 2024T3 tampoco entran.
- Control: municipios catalanes nunca declarados. Se agregan las celdas con peso por tamaño de oleada. Sin covariables.
- Inferencia: bootstrap salvaje de Webb estudentizado con nulo impuesto, 42 conglomerados espaciales (k-medias, los de V18), 9.999 réplicas, SEED 20261010. Permutación de etiquetas de oleada (9.999) como segunda inferencia. Holm sobre las dos variables.
- IC95: inversión del mismo contraste.

## 5. Control valenciano (E-ZT2-V)
- Datos anuales. Resultado: logaritmo de contratos del año. Base: media de 2021 y 2022 (2020 se excluye por la pandemia). Efecto: 2025, primer año completo de las dos oleadas; 2023 se publica como anticipación y 2024 como transición.
- Muestra: municipios con 20 contratos al año o más de media en 2021-2022 y alguno cada año de 2021 a 2025, en los dos territorios.
- Tratados: declarados. Control: municipios valencianos. Agrupación: conglomerados espaciales catalanes y 20 valencianos (k-medias).
- **Contraste de registro:** nunca declarados catalanes frente a valencianos con el mismo cálculo. Si difiere de cero, hay algo común a Cataluña (norma autonómica, registro o contagio) y el control valenciano no lo separa de la declaración.
- Límite conocido: dos registros y dos comunidades. Una diferencia autonómica simultánea se confunde con el efecto.

## 6. Pruebas
- P1 · Pretendencia: contraste conjunto de las diferencias en 2019, 2020 (sin T2) y 2021 respecto a 2022T1-2023T1 (3 grados de libertad, agrupado).
- P2 · Honest DiD, magnitudes relativas, sobre bloques anuales: 2019, 2020, 2021, referencia 2022T1-2023T1, anticipación 2023T2-2024T1, 2024T2-2025T1 y 2025T2-2026T1. Objetivo: el último bloque, con todas las oleadas tratadas. Se publica M̄ de ruptura y el intervalo con M̄ = 0,5 y 1.
- P3 · Placebo de fecha: base 2019T1-2021T2 sin 2020T2; falso efecto en 2022T2-2023T1.
- P4 · Robustez, todas se publican: (a) base 2022T2-2023T1, sin la Ley 11/2020 vigente; (b) base 2022T2-2024T1, sin anticipación; (c) sin los municipios regulados por la Ley 11/2020; (d) sin Barcelona; (e) al menos 5 contratos por trimestre; (f) ponderado por contratos de la base; (g) suma de contratos por grupo en lugar de media de logaritmos; (h) aún no declarados (oleada 2) como control de la oleada 1 en 2024T2-2024T3; (i) controles a más de 10 km de un municipio declarado, si quedan 30 o más; (j) tendencia lineal propia de cada grupo extrapolada desde la base; (k) ajuste por el logaritmo de los contratos de la base.
- P5 · Por oleada y por trimestre.

## 7. Clasificación
Tope: SUGESTIVO.
- **SUGESTIVO:** p de Holm < 0,05 con Webb y con permutación; P1 con p ≥ 0,01; M̄ de ruptura ≥ 0,5; P3 sin efecto significativo del mismo signo que llegue a la mitad del principal; mismo signo en todas las P4; y el control valenciano con el mismo signo.
- **ASOCIACIÓN:** falla cualquiera de las anteriores.
- **NO CONCLUYENTE:** p de Holm ≥ 0,05.
- Sin réplica independiente (diferencia menor del 5 % y de un error típico) no se clasifica.

## 8. Antes de estimar
Se valida el estimador por simulación con el número real de municipios, oleadas y conglomerados: tamaño entre 0,03 y 0,07 y cobertura entre 0,93 y 0,97 con 1.000 paneles. Si no cumple, se publica la inferencia por permutación como principal y se dice. El efecto mínimo detectable se calcula reasignando etiquetas.

## 9. Qué se hará con el resultado
Se publica sea cual sea su signo, si el autor lo aprueba. Nada cambia en el informe sin su visto bueno. Toda desviación se anota en la sección 10.

## 10. Desviaciones
1. (22-12-2026, antes de estimar; detectada en la validación, que no usa trimestres posteriores a 2023T1.) El panel exigía renta publicada también para los contratos. La renta no se publica cuando hay pocos contratos, y eso dejaba 23 municipios de control. El panel de contratos exige ahora solo contratos; el de renta, las dos cosas. El efecto mínimo detectable se calcula sobre la ventana del placebo de fecha (P3).
2. (Tras estimar.) La regla de clasificación pide el mismo signo en el control valenciano, que solo se definió para los contratos. En la renta no se exige y se dice.
3. (Tras la réplica.) La prueba f admite dos lecturas: ponderar por contratos dentro de cada oleada (−0,143, publicada) o también entre oleadas (−0,202). Se publican las dos.
4. La prueba i no se pudo hacer: quedan 19 controles a más de 10 km en contratos y 3 en renta, menos de los 30 exigidos.
